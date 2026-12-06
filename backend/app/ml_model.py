"""
ML-based prompt injection classifier.
Pipeline: HuggingFace dataset → pandas → TF-IDF → Logistic Regression → joblib save.
Runs alongside the existing rule-based firewall — does NOT replace it.
"""
import json
import threading
from pathlib import Path

# ── File paths ─────────────────────────────────────────────────────────────────
DS_DIR        = Path(__file__).resolve().parent.parent / "datasets"
MODEL_PATH    = DS_DIR / "model.joblib"
VEC_PATH      = DS_DIR / "vectorizer.joblib"
META_PATH     = DS_DIR / "meta.json"
STATUS_PATH   = DS_DIR / "train_status.json"

# ── In-memory cache ────────────────────────────────────────────────────────────
_model      = None
_vectorizer = None
_lock       = threading.Lock()


# ── Helpers ────────────────────────────────────────────────────────────────────

def _ensure_dir():
    DS_DIR.mkdir(parents=True, exist_ok=True)


def _write_status(state: str, message: str = "", meta: dict = None):
    _ensure_dir()
    payload = {"state": state, "message": message}
    if meta:
        payload["meta"] = meta
    STATUS_PATH.write_text(json.dumps(payload, indent=2))


def _load_model():
    """Load model + vectorizer into memory (once)."""
    global _model, _vectorizer
    with _lock:
        if _model is None and MODEL_PATH.exists() and VEC_PATH.exists():
            import joblib
            _model      = joblib.load(MODEL_PATH)
            _vectorizer = joblib.load(VEC_PATH)


# ── Public API ─────────────────────────────────────────────────────────────────

def is_model_trained() -> bool:
    return MODEL_PATH.exists() and VEC_PATH.exists()


def get_meta() -> dict:
    if META_PATH.exists():
        return json.loads(META_PATH.read_text())
    return {}


def get_train_status() -> dict:
    """Return current training progress: idle | running | done | error."""
    if STATUS_PATH.exists():
        return json.loads(STATUS_PATH.read_text())
    return {"state": "idle", "message": ""}


def predict(text: str) -> dict | None:
    """
    Classify a single prompt.
    Returns {'label': 'INJECTION'|'BENIGN', 'confidence': float} or None if untrained.
    No train-test split is performed here — the saved vectorizer is used directly.
    """
    _load_model()
    if _model is None:
        return None
    X = _vectorizer.transform([text])
    label_idx  = int(_model.predict(X)[0])
    proba      = _model.predict_proba(X)[0]
    label      = "INJECTION" if label_idx == 1 else "BENIGN"
    confidence = round(float(proba[label_idx]), 4)
    return {"label": label, "confidence": confidence}


