import { useEffect, useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { isSupabaseConfigured, localDateInTimezone, supabase } from './lib/supabase'
import type { Log, Subject } from './lib/supabase'
import './App.css'

type Page = 'Home' | 'Timeline' | 'Leaderboard' | 'My progress' | 'Group'

const subjects: Subject[] = ['DSA', 'System Design', 'AI Engineering']
const icons: Record<Page, string> = { Home: '⌂', Timeline: '◷', Leaderboard: '♧', 'My progress': '↗', Group: '♙' }

function App() {
  const [page, setPage] = useState<Page>('Home')
  const [logs, setLogs] = useState<Log[]>([])
  const [subject, setSubject] = useState<Subject>('DSA')
  const [text, setText] = useState('')
  const [filter, setFilter] = useState('All subjects')
  const [period, setPeriod] = useState<'This week' | 'This month'>('This week')
  const [notice, setNotice] = useState('')
  const [editing, setEditing] = useState<string | number | null>(null)
  const [showProfile, setShowProfile] = useState(false)
  const [session, setSession] = useState<Session | null>(null)
  const [currentTime, setCurrentTime] = useState(() => new Date())
  const [authLoading, setAuthLoading] = useState(true)
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login')
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [authError, setAuthError] = useState('')
  const [groupName, setGroupName] = useState('Study crew')
  const [inviteCode, setInviteCode] = useState('')
  const [groups, setGroups] = useState<{ id: string; name: string; timezone: string; inviteCode: string; role: string }[]>([])
  const [groupMembers, setGroupMembers] = useState<{ id: string; name: string; role: string }[]>([])
  const [canCreateGroup, setCanCreateGroup] = useState(false)
  const [activeGroupId, setActiveGroupId] = useState('')
  const [groupLoading, setGroupLoading] = useState(false)
  const [dbLoading, setDbLoading] = useState(false)
  const user = session?.user ?? null
  const activeGroup = groups.find((group) => group.id === activeGroupId) ?? groups[0]
  const ownStudyDates = logs.filter((log) => log.own).map((log) => log.studyDate)
  const weekActivity = getWeekActivity(ownStudyDates, activeGroup?.timezone || 'Asia/Kolkata')
  const profileName = user?.user_metadata?.display_name || user?.email?.split('@')[0] || 'Learner'
  const dateHeading = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: activeGroup?.timezone || undefined }).format(currentTime).toUpperCase()
  const greeting = currentTime.getHours() < 12 ? 'Good morning' : currentTime.getHours() < 18 ? 'Good afternoon' : 'Good evening'

  useEffect(() => {
    const timer = window.setInterval(() => setCurrentTime(new Date()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!supabase) { setAuthLoading(false); return }
    void supabase.auth.getSession().then(({ data, error }) => {
      if (error) setAuthError(error.message)
      setSession(data.session)
      setAuthLoading(false)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
  if (!user || !supabase) { setGroups([]); setActiveGroupId(''); setLogs([]); setCanCreateGroup(false); return }
    void loadGroups(user)
  }, [user?.id])

  useEffect(() => {
    if (!activeGroup || !user || !supabase) return
    void loadGroupData(activeGroup.id, user)
  }, [activeGroupId, user?.id])

  async function loadGroups(currentUser: User) {
    if (!supabase) return
    setGroupLoading(true)
    const fallbackName = currentUser.user_metadata?.display_name || currentUser.email?.split('@')[0] || 'Learner'
    const profile = await supabase.from('profiles').upsert({ id: currentUser.id, display_name: fallbackName }, { onConflict: 'id', ignoreDuplicates: true })
    if (profile.error) setNotice(`Profile: ${profile.error.message}`)
    const [result, permission] = await Promise.all([
      supabase.from('group_members').select('group_id, role, study_groups(id, name, timezone, invite_code)').eq('user_id', currentUser.id),
      supabase.rpc('can_create_group'),
    ])
    setGroupLoading(false)
    setCanCreateGroup(permission.data === true)
    if (result.error) { setNotice(`Could not load groups: ${result.error.message}`); return }
    const nextGroups = (result.data ?? []).flatMap((row) => {
      const group = row.study_groups as unknown as { id: string; name: string; timezone: string; invite_code: string } | null
      return group ? [{ id: group.id, name: group.name, timezone: group.timezone, inviteCode: group.invite_code, role: row.role as string }] : []
    })
    setGroups(nextGroups)
    setActiveGroupId((current) => nextGroups.some((group) => group.id === current) ? current : nextGroups[0]?.id ?? '')
  }

  async function loadGroupData(groupId: string, currentUser: User) {
    if (!supabase) return
    setDbLoading(true)
    const [result, memberResult] = await Promise.all([
      supabase.from('study_logs').select('id, user_id, subject_id, study_date, update_text, created_at, profiles(display_name), subjects(name)').eq('group_id', groupId).order('study_date', { ascending: false }).order('created_at', { ascending: false }).limit(1000),
      supabase.from('group_members').select('user_id, role, profiles(display_name)').eq('group_id', groupId),
    ])
    setDbLoading(false)
    if (result.error) { setNotice(`Could not load study logs: ${result.error.message}`); return }
    if (memberResult.error) setNotice(`Could not load member list: ${memberResult.error.message}`)
    setGroupMembers((memberResult.data ?? []).flatMap((row) => {
      const profile = row.profiles as unknown as { display_name: string } | null
      return profile ? [{ id: row.user_id as string, name: profile.display_name, role: row.role as string }] : []
    }))
    const timezone = groups.find((group) => group.id === groupId)?.timezone || 'Asia/Kolkata'
    const today = localDateInTimezone(new Date(), timezone)
    const yesterdayDate = new Date(`${today}T12:00:00`)
    yesterdayDate.setDate(yesterdayDate.getDate() - 1)
    const yesterday = localDateInTimezone(yesterdayDate, timezone)
    setLogs((result.data ?? []).flatMap((row) => {
      const profile = row.profiles as unknown as { display_name: string } | null
      const subjectRow = row.subjects as unknown as { name: string } | null
      if (!profile?.display_name || !subjectRow?.name || !subjects.includes(subjectRow.name as Subject)) return []
      const studyDate = row.study_date
      const displayDay = studyDate === today ? 'Today' : studyDate === yesterday ? 'Yesterday' : new Date(`${studyDate}T12:00:00`).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
      return [{ id: row.id as string, userId: row.user_id as string, name: profile.display_name, subject: subjectRow.name as Subject, text: row.update_text as string, day: displayDay, own: row.user_id === currentUser.id, studyDate, createdAt: row.created_at as string }]
    }))
  }

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    setAuthError('')
    const result = authMode === 'signup'
      ? await supabase.auth.signUp({ email: authEmail.trim(), password: authPassword, options: { data: { display_name: displayName.trim() } } })
      : await supabase.auth.signInWithPassword({ email: authEmail.trim(), password: authPassword })
    if (result.error) { setAuthError(result.error.message); return }
    if (authMode === 'signup' && !result.data.session) {
      setAuthMode('login')
      setAuthPassword('')
      setAuthError('Account created, but this Supabase project still requires email confirmation. Turn off Confirm email in Supabase Auth settings to let new users enter immediately.')
    }
  }

  async function createGroup(name = groupName) {
    if (!supabase) return
    if (!canCreateGroup) { setNotice('Your account is not allowed to create groups.'); return }
    setGroupLoading(true)
    const result = await supabase.rpc('create_group', { group_name: name.trim(), group_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata' })
    setGroupLoading(false)
    if (result.error) { setNotice(`Could not create group: ${result.error.message}`); return }
    await loadGroups(user!)
    setActiveGroupId(result.data as string)
  }

  async function joinGroup() {
    if (!supabase) return
    setGroupLoading(true)
    const result = await supabase.rpc('join_group', { code: inviteCode.trim() })
    setGroupLoading(false)
    if (result.error) { setNotice(`Could not join group: ${result.error.message}`); return }
    setInviteCode('')
    await loadGroups(user!)
    setActiveGroupId(result.data as string)
  }

  const todayLogs = logs.filter((log) => log.day === 'Today')
  const filteredLogs = useMemo(() => logs.filter((log) => filter === 'All subjects' || log.subject === filter), [logs, filter])
  const saveLog = async () => {
    const clean = text.trim().replace(/\s+/g, ' ')
    if (!clean) { setNotice('Add a short update before saving.'); return }
    if (!supabase || !user || !activeGroup) { setNotice('Choose or create a group before saving a log.'); return }
    if (clean.length > 500) { setNotice('Keep the update to 500 characters or fewer.'); return }
    const subjectIdResult = await supabase.from('subjects').select('id').eq('name', subject).single()
    if (subjectIdResult.error) { setNotice(`Could not find this subject: ${subjectIdResult.error.message}`); return }
    if (editing !== null) {
      const result = await supabase.from('study_logs').update({ update_text: clean }).eq('id', editing).eq('user_id', user.id)
      if (result.error) { setNotice(`Could not update log: ${result.error.message}`); return }
      setNotice('Your learning log was updated.')
    } else {
      const existing = logs.find((log) => log.own && log.day === 'Today' && log.subject === subject)
      const result = existing
        ? await supabase.from('study_logs').update({ update_text: clean }).eq('id', existing.id).eq('user_id', user.id)
        : await supabase.from('study_logs').insert({ group_id: activeGroup.id, user_id: user.id, subject_id: subjectIdResult.data.id, update_text: clean })
      if (result.error) { setNotice(`Could not save log: ${result.error.message}`); return }
      setNotice(existing ? 'Your log for this subject was updated.' : 'Learning log saved for today.')
    }
    setText(''); setEditing(null)
    await loadGroupData(activeGroup.id, user)
  }
  const editLog = (log: Log) => { setEditing(log.id); setSubject(log.subject); setText(log.text); setPage('Home'); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const deleteLog = async (id: string | number) => {
    if (!supabase || !user || !activeGroup) return
    const result = await supabase.from('study_logs').delete().eq('id', id).eq('user_id', user.id)
    if (result.error) { setNotice(`Could not delete log: ${result.error.message}`); return }
    setLogs((current) => current.filter((log) => log.id !== id)); setNotice('Log deleted.')
  }

  if (!isSupabaseConfigured || !supabase) return <AuthGate configured={false} />
  if (authLoading) return <div className="auth-page"><div className="auth-card auth-loading">Loading your GroupStudy account…</div></div>
  if (!session) return <AuthGate configured onSubmit={submitAuth} mode={authMode} setMode={(mode) => { setAuthMode(mode); setAuthError('') }} email={authEmail} setEmail={setAuthEmail} password={authPassword} setPassword={setAuthPassword} name={displayName} setName={setDisplayName} error={authError} />
  if (groupLoading && groups.length === 0) return <div className="auth-page"><div className="auth-card auth-loading">Loading your groups…</div></div>
  if (!activeGroup) return <GroupGate groupName={groupName} setGroupName={setGroupName} inviteCode={inviteCode} setInviteCode={setInviteCode} createGroup={createGroup} canCreateGroup={canCreateGroup} joinGroup={joinGroup} loading={groupLoading} notice={notice} />
  if (!user || !supabase) return null

  return <div className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#home" onClick={(e) => { e.preventDefault(); setPage('Home') }}><span className="brand-mark"><span>g</span></span><span>group<span className="brand-light">study</span></span></a>
      <div className="workspace-label">YOUR WORKSPACE</div>
      <label className="group-switch"><span className="group-avatar">{activeGroup.name.charAt(0).toUpperCase()}</span><span className="switch-copy"><b>{activeGroup.name}</b><small>{activeGroup.role === 'admin' ? 'Admin' : 'Member'}</small></span>{groups.length > 1 ? <select aria-label="Choose group" value={activeGroup.id} onChange={(event) => setActiveGroupId(event.target.value)}>{groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}</select> : <span className="chevron">⌄</span>}</label>
      <div className="nav-label">MENU</div>
      <nav>{(['Home', 'Timeline', 'Leaderboard', 'My progress', 'Group'] as Page[]).map((item) => <button key={item} className={`nav-item ${page === item ? 'active' : ''}`} onClick={() => setPage(item)}><span className="nav-icon">{icons[item]}</span>{item}{item === 'Home' && <span className="nav-dot" />}</button>)}</nav>
      <div className="sidebar-bottom"><div className="streak-card"><div className="streak-top"><span className="flame">♨</span><span>YOUR STREAK</span></div><div className="streak-number">{calculateCurrentStreak(ownStudyDates, activeGroup.timezone)} <small>days</small></div><div className="streak-caption">{weekActivity.filter((day) => day.active).length} active days this week.</div><div className="streak-days">{weekActivity.map((day) => <span key={day.date} className={day.active ? 'checked' : ''} title={day.date}>{day.active ? '✓' : day.label}</span>)}</div></div><button className="sidebar-user" onClick={() => setShowProfile(!showProfile)}><div className="avatar user-avatar">{(user.user_metadata?.display_name || user.email || 'U').slice(0, 1).toUpperCase()}</div><span><b>{user.user_metadata?.display_name || user.email?.split('@')[0]}</b><small>My account</small></span><span className="more">···</span></button>{showProfile && <div className="profile-pop">Signed in as <b>{user.email}</b><button onClick={async () => { await supabase?.auth.signOut(); setShowProfile(false) }}>Sign out</button></div>}</div>
    </aside>
    <main className="main-content">
      <header className="topbar"><div className="breadcrumb">{activeGroup.name} <span>/</span> <b>{page}</b></div><div className="top-actions"><button className="icon-button" aria-label="Notifications" onClick={() => setNotice('You’re all caught up!')}>♧<i /></button><div className="avatar top-avatar">{(user.user_metadata?.display_name || user.email || 'U').slice(0, 1).toUpperCase()}</div></div></header>
      <div className="content-wrap">
        {page === 'Home' ? <>
          <div className="welcome-row"><div><div className="eyebrow">{dateHeading} <span className="sun">✳</span></div><h1>{greeting}, {profileName} <span className="wave">✦</span></h1><p className="subtitle">A little progress each day adds up. What did you learn today?</p></div><button className="outline-button" onClick={() => setPage('Timeline')}><span>◷</span> View timeline <span className="arrow">↗</span></button></div>
          {notice && <div className="notice"><span>✓</span>{notice}<button onClick={() => setNotice('')}>×</button></div>}
          <section className="log-card"><div className="card-heading"><div className="heading-icon">✎</div><div><h2>Log your learning</h2><p>Keep the momentum going — it only takes a moment.</p></div><span className="today-pill"><i /> TODAY</span></div><div className="form-row"><label className="subject-field"><span>SUBJECT</span><select disabled={editing !== null} value={subject} onChange={(e) => setSubject(e.target.value as Subject)}>{subjects.map((s) => <option key={s}>{s}</option>)}</select></label><label className="update-field"><span>YOUR LEARNING UPDATE</span><textarea rows={3} value={text} maxLength={500} onChange={(e) => setText(e.target.value)} placeholder="What did you study today?" /></label><button className="save-button" onClick={() => void saveLog()} disabled={dbLoading}>{dbLoading ? 'Saving…' : editing !== null ? 'Update log' : 'Save log'} <span>↗</span></button></div><div className="form-foot"><span>{editing !== null ? 'Editing your saved update.' : 'One small step counts. You’ve got this!'}</span><span>{text.length}/500</span></div></section>
          <section className="stats-grid"><div className="stat-card"><div className="stat-label">STUDYING TODAY <span className="stat-icon green">♙</span></div><div className="stat-number">{new Set(todayLogs.map((l) => l.userId)).size}<span className="stat-tail"> / {groupMembers.length} members</span></div><div className="stat-note"><span>Group participation today</span></div></div><div className="stat-card"><div className="stat-label">LOGS TODAY <span className="stat-icon purple">▤</span></div><div className="stat-number">{todayLogs.length}<span className="stat-tail"> logs shared</span></div><div className="stat-note"><span>Across {new Set(todayLogs.map((log) => log.subject)).size} subjects</span></div></div><div className="stat-card"><div className="stat-label">YOUR STREAK <span className="stat-icon orange">♨</span></div><div className="stat-number">{calculateCurrentStreak(logs.filter((log) => log.own).map((log) => log.studyDate), activeGroup.timezone)}<span className="stat-tail"> days</span></div><div className="stat-note"><span>Based on distinct active days</span></div></div></section>
          <section className="feed-section"><div className="section-head"><div><h2>Today in your circle <span className="count-pill">{todayLogs.length}</span></h2><p>See what your crew is learning today.</p></div><select className="filter-select" value={filter} onChange={(e) => setFilter(e.target.value)}><option>All subjects</option>{subjects.map((s) => <option key={s}>{s}</option>)}</select></div><div className="feed-list">{dbLoading ? <div className="empty-state">Loading group activity…</div> : filteredLogs.filter((l) => l.day === 'Today').length ? filteredLogs.filter((l) => l.day === 'Today').map((log) => <LogRow key={log.id} log={log} onEdit={editLog} onDelete={deleteLog} />) : <div className="empty-state">No logs for this subject yet today. Start the conversation!</div>}</div><button className="feed-more" onClick={() => setPage('Timeline')}>See all activity <span>→</span></button></section>
          <section className="lower-grid"><div className="mini-panel"><div className="panel-title"><h2>Subject snapshot</h2><button onClick={() => setPage('Timeline')}>This week⌄</button></div><div className="subject-bars">{subjects.map((s, i) => { const count = logs.filter((log) => log.subject === s).length; const max = Math.max(1, ...subjects.map((subjectName) => logs.filter((log) => log.subject === subjectName).length)); return <div className="bar-row" key={s}><span className={`subject-dot s${i}`} /> <span>{s}</span><div className="bar-track"><i className={`bar-fill b${i}`} style={{ width: `${count / max * 100}%` }} /></div><b>{count}</b></div> })}</div></div><div className="mini-panel consistency"><div className="panel-title"><h2>Keep it up!</h2><span className="sparkle">✳</span></div><p>You’ve logged <b>{new Set(logs.filter((log) => log.own).map((log) => log.studyDate)).size} active days</b> in the available history.</p><div className="consistency-footer"><span>YOUR CURRENT STREAK</span><b>{calculateCurrentStreak(logs.filter((log) => log.own).map((log) => log.studyDate), activeGroup.timezone)} days</b></div><div className="progress-track"><i style={{ width: `${Math.min(100, calculateCurrentStreak(logs.filter((log) => log.own).map((log) => log.studyDate), activeGroup.timezone) / 7 * 100)}%` }} /></div></div></section>
        </> : <OtherPage page={page} logs={filteredLogs} filter={filter} setFilter={setFilter} period={period} setPeriod={setPeriod} onEdit={editLog} onDelete={deleteLog} groupMembers={groupMembers} groupName={activeGroup.name} inviteCode={activeGroup.inviteCode} timezone={activeGroup.timezone} canCreateGroup={canCreateGroup} createGroup={createGroup} groupLoading={groupLoading} />}
      </div>
      <footer className="footer"><span>Made for curious minds <b>✳</b></span><span>GroupStudy <i>·</i> Keep showing up.</span></footer>
    </main>
  </div>
}

function AuthGate({ configured, onSubmit, mode, setMode, email, setEmail, password, setPassword, name, setName, error }: { configured: boolean; onSubmit?: (event: FormEvent<HTMLFormElement>) => void; mode?: 'login' | 'signup'; setMode?: (mode: 'login' | 'signup') => void; email?: string; setEmail?: (value: string) => void; password?: string; setPassword?: (value: string) => void; name?: string; setName?: (value: string) => void; error?: string }) {
  return <div className="auth-page"><div className="auth-brand"><span className="brand-mark"><span>g</span></span><span>group<span className="brand-light">study</span></span></div><section className="auth-card"><div className="eyebrow">YOUR CIRCLE OF LEARNING</div><h1>{configured ? mode === 'signup' ? 'Create your account' : 'Welcome back' : 'Connect Supabase first'}</h1><p>{configured ? mode === 'signup' ? 'Start keeping track of the things you learn.' : 'Log in to see what your study circle is learning.' : 'Add your Supabase project URL and publishable key to the Cloudflare Pages environment.'}</p>{configured ? <><div className="auth-tabs"><button type="button" className={mode === 'login' ? 'selected' : ''} onClick={() => { setMode?.('login') }}>Log in</button><button type="button" className={mode === 'signup' ? 'selected' : ''} onClick={() => { setMode?.('signup') }}>Sign up</button></div><form onSubmit={onSubmit}><label>Email address<input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail?.(event.target.value)} placeholder="you@example.com" /></label>{mode === 'signup' && <label>Display name<input autoComplete="name" required maxLength={80} value={name} onChange={(event) => setName?.(event.target.value)} placeholder="How should your group know you?" /></label>}<label>Password<input type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} minLength={8} required value={password} onChange={(event) => setPassword?.(event.target.value)} placeholder="At least 8 characters" /></label>{error && <div className="auth-error">{error}</div>}<button className="save-button auth-submit" type="submit">{mode === 'signup' ? 'Create account' : 'Log in'} <span>↗</span></button></form><div className="auth-privacy">Your account is managed securely by Supabase Auth.</div></> : <div className="auth-error">Cloudflare Pages → Settings → Environment variables. Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code>, then redeploy.</div>}</section><div className="auth-foot">GroupStudy <i>·</i> Keep showing up.</div></div>
}

function GroupGate({ groupName, setGroupName, inviteCode, setInviteCode, createGroup, canCreateGroup, joinGroup, loading, notice }: { groupName: string; setGroupName: (value: string) => void; inviteCode: string; setInviteCode: (value: string) => void; createGroup: (name?: string) => void; canCreateGroup: boolean; joinGroup: () => void; loading: boolean; notice: string }) {
  return <div className="auth-page"><div className="auth-brand"><span className="brand-mark"><span>g</span></span><span>group<span className="brand-light">study</span></span></div><section className="auth-card"><div className="eyebrow">ONE MORE STEP</div><h1>Find your study circle</h1><p>{canCreateGroup ? 'Create a group or join one with an invite code.' : 'Join a study circle with its invitation code.'}</p>{notice && <div className="auth-error">{notice}</div>}{canCreateGroup && <><label className="group-gate-label">Create a group<input value={groupName} maxLength={80} onChange={(event) => setGroupName(event.target.value)} placeholder="Group name" /></label><button className="save-button auth-submit" disabled={loading || !groupName.trim()} onClick={() => void createGroup()}>{loading ? 'Please wait…' : 'Create group'} <span>↗</span></button><div className="auth-divider"><span />or join an existing group<span /></div></>}<label className="group-gate-label">Invitation code<input value={inviteCode} onChange={(event) => setInviteCode(event.target.value.toUpperCase())} placeholder="Enter code" /></label><button className="outline-button join-button" disabled={loading || !inviteCode.trim()} onClick={() => void joinGroup()}>Join group</button><button className="signout-link" onClick={() => void supabase?.auth.signOut()}>Sign out</button></section></div>
}

function calculateCurrentStreak(studyDates: string[], timezone: string) {
  const dateSet = new Set(studyDates)
  let cursor = localDateInTimezone(new Date(), timezone)
  if (!dateSet.has(cursor)) {
    const previous = new Date(`${cursor}T12:00:00`)
    previous.setDate(previous.getDate() - 1)
    cursor = localDateInTimezone(previous, timezone)
  }
  if (!dateSet.has(cursor)) return 0
  let streak = 0
  while (dateSet.has(cursor)) {
    streak += 1
    const previous = new Date(`${cursor}T12:00:00`)
    previous.setDate(previous.getDate() - 1)
    cursor = localDateInTimezone(previous, timezone)
  }
  return streak
}

function getWeekActivity(studyDates: string[], timezone: string) {
  const activeDates = new Set(studyDates)
  const today = localDateInTimezone(new Date(), timezone)
  const current = new Date(`${today}T12:00:00Z`)
  const dayOfWeek = current.getUTCDay()
  current.setUTCDate(current.getUTCDate() - ((dayOfWeek + 6) % 7))
  const labels = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(current)
    date.setUTCDate(current.getUTCDate() + index)
    const day = date.toISOString().slice(0, 10)
    return { date: day, label: labels[date.getUTCDay()], active: activeDates.has(day) }
  })
}

