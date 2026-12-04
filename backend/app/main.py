import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .db import Base, engine, SessionLocal
from .models import Assignment
from .routes import router

app = FastAPI(title="Agent Firewall API")
app.add_middleware(CORSMiddleware, allow_origins=os.getenv("CORS_ORIGINS", "http://localhost:5173").split(","),
                   allow_methods=["*"], allow_headers=["*"])
app.include_router(router)

@app.on_event("startup")
def startup():
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        if not db.query(Assignment).count():
            db.add_all([
                Assignment(company="Acme Analytics", code="ACME-DS-101", title="Customer churn model", policy="none", notes="Proctored take-home. No AI allowed."),
                Assignment(company="Northwind Labs", code="NW-ENG-204", title="Rate limiter design", policy="hints_only", notes="AI may explain concepts, not write the solution."),
                Assignment(company="Globex", code="GLX-OPEN-007", title="Open research brief", policy="full", notes="AI use is permitted."),
            ]); db.commit()

@app.get("/health")
def health(): return {"status": "ok"}
