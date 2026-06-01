# Video Meet — Build Plan

Web-based video meeting platform with real-time transcription, post-meeting summary, and per-participant grammar analysis.

**Stack:** LiveKit (SFU) · FastAPI · React · OpenAI Whisper (STT) · GPT-4o-mini (summary + grammar)

---

## User Flow

```
User lands on homepage
       │
       ├── Create Meeting → generates unique Meet ID → host enters room
       │
       └── Join Meeting  → enters Meet ID → joins existing room
               │
               ▼
        Meeting Room (video + audio via LiveKit)
               │
               ├── Live participant list (name, mic/cam status)
               ├── Live audio transcription per speaker (Whisper)
               └── Timer showing meeting duration
               │
               ▼
        Host clicks "End Meeting"
               │
               ▼
        Post-Meeting Report Page
               ├── Meeting summary (GPT-4o-mini)
               ├── Full transcript with speaker labels + timestamps
               └── Per-participant grammar report
                     ├── Participant A — mistakes + corrections
                     └── Participant B — mistakes + corrections
```

---

## How Speaker Differentiation Works

LiveKit gives each participant a unique `participantIdentity` (set at join time — their display name). Every audio track published in a room is tagged to the participant who owns it.

When audio arrives:
1. LiveKit server-side (agent) subscribes to each participant's audio track separately
2. Each track is piped independently to Whisper with the participant's identity attached
3. Transcription output is tagged: `{ speaker: "Aman", text: "...", timestamp: "00:01:23" }`
4. No voice fingerprinting needed — LiveKit's track ownership handles differentiation

---

## Architecture

```
Browser (React)
    │  WebRTC (video + audio)
    ▼
LiveKit SFU Cloud  ──────────────────────────────┐
    │  audio tracks (per participant)             │
    ▼                                             │
LiveKit Agent (Python)                            │
    ├── subscribes to each participant's track    │
    ├── streams audio → OpenAI Whisper            │
    ├── stores transcript in memory (per session) │
    └── on meeting end → GPT-4o-mini              │
            ├── meeting summary                   │
            └── grammar report per participant    │
    │                                             │
    ▼                                             │
FastAPI Backend                                   │
    ├── POST /meeting/create  → returns meet_id   │
    ├── POST /meeting/join    → returns LK token  │
    ├── GET  /meeting/:id/transcript              │
    └── GET  /meeting/:id/report                  │
                                                  │
Browser fetches report after meeting ends ────────┘
```

---

## Project Structure

```
video-meet/
├── backend/
│   ├── main.py              # FastAPI — meeting create/join/report endpoints
│   ├── agent.py             # LiveKit agent — transcription + analysis
│   ├── database.py          # SQLite setup — meetings + transcripts tables
│   ├── config.py            # pydantic settings
│   ├── requirements.txt
│   └── .env
│
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Home.jsx         # create or join meeting
│   │   │   ├── Room.jsx         # video meet room
│   │   │   └── Report.jsx       # post-meeting summary + grammar
│   │   ├── components/
│   │   │   ├── VideoTile.jsx    # single participant video box
│   │   │   ├── Controls.jsx     # mic / cam / end meeting buttons
│   │   │   └── Transcript.jsx   # live transcript sidebar
│   │   └── App.jsx
│   ├── package.json
│   └── .env
│
└── README.md
```

---

## Implementation Steps

### Phase 1 — Meeting Setup (Backend)
- [ ] FastAPI project with pydantic config
- [ ] SQLite schema — `meetings` table (id, meet_id, created_at, ended_at, summary), `transcripts` table (id, meet_id, speaker, text, timestamp)
- [ ] `POST /meeting/create` — generate `meet_id` (6-char alphanumeric), insert row in SQLite
- [ ] `POST /meeting/join` — accept `meet_id` + `name`, generate LiveKit JWT token, return it
- [ ] `GET /meeting/:id/report` — return transcript + summary + grammar report from SQLite

### Phase 2 — Frontend Room
- [ ] React app with React Router (3 pages: Home, Room, Report)
- [ ] Home page — two buttons: "Create Meeting" and "Join Meeting" with meet ID input
- [ ] Room page — use `@livekit/components-react` for video grid
- [ ] Show participant count, meeting timer, live transcript sidebar
- [ ] "End Meeting" button → calls backend → redirects to Report page

### Phase 3 — LiveKit Agent (Transcription)
- [ ] Python agent using `livekit-agents` SDK
- [ ] Agent joins every room automatically on creation
- [ ] Subscribes to each participant's audio track separately
- [ ] Streams audio chunks → Whisper API → writes `{speaker, text, timestamp}` to SQLite
- [ ] On room empty → triggers GPT-4o-mini analysis → writes summary + grammar to SQLite

### Phase 4 — Post-Meeting Analysis (GPT-4o-mini)
- [ ] Full transcript → GPT-4o-mini → meeting summary (bullet points)
- [ ] Per-participant text → GPT-4o-mini → grammar mistakes with corrections
- [ ] Store result in meeting store, expose via `/report` endpoint

### Phase 5 — Report Page
- [ ] Meeting metadata: duration, participant count, date
- [ ] Summary section
- [ ] Full transcript with speaker labels + timestamps
- [ ] Grammar report — one card per participant showing mistakes

### Phase 6 — End-to-End Testing
- [ ] Open two browser tabs → two participants join same meet ID
- [ ] Both speak → verify live transcript shows correct speaker labels
- [ ] End meeting → verify report page loads with summary + grammar per participant
- [ ] Edge cases: participant leaves mid-meeting, only 1 participant

---

## Grammar Analysis — How It Works

Each participant's spoken text is collected separately throughout the meeting.

After meeting ends, GPT-4o-mini receives:

```
Participant: Aman Kumar
Transcript: "I was went to the meeting. We was discussing the project."

Find all grammatical mistakes. For each mistake:
- Quote the wrong phrase
- Explain the error
- Give the corrected version
```

Output per participant:
```
❌ "I was went"     → incorrect past tense
✅ "I went"

❌ "We was"         → subject-verb agreement
✅ "We were"
```

---

## Key Dependencies

**Backend**
```
fastapi
uvicorn
livekit
livekit-agents
livekit-plugins-openai
openai
pydantic-settings
python-dotenv
sqlalchemy       # ORM for SQLite
aiosqlite        # async SQLite driver
```

**Frontend**
```
@livekit/components-react
@livekit/client
react-router-dom
```

---

## Credentials (from voice-ai-agent project)

```
LIVEKIT_URL=wss://real-time-voice-ai-6bn68c81.livekit.cloud
LIVEKIT_API_KEY=APIuYTUK3TU2ibA
LIVEKIT_API_SECRET=Gqj5lxG2BjIP8M5fk9Hbh79FLVXorH3ko5L0AiUwrrX
OPENAI_API_KEY=<same as graph_rag project>
```

---

## README Plan (after build)

- Project overview
- Architecture diagram
- Screenshot: Home page (create / join)
- Screenshot: Room (video grid + transcript sidebar)
- Screenshot: Report page (summary + grammar cards)
- Setup instructions
- API reference

---

## Decisions

1. **Participant name** — entered on join screen
2. **Meeting persistence** — SQLite (lightweight, no setup, file-based)
3. **Who can end the meeting** — anyone
4. **Transcript** — live sidebar visible inside the room during the call
