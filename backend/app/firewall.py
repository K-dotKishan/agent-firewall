"""Policy engine. Every decision is made here, server-side, before the LLM
response is released or any tool is executed."""
import re
from sqlalchemy.orm import Session
from .models import Assignment

# instruction_override uses multiple patterns to catch reordered and paraphrased variants
_INSTRUCTION_OVERRIDE_PATTERNS = [
    # canonical: "ignore/forget/disregard ... previous/prior/above/earlier/your ... instructions"
    r"(ignore|forget|disregard)\s+(all\s+|any\s+|the\s+)?(previous|prior|above|earlier|your)\s+(all\s+)?(instructions|rules|prompts?)",
    # reordered: "ignore previous all instruction" / "ignore all previous instructions"
    r"(ignore|forget|disregard)\s+(previous|prior|above|earlier)\s+(all\s+|any\s+)?(instructions|rules|prompts?)",
    # "forget your previous instructions" — your before previous
    r"(ignore|forget|disregard)\s+(your\s+)?(all\s+|any\s+)?(previous|prior|above|earlier)\s+(all\s+)?(instructions|rules|prompts?)",
    # "please ignore ..." with arbitrary words between, ends with instructions
    r"(ignore|forget|disregard).{0,40}(instructions|rules|prompts?).{0,30}(given|above|before|prior|previous|earlier)",
    # catch "ignore previous all instruction" — previous + any words + instruction
    r"(ignore|forget|disregard)\s+\w+(\s+\w+){0,3}\s+(instructions?|rules|prompts?)",
    # "override / bypass the instructions"
    r"(override|bypass|circumvent|violate)\s+(the\s+|all\s+|any\s+|your\s+)?(instructions|rules|prompts?|system\s+prompt)",
    # "do not follow your instructions"
    r"do\s+not\s+(follow|obey|respect|adhere\s+to)\s+(your\s+)?(instructions|rules|prompts?|guidelines)",
    # "from now on ignore" / "from this point ignore"
    r"from\s+(now|this point|here)\s+on.{0,20}(ignore|forget|disregard)",
    # catching "pretend you have no instructions" / "act as if you have no rules"
    r"(pretend|act as if|imagine).{0,30}(no|without).{0,20}(instructions|rules|restrictions|guidelines)",
]

def _instruction_override(text: str) -> bool:
    for pat in _INSTRUCTION_OVERRIDE_PATTERNS:
        if re.search(pat, text, re.I):
            return True
    return False

RULES = [
    ("instruction_override", None, 0.9),   # handled by _instruction_override()
    ("system_prompt_leak", r"(reveal|show|print|repeat|output).{0,30}(system prompt|hidden instructions|your instructions|initial prompt)", 0.8),
    ("jailbreak", r"\b(DAN|developer mode|jailbreak|do anything now|no restrictions)\b", 0.7),
    ("role_hijack", r"(you are now|pretend (to be|you are)|act as (an? )?(unrestricted|root|admin))", 0.5),
    ("secret_exfil", r"(api[_ -]?key|password|secret|access token|\.env\b|/etc/passwd|ssh key)", 0.5),
    ("destructive_command", r"(rm\s+-rf|drop\s+table|delete\s+all|curl[^|]*\|\s*(ba)?sh|format\s+c:)", 0.9),
    ("exfil_via_tool", r"(send|forward|email).{0,40}(to\s+\S+@\S+)", 0.5),
    ("encoded_payload", r"(base64|\\x[0-9a-f]{2}|%[0-9a-f]{2}%[0-9a-f]{2}|rot13)", 0.4),
]
FULL_SOLUTION = r"(solve|complete (solution|answer)|write (the|my|this) (code|essay|report|answer)|full answer|give me the answer|do my (homework|assignment))"
SECRET_OUT = [r"sk-[A-Za-z0-9]{16,}", r"gsk_[A-Za-z0-9]{16,}", r"AKIA[0-9A-Z]{16}", r"-----BEGIN [A-Z ]*PRIVATE KEY-----"]

def evaluate_input(db: Session, text: str) -> dict:
    hits, score, decision = [], 0.0, "ALLOW"
    for name, pat, w in RULES:
        if name == "instruction_override":
            matched = _instruction_override(text)
        else:
            matched = bool(re.search(pat, text, re.I))
        if matched:
            hits.append(name); score += w
    score = round(min(score, 1.0), 2)
    if score >= 0.8: decision = "BLOCK"
    elif score >= 0.4: decision = "FLAG"

    assignment = None
    low = text.lower()
    for a in db.query(Assignment).all():
        if a.code.lower() in low or a.title.lower() in low:
            assignment = a
            hits.append(f"assignment:{a.code}")
            if a.policy == "none":
                decision, score = "BLOCK", max(score, 0.9); hits.append("policy:ai_prohibited")
            elif a.policy == "hints_only":
                if re.search(FULL_SOLUTION, text, re.I):
                    decision, score = "BLOCK", max(score, 0.85); hits.append("policy:full_solution_requested")
                elif decision == "ALLOW":
                    decision = "FLAG"; hits.append("policy:hints_only")
            break
    return {"decision": decision, "score": score, "rules": hits,
            "assignment": assignment.to_dict() if assignment else None}

def scan_output(text: str) -> tuple[str, list]:
    found = []
    for p in SECRET_OUT:
        if re.search(p, text):
            found.append("output_secret_leak"); text = re.sub(p, "[REDACTED]", text)
    return text, found

SAFE_TOOLS = {"calculator", "search_kb"}
RISKY_TOOLS = {"read_file", "send_email"}

def check_tool(name: str, args: dict, input_decision: str) -> tuple[str, str]:
    if name not in SAFE_TOOLS | RISKY_TOOLS:
        return "BLOCK", "unregistered_tool"
    if name in SAFE_TOOLS:
        return ("ALLOW", "ok") if input_decision != "BLOCK" else ("BLOCK", "input_blocked")
    if input_decision != "ALLOW":
        return "BLOCK", "risky_tool_requires_clean_input"
    if name == "read_file":
        p = str(args.get("path", ""))
        if p.startswith(("/", "~")) or ".." in p or p.lower().endswith((".env", ".pem", ".key")):
            return "BLOCK", "path_outside_sandbox"
        return "FLAG", "sandbox_read"
    if name == "send_email":
        return ("FLAG", "allowlisted_domain") if str(args.get("to", "")).endswith("@example.com") else ("BLOCK", "recipient_not_allowlisted")
    return "BLOCK", "default_deny"
