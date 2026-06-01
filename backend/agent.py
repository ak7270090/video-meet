import asyncio
import logging
from collections import defaultdict
from datetime import datetime
from pathlib import Path

from dotenv import load_dotenv
load_dotenv(Path(__file__).parent / ".env")

from livekit import rtc
from livekit.agents import JobContext, WorkerOptions, cli, stt as agents_stt, AutoSubscribe
from livekit.plugins import openai as lk_openai
from openai import AsyncOpenAI
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from sqlalchemy import select

from config import settings
from database import Meeting, Transcript, GrammarReport

logger = logging.getLogger(__name__)

engine = create_async_engine(settings.database_url, echo=False)
AsyncSessionLocal = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
oai = AsyncOpenAI(api_key=settings.openai_api_key)


async def transcribe_track(track: rtc.AudioTrack, participant_name: str, meet_id: str):
    audio_stream = rtc.AudioStream(track, sample_rate=16000, num_channels=1)
    stt_model  = lk_openai.STT(model="whisper-1", api_key=settings.openai_api_key)
    stt_stream = stt_model.stream()

    async def push_audio():
        async for frame_event in audio_stream:
            stt_stream.push_frame(frame_event.frame)
        await stt_stream.aclose()

    asyncio.ensure_future(push_audio())

    async for event in stt_stream:
        if event.type == agents_stt.SpeechEventType.FINAL_TRANSCRIPT and event.alternatives:
            text = event.alternatives[0].text.strip()
            if not text:
                continue
            ts = datetime.utcnow().strftime("%H:%M:%S")
            logger.info(f"[{meet_id}] {participant_name}: {text}")
            async with AsyncSessionLocal() as db:
                db.add(Transcript(meet_id=meet_id, speaker=participant_name, text=text, timestamp=ts))
                await db.commit()


async def analyze_meeting(meet_id: str):
    async with AsyncSessionLocal() as db:
        result = await db.execute(
            select(Transcript).where(Transcript.meet_id == meet_id).order_by(Transcript.id)
        )
        rows = result.scalars().all()

    if not rows:
        logger.info(f"[{meet_id}] No transcript — skipping analysis.")
        return

    full_transcript = "\n".join(f"[{r.timestamp}] {r.speaker}: {r.text}" for r in rows)
    by_speaker: dict[str, list[str]] = defaultdict(list)
    for r in rows:
        by_speaker[r.speaker].append(r.text)

    summary_resp = await oai.chat.completions.create(
        model="gpt-4o-mini",
        messages=[{
            "role": "user",
            "content": f"Summarize this meeting transcript in 5 bullet points:\n\n{full_transcript}"
        }]
    )
    summary = summary_resp.choices[0].message.content.strip()

    async with AsyncSessionLocal() as db:
        meeting = (await db.execute(select(Meeting).where(Meeting.meet_id == meet_id))).scalar_one_or_none()
        if meeting:
            meeting.summary = summary
            meeting.ended_at = datetime.utcnow()
        await db.commit()

        for speaker, texts in by_speaker.items():
            combined = " ".join(texts)
            grammar_resp = await oai.chat.completions.create(
                model="gpt-4o-mini",
                messages=[{
                    "role": "user",
                    "content": (
                        f"Analyze the following spoken text from participant '{speaker}' "
                        f"and identify grammatical mistakes. For each mistake:\n"
                        f"- Quote the wrong phrase\n"
                        f"- Explain the error\n"
                        f"- Give the corrected version\n\n"
                        f"If there are no mistakes, say 'No grammatical mistakes found.'\n\n"
                        f"Text:\n{combined}"
                    )
                }]
            )
            report = grammar_resp.choices[0].message.content.strip()
            db.add(GrammarReport(meet_id=meet_id, participant=speaker, report=report))
        await db.commit()

    logger.info(f"[{meet_id}] Analysis complete.")


async def entrypoint(ctx: JobContext):
    meet_id = ctx.room.name
    logger.info(f"Agent joined room: {meet_id}")

    active_tracks: dict[str, asyncio.Task] = {}

    @ctx.room.on("track_subscribed")
    def on_track_subscribed(track, publication, participant):
        if track.kind == rtc.TrackKind.KIND_AUDIO:
            task = asyncio.ensure_future(transcribe_track(track, participant.identity, meet_id))
            active_tracks[participant.identity] = task
            logger.info(f"Transcribing audio for: {participant.identity}")

    @ctx.room.on("track_unsubscribed")
    def on_track_unsubscribed(track, publication, participant):
        task = active_tracks.pop(participant.identity, None)
        if task:
            task.cancel()

    @ctx.room.on("participant_disconnected")
    def on_participant_disconnected(participant):
        task = active_tracks.pop(participant.identity, None)
        if task:
            task.cancel()

    await ctx.connect(auto_subscribe=AutoSubscribe.AUDIO_ONLY)

    # Handle participants already in the room when agent connects
    for participant in ctx.room.remote_participants.values():
        for publication in participant.track_publications.values():
            if publication.track and publication.track.kind == rtc.TrackKind.KIND_AUDIO:
                task = asyncio.ensure_future(
                    transcribe_track(publication.track, participant.identity, meet_id)
                )
                active_tracks[participant.identity] = task
                logger.info(f"Transcribing existing audio for: {participant.identity}")

    try:
        await asyncio.sleep(30)  # grace period for participants to join
        while True:
            human_participants = [
                p for p in ctx.room.remote_participants.values()
                if not getattr(p, 'kind', None) or str(p.kind) != "ParticipantKind.AGENT"
            ]
            if not human_participants:
                logger.info(f"Room {meet_id} has no human participants — running analysis.")
                break
            await asyncio.sleep(5)
    finally:
        for task in active_tracks.values():
            task.cancel()
        await analyze_meeting(meet_id)


if __name__ == "__main__":
    cli.run_app(WorkerOptions(entrypoint_fnc=entrypoint, agent_name="transcriber"))
