import { useMemo, useState } from 'react'
import './App.css'

type Subject = 'DSA' | 'System Design' | 'AI Engineering'
type Log = { id: number; name: string; subject: Subject; text: string; day: string; own?: boolean }
type Page = 'Home' | 'Timeline' | 'Leaderboard' | 'My progress' | 'Group'

const subjects: Subject[] = ['DSA', 'System Design', 'AI Engineering']
const initialLogs: Log[] = [
  { id: 1, name: 'Maya Chen', subject: 'AI Engineering', text: 'Built a small RAG pipeline and compared chunk sizes.', day: 'Today' },
  { id: 2, name: 'You', subject: 'DSA', text: 'Practised binary search and solved two problems.', day: 'Today', own: true },
  { id: 3, name: 'Arjun Patel', subject: 'System Design', text: 'Read about load balancers and consistent hashing.', day: 'Today' },
  { id: 4, name: 'You', subject: 'AI Engineering', text: 'Learned how embeddings are used in RAG.', day: 'Yesterday', own: true },
  { id: 5, name: 'Maya Chen', subject: 'DSA', text: 'Revised trees and worked through a traversal problem.', day: 'Yesterday' },
]

const icons: Record<Page, string> = { Home: '⌂', Timeline: '◷', Leaderboard: '♧', 'My progress': '↗', Group: '♙' }

