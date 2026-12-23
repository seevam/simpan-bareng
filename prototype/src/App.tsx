import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { api } from './api'
import { GearIcon } from './components/GearIcon'
import { MotorcycleShowcase } from './components/MotorcycleShowcase'
import { accents, badges, liveries, normalizeCosmetics } from './cosmetics'
import { idr, todayLabel } from './format'
import { categories, comingSoon, t } from './i18n'
import type { Cosmetics, FinanceSummary, Goal, Lang, Quest, SavingsEntry, Tab, User } from './types'

type HomeData = {
  user: User
  emergency: Goal | null
  quests: Quest[]
  reminders: { id: number; title: string; due_date: string; estimated_cost: number }[]
  weekly: FinanceSummary
  achievements: { slug: string; title_id: string; title_en: string; earned_at: string }[]
  announcements: { id: number; title: string; body: string }[]
  disclaimer: string
}

type FinanceData = {
  entries: { id: number; kind: string; amount: number; note: string; entry_date: string }[]
  today: FinanceSummary
  week: FinanceSummary
  month: FinanceSummary
  avgMaintenance: number
  savingsProgress: number
  disclaimer: string
}

type GarageData = {
  bike: { brand: string; model: string; year: number; mileage: number; last_service_date: string | null } | null
  history: { id: number; title: string; cost: number; service_date: string; notes: string }[]
  reminders: { id: number; title: string; due_date: string; estimated_cost: number; notes: string; done: number }[]
  fuel: { id: number; amount: number; note: string; entry_date: string }[]
  cosmetics: Cosmetics
  level: number
}

type ProfileData = {
  user: User
  achievements: { id: number; slug: string; title_id: string; title_en: string; description_id: string; description_en: string; earned_at: string | null }[]
  ledger: { id: number; kind: string; xp: number; gears: number; reason: string; created_at: string }[]
  campaigns: { id: number; title: string; body: string; status: string }[]
}

type CommunityData = {
  note: string
  groups: {
    id: number
    name: string
    inviteCode: string
    members: { displayName: string; level: number }[]
    messages: { body: string; created_at: string; display_name: string }[]
    challenges: { id: number; title: string; members: number; joined: boolean }[]
    questsCompleted: number
  }[]
}

type AdminData = {
  registered: number
  active: number
  weeklyActive: number
  quests: { slug: string; completions: number }[]
  suspicious: { username: string; rewards: number }[]
  caps: { dailyXp: number; weeklyXp: number; dailyGears: number; weeklyGears: number }
  templates: { id: number; slug: string; title_id: string; title_en: string; xp: number; gears: number; active: number }[]
  achievements: { id: number; title_id: string }[]
  announcements: { id: number; title: string; body: string }[]
  campaigns: { id: number; title: string; body: string }[]
}

const tabs: { id: Tab; icon: string }[] = [
  { id: 'home', icon: '⌂' },
  { id: 'quests', icon: '☑' },
  { id: 'savings', icon: '◎' },
  { id: 'garage', icon: '▣' },
  { id: 'profile', icon: '☺' },
]

export default function App() {
  const [lang, setLang] = useState<Lang>('id')
  const [user, setUser] = useState<User | null>(null)
  const [tab, setTab] = useState<Tab>('home')
  const [toast, setToast] = useState('')
  const [rewardsOpen, setRewardsOpen] = useState(false)
  const [booting, setBooting] = useState(true)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [tab])

  useEffect(() => {
    api<{ user: User }>('/api/me')
      .then((data) => {
        setUser(data.user)
        setLang(data.user.lang)
      })
      .catch(() => setUser(null))
      .finally(() => setBooting(false))
  }, [])

  function notify(message: string) {
    setToast(message)
    window.setTimeout(() => setToast(''), 2800)
  }

  async function refreshUser() {
    const data = await api<{ user: User }>('/api/me')
    setUser(data.user)
    setLang(data.user.lang)
  }

  if (booting) return <div className="boot">Simpan Bareng</div>
  if (!user) {
    return (
      <AuthScreen
        lang={lang}
        onLang={setLang}
        onAuthed={(next) => {
          setUser(next)
          setLang(next.lang)
          setTab(next.role === 'admin' ? 'profile' : 'home')
        }}
      />
    )
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">{t(lang, 'brand')}</p>
          <h1>{user.displayName}</h1>
        </div>
        <div className="top-actions">
          <button className="lang-btn" onClick={() => {
            const next = lang === 'id' ? 'en' : 'id'
            setLang(next)
            void api('/api/me', { method: 'PATCH', body: JSON.stringify({ lang: next }) })
          }}>{lang === 'id' ? 'EN' : 'ID'}</button>
          <button className="gear-pill" onClick={() => setRewardsOpen(true)} aria-label={t(lang, 'gears')}>
            <GearIcon size={20} />
            <span>{user.gears}</span>
          </button>
        </div>
      </header>

      <main className="content">
        {tab === 'home' && <HomePage lang={lang} user={user} onUser={setUser} notify={notify} onTab={setTab} onRewards={() => setRewardsOpen(true)} />}
        {tab === 'quests' && <QuestsPage lang={lang} onUser={setUser} notify={notify} onTab={setTab} />}
        {tab === 'savings' && <SavingsPage lang={lang} notify={notify} />}
        {tab === 'garage' && <GaragePage lang={lang} user={user} onUser={setUser} notify={notify} onTab={setTab} />}
        {tab === 'profile' && (
          <ProfilePage
            lang={lang}
            user={user}
            onLang={setLang}
            notify={notify}
            onSignedOut={() => setUser(null)}
            refreshUser={refreshUser}
          />
        )}
      </main>

      <nav className="dock" aria-label="Primary">
        {tabs.map((item) => (
          <button key={item.id} className={tab === item.id ? 'active' : ''} onClick={() => setTab(item.id)}>
            <span>{item.icon}</span>
            {t(lang, item.id)}
          </button>
        ))}
      </nav>

      {rewardsOpen && (
        <div className="modal-backdrop" onClick={() => setRewardsOpen(false)}>
          <div className="modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-title"><GearIcon /> <h2>{t(lang, 'rewardsPreview')}</h2></div>
            <p>{t(lang, 'rewardsBody')}</p>
            <ul className="preview-list">
              {comingSoon.map((item) => <li key={item.en}>{lang === 'id' ? item.id : item.en}</li>)}
            </ul>
            <button className="primary" onClick={() => setRewardsOpen(false)}>{lang === 'id' ? 'Tutup' : 'Close'}</button>
          </div>
        </div>
      )}
      {toast ? <div className="toast">{toast}</div> : null}
    </div>
  )
}

