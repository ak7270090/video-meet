import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

const API = 'http://localhost:8000'

export default function Home() {
  const navigate = useNavigate()
  const [name, setName]     = useState('')
  const [meetId, setMeetId] = useState('')
  const [tab, setTab]       = useState('create')
  const [loading, setLoading] = useState(false)
  const [error, setError]   = useState('')

  async function handleCreate() {
    if (!name.trim()) return setError('Enter your name')
    setLoading(true); setError('')
    try {
      const res  = await fetch(`${API}/meeting/create`, { method: 'POST' })
      const data = await res.json()
      sessionStorage.setItem(`name_${data.meet_id}`, name.trim())
      navigate(`/room/${data.meet_id}`)
    } catch {
      setError('Failed to create meeting')
    } finally { setLoading(false) }
  }

  async function handleJoin() {
    if (!name.trim()) return setError('Enter your name')
    if (!meetId.trim()) return setError('Enter a Meet ID')
    setLoading(true); setError('')
    try {
      const res = await fetch(`${API}/meeting/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ meet_id: meetId.trim().toUpperCase(), name: name.trim() }),
      })
      if (!res.ok) {
        const d = await res.json()
        return setError(d.detail || 'Failed to join')
      }
      sessionStorage.setItem(`name_${meetId.trim().toUpperCase()}`, name.trim())
      navigate(`/room/${meetId.trim().toUpperCase()}`)
    } catch {
      setError('Failed to join meeting')
    } finally { setLoading(false) }
  }

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <h1 style={styles.title}>Video Meet</h1>
        <p style={styles.sub}>Real-time video meetings with live transcription</p>

        <input
          placeholder="Your name"
          value={name}
          onChange={e => setName(e.target.value)}
          style={{ marginBottom: 24 }}
        />

        <div style={styles.tabs}>
          <button
            onClick={() => setTab('create')}
            style={{ ...styles.tab, ...(tab === 'create' ? styles.tabActive : {}) }}
          >Create Meeting</button>
          <button
            onClick={() => setTab('join')}
            style={{ ...styles.tab, ...(tab === 'join' ? styles.tabActive : {}) }}
          >Join Meeting</button>
        </div>

        {tab === 'join' && (
          <input
            placeholder="Enter Meet ID (e.g. AB12CD)"
            value={meetId}
            onChange={e => setMeetId(e.target.value.toUpperCase())}
            style={{ marginBottom: 16, letterSpacing: 4, textTransform: 'uppercase' }}
          />
        )}

        {error && <p style={styles.error}>{error}</p>}

        <button
          onClick={tab === 'create' ? handleCreate : handleJoin}
          disabled={loading}
          style={styles.primaryBtn}
        >
          {loading ? 'Please wait...' : tab === 'create' ? 'Create & Join' : 'Join Meeting'}
        </button>
      </div>
    </div>
  )
}

const styles = {
  page:       { display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' },
  card:       { background: '#161b22', border: '1px solid #30363d', borderRadius: 16, padding: 40, width: 400, display: 'flex', flexDirection: 'column', gap: 0 },
  title:      { fontSize: 28, fontWeight: 700, color: '#f0f6fc', marginBottom: 8, textAlign: 'center' },
  sub:        { fontSize: 13, color: '#8b949e', textAlign: 'center', marginBottom: 32 },
  tabs:       { display: 'flex', gap: 8, marginBottom: 20 },
  tab:        { flex: 1, background: '#0f1117', color: '#8b949e', border: '1px solid #30363d' },
  tabActive:  { background: '#1f6feb22', color: '#58a6ff', border: '1px solid #58a6ff' },
  primaryBtn: { background: '#238636', color: '#fff', width: '100%', padding: '12px 0', fontSize: 15, marginTop: 8 },
  error:      { color: '#f85149', fontSize: 13, marginBottom: 8 },
}
