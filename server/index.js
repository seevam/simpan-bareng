import express from 'express'
import cookieParser from 'cookie-parser'
import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  daysUntil,
  financeSummary,
  goalProgress,
  levelFromXp,
  rankForLevel,
  remainingAmount,
  suggestedContribution,
} from '../shared/logic.js'
import { db, getCaps, hashPassword, initDb, todayJakarta, verifyPassword } from './db.js'
import { conditionMet, evaluateAchievements, grantQuest, touchActivity } from './rewards.js'

initDb()

const app = express()
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const port = Number(process.env.PORT || 8787)

app.use(express.json({ limit: '1mb' }))
app.use(cookieParser())

function publicUser(row) {
  const progress = levelFromXp(row.xp)
  const rank = rankForLevel(progress.level)
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
    lang: row.lang,
    xp: row.xp,
    gears: row.gears,
    streak: row.streak,
    bestStreak: row.best_streak,
    lastActiveDate: row.last_active_date,
    cosmetics: JSON.parse(row.cosmetics || '{}'),
    level: progress.level,
    xpIntoLevel: progress.xpIntoLevel,
    xpToNext: progress.xpToNext,
    rankId: rank.id,
    rankTitle: { id: rank.idTitle, en: rank.enTitle },
  }
}

function currentUser(req) {
  const token = req.cookies.sb_session
  if (!token) return null
  const session = db.prepare('SELECT * FROM sessions WHERE token = ?').get(token)
  if (!session || session.expires_at < new Date().toISOString()) return null
  const user = db.prepare('SELECT * FROM users WHERE id = ? AND deleted_at IS NULL').get(session.user_id)
  return user || null
}

function requireUser(req, res, next) {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Silakan masuk terlebih dahulu.' })
  req.user = user
  next()
}

function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Akses admin diperlukan.' })
  next()
}

function setSession(res, userId) {
  const token = randomBytes(24).toString('hex')
  const expires = new Date(Date.now() + 1000 * 60 * 60 * 24 * 14).toISOString()
  db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(token, userId, expires)
  res.cookie('sb_session', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: false,
    maxAge: 1000 * 60 * 60 * 24 * 14,
  })
}

function goalView(goal, today) {
  const remaining = remainingAmount(goal.current_amount, goal.target_amount)
  const days = goal.target_date ? daysUntil(today, goal.target_date) : 30
  return {
    id: goal.id,
    title: goal.title,
    category: goal.category,
    targetAmount: goal.target_amount,
    currentAmount: goal.current_amount,
    targetDate: goal.target_date,
    cadence: goal.cadence,
    progress: goalProgress(goal.current_amount, goal.target_amount),
    remaining,
    daysLeft: days,
    suggestedDaily: suggestedContribution(remaining, days, 'daily'),
    suggestedWeekly: suggestedContribution(remaining, days, 'weekly'),
  }
}