function AuthScreen({ lang, onLang, onAuthed }: { lang: Lang; onLang: (lang: Lang) => void; onAuthed: (user: User) => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [email, setEmail] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [error, setError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    try {
      const path = mode === 'login' ? '/api/auth/login' : '/api/auth/register'
      const body = mode === 'login' ? { username, password } : { username, password, email, displayName }
      const data = await api<{ user: User }>(path, { method: 'POST', body: JSON.stringify(body) })
      onAuthed(data.user)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal')
    }
  }

  function fill(kind: 'driver' | 'admin') {
    setMode('login')
    setUsername(kind === 'driver' ? 'budi' : 'admin')
    setPassword(kind === 'driver' ? 'ojol123' : 'admin123')
  }

  return (
    <div className="auth">
      <section className="auth-hero">
        <img src="/art/moto-chainbreaker.webp" alt="Simpan Bareng motorcycle" />
        <div>
          <p className="eyebrow">Simpan Bareng</p>
          <h1>{t(lang, 'tagline')}</h1>
          <p>{lang === 'id' ? 'Platform produktivitas keuangan untuk pengemudi ojol. Bukan bank.' : 'A financial productivity platform for ojol drivers. Not a bank.'}</p>
        </div>
      </section>
      <form className="auth-card" onSubmit={submit}>
        <div className="row-between">
          <h2>{mode === 'login' ? t(lang, 'login') : t(lang, 'register')}</h2>
          <button type="button" className="lang-btn" onClick={() => onLang(lang === 'id' ? 'en' : 'id')}>{lang === 'id' ? 'EN' : 'ID'}</button>
        </div>
        {mode === 'register' && (
          <>
            <label>{t(lang, 'displayName')}<input value={displayName} onChange={(e) => setDisplayName(e.target.value)} required /></label>
            <label>{t(lang, 'email')}<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          </>
        )}
        <label>{t(lang, 'username')}<input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required /></label>
        <label>{t(lang, 'password')}<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required /></label>
        {error ? <p className="error">{error}</p> : null}
        <button className="primary" type="submit">{mode === 'login' ? t(lang, 'login') : t(lang, 'register')}</button>
        <div className="demo-row">
          <button type="button" onClick={() => fill('driver')}>{t(lang, 'demoDriver')}</button>
          <button type="button" onClick={() => fill('admin')}>{t(lang, 'demoAdmin')}</button>
        </div>
        <button type="button" className="text-btn" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
          {mode === 'login' ? t(lang, 'register') : t(lang, 'login')}
        </button>
      </form>
    </div>
  )
}

function HomePage({ lang, user, onUser, notify, onTab, onRewards }: {
  lang: Lang
  user: User
  onUser: (user: User) => void
  notify: (message: string) => void
  onTab: (tab: Tab) => void
  onRewards: () => void
}) {
  const [data, setData] = useState<HomeData | null>(null)

  async function load() {
    const next = await api<HomeData>('/api/home')
    setData(next)
    onUser(next.user)
  }

  useEffect(() => { void load().catch((err: Error) => notify(err.message)) }, [])

  async function complete(quest: Quest) {
    if (!quest.ready) {
      onTab(quest.conditionKey === 'daily_mileage' || quest.conditionKey === 'daily_checkin' ? 'garage' : quest.conditionKey === 'daily_savings' || quest.conditionKey === 'savings_milestone' ? 'savings' : 'quests')
      return
    }
    try {
      const result = await api<{ granted: { xp: number; gears: number } }>(`/api/quests/${quest.id}/complete`, { method: 'POST' })
      notify(`+${result.granted.xp} XP · +${result.granted.gears} Gears`)
      await load()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal')
    }
  }

  if (!data) return <p className="muted">Memuat…</p>
  const xpPct = Math.round((user.xpIntoLevel / user.xpToNext) * 100)

  return (
    <div className="stack">
      <section className="hero-card">
        <div>
          <p className="eyebrow">{todayLabel(lang)}</p>
          <h2>{t(lang, 'greeting')}, {user.displayName.split(' ')[0]}</h2>
          <p className="rank">{t(lang, 'level')} {user.level} · {user.rankTitle[lang]}</p>
          <div className="xp-bar" aria-label="XP"><span style={{ width: `${xpPct}%` }} /></div>
          <p className="muted">{user.xpIntoLevel} / {user.xpToNext} XP · {user.xp} XP total</p>
          <p className="muted">{t(lang, 'streak')}: {user.streak} · {t(lang, 'streakHint')}</p>
          <button className="gear-pill wide" onClick={onRewards}><GearIcon /> {user.gears} {t(lang, 'gears')}</button>
        </div>
        <MotorcycleShowcase level={user.level} cosmetics={normalizeCosmetics(user.cosmetics, user.level)} lang={lang} compact />
      </section>

      <p className="philosophy">{t(lang, 'tagline')}</p>
      <p className="disclaimer">{t(lang, 'disclaimer')}</p>

      {data.emergency && (
        <section className="card">
          <div className="row-between"><h3>{t(lang, 'emergency')}</h3><strong>{data.emergency.progress}%</strong></div>
          <p>{data.emergency.title}</p>
          <div className="progress"><span style={{ width: `${data.emergency.progress}%` }} /></div>
          <p className="muted">{idr(data.emergency.currentAmount)} / {idr(data.emergency.targetAmount)}</p>
        </section>
      )}

      <section className="card">
        <div className="row-between"><h3>{t(lang, 'todayQuests')}</h3><button className="text-btn" onClick={() => onTab('quests')}>{t(lang, 'quests')}</button></div>
        <div className="quest-list">
          {data.quests.filter((quest) => quest.cadence !== 'weekly').slice(0, 4).map((quest) => (
            <QuestRow key={quest.id} quest={quest} lang={lang} onComplete={() => void complete(quest)} />
          ))}
        </div>
      </section>

      <section className="grid-2">
        <article className="card">
          <h3>{t(lang, 'upcoming')}</h3>
          {data.reminders.length === 0 ? <p className="muted">—</p> : data.reminders.map((item) => (
            <p key={item.id}><strong>{item.title}</strong><br /><span className="muted">{item.due_date} · {idr(item.estimated_cost)}</span></p>
          ))}
        </article>
        <article className="card">
          <h3>{t(lang, 'weekly')}</h3>
          <p>{t(lang, 'income')}: <strong>{idr(data.weekly.income)}</strong></p>
          <p>{t(lang, 'operating')}: <strong>{idr(data.weekly.operating)}</strong></p>
          <p>{t(lang, 'net')}: <strong>{idr(data.weekly.net)}</strong></p>
          <p>{t(lang, 'savingsKind')}: <strong>{idr(data.weekly.savings)}</strong></p>
        </article>
      </section>

      <section className="card">
        <h3>{t(lang, 'recent')}</h3>
        {data.achievements.length === 0 ? <p className="muted">{lang === 'id' ? 'Belum ada pencapaian.' : 'No achievements yet.'}</p> : data.achievements.map((item) => (
          <p key={item.slug} className="ach-line">★ {lang === 'id' ? item.title_id : item.title_en}</p>
        ))}
      </section>
    </div>
  )
}

function QuestRow({ quest, lang, onComplete }: { quest: Quest; lang: Lang; onComplete: () => void }) {
  return (
    <div className="quest-row">
      <div>
        <strong>{lang === 'id' ? quest.titleId : quest.titleEn}</strong>
        <p className="muted">+{quest.xp} XP · +{quest.gears} Gears</p>
      </div>
      <button className={quest.completed ? 'ghost' : 'primary'} disabled={quest.completed} onClick={onComplete}>
        {quest.completed ? t(lang, 'done') : quest.ready ? t(lang, 'complete') : t(lang, 'recordFirst')}
      </button>
    </div>
  )
}

function QuestsPage({ lang, onUser, notify, onTab }: { lang: Lang; onUser: (user: User) => void; notify: (message: string) => void; onTab: (tab: Tab) => void }) {
  const [quests, setQuests] = useState<Quest[]>([])
  const [caps, setCaps] = useState({ dailyXp: 120, weeklyXp: 400, dailyGears: 30, weeklyGears: 100 })

  async function load() {
    const data = await api<{ quests: Quest[]; caps: typeof caps }>('/api/quests')
    setQuests(data.quests)
    setCaps(data.caps)
  }
  useEffect(() => { void load().catch((err: Error) => notify(err.message)) }, [])

  async function complete(quest: Quest) {
    if (!quest.ready) {
      onTab(quest.conditionKey.includes('mileage') || quest.conditionKey.includes('checkin') ? 'garage' : 'savings')
      return
    }
    try {
      const result = await api<{ granted: { xp: number; gears: number } }>(`/api/quests/${quest.id}/complete`, { method: 'POST' })
      notify(`+${result.granted.xp} XP · +${result.granted.gears} Gears`)
      const me = await api<{ user: User }>('/api/me')
      onUser(me.user)
      await load()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal')
    }
  }

  return (
    <div className="stack">
      <section className="card">
        <h2>{t(lang, 'quests')}</h2>
        <p className="muted">{lang === 'id' ? 'Hadiah dihitung di server. Misi yang sama tidak bisa diklaim dua kali pada periode yang sama.' : 'Rewards are calculated on the server. The same quest cannot be claimed twice in one period.'}</p>
        <p className="muted">Cap: {caps.dailyXp} XP / {caps.dailyGears} Gears {lang === 'id' ? 'per hari' : 'per day'} · {caps.weeklyXp} XP / {caps.weeklyGears} Gears {lang === 'id' ? 'per minggu' : 'per week'}</p>
      </section>
      {(['daily', 'weekly', 'once'] as const).map((cadence) => (
        <section className="card" key={cadence}>
          <h3>{cadence === 'daily' ? (lang === 'id' ? 'Harian' : 'Daily') : cadence === 'weekly' ? (lang === 'id' ? 'Mingguan' : 'Weekly') : (lang === 'id' ? 'Tonggak' : 'Milestone')}</h3>
          <div className="quest-list">
            {quests.filter((quest) => quest.cadence === cadence).map((quest) => (
              <QuestRow key={quest.id} quest={quest} lang={lang} onComplete={() => void complete(quest)} />
            ))}
          </div>
        </section>
      ))}
      <section className="card">
        <h3>{lang === 'id' ? 'Aktivitas pendukung' : 'Supporting activities'}</h3>
        <p className="muted">{lang === 'id' ? 'Catat pemasukan, bensin, kilometer, dan cek motor. Aplikasi tidak memberi hadiah untuk jam kerja berlebih atau berkendara yang tidak perlu.' : 'Record income, fuel, mileage, and a stationary check. The app does not reward excessive hours or unnecessary riding.'}</p>
        <div className="demo-row">
          <button onClick={() => onTab('savings')}>{t(lang, 'savings')}</button>
          <button onClick={() => onTab('garage')}>{t(lang, 'garage')}</button>
        </div>
      </section>
    </div>
  )
}

function SavingsPage({ lang, notify }: { lang: Lang; notify: (message: string) => void }) {
  const [goals, setGoals] = useState<Goal[]>([])
  const [finance, setFinance] = useState<FinanceData | null>(null)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('custom')
  const [target, setTarget] = useState('300000')
  const [date, setDate] = useState('2027-01-18')
  const [entryAmount, setEntryAmount] = useState<Record<number, string>>({})
  const [financeKind, setFinanceKind] = useState('income')
  const [financeAmount, setFinanceAmount] = useState('')

  async function load() {
    const [savings, money] = await Promise.all([
      api<{ goals: Goal[] }>('/api/savings'),
      api<FinanceData>('/api/finance'),
    ])
    setGoals(savings.goals)
    setFinance(money)
  }
  useEffect(() => { void load().catch((err: Error) => notify(err.message)) }, [])

  async function createGoal(event: FormEvent) {
    event.preventDefault()
    await api('/api/savings', { method: 'POST', body: JSON.stringify({ title, category, targetAmount: Number(target), targetDate: date, cadence: 'daily' }) })
    setTitle('')
    await load()
  }

  async function addEntry(goal: Goal) {
    const amount = Number(entryAmount[goal.id] || 0)
    await api(`/api/savings/${goal.id}/entries`, { method: 'POST', body: JSON.stringify({ amount, note: lang === 'id' ? 'Setoran manual' : 'Manual contribution' }) })
    setEntryAmount((prev) => ({ ...prev, [goal.id]: '' }))
    notify(lang === 'id' ? 'Setoran tercatat.' : 'Contribution recorded.')
    await load()
  }

  async function correct(entry: SavingsEntry) {
    const next = window.prompt(lang === 'id' ? 'Nominal koreksi' : 'Corrected amount', String(entry.amount))
    if (!next) return
    await api(`/api/savings/entries/${entry.id}`, { method: 'PATCH', body: JSON.stringify({ amount: Number(next) }) })
    await load()
  }

  async function editGoal(goal: Goal) {
    const next = window.prompt(lang === 'id' ? 'Target baru' : 'New target', String(goal.targetAmount))
    if (!next) return
    await api(`/api/savings/${goal.id}`, { method: 'PATCH', body: JSON.stringify({ targetAmount: Number(next), title: goal.title, category: goal.category, targetDate: goal.targetDate, cadence: goal.cadence }) })
    await load()
  }

  async function addFinance(event: FormEvent) {
    event.preventDefault()
    await api('/api/finance', { method: 'POST', body: JSON.stringify({ kind: financeKind, amount: Number(financeAmount) }) })
    setFinanceAmount('')
    await load()
  }

  const maxBar = useMemo(() => {
    if (!finance) return 1
    return Math.max(1, finance.week.income, finance.week.operating, finance.week.savings)
  }, [finance])

  return (
    <div className="stack">
      <p className="disclaimer">{t(lang, 'disclaimer')}</p>
      <form className="card form-grid" onSubmit={(event) => void createGoal(event)}>
        <h2>{t(lang, 'newGoal')}</h2>
        <label>{lang === 'id' ? 'Judul' : 'Title'}<input value={title} onChange={(e) => setTitle(e.target.value)} required /></label>
        <label>{lang === 'id' ? 'Kategori' : 'Category'}
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            {categories.map((item) => <option key={item.id} value={item.id}>{lang === 'id' ? item.idLabel : item.enLabel}</option>)}
          </select>
        </label>
        <label>{t(lang, 'target')}<input inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value)} required /></label>
        <label>{lang === 'id' ? 'Tanggal target' : 'Target date'}<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <button className="primary" type="submit">{t(lang, 'save')}</button>
      </form>

      {goals.map((goal) => (
        <article className="card" key={goal.id}>
          <div className="row-between">
            <h3>{goal.title}</h3>
            <button className="text-btn" onClick={() => void editGoal(goal)}>{lang === 'id' ? 'Ubah' : 'Edit'}</button>
          </div>
          <p className="muted">{categories.find((item) => item.id === goal.category)?.[lang === 'id' ? 'idLabel' : 'enLabel']}</p>
          <div className="progress"><span style={{ width: `${goal.progress}%` }} /></div>
          <div className="stat-grid">
            <p>{t(lang, 'current')}<strong>{idr(goal.currentAmount)}</strong></p>
            <p>{t(lang, 'target')}<strong>{idr(goal.targetAmount)}</strong></p>
            <p>{t(lang, 'remaining')}<strong>{idr(goal.remaining)}</strong></p>
            <p>{goal.progress}%</p>
          </div>
          <p className="muted">{lang === 'id' ? 'Target' : 'Target'}: {goal.targetDate || '—'} · {t(lang, 'suggested')}: {idr(goal.suggestedDaily)}/{lang === 'id' ? 'hari' : 'day'} · {idr(goal.suggestedWeekly)}/{lang === 'id' ? 'minggu' : 'week'}</p>
          <div className="inline-form">
            <input inputMode="numeric" placeholder="Rp" value={entryAmount[goal.id] || ''} onChange={(e) => setEntryAmount((prev) => ({ ...prev, [goal.id]: e.target.value }))} />
            <button className="primary" onClick={() => void addEntry(goal)}>{t(lang, 'addEntry')}</button>
          </div>
          <h4>{t(lang, 'history')}</h4>
          {(goal.entries || []).map((entry) => (
            <div className="row-between history-row" key={entry.id}>
              <span>{entry.entry_date} · {idr(entry.amount)} · {entry.note}</span>
              <button className="text-btn" onClick={() => void correct(entry)}>{t(lang, 'correct')}</button>
            </div>
          ))}
        </article>
      ))}

      {finance && (
        <section className="card">
          <h2>{lang === 'id' ? 'Dasbor produktivitas keuangan' : 'Financial productivity dashboard'}</h2>
          <p className="disclaimer">{t(lang, 'financeNote')}</p>
          <div className="stat-grid">
            <p>{t(lang, 'net')}<strong>{idr(finance.today.net)}</strong></p>
            <p>{t(lang, 'income')}<strong>{idr(finance.week.income)}</strong></p>
            <p>{t(lang, 'operating')}<strong>{idr(finance.week.operating)}</strong></p>
            <p>{t(lang, 'monthOps')}<strong>{idr(finance.month.operating)}</strong></p>
            <p>{t(lang, 'avgMaint')}<strong>{idr(finance.avgMaintenance)}</strong></p>
            <p>{t(lang, 'saveProgress')}<strong>{finance.savingsProgress}%</strong></p>
          </div>
          <div className="bars">
            <Bar label={t(lang, 'income')} value={finance.week.income} max={maxBar} />
            <Bar label={t(lang, 'operating')} value={finance.week.operating} max={maxBar} />
            <Bar label={t(lang, 'savingsKind')} value={finance.week.savings} max={maxBar} />
          </div>
          <form className="inline-form" onSubmit={(event) => void addFinance(event)}>
            <select value={financeKind} onChange={(e) => setFinanceKind(e.target.value)}>
              <option value="income">{t(lang, 'income')}</option>
              <option value="fuel">{t(lang, 'fuel')}</option>
              <option value="food">{t(lang, 'food')}</option>
              <option value="maintenance">{t(lang, 'maintenance')}</option>
              <option value="other">{t(lang, 'other')}</option>
              <option value="savings">{t(lang, 'savingsKind')}</option>
            </select>
            <input inputMode="numeric" value={financeAmount} onChange={(e) => setFinanceAmount(e.target.value)} placeholder="Rp" required />
            <button className="primary" type="submit">{t(lang, 'save')}</button>
          </form>
        </section>
      )}
    </div>
  )
}

