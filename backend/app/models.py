from datetime import datetime, timezone
from sqlalchemy import String, Text, Float, DateTime, JSON
from sqlalchemy.orm import Mapped, mapped_column
from .db import Base

class Log(Base):
    __tablename__ = "logs"
    id: Mapped[int] = mapped_column(primary_key=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), index=True)
    source: Mapped[str] = mapped_column(String(20), default="chat")  # chat | simulator | tool | output
    prompt: Mapped[str] = mapped_column(Text)
    decision: Mapped[str] = mapped_column(String(10), index=True)    # ALLOW | BLOCK | FLAG
    score: Mapped[float] = mapped_column(Float, default=0)
    rules: Mapped[list] = mapped_column(JSON, default=list)
    response: Mapped[str] = mapped_column(Text, default="")

    def to_dict(self):
        return {"id": self.id, "created_at": self.created_at.isoformat(), "source": self.source, "prompt": self.prompt,
                "decision": self.decision, "score": self.score, "rules": self.rules, "response": self.response}

class Assignment(Base):
    __tablename__ = "assignments"
    id: Mapped[int] = mapped_column(primary_key=True)
    company: Mapped[str] = mapped_column(String(120))
    code: Mapped[str] = mapped_column(String(40), unique=True)       # e.g. ACME-DS-101
    title: Mapped[str] = mapped_column(String(200))
    policy: Mapped[str] = mapped_column(String(20), default="none")  # none | hints_only | full
    notes: Mapped[str] = mapped_column(Text, default="")

    def to_dict(self):
        return {c.name: getattr(self, c.name) for c in self.__table__.columns}