function App() {
  const [page, setPage] = useState<Page>('Home')
  const [logs, setLogs] = useState(initialLogs)
  const [subject, setSubject] = useState<Subject>('DSA')
  const [text, setText] = useState('')
  const [filter, setFilter] = useState('All subjects')
  const [period, setPeriod] = useState<'This week' | 'This month'>('This week')
  const [notice, setNotice] = useState('')
  const [editing, setEditing] = useState<number | null>(null)
  const [showProfile, setShowProfile] = useState(false)

  const todayLogs = logs.filter((log) => log.day === 'Today')
  const filteredLogs = useMemo(() => logs.filter((log) => filter === 'All subjects' || log.subject === filter), [logs, filter])
  const saveLog = () => {
    const clean = text.trim().replace(/\s+/g, ' ')
    if (!clean) { setNotice('Add a short update before saving.'); return }
    if (editing !== null) {
      setLogs((current) => current.map((log) => log.id === editing ? { ...log, subject, text: clean } : log))
      setNotice('Your learning log was updated.')
    } else {
      const existing = logs.find((log) => log.own && log.day === 'Today' && log.subject === subject)
      if (existing) setLogs((current) => current.map((log) => log.id === existing.id ? { ...log, text: clean } : log))
      else setLogs((current) => [{ id: Date.now(), name: 'You', subject, text: clean, day: 'Today', own: true }, ...current])
      setNotice(existing ? 'Your log for this subject was updated.' : 'Learning log saved for today.')
    }
    setText(''); setEditing(null)
  }
  const editLog = (log: Log) => { setEditing(log.id); setSubject(log.subject); setText(log.text); setPage('Home'); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const deleteLog = (id: number) => { setLogs((current) => current.filter((log) => log.id !== id)); setNotice('Log deleted.') }

  return <div className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#home" onClick={(e) => { e.preventDefault(); setPage('Home') }}><span className="brand-mark"><span>g</span></span><span>group<span className="brand-light">study</span></span></a>
      <div className="workspace-label">YOUR WORKSPACE</div>
      <button className="group-switch"><span className="group-avatar">S</span><span className="switch-copy"><b>Study crew</b><small>Free plan</small></span><span className="chevron">⌄</span></button>
      <div className="nav-label">MENU</div>
      <nav>{(['Home', 'Timeline', 'Leaderboard', 'My progress', 'Group'] as Page[]).map((item) => <button key={item} className={`nav-item ${page === item ? 'active' : ''}`} onClick={() => setPage(item)}><span className="nav-icon">{icons[item]}</span>{item}{item === 'Home' && <span className="nav-dot" />}</button>)}</nav>
      <div className="sidebar-bottom"><div className="streak-card"><div className="streak-top"><span className="flame">♨</span><span>YOUR STREAK</span></div><div className="streak-number">7 <small>days</small></div><div className="streak-caption">You’re building a great habit.</div><div className="streak-days">{'MTWTFSS'.split('').map((d, i) => <span key={i} className={i < 5 ? 'checked' : ''}>{i < 5 ? '✓' : d}</span>)}</div></div><button className="sidebar-user" onClick={() => setShowProfile(!showProfile)}><div className="avatar user-avatar">R</div><span><b>Riya Sharma</b><small>My account</small></span><span className="more">···</span></button>{showProfile && <div className="profile-pop">Signed in as <b>riya@example.com</b><button onClick={() => { setNotice('Sign out is available after connecting Supabase.'); setShowProfile(false) }}>Sign out</button></div>}</div>
    </aside>
    <main className="main-content">
      <header className="topbar"><div className="breadcrumb">Study crew <span>/</span> <b>{page}</b></div><div className="top-actions"><button className="icon-button" aria-label="Notifications" onClick={() => setNotice('You’re all caught up!')}>♧<i /></button><div className="avatar top-avatar">R</div></div></header>
      <div className="content-wrap">
        {page === 'Home' ? <>
          <div className="welcome-row"><div><div className="eyebrow">MONDAY, JANUARY 5, 2026 <span className="sun">✳</span></div><h1>Good morning, Riya <span className="wave">✦</span></h1><p className="subtitle">A little progress each day adds up. What did you learn today?</p></div><button className="outline-button" onClick={() => setPage('Timeline')}><span>◷</span> View timeline <span className="arrow">↗</span></button></div>
          {notice && <div className="notice"><span>✓</span>{notice}<button onClick={() => setNotice('')}>×</button></div>}
          <section className="log-card"><div className="card-heading"><div className="heading-icon">✎</div><div><h2>Log your learning</h2><p>Keep the momentum going — it only takes a moment.</p></div><span className="today-pill"><i /> TODAY</span></div><div className="form-row"><label className="subject-field"><span>SUBJECT</span><select value={subject} onChange={(e) => setSubject(e.target.value as Subject)}>{subjects.map((s) => <option key={s}>{s}</option>)}</select></label><label className="update-field"><span>YOUR LEARNING UPDATE</span><input value={text} maxLength={200} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') saveLog() }} placeholder="What did you study today?" /></label><button className="save-button" onClick={saveLog}>{editing !== null ? 'Update log' : 'Save log'} <span>↗</span></button></div><div className="form-foot"><span>One small step counts. You’ve got this!</span><span>{text.length}/200</span></div></section>
          <section className="stats-grid"><div className="stat-card"><div className="stat-label">STUDYING TODAY <span className="stat-icon green">♙</span></div><div className="stat-number">{new Set(todayLogs.map((l) => l.name)).size}<span className="stat-tail"> / 8 members</span></div><div className="stat-note"><span className="tiny-avatars"><i>R</i><i>M</i><i>A</i></span><span>Keep the crew going!</span></div></div><div className="stat-card"><div className="stat-label">LOGS TODAY <span className="stat-icon purple">▤</span></div><div className="stat-number">{todayLogs.length}<span className="stat-tail"> logs shared</span></div><div className="stat-note"><span className="positive">↗ 2</span><span>more than yesterday</span></div></div><div className="stat-card"><div className="stat-label">YOUR STREAK <span className="stat-icon orange">♨</span></div><div className="stat-number">7<span className="stat-tail"> days</span></div><div className="stat-note"><span className="streak-mini">✦</span><span>Personal best is 12 days</span></div></div></section>
          <section className="feed-section"><div className="section-head"><div><h2>Today in your circle <span className="count-pill">{todayLogs.length}</span></h2><p>See what your crew is learning today.</p></div><select className="filter-select" value={filter} onChange={(e) => setFilter(e.target.value)}><option>All subjects</option>{subjects.map((s) => <option key={s}>{s}</option>)}</select></div><div className="feed-list">{filteredLogs.filter((l) => l.day === 'Today').length ? filteredLogs.filter((l) => l.day === 'Today').map((log) => <LogRow key={log.id} log={log} onEdit={editLog} onDelete={deleteLog} />) : <div className="empty-state">No logs for this subject yet today. Start the conversation!</div>}</div><button className="feed-more" onClick={() => setPage('Timeline')}>See all activity <span>→</span></button></section>
          <section className="lower-grid"><div className="mini-panel"><div className="panel-title"><h2>Subject snapshot</h2><button onClick={() => setPage('Timeline')}>This week⌄</button></div><div className="subject-bars">{subjects.map((s, i) => <div className="bar-row" key={s}><span className={`subject-dot s${i}`} /> <span>{s}</span><div className="bar-track"><i className={`bar-fill b${i}`} style={{ width: `${[68, 42, 54][i]}%` }} /></div><b>{[12, 8, 10][i]}</b></div>)}</div></div><div className="mini-panel consistency"><div className="panel-title"><h2>Keep it up!</h2><span className="sparkle">✳</span></div><p>You’ve shown up <b>5 days</b> this week. That’s something to be proud of.</p><div className="consistency-footer"><span>WEEKLY CONSISTENCY</span><b>71%</b></div><div className="progress-track"><i /></div></div></section>
        </> : <OtherPage page={page} logs={filteredLogs} filter={filter} setFilter={setFilter} period={period} setPeriod={setPeriod} onEdit={editLog} onDelete={deleteLog} />}
      </div>
      <footer className="footer"><span>Made for curious minds <b>✳</b></span><span>GroupStudy <i>·</i> Keep showing up.</span></footer>
    </main>
  </div>
}

function LogRow({ log, onEdit, onDelete }: { log: Log; onEdit: (log: Log) => void; onDelete: (id: number) => void }) {
  const [menu, setMenu] = useState(false)
  const initials = log.name.split(' ').map((n) => n[0]).join('').slice(0, 2)
  return <div className="feed-row"><div className={`avatar feed-avatar av-${log.id % 4}`}>{initials}</div><div className="feed-copy"><div className="feed-meta"><b>{log.name}</b><span>·</span><span className={`subject-tag tag-${log.subject === 'DSA' ? 'blue' : log.subject === 'System Design' ? 'lavender' : 'mint'}`}>{log.subject}</span><span className="feed-time">{log.day === 'Today' ? 'Today, 9:42 AM' : log.day}</span></div><p>{log.text}</p></div>{log.own && <div className="row-menu-wrap"><button className="row-menu" onClick={() => setMenu(!menu)}>···</button>{menu && <div className="row-menu-popup"><button onClick={() => { onEdit(log); setMenu(false) }}>Edit log</button><button onClick={() => { onDelete(log.id); setMenu(false) }}>Delete log</button></div>}</div>}</div>
}

function OtherPage({ page, logs, filter, setFilter, period, setPeriod, onEdit, onDelete }: { page: Page; logs: Log[]; filter: string; setFilter: (s: string) => void; period: 'This week' | 'This month'; setPeriod: (p: 'This week' | 'This month') => void; onEdit: (l: Log) => void; onDelete: (id: number) => void }) {
  if (page === 'Timeline') return <><div className="page-title"><div className="eyebrow">YOUR CIRCLE, IN MOTION</div><h1>Learning timeline</h1><p className="subtitle">Every small step, all in one place.</p></div><div className="timeline-tools"><select className="filter-select" value={filter} onChange={(e) => setFilter(e.target.value)}><option>All subjects</option>{subjects.map((s) => <option key={s}>{s}</option>)}</select><button className="outline-button">Date range⌄</button></div>{['Today', 'Yesterday'].map((day) => <section className="timeline-day" key={day}><h2>{day}<span>{day === 'Today' ? 'January 5, 2026' : 'January 4, 2026'}</span></h2><div className="feed-list">{logs.filter((l) => l.day === day).map((log) => <LogRow key={log.id} log={log} onEdit={onEdit} onDelete={onDelete} />)}</div></section>)}</>
  if (page === 'Leaderboard') return <><div className="page-title"><div className="eyebrow">A LITTLE FRIENDLY MOTIVATION</div><h1>Leaderboard</h1><p className="subtitle">Showing up is what counts. See how the crew is doing.</p></div><div className="period-tabs">{(['This week', 'This month'] as const).map((p) => <button key={p} className={period === p ? 'selected' : ''} onClick={() => setPeriod(p)}>{p}</button>)}</div><section className="leader-card"><div className="leader-header"><span>RANK</span><span>MEMBER</span><span>ACTIVE DAYS</span><span>TOTAL LOGS</span><span>STREAK</span></div>{[['1','Maya Chen','6','9','12'],['2','Riya Sharma','5','7','7'],['3','Arjun Patel','4','6','4'],['4','Sam Rivera','3','5','3'],['5','Nina Park','3','4','2']].map((m, i) => <div className={`leader-row ${i === 1 ? 'you-row' : ''}`} key={m[1]}><span className={`rank rank-${i}`}>{m[0].padStart(2, '0')}</span><span className="leader-person"><i className={`avatar av-${i}`}>{m[1].split(' ').map((x) => x[0]).join('')}</i><b>{m[1]}{i === 1 && <small>YOU</small>}</b></span><b>{m[2]} <small>days</small></b><span>{m[3]}</span><span>♨ {m[4]} days</span></div>)}</section><p className="rank-note">Ranked by active study days, then total logs. {period} · Study crew timezone.</p></>
  if (page === 'My progress') return <><div className="page-title"><div className="eyebrow">YOUR LEARNING, YOUR PACE</div><h1>My progress</h1><p className="subtitle">Look how far you’ve come, one day at a time.</p></div><div className="progress-cards"><div><span>TOTAL ACTIVE DAYS</span><b>38</b><small>days learning</small></div><div><span>CURRENT STREAK</span><b>7 <small>days</small></b><small>Personal best: 12</small></div><div><span>LOGS SHARED</span><b>54</b><small>across all subjects</small></div></div><section className="mini-panel progress-subject"><div className="panel-title"><h2>Your subject mix</h2><button>This month⌄</button></div>{subjects.map((s, i) => <div className="progress-subject-row" key={s}><span className={`subject-dot s${i}`} />{s}<div className="bar-track"><i className={`bar-fill b${i}`} style={{ width: `${[75, 48, 62][i]}%` }} /></div><b>{[22, 14, 18][i]} logs</b></div>)}</section><h2 className="recent-title">Recent learning</h2><div className="feed-list">{logs.filter((l) => l.own).map((log) => <LogRow key={log.id} log={log} onEdit={onEdit} onDelete={onDelete} />)}</div></>
  return <><div className="page-title"><div className="eyebrow">YOUR SHARED SPACE</div><h1>Study crew</h1><p className="subtitle">A good place to learn alongside each other.</p></div><section className="group-card"><div className="group-avatar large">S</div><div><h2>Study crew</h2><p>8 members · Created by Riya Sharma</p></div><button className="outline-button">Edit group</button></section><section className="members-panel"><div className="panel-title"><h2>Members <span className="count-pill">8</span></h2><button className="save-button" onClick={() => navigator.clipboard?.writeText('GROUP-2026')}>Invite members ↗</button></div>{['Riya Sharma','Maya Chen','Arjun Patel','Sam Rivera','Nina Park','Leo Martin','Ava Wilson','Noah Kim'].map((name, i) => <div className="member-row" key={name}><i className={`avatar av-${i % 4}`}>{name.split(' ').map((x) => x[0]).join('')}</i><b>{name}{i === 0 && <small>YOU</small>}</b><span>{i === 0 ? 'Admin' : 'Member'}</span></div>)}</section></>
}

export default App