app.post('/api/auth/register', (req, res) => {
  const username = String(req.body.username || '').trim().toLowerCase()
  const email = String(req.body.email || '').trim().toLowerCase()
  const displayName = String(req.body.displayName || '').trim()
  const password = String(req.body.password || '')
  if (!/^[a-z0-9_]{3,24}$/.test(username)) return res.status(400).json({ error: 'Username 3-24 karakter huruf/angka.' })
  if (!email.includes('@')) return res.status(400).json({ error: 'Email tidak valid.' })
  if (displayName.length < 2) return res.status(400).json({ error: 'Nama tampilan wajib diisi.' })
  if (password.length < 6) return res.status(400).json({ error: 'Kata sandi minimal 6 karakter.' })
  if (db.prepare('SELECT id FROM users WHERE username = ? OR email = ?').get(username, email)) {
    return res.status(409).json({ error: 'Username atau email sudah dipakai.' })
  }
  const { salt, hash } = hashPassword(password)
  const result = db.prepare(`
    INSERT INTO users (username, email, display_name, password_hash, password_salt, cosmetics, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(username, email, displayName, hash, salt, JSON.stringify({
    livery: 'forest',
    accent: 'lime',
    windshield: false,
    exhaust: 'stock',
    badge: 'rookie',
  }), new Date().toISOString())
  const userId = Number(result.lastInsertRowid)
  db.prepare(`
    INSERT INTO motorcycles (user_id, brand, model, year, mileage, last_service_date)
    VALUES (?, 'Honda', 'Beat', 2020, 0, NULL)
  `).run(userId)
  setSession(res, userId)
  res.json({ user: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(userId)) })
})

app.post('/api/auth/login', (req, res) => {
  const username = String(req.body.username || '').trim().toLowerCase()
  const password = String(req.body.password || '')
  const user = db.prepare('SELECT * FROM users WHERE username = ? AND deleted_at IS NULL').get(username)
  if (!user || !verifyPassword(password, user.password_salt, user.password_hash)) {
    return res.status(401).json({ error: 'Username atau kata sandi salah.' })
  }
  setSession(res, user.id)
  touchActivity(user.id)
  res.json({ user: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(user.id)) })
})

app.post('/api/auth/logout', (req, res) => {
  const token = req.cookies.sb_session
  if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token)
  res.clearCookie('sb_session')
  res.json({ ok: true })
})

app.get('/api/me', requireUser, (req, res) => {
  res.json({ user: publicUser(req.user) })
})

app.patch('/api/me', requireUser, (req, res) => {
  const lang = req.body.lang === 'en' ? 'en' : req.body.lang === 'id' ? 'id' : req.user.lang
  const displayName = req.body.displayName ? String(req.body.displayName).trim() : req.user.display_name
  const cosmetics = req.body.cosmetics ? JSON.stringify(req.body.cosmetics) : req.user.cosmetics
  db.prepare('UPDATE users SET lang = ?, display_name = ?, cosmetics = ? WHERE id = ?').run(
    lang,
    displayName,
    cosmetics,
    req.user.id,
  )
  res.json({ user: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id)) })
})

app.get('/api/home', requireUser, (req, res) => {
  const today = todayJakarta()
  evaluateAchievements(req.user.id)
  const user = publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id))
  const goals = db.prepare('SELECT * FROM savings_goals WHERE user_id = ? ORDER BY id').all(req.user.id).map((goal) => goalView(goal, today))
  const emergency = goals.find((goal) => goal.category === 'emergency_repair' || goal.category === 'general_emergency') || goals[0] || null
  const quests = questList(req.user.id, today)
  const reminders = db.prepare(`
    SELECT * FROM maintenance_reminders WHERE user_id = ? AND done = 0 ORDER BY due_date LIMIT 3
  `).all(req.user.id)
  const weekStartDate = weekStart(today)
  const finance = db.prepare('SELECT kind, amount FROM finance_entries WHERE user_id = ? AND entry_date >= ?').all(req.user.id, weekStartDate)
  const achievements = db.prepare(`
    SELECT a.slug, a.title_id, a.title_en, ua.earned_at
    FROM user_achievements ua JOIN achievements a ON a.id = ua.achievement_id
    WHERE ua.user_id = ? ORDER BY ua.earned_at DESC LIMIT 4
  `).all(req.user.id)
  const announcements = db.prepare('SELECT * FROM announcements ORDER BY id DESC LIMIT 2').all()
  res.json({
    user,
    emergency,
    quests,
    reminders,
    weekly: financeSummary(finance),
    achievements,
    announcements,
    disclaimer: 'Catatan tabungan ini dicatat sendiri oleh pengguna dan bukan uang yang disimpan oleh Simpan Bareng.',
  })
})

function weekStart(today) {
  const date = new Date(`${today}T12:00:00`)
  const day = date.getDay()
  date.setDate(date.getDate() + (day === 0 ? -6 : 1 - day))
  return date.toISOString().slice(0, 10)
}

function questList(userId, today) {
  const templates = db.prepare('SELECT * FROM quest_templates WHERE active = 1 ORDER BY id').all()
  return templates.map((quest) => {
    const key = quest.cadence === 'weekly'
      ? `W:${weekStart(today)}`
      : quest.cadence === 'once'
        ? 'ONCE'
        : `D:${today}`
    const done = db.prepare(`
      SELECT id FROM quest_completions WHERE user_id = ? AND quest_id = ? AND period_key = ?
    `).get(userId, quest.id, key)
    return {
      id: quest.id,
      slug: quest.slug,
      titleId: quest.title_id,
      titleEn: quest.title_en,
      cadence: quest.cadence,
      conditionKey: quest.condition_key,
      xp: quest.xp,
      gears: quest.gears,
      ready: conditionMet(userId, quest.condition_key, today),
      completed: Boolean(done),
    }
  })
}

app.get('/api/quests', requireUser, (req, res) => {
  res.json({ quests: questList(req.user.id, todayJakarta()), caps: getCaps() })
})

app.post('/api/quests/:id/complete', requireUser, (req, res) => {
  const result = grantQuest(req.user.id, Number(req.params.id))
  if (!result.ok) return res.status(400).json(result)
  res.json(result)
})

app.get('/api/savings', requireUser, (req, res) => {
  const today = todayJakarta()
  const goals = db.prepare('SELECT * FROM savings_goals WHERE user_id = ? ORDER BY id DESC').all(req.user.id).map((goal) => {
    const entries = db.prepare('SELECT * FROM savings_entries WHERE goal_id = ? ORDER BY id DESC').all(goal.id)
    return { ...goalView(goal, today), entries }
  })
  res.json({
    goals,
    disclaimer: 'Saldo ini adalah catatan tabungan yang kamu pegang sendiri, bukan dana yang disimpan Simpan Bareng.',
  })
})

app.post('/api/savings', requireUser, (req, res) => {
  const title = String(req.body.title || '').trim()
  const category = String(req.body.category || 'custom')
  const targetAmount = Math.round(Number(req.body.targetAmount || 0))
  const targetDate = req.body.targetDate ? String(req.body.targetDate) : null
  const cadence = req.body.cadence === 'weekly' ? 'weekly' : 'daily'
  if (!title || targetAmount <= 0) return res.status(400).json({ error: 'Judul dan target wajib diisi.' })
  const result = db.prepare(`
    INSERT INTO savings_goals (user_id, title, category, target_amount, target_date, cadence, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(req.user.id, title, category, targetAmount, targetDate, cadence, new Date().toISOString())
  res.json({ id: Number(result.lastInsertRowid) })
})

app.patch('/api/savings/:id', requireUser, (req, res) => {
  const goal = db.prepare('SELECT * FROM savings_goals WHERE id = ? AND user_id = ?').get(Number(req.params.id), req.user.id)
  if (!goal) return res.status(404).json({ error: 'Tujuan tidak ditemukan.' })
  db.prepare(`
    UPDATE savings_goals SET title = ?, category = ?, target_amount = ?, target_date = ?, cadence = ? WHERE id = ?
  `).run(
    String(req.body.title || goal.title),
    String(req.body.category || goal.category),
    Math.round(Number(req.body.targetAmount ?? goal.target_amount)),
    req.body.targetDate === undefined ? goal.target_date : req.body.targetDate,
    req.body.cadence === 'weekly' ? 'weekly' : goal.cadence,
    goal.id,
  )
  res.json({ ok: true })
})

app.post('/api/savings/:id/entries', requireUser, (req, res) => {
  const goal = db.prepare('SELECT * FROM savings_goals WHERE id = ? AND user_id = ?').get(Number(req.params.id), req.user.id)
  if (!goal) return res.status(404).json({ error: 'Tujuan tidak ditemukan.' })
  const amount = Math.round(Number(req.body.amount || 0))
  if (amount === 0) return res.status(400).json({ error: 'Nominal tidak boleh nol.' })
  const entryDate = String(req.body.entryDate || todayJakarta())
  const note = String(req.body.note || '')
  db.prepare(`
    INSERT INTO savings_entries (user_id, goal_id, amount, note, entry_date, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(req.user.id, goal.id, amount, note, entryDate, new Date().toISOString())
  db.prepare('UPDATE savings_goals SET current_amount = MAX(0, current_amount + ?) WHERE id = ?').run(amount, goal.id)
  if (amount > 0) {
    db.prepare(`
      INSERT INTO finance_entries (user_id, kind, amount, note, entry_date, created_at)
      VALUES (?, 'savings', ?, ?, ?, ?)
    `).run(req.user.id, amount, note || goal.title, entryDate, new Date().toISOString())
  }
  evaluateAchievements(req.user.id)
  res.json({ ok: true })
})

app.patch('/api/savings/entries/:id', requireUser, (req, res) => {
  const entry = db.prepare('SELECT * FROM savings_entries WHERE id = ? AND user_id = ?').get(Number(req.params.id), req.user.id)
  if (!entry) return res.status(404).json({ error: 'Catatan tidak ditemukan.' })
  const amount = Math.round(Number(req.body.amount ?? entry.amount))
  const delta = amount - entry.amount
  db.prepare('UPDATE savings_entries SET amount = ?, note = ? WHERE id = ?').run(amount, String(req.body.note ?? entry.note), entry.id)
  db.prepare('UPDATE savings_goals SET current_amount = MAX(0, current_amount + ?) WHERE id = ?').run(delta, entry.goal_id)
  res.json({ ok: true })
})

app.get('/api/finance', requireUser, (req, res) => {
  const today = todayJakarta()
  const month = today.slice(0, 7)
  const entries = db.prepare('SELECT * FROM finance_entries WHERE user_id = ? ORDER BY entry_date DESC, id DESC').all(req.user.id)
  const todayEntries = entries.filter((entry) => entry.entry_date === today)
  const weekEntries = entries.filter((entry) => entry.entry_date >= weekStart(today))
  const monthEntries = entries.filter((entry) => entry.entry_date.startsWith(month))
  const maintenance = entries.filter((entry) => entry.kind === 'maintenance')
  const avgMaintenance = maintenance.length
    ? Math.round(maintenance.reduce((sum, entry) => sum + entry.amount, 0) / maintenance.length)
    : 0
  const goals = db.prepare('SELECT current_amount, target_amount FROM savings_goals WHERE user_id = ?').all(req.user.id)
  const saved = goals.reduce((sum, goal) => sum + goal.current_amount, 0)
  const target = goals.reduce((sum, goal) => sum + goal.target_amount, 0)
  res.json({
    entries,
    today: financeSummary(todayEntries),
    week: financeSummary(weekEntries),
    month: financeSummary(monthEntries),
    avgMaintenance,
    savingsProgress: goalProgress(saved, target || 1),
    disclaimer: 'Pemasukan, pengeluaran, dan tabungan dicatat terpisah. Setoran tabungan tidak dihitung sebagai biaya operasional.',
  })
})

app.post('/api/finance', requireUser, (req, res) => {
  const kind = String(req.body.kind || '')
  const allowed = ['income', 'fuel', 'food', 'maintenance', 'other', 'savings']
  const amount = Math.round(Number(req.body.amount || 0))
  if (!allowed.includes(kind) || amount <= 0) return res.status(400).json({ error: 'Jenis dan nominal wajib valid.' })
  db.prepare(`
    INSERT INTO finance_entries (user_id, kind, amount, note, entry_date, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(req.user.id, kind, amount, String(req.body.note || ''), String(req.body.entryDate || todayJakarta()), new Date().toISOString())
  res.json({ ok: true })
})

app.get('/api/garage', requireUser, (req, res) => {
  const bike = db.prepare('SELECT * FROM motorcycles WHERE user_id = ?').get(req.user.id)
  const history = db.prepare('SELECT * FROM maintenance_records WHERE user_id = ? ORDER BY service_date DESC').all(req.user.id)
  const reminders = db.prepare('SELECT * FROM maintenance_reminders WHERE user_id = ? ORDER BY due_date').all(req.user.id)
  const fuel = db.prepare(`
    SELECT * FROM finance_entries WHERE user_id = ? AND kind = 'fuel' ORDER BY entry_date DESC LIMIT 12
  `).all(req.user.id)
  const user = publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id))
  res.json({ bike, history, reminders, fuel, cosmetics: user.cosmetics, level: user.level })
})

app.put('/api/garage', requireUser, (req, res) => {
  const brand = String(req.body.brand || '').trim()
  const model = String(req.body.model || '').trim()
  const year = Number(req.body.year || 0)
  const mileage = Math.max(0, Math.round(Number(req.body.mileage || 0)))
  const lastServiceDate = req.body.lastServiceDate ? String(req.body.lastServiceDate) : null
  if (!brand || !model || year < 1990) return res.status(400).json({ error: 'Data motor belum lengkap.' })
  const existing = db.prepare('SELECT id FROM motorcycles WHERE user_id = ?').get(req.user.id)
  if (existing) {
    db.prepare(`
      UPDATE motorcycles SET brand = ?, model = ?, year = ?, mileage = ?, last_service_date = ?, mileage_updated_on = ?
      WHERE user_id = ?
    `).run(brand, model, year, mileage, lastServiceDate, todayJakarta(), req.user.id)
  } else {
    db.prepare(`
      INSERT INTO motorcycles (user_id, brand, model, year, mileage, last_service_date, mileage_updated_on)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(req.user.id, brand, model, year, mileage, lastServiceDate, todayJakarta())
  }
  res.json({ ok: true })
})

app.post('/api/garage/checkin', requireUser, (req, res) => {
  db.prepare(`
    INSERT INTO checkins (user_id, entry_date, notes) VALUES (?, ?, ?)
    ON CONFLICT(user_id, entry_date) DO UPDATE SET notes = excluded.notes
  `).run(req.user.id, todayJakarta(), String(req.body.notes || 'Kondisi motor dicek saat berhenti.'))
  evaluateAchievements(req.user.id)
  res.json({ ok: true })
})

app.post('/api/garage/maintenance', requireUser, (req, res) => {
  const title = String(req.body.title || '').trim()
  const cost = Math.max(0, Math.round(Number(req.body.cost || 0)))
  if (!title) return res.status(400).json({ error: 'Judul servis wajib diisi.' })
  db.prepare(`
    INSERT INTO maintenance_records (user_id, title, cost, service_date, notes)
    VALUES (?, ?, ?, ?, ?)
  `).run(req.user.id, title, cost, String(req.body.serviceDate || todayJakarta()), String(req.body.notes || ''))
  if (cost > 0) {
    db.prepare(`
      INSERT INTO finance_entries (user_id, kind, amount, note, entry_date, created_at)
      VALUES (?, 'maintenance', ?, ?, ?, ?)
    `).run(req.user.id, cost, title, String(req.body.serviceDate || todayJakarta()), new Date().toISOString())
  }
  res.json({ ok: true })
})

app.post('/api/garage/reminders', requireUser, (req, res) => {
  const title = String(req.body.title || '').trim()
  const dueDate = String(req.body.dueDate || '')
  const estimatedCost = Math.max(0, Math.round(Number(req.body.estimatedCost || 0)))
  if (!title || !dueDate) return res.status(400).json({ error: 'Judul dan tanggal wajib diisi.' })
  db.prepare(`
    INSERT INTO maintenance_reminders (user_id, title, due_date, estimated_cost, interval_km, notes)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(req.user.id, title, dueDate, estimatedCost, req.body.intervalKm ? Number(req.body.intervalKm) : null, String(req.body.notes || ''))
  res.json({ ok: true })
})

app.post('/api/garage/reminders/:id/goal', requireUser, (req, res) => {
  const reminder = db.prepare('SELECT * FROM maintenance_reminders WHERE id = ? AND user_id = ?').get(Number(req.params.id), req.user.id)
  if (!reminder) return res.status(404).json({ error: 'Pengingat tidak ditemukan.' })
  const today = todayJakarta()
  const days = daysUntil(today, reminder.due_date)
  const result = db.prepare(`
    INSERT INTO savings_goals (user_id, title, category, target_amount, target_date, cadence, created_at)
    VALUES (?, ?, 'servicing', ?, ?, 'daily', ?)
  `).run(req.user.id, reminder.title, reminder.estimated_cost, reminder.due_date, new Date().toISOString())
  res.json({
    id: Number(result.lastInsertRowid),
    suggestedDaily: suggestedContribution(reminder.estimated_cost, days, 'daily'),
    days,
  })
})

app.get('/api/profile', requireUser, (req, res) => {
  evaluateAchievements(req.user.id)
  const user = publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id))
  const achievements = db.prepare(`
    SELECT a.*, ua.earned_at
    FROM achievements a
    LEFT JOIN user_achievements ua ON ua.achievement_id = a.id AND ua.user_id = ?
    ORDER BY a.id
  `).all(req.user.id)
  const ledger = db.prepare('SELECT * FROM reward_ledger WHERE user_id = ? ORDER BY id DESC LIMIT 40').all(req.user.id)
  const campaigns = db.prepare('SELECT * FROM campaigns ORDER BY id DESC').all()
  res.json({ user, achievements, ledger, campaigns })
})

app.get('/api/community', requireUser, (req, res) => {
  const groups = db.prepare(`
    SELECT g.* FROM groups g
    JOIN group_members gm ON gm.group_id = g.id
    WHERE gm.user_id = ?
  `).all(req.user.id).map((group) => {
    const members = db.prepare(`
      SELECT u.display_name, u.xp FROM users u
      JOIN group_members gm ON gm.user_id = u.id
      WHERE gm.group_id = ? AND u.deleted_at IS NULL
    `).all(group.id)
    const messages = db.prepare(`
      SELECT m.body, m.created_at, u.display_name
      FROM group_messages m JOIN users u ON u.id = m.user_id
      WHERE m.group_id = ? ORDER BY m.id DESC LIMIT 20
    `).all(group.id)
    const challenges = db.prepare('SELECT * FROM challenges WHERE group_id = ?').all(group.id).map((challenge) => {
      const joined = db.prepare('SELECT COUNT(*) AS n FROM challenge_members WHERE challenge_id = ?').get(challenge.id)
      const mine = db.prepare('SELECT user_id FROM challenge_members WHERE challenge_id = ? AND user_id = ?').get(challenge.id, req.user.id)
      return { ...challenge, members: Number(joined.n), joined: Boolean(mine) }
    })
    const questsDone = db.prepare(`
      SELECT COUNT(*) AS n FROM quest_completions qc
      JOIN group_members gm ON gm.user_id = qc.user_id
      WHERE gm.group_id = ?
    `).get(group.id)
    return {
      id: group.id,
      name: group.name,
      inviteCode: group.invite_code,
      members: members.map((member) => ({ displayName: member.display_name, level: levelFromXp(member.xp).level })),
      messages,
      challenges,
      questsCompleted: Number(questsDone.n),
    }
  })
  res.json({
    groups,
    note: 'Komunitas menampilkan semangat dan penyelesaian misi, tanpa saldo atau pemasukan anggota.',
  })
})

app.post('/api/community/groups', requireUser, (req, res) => {
  const name = String(req.body.name || '').trim()
  if (name.length < 3) return res.status(400).json({ error: 'Nama grup minimal 3 karakter.' })
  const code = randomBytes(3).toString('hex').toUpperCase()
  const id = Number(db.prepare(`
    INSERT INTO groups (name, invite_code, created_by, created_at) VALUES (?, ?, ?, ?)
  `).run(name, code, req.user.id, new Date().toISOString()).lastInsertRowid)
  db.prepare('INSERT INTO group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)').run(id, req.user.id, new Date().toISOString())
  res.json({ id, inviteCode: code })
})

app.post('/api/community/join', requireUser, (req, res) => {
  const group = db.prepare('SELECT * FROM groups WHERE invite_code = ?').get(String(req.body.inviteCode || '').trim().toUpperCase())
  if (!group) return res.status(404).json({ error: 'Kode undangan tidak ditemukan.' })
  db.prepare('INSERT OR IGNORE INTO group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)').run(
    group.id,
    req.user.id,
    new Date().toISOString(),
  )
  res.json({ ok: true })
})

app.post('/api/community/groups/:id/messages', requireUser, (req, res) => {
  const member = db.prepare('SELECT user_id FROM group_members WHERE group_id = ? AND user_id = ?').get(Number(req.params.id), req.user.id)
  if (!member) return res.status(403).json({ error: 'Kamu belum bergabung di grup ini.' })
  const body = String(req.body.body || '').trim()
  if (!body) return res.status(400).json({ error: 'Pesan kosong.' })
  db.prepare('INSERT INTO group_messages (group_id, user_id, body, created_at) VALUES (?, ?, ?, ?)').run(
    Number(req.params.id),
    req.user.id,
    body.slice(0, 240),
    new Date().toISOString(),
  )
  res.json({ ok: true })
})

app.post('/api/community/challenges', requireUser, (req, res) => {
  const groupId = Number(req.body.groupId)
  const member = db.prepare('SELECT user_id FROM group_members WHERE group_id = ? AND user_id = ?').get(groupId, req.user.id)
  if (!member) return res.status(403).json({ error: 'Bukan anggota grup.' })
  const title = String(req.body.title || '').trim()
  if (!title) return res.status(400).json({ error: 'Judul tantangan wajib diisi.' })
  const id = Number(db.prepare('INSERT INTO challenges (group_id, title, created_at) VALUES (?, ?, ?)').run(
    groupId,
    title,
    new Date().toISOString(),
  ).lastInsertRowid)
  db.prepare('INSERT INTO challenge_members (challenge_id, user_id, joined_at) VALUES (?, ?, ?)').run(id, req.user.id, new Date().toISOString())
  res.json({ id })
})

app.post('/api/community/challenges/:id/join', requireUser, (req, res) => {
  db.prepare('INSERT OR IGNORE INTO challenge_members (challenge_id, user_id, joined_at) VALUES (?, ?, ?)').run(
    Number(req.params.id),
    req.user.id,
    new Date().toISOString(),
  )
  res.json({ ok: true })
})

app.get('/api/export', requireUser, (req, res) => {
  const format = req.query.format === 'csv' ? 'csv' : 'json'
  const payload = {
    user: publicUser(req.user),
    goals: db.prepare('SELECT * FROM savings_goals WHERE user_id = ?').all(req.user.id),
    savings: db.prepare('SELECT * FROM savings_entries WHERE user_id = ?').all(req.user.id),
    finance: db.prepare('SELECT * FROM finance_entries WHERE user_id = ?').all(req.user.id),
    motorcycle: db.prepare('SELECT * FROM motorcycles WHERE user_id = ?').get(req.user.id),
    maintenance: db.prepare('SELECT * FROM maintenance_records WHERE user_id = ?').all(req.user.id),
    ledger: db.prepare('SELECT * FROM reward_ledger WHERE user_id = ?').all(req.user.id),
  }
  if (format === 'json') {
    res.setHeader('Content-Disposition', 'attachment; filename="simpan-bareng-export.json"')
    return res.json(payload)
  }
  const lines = ['section,field,value']
  for (const entry of payload.finance) {
    lines.push(`finance,${entry.kind},${entry.amount}`)
  }
  for (const goal of payload.goals) {
    lines.push(`goal,${goal.title},${goal.current_amount}/${goal.target_amount}`)
  }
  res.setHeader('Content-Type', 'text/csv')
  res.setHeader('Content-Disposition', 'attachment; filename="simpan-bareng-export.csv"')
  res.send(lines.join('\n'))
})

app.delete('/api/account', requireUser, (req, res) => {
  db.prepare('UPDATE users SET deleted_at = ?, email = ?, username = ? WHERE id = ?').run(
    new Date().toISOString(),
    `deleted-${req.user.id}@invalid.local`,
    `deleted-${req.user.id}`,
    req.user.id,
  )
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(req.user.id)
  res.clearCookie('sb_session')
  res.json({ ok: true })
})

app.get('/api/admin/overview', requireUser, requireAdmin, (_req, res) => {
  const registered = Number(db.prepare('SELECT COUNT(*) AS n FROM users WHERE deleted_at IS NULL').get().n)
  const active = Number(db.prepare('SELECT COUNT(*) AS n FROM users WHERE deleted_at IS NULL AND last_active_date = ?').get(todayJakarta()).n)
  const weekAgo = new Date(`${todayJakarta()}T12:00:00`)
  weekAgo.setDate(weekAgo.getDate() - 6)
  const weeklyActive = Number(db.prepare('SELECT COUNT(*) AS n FROM users WHERE deleted_at IS NULL AND last_active_date >= ?').get(weekAgo.toISOString().slice(0, 10)).n)
  const quests = db.prepare(`
    SELECT qt.slug, COUNT(qc.id) AS completions
    FROM quest_templates qt
    LEFT JOIN quest_completions qc ON qc.quest_id = qt.id
    GROUP BY qt.id
  `).all()
  const suspicious = db.prepare(`
    SELECT u.username, COUNT(rl.id) AS rewards
    FROM reward_ledger rl JOIN users u ON u.id = rl.user_id
    WHERE rl.created_at >= ?
    GROUP BY rl.user_id
    HAVING rewards >= 8
  `).all(`${todayJakarta()}T00:00:00.000Z`)
  res.json({
    registered,
    active,
    weeklyActive,
    quests,
    suspicious,
    caps: getCaps(),
    templates: db.prepare('SELECT * FROM quest_templates ORDER BY id').all(),
    achievements: db.prepare('SELECT * FROM achievements ORDER BY id').all(),
    announcements: db.prepare('SELECT * FROM announcements ORDER BY id DESC').all(),
    campaigns: db.prepare('SELECT * FROM campaigns ORDER BY id DESC').all(),
  })
})

app.patch('/api/admin/quests/:id', requireUser, requireAdmin, (req, res) => {
  const quest = db.prepare('SELECT * FROM quest_templates WHERE id = ?').get(Number(req.params.id))
  if (!quest) return res.status(404).json({ error: 'Misi tidak ditemukan.' })
  db.prepare('UPDATE quest_templates SET xp = ?, gears = ?, active = ?, title_id = ?, title_en = ? WHERE id = ?').run(
    Math.max(0, Number(req.body.xp ?? quest.xp)),
    Math.max(0, Number(req.body.gears ?? quest.gears)),
    req.body.active === undefined ? quest.active : req.body.active ? 1 : 0,
    String(req.body.titleId || quest.title_id),
    String(req.body.titleEn || quest.title_en),
    quest.id,
  )
  res.json({ ok: true })
})

app.post('/api/admin/achievements', requireUser, requireAdmin, (req, res) => {
  const title = String(req.body.title || '').trim()
  if (!title) return res.status(400).json({ error: 'Judul wajib diisi.' })
  const slug = `custom_${Date.now()}`
  db.prepare(`
    INSERT INTO achievements (slug, title_id, title_en, description_id, description_en, rule_key)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(slug, title, title, String(req.body.description || title), String(req.body.description || title), `custom:${slug}`)
  res.json({ ok: true })
})

app.post('/api/admin/announcements', requireUser, requireAdmin, (req, res) => {
  const title = String(req.body.title || '').trim()
  const body = String(req.body.body || '').trim()
  if (!title || !body) return res.status(400).json({ error: 'Pengumuman belum lengkap.' })
  db.prepare('INSERT INTO announcements (title, body, created_at) VALUES (?, ?, ?)').run(title, body, new Date().toISOString())
  res.json({ ok: true })
})

app.post('/api/admin/campaigns', requireUser, requireAdmin, (req, res) => {
  const title = String(req.body.title || '').trim()
  const body = String(req.body.body || '').trim()
  if (!title || !body) return res.status(400).json({ error: 'Kampanye belum lengkap.' })
  db.prepare('INSERT INTO campaigns (title, body, status, created_at) VALUES (?, ?, ?, ?)').run(
    title,
    body,
    'preview',
    new Date().toISOString(),
  )
  res.json({ ok: true })
})

app.patch('/api/admin/caps', requireUser, requireAdmin, (req, res) => {
  const update = db.prepare('UPDATE settings SET value = ? WHERE key = ?')
  for (const key of ['dailyXp', 'weeklyXp', 'dailyGears', 'weeklyGears']) {
    if (req.body[key] !== undefined) update.run(String(Math.max(0, Number(req.body[key]))), key)
  }
  res.json({ caps: getCaps() })
})

const dist = join(root, 'dist')
if (existsSync(dist)) {
  app.use(express.static(dist))
  app.get(/.*/, (req, res, next) => {
    if (req.path.startsWith('/api')) return next()
    res.sendFile(join(dist, 'index.html'))
  })
}

app.listen(port, '0.0.0.0', () => {
  console.log(`Simpan Bareng API on ${port}`)
})