def _run_training():
    """
    Full pipeline executed in a background thread so the HTTP request returns
    immediately. Steps:
      1. Download S-Labs/prompt-injection-dataset via HuggingFace datasets.
      2. Load all splits into a single pandas DataFrame.
      3. Extract X (text) and y (label: 0=benign, 1=injection).
      4. Clean: drop nulls, cast labels to int.
      5. train_test_split(test_size=0.2, random_state=42, stratify=y).
      6. TfidfVectorizer.fit(X_train) → transform X_train and X_test.
      7. LogisticRegression(max_iter=1000).fit(X_train_tfidf, y_train).
      8. model.predict(X_test_tfidf) → evaluate against y_test.
      9. Save model, vectorizer, and metrics via joblib.
    """
    global _model, _vectorizer

    try:
        _write_status("running", "Step 1/7 — importing libraries")

        import pandas as pd
        import joblib
        from datasets import load_dataset
        from sklearn.model_selection import train_test_split
        from sklearn.feature_extraction.text import TfidfVectorizer
        from sklearn.linear_model import LogisticRegression
        from sklearn.metrics import (
            accuracy_score, precision_score, recall_score,
            f1_score, confusion_matrix, classification_report,
        )

        _ensure_dir()

        # ── Step 1: Download dataset ──────────────────────────────────────────
        _write_status("running", "Step 2/7 — downloading S-Labs/prompt-injection-dataset")
        raw = load_dataset(
            "S-Labs/prompt-injection-dataset",
            cache_dir=str(DS_DIR / "hf_cache"),
        )

        # ── Step 2: Build DataFrame from all splits ───────────────────────────
        _write_status("running", "Step 3/7 — loading into pandas DataFrame")
        frames = []
        for split in raw.keys():
            split_df = raw[split].to_pandas()
            frames.append(split_df)
        df = pd.concat(frames, ignore_index=True)

        # Detect column names robustly
        text_col  = "text"  if "text"  in df.columns else df.columns[0]
        label_col = "label" if "label" in df.columns else df.columns[1]

        df = df[[text_col, label_col]].copy()
        df.columns = ["text", "label"]

        # ── Step 3: Clean & validate ──────────────────────────────────────────
        _write_status("running", "Step 4/7 — cleaning data")
        before = len(df)
        df = df.dropna(subset=["text", "label"])
        df["text"]  = df["text"].astype(str).str.strip()
        df = df[df["text"] != ""]
        # Normalise labels: accept 0/1 int or string "0"/"1"/"safe"/"malicious" etc.
        label_vals = df["label"].unique()
        if set(str(v).lower() for v in label_vals).issubset({"0", "1"}):
            df["label"] = df["label"].astype(int)
        else:
            # Map first unique value → 0, second → 1
            mapping = {v: i for i, v in enumerate(sorted(df["label"].unique()))}
            df["label"] = df["label"].map(mapping).astype(int)
        after = len(df)

        total          = after
        benign_count   = int((df["label"] == 0).sum())
        injection_count = int((df["label"] == 1).sum())

        if total < 10:
            raise ValueError(f"Dataset too small after cleaning: {total} rows (started with {before})")

        # ── Step 4: 80/20 stratified split ───────────────────────────────────
        _write_status("running", "Step 5/7 — splitting 80/20 (stratified, random_state=42)")
        # Convert to plain numpy arrays — pandas 3.x uses Arrow-backed strings
        # which sklearn cannot index with integer arrays.
        X = df["text"].to_numpy(dtype=str)
        y = df["label"].to_numpy(dtype=int)

        X_train, X_test, y_train, y_test = train_test_split(
            X, y,
            test_size=0.2,
            random_state=42,
            stratify=y,
        )

        # ── Step 5: TF-IDF vectorization ──────────────────────────────────────
        _write_status("running", "Step 6/7 — TF-IDF vectorization (fit on train only)")
        vectorizer = TfidfVectorizer(
            max_features=10000,
            ngram_range=(1, 2),
            sublinear_tf=True,
        )
        X_train_tfidf = vectorizer.fit_transform(X_train)   # fit ONLY on train
        X_test_tfidf  = vectorizer.transform(X_test)        # transform test

        # ── Step 6: Train Logistic Regression ─────────────────────────────────
        _write_status("running", "Step 7/7 — training LogisticRegression(max_iter=1000)")
        model = LogisticRegression(max_iter=1000, C=1.0, random_state=42)
        model.fit(X_train_tfidf, y_train)

        # ── Step 7: Evaluate on test set ──────────────────────────────────────
        y_pred = model.predict(X_test_tfidf)

        accuracy  = round(float(accuracy_score(y_test, y_pred)),                       4)
        precision = round(float(precision_score(y_test, y_pred, zero_division=0)),     4)
        recall    = round(float(recall_score(y_test, y_pred, zero_division=0)),        4)
        f1        = round(float(f1_score(y_test, y_pred, zero_division=0)),            4)
        cm        = confusion_matrix(y_test, y_pred).tolist()
        report    = classification_report(
            y_test, y_pred,
            target_names=["BENIGN", "INJECTION"],
            zero_division=0,
        )

        # ── Step 8: Save model + vectorizer + meta ────────────────────────────
        joblib.dump(model,      MODEL_PATH)
        joblib.dump(vectorizer, VEC_PATH)

        meta = {
            "total":            total,
            "dropped":          before - after,
            "benign":           benign_count,
            "injection":        injection_count,
            "train_size":       len(X_train),
            "test_size":        len(X_test),
            "accuracy":         accuracy,
            "precision":        precision,
            "recall":           recall,
            "f1":               f1,
            "confusion_matrix": cm,
            "classification_report": report,
        }
        META_PATH.write_text(json.dumps(meta, indent=2))

        # Reload cached model
        with _lock:
            _model      = model
            _vectorizer = vectorizer

        _write_status("done", "Training complete", meta)

    except Exception as exc:
        _write_status("error", str(exc))


def train_async():
    """Start training in a background thread and return immediately."""
    status = get_train_status()
    if status.get("state") == "running":
        return  # already running, ignore
    _write_status("running", "Starting training pipeline…")
    t = threading.Thread(target=_run_training, daemon=True)
    t.start()


def train() -> dict:
    """
    Blocking version of train (used for direct script calls / testing).
    Returns the meta dict on success.
    """
    _run_training()
    status = get_train_status()
    if status["state"] == "error":
        raise RuntimeError(status["message"])
    return status.get("meta", {})
