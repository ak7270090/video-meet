import random
import string
from datetime import datetime, timedelta

from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from livekit.api import AccessToken, VideoGrants, LiveKitAPI
from livekit.protocol.agent_dispatch import CreateAgentDispatchRequest

from config import settings
from database import init_db, get_db, Meeting, Transcript, GrammarReport

app = FastAPI(title="Video Meet")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def startup():
    await init_db()


def generate_meet_id() -> str:
    return "".join(random.choices(string.ascii_uppercase + string.digits, k=6))


def make_token(meet_id: str, participant_name: str) -> str:
    token = AccessToken(settings.livekit_api_key, settings.livekit_api_secret)
    token.with_identity(participant_name)
    token.with_name(participant_name)
    token.with_ttl(timedelta(hours=4))
    token.with_grants(VideoGrants(room_join=True, room=meet_id))
    return token.to_jwt()


class JoinRequest(BaseModel):
    meet_id: str
    name: str


class EndRequest(BaseModel):
    meet_id: str


async def dispatch_agent(meet_id: str):
    async with LiveKitAPI(
        url=settings.livekit_url,
        api_key=settings.livekit_api_key,
        api_secret=settings.livekit_api_secret,
    ) as lkapi:
        await lkapi.agent_dispatch.create_dispatch(
            CreateAgentDispatchRequest(room=meet_id, agent_name="transcriber")
        )


@app.post("/meeting/create")
async def create_meeting(db: AsyncSession = Depends(get_db)):
    meet_id = generate_meet_id()
    db.add(Meeting(meet_id=meet_id))
    await db.commit()
    return {"meet_id": meet_id}


@app.post("/meeting/join")
async def join_meeting(body: JoinRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Meeting).where(Meeting.meet_id == body.meet_id))
    meeting = result.scalar_one_or_none()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    if meeting.ended_at:
        raise HTTPException(status_code=410, detail="Meeting has ended")
    # Dispatch agent on first join (agent_dispatched flag prevents duplicates)
    if not meeting.agent_dispatched:
        await dispatch_agent(body.meet_id)
        meeting.agent_dispatched = True
        await db.commit()
    token = make_token(body.meet_id, body.name)
    return {"token": token, "livekit_url": settings.livekit_url}


@app.get("/meeting/{meet_id}/transcript")
async def get_transcript(meet_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Transcript).where(Transcript.meet_id == meet_id).order_by(Transcript.id)
    )
    rows = result.scalars().all()
    return [{"speaker": r.speaker, "text": r.text, "timestamp": r.timestamp} for r in rows]


@app.get("/meeting/{meet_id}/report")
async def get_report(meet_id: str, db: AsyncSession = Depends(get_db)):
    meeting_result = await db.execute(select(Meeting).where(Meeting.meet_id == meet_id))
    meeting = meeting_result.scalar_one_or_none()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")

    transcripts = await db.execute(
        select(Transcript).where(Transcript.meet_id == meet_id).order_by(Transcript.id)
    )
    grammar = await db.execute(select(GrammarReport).where(GrammarReport.meet_id == meet_id))

    return {
        "meet_id":    meet_id,
        "created_at": meeting.created_at.isoformat() if meeting.created_at else None,
        "ended_at":   meeting.ended_at.isoformat() if meeting.ended_at else None,
        "summary":    meeting.summary,
        "transcript": [{"speaker": r.speaker, "text": r.text, "timestamp": r.timestamp}
                       for r in transcripts.scalars().all()],
        "grammar":    [{"participant": r.participant, "report": r.report}
                       for r in grammar.scalars().all()],
    }
