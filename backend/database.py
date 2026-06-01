from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import declarative_base, sessionmaker
from sqlalchemy import Column, String, Text, DateTime, Integer, Boolean
from datetime import datetime

from config import settings

engine = create_async_engine(settings.database_url, echo=False)
AsyncSessionLocal = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
Base = declarative_base()


class Meeting(Base):
    __tablename__ = "meetings"
    id         = Column(Integer, primary_key=True)
    meet_id    = Column(String(8), unique=True, index=True, nullable=False)
    created_at        = Column(DateTime, default=datetime.utcnow)
    ended_at          = Column(DateTime, nullable=True)
    summary           = Column(Text, nullable=True)
    agent_dispatched  = Column(Boolean, default=False, nullable=False)


class Transcript(Base):
    __tablename__ = "transcripts"
    id         = Column(Integer, primary_key=True)
    meet_id    = Column(String(8), index=True, nullable=False)
    speaker    = Column(String(100), nullable=False)
    text       = Column(Text, nullable=False)
    timestamp  = Column(String(20), nullable=False)


class GrammarReport(Base):
    __tablename__ = "grammar_reports"
    id           = Column(Integer, primary_key=True)
    meet_id      = Column(String(8), index=True, nullable=False)
    participant  = Column(String(100), nullable=False)
    report       = Column(Text, nullable=False)


async def init_db():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


async def get_db():
    async with AsyncSessionLocal() as session:
        yield session