function Bar({ label, value, max }: { label: string; value: number; max: number }) {
  return (
    <div className="bar-row">
      <span>{label}</span>
      <div className="bar-track"><span style={{ width: `${Math.round((value / max) * 100)}%` }} /></div>
      <strong>{idr(value)}</strong>
    </div>
  )
}

function GaragePage({ lang, user, onUser, notify, onTab }: { lang: Lang; user: User; onUser: (user: User) => void; notify: (message: string) => void; onTab: (tab: Tab) => void }) {
  const [data, setData] = useState<GarageData | null>(null)
  const [brand, setBrand] = useState('')
  const [model, setModel] = useState('')
  const [year, setYear] = useState('2021')
  const [mileage, setMileage] = useState('')
  const [service, setService] = useState('')
  const [look, setLook] = useState<Cosmetics>(normalizeCosmetics(user.cosmetics, user.level))
  const [checkNotes, setCheckNotes] = useState('')
  const [maintTitle, setMaintTitle] = useState('')
  const [maintCost, setMaintCost] = useState('')

  async function load() {
    const next = await api<GarageData>('/api/garage')
    setData(next)
    if (next.bike) {
      setBrand(next.bike.brand)
      setModel(next.bike.model)
      setYear(String(next.bike.year))
      setMileage(String(next.bike.mileage))
      setService(next.bike.last_service_date || '')
    }
    setLook(normalizeCosmetics(next.cosmetics, next.level))
  }
  useEffect(() => { void load().catch((err: Error) => notify(err.message)) }, [])

  async function saveBike(event: FormEvent) {
    event.preventDefault()
    await api('/api/garage', { method: 'PUT', body: JSON.stringify({ brand, model, year: Number(year), mileage: Number(mileage), lastServiceDate: service || null }) })
    notify(lang === 'id' ? 'Data motor tersimpan. Kilometer hari ini tercatat.' : 'Motorcycle saved. Today\'s mileage is recorded.')
    await load()
  }

  async function saveLook(next: Cosmetics) {
    setLook(next)
    const saved = await api<{ user: User }>('/api/me', { method: 'PATCH', body: JSON.stringify({ cosmetics: next }) })
    onUser(saved.user)
  }

  async function makeGoal(id: number) {
    const result = await api<{ suggestedDaily: number }>(`/api/garage/reminders/${id}/goal`, { method: 'POST' })
    notify(`${t(lang, 'createGoal')}: ${idr(result.suggestedDaily)}/${lang === 'id' ? 'hari' : 'day'}`)
    onTab('savings')
  }

  if (!data) return <p className="muted">Memuat…</p>

  return (
    <div className="stack">
      <MotorcycleShowcase level={user.level} cosmetics={look} lang={lang} />
      <section className="card">
        <h2>{t(lang, 'cosmetics')}</h2>
        <p className="muted">{lang === 'id' ? 'Upgrade visual mengikuti level. Ini tampilan progres, bukan performa motor sungguhan.' : 'Visual upgrades follow your level. They represent progress, not real motorcycle performance.'}</p>
        <div className="chip-row">
          <button className={look.tier === 'street' ? 'chip on' : 'chip'} onClick={() => void saveLook({ ...look, tier: 'street' })}>Street Rider</button>
          <button className={look.tier === 'chainbreaker' ? 'chip on' : 'chip'} disabled={user.level < 10} onClick={() => void saveLook({ ...look, tier: 'chainbreaker' })}>Chainbreaker {user.level < 10 ? `· ${t(lang, 'locked')}` : ''}</button>
        </div>
        <div className="chip-row">
          {liveries.map((item) => (
            <button key={item.id} className={look.livery === item.id ? 'chip on' : 'chip'} disabled={user.level < item.unlock} onClick={() => void saveLook({ ...look, livery: item.id })}>{item.label}</button>
          ))}
        </div>
        <div className="chip-row">
          {accents.map((item) => (
            <button key={item.id} className={look.accent === item.id ? 'chip on' : 'chip'} disabled={user.level < item.unlock} onClick={() => void saveLook({ ...look, accent: item.id })}>{item.label}</button>
          ))}
        </div>
        <div className="chip-row">
          {badges.map((item) => (
            <button key={item.id} className={look.badge === item.id ? 'chip on' : 'chip'} disabled={user.level < item.unlock} onClick={() => void saveLook({ ...look, badge: item.id })}>{item.label}</button>
          ))}
        </div>
        <div className="chip-row">
          <button className={look.windshield ? 'chip on' : 'chip'} disabled={user.level < 10} onClick={() => void saveLook({ ...look, windshield: !look.windshield })}>Windshield</button>
          <button className={look.rack ? 'chip on' : 'chip'} disabled={user.level < 10} onClick={() => void saveLook({ ...look, rack: !look.rack })}>{lang === 'id' ? 'Rak' : 'Rack'}</button>
          <button className={look.exhaust === 'gold' ? 'chip on' : 'chip'} disabled={user.level < 20} onClick={() => void saveLook({ ...look, exhaust: look.exhaust === 'gold' ? 'stock' : 'gold' })}>Gold exhaust</button>
        </div>
      </section>

      <form className="card form-grid" onSubmit={(event) => void saveBike(event)}>
        <h2>{t(lang, 'bike')}</h2>
        <label>Brand<input value={brand} onChange={(e) => setBrand(e.target.value)} required /></label>
        <label>Model<input value={model} onChange={(e) => setModel(e.target.value)} required /></label>
        <label>{lang === 'id' ? 'Tahun' : 'Year'}<input value={year} onChange={(e) => setYear(e.target.value)} required /></label>
        <label>{t(lang, 'mileage')}<input value={mileage} onChange={(e) => setMileage(e.target.value)} required /></label>
        <label>{t(lang, 'lastService')}<input type="date" value={service} onChange={(e) => setService(e.target.value)} /></label>
        <button className="primary" type="submit">{t(lang, 'save')}</button>
      </form>

      <section className="card">
        <h3>{t(lang, 'checkin')}</h3>
        <p className="muted">{lang === 'id' ? 'Lakukan hanya saat motor berhenti. Jangan memeriksa motor sambil berkendara.' : 'Do this only while the motorcycle is stationary. Do not inspect the bike while riding.'}</p>
        <div className="inline-form">
          <input value={checkNotes} onChange={(e) => setCheckNotes(e.target.value)} placeholder={lang === 'id' ? 'Ban, rem, lampu' : 'Tires, brakes, lights'} />
          <button className="primary" onClick={() => void api('/api/garage/checkin', { method: 'POST', body: JSON.stringify({ notes: checkNotes }) }).then(() => notify(lang === 'id' ? 'Check-in tercatat.' : 'Check-in saved.'))}>{t(lang, 'save')}</button>
        </div>
      </section>

      <section className="card">
        <h3>{t(lang, 'upcoming')}</h3>
        <p className="muted">{lang === 'id' ? 'Pengingat mengikuti jadwal servis atau saran bengkel, bukan prediksi otomatis.' : 'Reminders follow service schedules or workshop advice, not automated predictions.'}</p>
        {data.reminders.map((item) => (
          <div className="quest-row" key={item.id}>
            <div>
              <strong>{item.title}</strong>
              <p className="muted">{item.due_date} · {idr(item.estimated_cost)}</p>
            </div>
            <button className="primary" onClick={() => void makeGoal(item.id)}>{t(lang, 'createGoal')}</button>
          </div>
        ))}
      </section>

      <section className="card">
        <h3>{lang === 'id' ? 'Riwayat perawatan' : 'Maintenance history'}</h3>
        {data.history.map((item) => <p key={item.id}>{item.service_date} · {item.title} · {idr(item.cost)}</p>)}
        <div className="inline-form">
          <input value={maintTitle} onChange={(e) => setMaintTitle(e.target.value)} placeholder={lang === 'id' ? 'Servis' : 'Service'} />
          <input value={maintCost} onChange={(e) => setMaintCost(e.target.value)} placeholder="Rp" />
          <button onClick={() => void api('/api/garage/maintenance', { method: 'POST', body: JSON.stringify({ title: maintTitle, cost: Number(maintCost) }) }).then(() => load())}>{t(lang, 'save')}</button>
        </div>
      </section>

      <section className="card">
        <h3>{t(lang, 'fuel')}</h3>
        {data.fuel.map((item) => <p key={item.id}>{item.entry_date} · {idr(item.amount)} · {item.note}</p>)}
      </section>
    </div>
  )
}

