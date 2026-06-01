import { useEffect, useState, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  LiveKitRoom,
  GridLayout,
  ParticipantTile,
  RoomAudioRenderer,
  ControlBar,
  useTracks,
  useParticipants,
} from '@livekit/components-react'
import { Track, ParticipantKind } from 'livekit-client'
import '@livekit/components-styles'

const API = 'http://localhost:8000'

function TranscriptSidebar({ meetId }) {
  const [lines, setLines] = useState([])
  const bottomRef = useRef(null)

  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const res  = await fetch(`${API}/meeting/${meetId}/transcript`)
        const data = await res.json()
        setLines(data)
      } catch {}
    }, 3000)
    return () => clearInterval(interval)
  }, [meetId])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [lines])

  return (
    <div style={styles.sidebar}>
      <p style={styles.sidebarTitle}>Live Transcript</p>
      <div style={styles.transcriptBox}>
        {lines.length === 0
          ? <p style={styles.empty}>Transcript will appear here as people speak...</p>
          : lines.map((l, i) => (
            <div key={i} style={styles.line}>
              <span style={styles.speaker}>{l.speaker}</span>
              <span style={styles.ts}>{l.timestamp}</span>
              <p style={styles.lineText}>{l.text}</p>
            </div>
          ))}
        <div ref={bottomRef} />
      </div>
    </div>
  )
}

function VideoGrid() {
  const tracks = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: true },
      { source: Track.Source.ScreenShare, withPlaceholder: false },
    ],
    { onlySubscribed: false }
  ).filter(t => t.participant.kind !== ParticipantKind.AGENT)

  return (
    <GridLayout tracks={tracks} style={{ height: '100%', padding: 8 }}>
      <ParticipantTile />
    </GridLayout>
  )
}

export default function Room() {
  const { meetId } = useParams()
  const navigate   = useNavigate()
  const [token, setToken] = useState(null)
  const [lkUrl, setLkUrl] = useState(null)
  const [error, setError] = useState('')
  const name = sessionStorage.getItem(`name_${meetId}`) || 'Guest'

  useEffect(() => {
    async function joinRoom() {
      try {
        const res = await fetch(`${API}/meeting/join`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ meet_id: meetId, name }),
        })
        if (!res.ok) {
          const d = await res.json()
          return setError(d.detail || 'Failed to join')
        }
        const data = await res.json()
        setToken(data.token)
        setLkUrl(data.livekit_url)
      } catch {
        setError('Could not connect to server')
      }
    }
    joinRoom()
  }, [meetId, name])

  if (error) return (
    <div style={styles.center}>
      <p style={{ color: '#f85149' }}>{error}</p>
      <button onClick={() => navigate('/')} style={{ marginTop: 16, background: '#238636', color: '#fff' }}>
        Back to Home
      </button>
    </div>
  )

  if (!token) return <div style={styles.center}><p>Connecting...</p></div>

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <span style={styles.logo}>Video Meet</span>
        <span style={styles.meetIdBadge}>Meet ID: <b>{meetId}</b></span>
        <button onClick={() => navigate(`/report/${meetId}`)} style={styles.endBtn}>
          End Meeting
        </button>
      </div>

      <div style={styles.body}>
        <div style={styles.videoArea}>
          <LiveKitRoom
            serverUrl={lkUrl}
            token={token}
            connect={true}
            video={true}
            audio={true}
            style={{ height: '100%', display: 'flex', flexDirection: 'column' }}
          >
            <div style={{ flex: 1, overflow: 'hidden' }}>
              <VideoGrid />
            </div>
            <RoomAudioRenderer />
            <ControlBar style={{ flexShrink: 0 }} />
          </LiveKitRoom>
        </div>
        <TranscriptSidebar meetId={meetId} />
      </div>
    </div>
  )
}

const styles = {
  page:         { display: 'flex', flexDirection: 'column', height: '100vh', background: '#0f1117' },
  header:       { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 24px', borderBottom: '1px solid #21262d', background: '#161b22', flexShrink: 0 },
  logo:         { fontWeight: 700, fontSize: 18, color: '#f0f6fc' },
  meetIdBadge:  { fontSize: 13, color: '#8b949e', letterSpacing: 2 },
  body:         { display: 'flex', flex: 1, overflow: 'hidden' },
  videoArea:    { flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', minHeight: 0 },
  sidebar:      { width: 300, borderLeft: '1px solid #21262d', display: 'flex', flexDirection: 'column', background: '#161b22', flexShrink: 0 },
  sidebarTitle: { padding: '16px 16px 8px', fontWeight: 600, fontSize: 13, color: '#8b949e', textTransform: 'uppercase', letterSpacing: 1, borderBottom: '1px solid #21262d' },
  transcriptBox:{ flex: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 12 },
  empty:        { color: '#484f58', fontSize: 13, textAlign: 'center', marginTop: 40 },
  line:         { background: '#0f1117', borderRadius: 8, padding: 10 },
  speaker:      { fontWeight: 600, fontSize: 12, color: '#58a6ff' },
  ts:           { fontSize: 11, color: '#484f58', marginLeft: 8 },
  lineText:     { fontSize: 13, color: '#cdd9e5', marginTop: 4, lineHeight: 1.5 },
  endBtn:       { background: '#da3633', color: '#fff', padding: '8px 16px', fontSize: 13, border: 'none', borderRadius: 8, cursor: 'pointer' },
  center:       { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh' },
}
