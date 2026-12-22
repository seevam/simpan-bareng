import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { levelFromXp } from '../shared/logic.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dbPath = process.env.SB_DB || join(root, 'data', 'simpan-bareng.sqlite')

mkdirSync(dirname(dbPath), { recursive: true })

export const db = new DatabaseSync(dbPath)
db.exec('PRAGMA foreign_keys = ON')
db.exec('PRAGMA journal_mode = WAL')

export function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  const hash = scryptSync(password, salt, 32).toString('hex')
  return { salt, hash }
}

export function verifyPassword(password, salt, hash) {
  const next = scryptSync(password, salt, 32)
  const prev = Buffer.from(hash, 'hex')
  return next.length === prev.length && timingSafeEqual(next, prev)
}

export function todayJakarta() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date())
}

export function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'driver',
      lang TEXT NOT NULL DEFAULT 'id',
      xp INTEGER NOT NULL DEFAULT 0,
      gears INTEGER NOT NULL DEFAULT 0,
      streak INTEGER NOT NULL DEFAULT 0,
      best_streak INTEGER NOT NULL DEFAULT 0,
      last_active_date TEXT,
      cosmetics TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      deleted_at TEXT
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS savings_goals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      target_amount INTEGER NOT NULL,
      current_amount INTEGER NOT NULL DEFAULT 0,
      target_date TEXT,
      cadence TEXT NOT NULL DEFAULT 'daily',
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS savings_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      goal_id INTEGER NOT NULL,
      amount INTEGER NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      entry_date TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (goal_id) REFERENCES savings_goals(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS finance_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      kind TEXT NOT NULL,
      amount INTEGER NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      entry_date TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS motorcycles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      brand TEXT NOT NULL,
      model TEXT NOT NULL,
      year INTEGER NOT NULL,
      mileage INTEGER NOT NULL DEFAULT 0,
      last_service_date TEXT,
      mileage_updated_on TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS maintenance_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      cost INTEGER NOT NULL DEFAULT 0,
      service_date TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS maintenance_reminders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      due_date TEXT NOT NULL,
      estimated_cost INTEGER NOT NULL DEFAULT 0,
      interval_km INTEGER,
      notes TEXT NOT NULL DEFAULT '',
      done INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS checkins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      entry_date TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      UNIQUE (user_id, entry_date),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS quest_templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title_id TEXT NOT NULL,
      title_en TEXT NOT NULL,
      cadence TEXT NOT NULL,
      condition_key TEXT NOT NULL,
      xp INTEGER NOT NULL,
      gears INTEGER NOT NULL,
      active INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS quest_completions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      quest_id INTEGER NOT NULL,
      period_key TEXT NOT NULL,
      xp INTEGER NOT NULL,
      gears INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE (user_id, quest_id, period_key),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS reward_ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      kind TEXT NOT NULL,
      xp INTEGER NOT NULL DEFAULT 0,
      gears INTEGER NOT NULL DEFAULT 0,
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS achievements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title_id TEXT NOT NULL,
      title_en TEXT NOT NULL,
      description_id TEXT NOT NULL,
      description_en TEXT NOT NULL,
      rule_key TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS user_achievements (
      user_id INTEGER NOT NULL,
      achievement_id INTEGER NOT NULL,
      earned_at TEXT NOT NULL,
      PRIMARY KEY (user_id, achievement_id)
    );
    CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'preview',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS groups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      invite_code TEXT NOT NULL UNIQUE,
      created_by INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS group_members (
      group_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      joined_at TEXT NOT NULL,
      PRIMARY KEY (group_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS group_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      group_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS challenges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      group_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS challenge_members (
      challenge_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      joined_at TEXT NOT NULL,
      PRIMARY KEY (challenge_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `)

  const defaults = {
    dailyXp: '120',
    weeklyXp: '400',
    dailyGears: '30',
    weeklyGears: '100',
  }
  const insertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)')
  for (const [key, value] of Object.entries(defaults)) insertSetting.run(key, value)

  seedCatalog()
  seedDemo()
}

function seedCatalog() {
  const quests = [
    ['daily_savings', 'Catat tabungan hari ini', 'Record today\'s savings', 'daily', 'daily_savings', 20, 5],
    ['daily_finance', 'Catat pemasukan dan pengeluaran', 'Record income and expenses', 'daily', 'daily_finance', 10, 2],
    ['daily_mileage', 'Perbarui kilometer motor', 'Update motorcycle mileage', 'daily', 'daily_mileage', 10, 2],
    ['daily_checkin', 'Cek kondisi motor saat berhenti', 'Complete a stationary motorcycle check-in', 'daily', 'daily_checkin', 15, 3],
    ['weekly_review', 'Tinjauan keuangan mingguan', 'Weekly financial review', 'weekly', 'weekly_review', 50, 15],
    ['savings_milestone', 'Capai tonggak tabungan', 'Reach a savings milestone', 'once', 'savings_milestone', 100, 25],
  ]
  const insertQuest = db.prepare(`
    INSERT OR IGNORE INTO quest_templates (slug, title_id, title_en, cadence, condition_key, xp, gears)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `)
  for (const quest of quests) insertQuest.run(...quest)

  const achievements = [
    ['first_gear', 'First Gear', 'First Gear', 'Catat setoran tabungan pertamamu.', 'Record your first savings contribution.', 'first_savings'],
    ['consistent_rider', 'Consistent Rider', 'Consistent Rider', 'Selesaikan tujuh check-in harian.', 'Complete seven daily check-ins.', 'seven_checkins'],
    ['prepared_rider', 'Prepared Rider', 'Prepared Rider', 'Selesaikan tujuan dana darurat.', 'Complete an emergency savings goal.', 'emergency_goal'],
    ['maintenance_master', 'Maintenance Master', 'Maintenance Master', 'Selesaikan empat tinjauan perawatan mingguan.', 'Complete four weekly maintenance reviews.', 'four_reviews'],
    ['chainbreaker', 'Chainbreaker', 'Chainbreaker', 'Capai tonggak besar dana darurat motor.', 'Reach a major motorcycle emergency savings milestone.', 'major_emergency'],
    ['comeback_rider', 'Comeback Rider', 'Comeback Rider', 'Kembali ke kebiasaan produktif setelah jeda.', 'Resume productive habits after a break.', 'comeback'],
  ]
  const insertAch = db.prepare(`
    INSERT OR IGNORE INTO achievements (slug, title_id, title_en, description_id, description_en, rule_key)
    VALUES (?, ?, ?, ?, ?, ?)
  `)
  for (const row of achievements) insertAch.run(...row)
}

function seedDemo() {
  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get('budi')
  if (existing) return

  const now = new Date().toISOString()
  const today = todayJakarta()
  const createUser = (username, email, name, password, role, xp, gears) => {
    const { salt, hash } = hashPassword(password)
    const result = db.prepare(`
      INSERT INTO users (username, email, display_name, password_hash, password_salt, role, xp, gears, streak, best_streak, last_active_date, cosmetics, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(username, email, name, hash, salt, role, xp, gears, 4, 6, today, JSON.stringify({
      livery: 'forest',
      accent: 'lime',
      windshield: true,
      exhaust: 'stock',
      badge: 'warrior',
      rack: true,
      tier: 'chainbreaker',
    }), now)
    return Number(result.lastInsertRowid)
  }

  const budi = createUser('budi', 'budi@simpanbareng.demo', 'Budi Santoso', 'ojol123', 'driver', 2400, 86)
  createUser('admin', 'admin@simpanbareng.demo', 'Admin Simpan Bareng', 'admin123', 'admin', 0, 0)

  db.prepare(`
    INSERT INTO motorcycles (user_id, brand, model, year, mileage, last_service_date, mileage_updated_on)
    VALUES (?, 'Honda', 'Beat Street', 2021, 28450, '2026-11-12', ?)
  `).run(budi, today)

  const goal = db.prepare(`
    INSERT INTO savings_goals (user_id, title, category, target_amount, current_amount, target_date, cadence, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `)
  const emergency = Number(goal.run(budi, 'Dana Darurat Motor', 'emergency_repair', 1000000, 420000, '2027-03-01', 'daily', now).lastInsertRowid)
  const tires = Number(goal.run(budi, 'Ganti Ban', 'tires', 300000, 90000, '2027-01-18', 'daily', now).lastInsertRowid)
  goal.run(budi, 'Servis Rutin', 'servicing', 250000, 80000, '2027-02-10', 'weekly', now)
  goal.run(budi, 'Ganti Oli', 'oil', 85000, 40000, '2027-01-05', 'daily', now)

  const entry = db.prepare(`
    INSERT INTO savings_entries (user_id, goal_id, amount, note, entry_date, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `)
  entry.run(budi, emergency, 20000, 'Sisihan order sore', '2026-12-18', now)
  entry.run(budi, tires, 15000, 'Sisihan harian', '2026-12-17', now)

  const finance = db.prepare(`
    INSERT INTO finance_entries (user_id, kind, amount, note, entry_date, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `)
  finance.run(budi, 'income', 185000, 'Order harian', '2026-12-18', now)
  finance.run(budi, 'fuel', 35000, 'Bensin', '2026-12-18', now)
  finance.run(budi, 'food', 25000, 'Makan', '2026-12-18', now)
  finance.run(budi, 'savings', 20000, 'Setoran dana darurat', '2026-12-18', now)
  finance.run(budi, 'income', 210000, 'Order harian', today, now)

  db.prepare(`
    INSERT INTO maintenance_records (user_id, title, cost, service_date, notes)
    VALUES (?, 'Servis rutin + oli', 95000, '2026-11-12', 'Bengkel langganan')
  `).run(budi)
  db.prepare(`
    INSERT INTO maintenance_reminders (user_id, title, due_date, estimated_cost, interval_km, notes)
    VALUES (?, 'Ganti ban depan', '2027-01-18', 300000, 12000, 'Perkiraan bengkel, bukan prediksi otomatis')
  `).run(budi)
  db.prepare(`
    INSERT INTO maintenance_reminders (user_id, title, due_date, estimated_cost, interval_km, notes)
    VALUES (?, 'Ganti oli berikutnya', '2027-01-05', 85000, 2000, 'Ikuti jadwal servis terakhir')
  `).run(budi)

  db.prepare('INSERT INTO checkins (user_id, entry_date, notes) VALUES (?, ?, ?)').run(budi, '2026-12-18', 'Ban dan rem aman')
  db.prepare(`
    INSERT INTO reward_ledger (user_id, kind, xp, gears, reason, created_at)
    VALUES (?, 'quest', 20, 5, 'Catat tabungan hari ini', ?)
  `).run(budi, now)

  db.prepare('INSERT INTO announcements (title, body, created_at) VALUES (?, ?, ?)').run(
    'Soft launch Simpan Bareng',
    'Catat tabunganmu sendiri. Simpan Bareng tidak menyimpan uang pengguna.',
    now,
  )
  db.prepare('INSERT INTO campaigns (title, body, status, created_at) VALUES (?, ?, ?, ?)').run(
    'Pratinjau diskon bengkel',
    'Penukaran Gears untuk mitra bengkel akan hadir setelah soft launch.',
    'preview',
    now,
  )

  const groupId = Number(db.prepare(`
    INSERT INTO groups (name, invite_code, created_by, created_at) VALUES (?, ?, ?, ?)
  `).run('Pejuang Aspal Selatan', 'ASPAL1', budi, now).lastInsertRowid)
  db.prepare('INSERT INTO group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)').run(groupId, budi, now)
  db.prepare('INSERT INTO group_messages (group_id, user_id, body, created_at) VALUES (?, ?, ?, ?)').run(
    groupId,
    budi,
    'Semangat menabung hari ini. Setiap setoran dihitung, berapa pun nominalnya.',
    now,
  )
  const challengeId = Number(db.prepare(`
    INSERT INTO challenges (group_id, title, created_at) VALUES (?, ?, ?)
  `).run(groupId, 'Tujuh hari mencatat tabungan', now).lastInsertRowid)
  db.prepare('INSERT INTO challenge_members (challenge_id, user_id, joined_at) VALUES (?, ?, ?)').run(challengeId, budi, now)

  const progress = levelFromXp(420)
  void progress
}

export function getCaps() {
  const rows = db.prepare('SELECT key, value FROM settings').all()
  const map = Object.fromEntries(rows.map((row) => [row.key, Number(row.value)]))
  return {
    dailyXp: map.dailyXp ?? 120,
    weeklyXp: map.weeklyXp ?? 400,
    dailyGears: map.dailyGears ?? 30,
    weeklyGears: map.weeklyGears ?? 100,
  }
}