function ProfilePage({ lang, user, onLang, notify, onSignedOut, refreshUser }: {
  lang: Lang
  user: User
  onLang: (lang: Lang) => void
  notify: (message: string) => void
  onSignedOut: () => void
  refreshUser: () => Promise<void>
}) {
  const [profile, setProfile] = useState<ProfileData | null>(null)
  const [community, setCommunity] = useState<CommunityData | null>(null)
  const [admin, setAdmin] = useState<AdminData | null>(null)
  const [groupName, setGroupName] = useState('')
  const [invite, setInvite] = useState('')
  const [message, setMessage] = useState('')
  const [announceTitle, setAnnounceTitle] = useState('')
  const [announceBody, setAnnounceBody] = useState('')
  const [achTitle, setAchTitle] = useState('')

  async function load() {
    const [nextProfile, nextCommunity] = await Promise.all([
      api<ProfileData>('/api/profile'),
      api<CommunityData>('/api/community'),
    ])
    setProfile(nextProfile)
    setCommunity(nextCommunity)
    if (user.role === 'admin') setAdmin(await api<AdminData>('/api/admin/overview'))
  }
  useEffect(() => { void load().catch((err: Error) => notify(err.message)) }, [])

  if (!profile || !community) return <p className="muted">Memuat…</p>

  return (
    <div className="stack">
      <section className="card">
        <h2>{user.displayName}</h2>
        <p>{t(lang, 'level')} {user.level} · {user.rankTitle[lang]}</p>
        <p className="muted">{user.xp} XP · {user.gears} Gears · {t(lang, 'streak')} {user.streak}</p>
        <div className="chip-row">
          <button className="chip" onClick={() => { const next = lang === 'id' ? 'en' : 'id'; onLang(next); void api('/api/me', { method: 'PATCH', body: JSON.stringify({ lang: next }) }) }}>{t(lang, 'language')}: {lang.toUpperCase()}</button>
        </div>
      </section>

      <section className="card">
        <h3>{t(lang, 'achievements')}</h3>
        {profile.achievements.map((item) => (
          <p key={item.id} className={item.earned_at ? 'ach-line' : 'muted'}>
            {item.earned_at ? '★' : '☆'} {lang === 'id' ? item.title_id : item.title_en} — {lang === 'id' ? item.description_id : item.description_en}
          </p>
        ))}
      </section>

      <section className="card">
        <h3>{t(lang, 'ledger')}</h3>
        {profile.ledger.map((item) => (
          <p key={item.id} className="history-row">{item.created_at.slice(0, 10)} · {item.reason} · +{item.xp} XP · +{item.gears} Gears</p>
        ))}
      </section>

      <section className="card">
        <h3>{t(lang, 'community')}</h3>
        <p className="disclaimer">{community.note}</p>
        <div className="inline-form">
          <input value={groupName} onChange={(e) => setGroupName(e.target.value)} placeholder={lang === 'id' ? 'Nama grup privat' : 'Private group name'} />
          <button onClick={() => void api('/api/community/groups', { method: 'POST', body: JSON.stringify({ name: groupName }) }).then(() => load())}>{lang === 'id' ? 'Buat' : 'Create'}</button>
        </div>
        <div className="inline-form">
          <input value={invite} onChange={(e) => setInvite(e.target.value)} placeholder={lang === 'id' ? 'Kode undangan' : 'Invite code'} />
          <button onClick={() => void api('/api/community/join', { method: 'POST', body: JSON.stringify({ inviteCode: invite }) }).then(() => load())}>{lang === 'id' ? 'Gabung' : 'Join'}</button>
        </div>
        {community.groups.map((group) => (
          <article key={group.id} className="group-card">
            <h4>{group.name}</h4>
            <p className="muted">{lang === 'id' ? 'Kode' : 'Code'}: {group.inviteCode} · {group.members.length} {lang === 'id' ? 'anggota' : 'members'} · {group.questsCompleted} {lang === 'id' ? 'misi selesai' : 'quests completed'}</p>
            <p>{group.members.map((member) => `${member.displayName} · Lv ${member.level}`).join(' · ')}</p>
            {group.challenges.map((challenge) => (
              <div className="row-between" key={challenge.id}>
                <span>{challenge.title} · {challenge.members}</span>
                {!challenge.joined && <button className="text-btn" onClick={() => void api(`/api/community/challenges/${challenge.id}/join`, { method: 'POST' }).then(() => load())}>{lang === 'id' ? 'Ikut' : 'Join'}</button>}
              </div>
            ))}
            <button className="text-btn" onClick={() => void api('/api/community/challenges', { method: 'POST', body: JSON.stringify({ groupId: group.id, title: lang === 'id' ? 'Tantangan menabung individu' : 'Individual savings challenge' }) }).then(() => load())}>
              {lang === 'id' ? 'Buat tantangan tabungan bersama' : 'Create shared savings challenge'}
            </button>
            {group.messages.map((item, index) => <p key={index} className="muted">{item.display_name}: {item.body}</p>)}
            <div className="inline-form">
              <input value={message} onChange={(e) => setMessage(e.target.value)} placeholder={lang === 'id' ? 'Semangat atau selamat' : 'Encouragement'} />
              <button onClick={() => void api(`/api/community/groups/${group.id}/messages`, { method: 'POST', body: JSON.stringify({ body: message }) }).then(() => { setMessage(''); return load() })}>{lang === 'id' ? 'Kirim' : 'Send'}</button>
            </div>
          </article>
        ))}
      </section>

      <section className="card">
        <h3>{t(lang, 'comingSoon')}</h3>
        <p className="muted">{lang === 'id' ? 'Pratinjau. Belum beroperasi pada soft launch. XP, Gears, dan pencapaianmu tetap tersimpan.' : 'Preview only. Not operating during the soft launch. Your XP, Gears, and achievements stay saved.'}</p>
        <ul className="preview-list">
          {comingSoon.map((item) => <li key={item.en}><span className="soon">Soon</span> {lang === 'id' ? item.id : item.en}</li>)}
        </ul>
        {profile.campaigns.map((campaign) => <p key={campaign.id}><strong>{campaign.title}</strong> — {campaign.body}</p>)}
      </section>

      {admin && (
        <section className="card admin-card">
          <h2>{t(lang, 'admin')}</h2>
          <div className="stat-grid">
            <p>{lang === 'id' ? 'Terdaftar' : 'Registered'}<strong>{admin.registered}</strong></p>
            <p>{lang === 'id' ? 'Aktif hari ini' : 'Active today'}<strong>{admin.active}</strong></p>
            <p>{lang === 'id' ? 'Aktif minggu ini' : 'Active this week'}<strong>{admin.weeklyActive}</strong></p>
          </div>
          <h3>{lang === 'id' ? 'Penyelesaian misi' : 'Quest completions'}</h3>
          {admin.quests.map((quest) => <p key={quest.slug}>{quest.slug}: {quest.completions}</p>)}
          <h3>{lang === 'id' ? 'Template misi' : 'Quest templates'}</h3>
          {admin.templates.map((quest) => (
            <AdminQuest key={quest.id} quest={quest} onSaved={() => void load()} />
          ))}
          <h3>{lang === 'id' ? 'Aktivitas hadiah mencurigakan' : 'Suspicious reward activity'}</h3>
          {admin.suspicious.length === 0 ? <p className="muted">{lang === 'id' ? 'Tidak ada lonjakan hari ini.' : 'No spikes today.'}</p> : admin.suspicious.map((row) => <p key={row.username}>{row.username}: {row.rewards}</p>)}
          <div className="inline-form">
            <input value={achTitle} onChange={(e) => setAchTitle(e.target.value)} placeholder={lang === 'id' ? 'Pencapaian baru' : 'New achievement'} />
            <button onClick={() => void api('/api/admin/achievements', { method: 'POST', body: JSON.stringify({ title: achTitle }) }).then(() => { setAchTitle(''); return load() })}>{t(lang, 'save')}</button>
          </div>
          <div className="form-grid">
            <input value={announceTitle} onChange={(e) => setAnnounceTitle(e.target.value)} placeholder={lang === 'id' ? 'Judul pengumuman' : 'Announcement title'} />
            <input value={announceBody} onChange={(e) => setAnnounceBody(e.target.value)} placeholder={lang === 'id' ? 'Isi pengumuman' : 'Announcement body'} />
            <button onClick={() => void api('/api/admin/announcements', { method: 'POST', body: JSON.stringify({ title: announceTitle, body: announceBody }) }).then(() => load())}>{lang === 'id' ? 'Terbitkan' : 'Publish'}</button>
          </div>
          <p className="muted">{lang === 'id' ? 'Dasbor ini tidak menampilkan catatan keuangan individu.' : 'This dashboard does not expose individual financial records.'}</p>
        </section>
      )}

      <section className="card">
        <div className="demo-row">
          <a className="button-link" href="/api/export?format=json">{t(lang, 'exportData')} JSON</a>
          <a className="button-link" href="/api/export?format=csv">{t(lang, 'exportData')} CSV</a>
        </div>
        <button className="danger" onClick={() => {
          if (!window.confirm(lang === 'id' ? 'Hapus akun ini?' : 'Delete this account?')) return
          void api('/api/account', { method: 'DELETE' }).then(onSignedOut)
        }}>{t(lang, 'deleteAccount')}</button>
        <button className="ghost" onClick={() => void api('/api/auth/logout', { method: 'POST' }).then(onSignedOut)}>{t(lang, 'signOut')}</button>
        <button className="text-btn" onClick={() => void refreshUser()}>{lang === 'id' ? 'Muat ulang profil' : 'Refresh profile'}</button>
      </section>
    </div>
  )
}

function AdminQuest({ quest, onSaved }: { quest: AdminData['templates'][number]; onSaved: () => void }) {
  const [xp, setXp] = useState(String(quest.xp))
  const [gears, setGears] = useState(String(quest.gears))
  return (
    <div className="inline-form">
      <span>{quest.slug}</span>
      <input value={xp} onChange={(e) => setXp(e.target.value)} aria-label="XP" />
      <input value={gears} onChange={(e) => setGears(e.target.value)} aria-label="Gears" />
      <button onClick={() => void api(`/api/admin/quests/${quest.id}`, { method: 'PATCH', body: JSON.stringify({ xp: Number(xp), gears: Number(gears), active: true }) }).then(onSaved)}>OK</button>
    </div>
  )
}