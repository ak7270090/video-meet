# Video Meet

Web-based video meeting platform with real-time transcription, post-meeting summary, and per-participant grammar analysis.

> This is a hackathon project built for [LNMHacks 5.0](https://lnmhacks.devfolio.co/overview). Original hackathon repo: [ak7270090/huddle](https://github.com/ak7270090/huddle)

## Award

![LNMHacks 5.0 — Best Use of Huddle01 SDK](assets/certificate.png)

**Winner — Best Use of Huddle01 SDK** at LNMHacks 5.0

## Screenshots

### Home — Create or Join
![Home](assets/home.png)

### Meeting Room — Video + Live Transcript
![Room](assets/room.png)

### Post-Meeting Report
![Report](assets/report.png)

### Grammar Analysis
![Grammar](assets/report_grammar.png)

## Flow

```
Home → Enter name → Create Meeting (get Meet ID) or Join with Meet ID
  ↓
Meeting Room — video grid (LiveKit) + live transcript sidebar
  ↓
End Meeting → Report page
  ↓
Post-Meeting Report — summary + full transcript + grammar per participant
```

## Stack

- **Frontend** — React, Vite, @livekit/components-react
- **Backend** — FastAPI, SQLAlchemy, SQLite (aiosqlite)
- **SFU** — LiveKit Cloud
- **Transcription** — OpenAI Whisper via LiveKit Agent
- **Analysis** — GPT-4o-mini (meeting summary + grammar)

## Architecture

```
Browser ──WebRTC──► LiveKit SFU Cloud
                         │
                    LiveKit Agent (Python)
                         ├── subscribes to each participant's audio track
                         ├── streams to Whisper → writes transcript to SQLite
                         └── on meeting end → GPT-4o-mini → summary + grammar
                         │
                    FastAPI Backend
                         ├── POST /meeting/create  → meet_id
                         ├── POST /meeting/join    → LiveKit JWT token
                         ├── GET  /meeting/:id/transcript
                         └── GET  /meeting/:id/report
```

## Setup

### Backend

```bash
cd backend
cp .env.example .env
# fill in LiveKit and OpenAI credentials

# requires Python 3.11+
python3.11 -m pip install -r requirements.txt
python3.11 -m uvicorn main:app --reload --port 8000
```

### Agent (in a separate terminal)

```bash
cd backend
python3.11 agent.py start
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`

## API

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/meeting/create` | Create meeting, returns `meet_id` |
| POST | `/meeting/join` | Join meeting, returns LiveKit token |
| GET | `/meeting/:id/transcript` | Live transcript (polls every 3s) |
| GET | `/meeting/:id/report` | Full report — summary + transcript + grammar |


## Project Structure

```
video-meet/
├── backend/
│   ├── main.py          # FastAPI routes
│   ├── agent.py         # LiveKit agent — transcription + GPT analysis
│   ├── database.py      # SQLite schema (meetings, transcripts, grammar_reports)
│   ├── config.py        # pydantic settings
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── pages/
│       │   ├── Home.jsx    # create / join
│       │   ├── Room.jsx    # video room + live transcript
│       │   └── Report.jsx  # post-meeting report
│       └── App.jsx
└── assets/              # screenshots
```
