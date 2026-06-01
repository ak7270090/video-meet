# Video Meet

Secured 3rd place among 350+ participants and won a $100 award at the 72-hour LNMHacks 5.0 hackathon. Built a real-time video meet platform with live audio transcription and AI-based grammatical feedback to improve communication during meetings.

> Hackathon: [LNMHacks 5.0](https://lnmhacks.devfolio.co/overview) · Original repo: [ak7270090/huddle](https://github.com/ak7270090/huddle)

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