function calculateLongestStreak(studyDates: string[]) {
  const dates = [...new Set(studyDates)].sort()
  let longest = 0
  let current = 0
  let previous: number | null = null
  for (const date of dates) {
    const timestamp = Date.parse(`${date}T12:00:00Z`)
    current = previous !== null && timestamp - previous === 86400000 ? current + 1 : 1
    longest = Math.max(longest, current)
    previous = timestamp
  }
  return longest
}

function LogRow({ log, onEdit, onDelete }: { log: Log; onEdit: (log: Log) => void; onDelete: (id: string | number) => void }) {
  const [menu, setMenu] = useState(false)
  const initials = log.name.split(' ').map((n) => n[0]).join('').slice(0, 2)
  return <div className="feed-row"><div className={`avatar feed-avatar av-${String(log.id).charCodeAt(0) % 4}`}>{initials}</div><div className="feed-copy"><div className="feed-meta"><b>{log.name}</b><span>·</span><span className={`subject-tag tag-${log.subject === 'DSA' ? 'blue' : log.subject === 'System Design' ? 'lavender' : 'mint'}`}>{log.subject}</span><span className="feed-time">{log.day === 'Today' ? `Today, ${new Date(log.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : log.day}</span></div><p><LinkedText text={log.text} /></p></div>{log.own && <div className="row-menu-wrap"><button className="row-menu" onClick={() => setMenu(!menu)}>···</button>{menu && <div className="row-menu-popup"><button onClick={() => { onEdit(log); setMenu(false) }}>Edit log</button><button onClick={() => { onDelete(log.id); setMenu(false) }}>Delete log</button></div>}</div>}</div>
}

function LinkedText({ text }: { text: string }) {
  const urlPattern = /https?:\/\/[^\s<>]+/gi
  const parts: ReactNode[] = []
  let lastIndex = 0
  for (const match of text.matchAll(urlPattern)) {
    const rawUrl = match[0]
    const url = rawUrl.replace(/[.,!?;:)\]]+$/, '')
    const index = match.index ?? 0
    if (index > lastIndex) parts.push(text.slice(lastIndex, index))
    parts.push(<a key={`${index}-${url}`} href={url} target="_blank" rel="noopener noreferrer">{url}</a>)
    if (url.length < rawUrl.length) parts.push(rawUrl.slice(url.length))
    lastIndex = index + rawUrl.length
  }
  if (lastIndex < text.length) parts.push(text.slice(lastIndex))
  return <>{parts.length ? parts : text}</>
}

function OtherPage({ page, logs, filter, setFilter, period, setPeriod, onEdit, onDelete, groupMembers, groupName, inviteCode, timezone, canCreateGroup, createGroup, groupLoading }: { page: Page; logs: Log[]; filter: string; setFilter: (s: string) => void; period: 'This week' | 'This month'; setPeriod: (p: 'This week' | 'This month') => void; onEdit: (l: Log) => void; onDelete: (id: string | number) => void; groupMembers: { id: string; name: string; role: string }[]; groupName: string; inviteCode: string; timezone: string; canCreateGroup: boolean; createGroup: (name?: string) => void; groupLoading: boolean }) {
  const [copied, setCopied] = useState(false)
  const [newGroupName, setNewGroupName] = useState('')
  const ownLogs = logs.filter((log) => log.own)
  const ownDates = [...new Set(ownLogs.map((log) => log.studyDate))]
  const currentStreak = calculateCurrentStreak(ownDates, timezone)
  const now = new Date()
  const today = localDateInTimezone(now, timezone)
  const periodStart = (() => {
    const date = new Date(`${today}T12:00:00`)
    if (period === 'This month') date.setDate(1)
    else date.setDate(date.getDate() - ((date.getDay() + 6) % 7))
    return localDateInTimezone(date, timezone)
  })()
  const periodLogs = logs.filter((log) => log.studyDate >= periodStart)
  const ranking = groupMembers.map((member) => {
    const memberLogs = periodLogs.filter((log) => log.userId === member.id)
    const allMemberLogs = logs.filter((log) => log.userId === member.id)
    return { ...member, activeDays: new Set(memberLogs.map((log) => log.studyDate)).size, totalLogs: memberLogs.length, streak: calculateCurrentStreak(allMemberLogs.map((log) => log.studyDate), timezone) }
  }).sort((a, b) => b.activeDays - a.activeDays || b.totalLogs - a.totalLogs || a.name.localeCompare(b.name))
  const timelineDates = [...new Set(logs.map((log) => log.studyDate))]
  const dateLabel = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })

  if (page === 'Timeline') return <><div className="page-title"><div className="eyebrow">YOUR CIRCLE, IN MOTION</div><h1>Learning timeline</h1><p className="subtitle">Every small step, all in one place.</p></div><div className="timeline-tools"><select className="filter-select" value={filter} onChange={(e) => setFilter(e.target.value)}><option>All subjects</option>{subjects.map((s) => <option key={s}>{s}</option>)}</select></div>{timelineDates.length ? timelineDates.map((date) => <section className="timeline-day" key={date}><h2>{date === logs[0]?.studyDate ? logs.find((log) => log.studyDate === date)?.day : dateLabel(date)}<span>{dateLabel(date)}</span></h2><div className="feed-list">{logs.filter((log) => log.studyDate === date).map((log) => <LogRow key={log.id} log={log} onEdit={onEdit} onDelete={onDelete} />)}</div></section>) : <div className="empty-state">No learning logs yet. Add today’s first update from Home.</div>}</>
  if (page === 'Leaderboard') return <><div className="page-title"><div className="eyebrow">A LITTLE FRIENDLY MOTIVATION</div><h1>Leaderboard</h1><p className="subtitle">Showing up is what counts. See how the crew is doing.</p></div><div className="period-tabs">{(['This week', 'This month'] as const).map((p) => <button key={p} className={period === p ? 'selected' : ''} onClick={() => setPeriod(p)}>{p}</button>)}</div><section className="leader-card"><div className="leader-header"><span>RANK</span><span>MEMBER</span><span>ACTIVE DAYS</span><span>TOTAL LOGS</span><span>STREAK</span></div>{ranking.map((member, i) => <div className={`leader-row ${member.role === 'you' ? 'you-row' : ''}`} key={member.id}><span className={`rank rank-${i}`}>{String(i + 1).padStart(2, '0')}</span><span className="leader-person"><i className={`avatar av-${i % 4}`}>{member.name.split(' ').map((part) => part[0]).join('').slice(0, 2)}</i><b>{member.name}{member.role === 'you' && <small>YOU</small>}</b></span><b>{member.activeDays} <small>days</small></b><span>{member.totalLogs}</span><span>♨ {member.streak} days</span></div>)}</section><p className="rank-note">Ranked by active study days, then total logs. {period} · {timezone}.</p></>
  if (page === 'My progress') return <><div className="page-title"><div className="eyebrow">YOUR LEARNING, YOUR PACE</div><h1>My progress</h1><p className="subtitle">Look how far you’ve come, one day at a time.</p></div><div className="progress-cards"><div><span>TOTAL ACTIVE DAYS</span><b>{ownDates.length}</b><small>days learning</small></div><div><span>CURRENT STREAK</span><b>{currentStreak} <small>days</small></b><small>Longest streak: {calculateLongestStreak(ownDates)} days</small></div><div><span>LOGS SHARED</span><b>{ownLogs.length}</b><small>across all subjects</small></div></div><section className="mini-panel progress-subject"><div className="panel-title"><h2>Your subject mix</h2><button>All available history</button></div>{subjects.map((s, i) => { const count = ownLogs.filter((log) => log.subject === s).length; const max = Math.max(1, ...subjects.map((name) => ownLogs.filter((log) => log.subject === name).length)); return <div className="progress-subject-row" key={s}><span className={`subject-dot s${i}`} />{s}<div className="bar-track"><i className={`bar-fill b${i}`} style={{ width: `${count / max * 100}%` }} /></div><b>{count} logs</b></div> })}</section><h2 className="recent-title">Recent learning</h2><div className="feed-list">{ownLogs.length ? ownLogs.map((log) => <LogRow key={log.id} log={log} onEdit={onEdit} onDelete={onDelete} />) : <div className="empty-state">Your learning logs will appear here.</div>}</div></>
  return <><div className="page-title"><div className="eyebrow">YOUR SHARED SPACE</div><h1>{groupName}</h1><p className="subtitle">A good place to learn alongside each other.</p></div><section className="group-card"><div className="group-avatar large">{groupName.charAt(0).toUpperCase()}</div><div><h2>{groupName}</h2><p>{groupMembers.length} members · Group timezone: {timezone}</p></div></section><section className="invite-code-card"><div><span className="invite-label">GROUP INVITE CODE</span><strong>{inviteCode}</strong><p>Share this code with people you want to invite.</p></div><button className="outline-button" onClick={async () => { try { await navigator.clipboard.writeText(inviteCode); setCopied(true); window.setTimeout(() => setCopied(false), 1800) } catch { setCopied(false) } }}>{copied ? 'Copied ✓' : 'Copy code'}</button></section>{canCreateGroup && <section className="create-group-inline"><div><h2>Create another group</h2><p>This option is available to authorized accounts.</p></div><div className="create-group-controls"><input value={newGroupName} onChange={(event) => setNewGroupName(event.target.value)} maxLength={80} placeholder="New group name" /><button className="save-button" disabled={groupLoading || !newGroupName.trim()} onClick={() => void createGroup(newGroupName)}>{groupLoading ? 'Creating…' : 'Create group'}</button></div></section>}<section className="members-panel"><div className="panel-title"><h2>Members <span className="count-pill">{groupMembers.length}</span></h2></div>{groupMembers.map((member, i) => <div className="member-row" key={member.id}><i className={`avatar av-${i % 4}`}>{member.name.split(' ').map((part) => part[0]).join('').slice(0, 2)}</i><b>{member.name}</b><span>{member.role}</span></div>)}</section></>
}

export default App
