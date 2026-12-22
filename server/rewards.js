import { applyRewardCaps, levelFromXp, periodKey } from '../shared/logic.js'
import { db, getCaps, todayJakarta } from './db.js'

function earnedSince(userId, sinceIso) {
  const row = db.prepare(`
    SELECT COALESCE(SUM(xp), 0) AS xp, COALESCE(SUM(gears), 0) AS gears
    FROM reward_ledger
    WHERE user_id = ? AND created_at >= ?
  `).get(userId, sinceIso)
  return { xp: Number(row.xp), gears: Number(row.gears) }
}

function weekStartIso(today) {
  const date = new Date(`${today}T12:00:00`)
  const day = date.getDay()
  const mondayOffset = day === 0 ? -6 : 1 - day
  date.setDate(date.getDate() + mondayOffset)
  return `${date.toISOString().slice(0, 10)}T00:00:00.000Z`
}

export function conditionMet(userId, conditionKey, today = todayJakarta()) {
  if (conditionKey === 'daily_savings') {
    return Boolean(db.prepare('SELECT id FROM savings_entries WHERE user_id = ? AND entry_date = ?').get(userId, today))
  }
  if (conditionKey === 'daily_finance') {
    const income = db.prepare(`SELECT id FROM finance_entries WHERE user_id = ? AND entry_date = ? AND kind = 'income'`).get(userId, today)
    const expense = db.prepare(`
      SELECT id FROM finance_entries
      WHERE user_id = ? AND entry_date = ? AND kind IN ('fuel', 'food', 'maintenance', 'other')
    `).get(userId, today)
    return Boolean(income && expense)
  }
  if (conditionKey === 'daily_mileage') {
    const bike = db.prepare('SELECT mileage_updated_on FROM motorcycles WHERE user_id = ?').get(userId)
    return bike?.mileage_updated_on === today
  }
  if (conditionKey === 'daily_checkin') {
    return Boolean(db.prepare('SELECT id FROM checkins WHERE user_id = ? AND entry_date = ?').get(userId, today))
  }
  if (conditionKey === 'weekly_review') {
    const start = weekStartIso(today).slice(0, 10)
    const count = db.prepare(`
      SELECT COUNT(*) AS n FROM finance_entries WHERE user_id = ? AND entry_date >= ?
    `).get(userId, start)
    return Number(count.n) > 0
  }
  if (conditionKey === 'savings_milestone') {
    return Boolean(db.prepare(`
      SELECT id FROM savings_goals WHERE user_id = ? AND current_amount >= target_amount AND target_amount > 0
    `).get(userId))
  }
  return false
}

export function grantQuest(userId, questId) {
  const quest = db.prepare('SELECT * FROM quest_templates WHERE id = ? AND active = 1').get(questId)
  if (!quest) return { ok: false, error: 'Quest tidak ditemukan.' }
  const today = todayJakarta()
  if (!conditionMet(userId, quest.condition_key, today)) {
    return { ok: false, error: 'Selesaikan dulu aktivitas misi ini.', needsAction: quest.condition_key }
  }
  const key = periodKey(quest.cadence, today)
  const existing = db.prepare(`
    SELECT id FROM quest_completions WHERE user_id = ? AND quest_id = ? AND period_key = ?
  `).get(userId, questId, key)
  if (existing) return { ok: false, error: 'Hadiah misi ini sudah diambil.' }

  const caps = getCaps()
  const todayEarn = earnedSince(userId, `${today}T00:00:00.000Z`)
  const weekEarn = earnedSince(userId, weekStartIso(today))
  const granted = applyRewardCaps({
    xp: quest.xp,
    gears: quest.gears,
    earnedTodayXp: todayEarn.xp,
    earnedTodayGears: todayEarn.gears,
    earnedWeekXp: weekEarn.xp,
    earnedWeekGears: weekEarn.gears,
    caps,
  })
  if (granted.xp === 0 && granted.gears === 0) {
    return { ok: false, error: 'Batas hadiah harian atau mingguan sudah tercapai.' }
  }

  const now = new Date().toISOString()
  db.prepare(`
    INSERT INTO quest_completions (user_id, quest_id, period_key, xp, gears, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(userId, questId, key, granted.xp, granted.gears, now)
  db.prepare(`
    INSERT INTO reward_ledger (user_id, kind, xp, gears, reason, created_at)
    VALUES (?, 'quest', ?, ?, ?, ?)
  `).run(userId, granted.xp, granted.gears, quest.title_id, now)
  db.prepare('UPDATE users SET xp = xp + ?, gears = gears + ? WHERE id = ?').run(granted.xp, granted.gears, userId)
  touchActivity(userId, today)
  const unlocked = evaluateAchievements(userId)
  const user = db.prepare('SELECT xp, gears FROM users WHERE id = ?').get(userId)
  return {
    ok: true,
    granted,
    level: levelFromXp(user.xp),
    unlocked,
  }
}

export function touchActivity(userId, today = todayJakarta()) {
  const user = db.prepare('SELECT last_active_date, streak, best_streak FROM users WHERE id = ?').get(userId)
  if (!user) return
  if (user.last_active_date === today) return
  const yesterday = new Date(`${today}T12:00:00`)
  yesterday.setDate(yesterday.getDate() - 1)
  const yIso = yesterday.toISOString().slice(0, 10)
  const streak = user.last_active_date === yIso ? user.streak + 1 : 1
  db.prepare('UPDATE users SET last_active_date = ?, streak = ?, best_streak = ? WHERE id = ?').run(
    today,
    streak,
    Math.max(user.best_streak, streak),
    userId,
  )
}

export function evaluateAchievements(userId) {
  const unlocked = []
  const owned = new Set(
    db.prepare('SELECT achievement_id FROM user_achievements WHERE user_id = ?').all(userId).map((row) => row.achievement_id),
  )
  const achievements = db.prepare('SELECT * FROM achievements').all()
  const savingsCount = Number(db.prepare('SELECT COUNT(*) AS n FROM savings_entries WHERE user_id = ?').get(userId).n)
  const checkins = Number(db.prepare('SELECT COUNT(*) AS n FROM checkins WHERE user_id = ?').get(userId).n)
  const emergencyDone = db.prepare(`
    SELECT id FROM savings_goals
    WHERE user_id = ? AND category IN ('emergency_repair', 'general_emergency') AND current_amount >= target_amount
  `).get(userId)
  const reviews = Number(db.prepare(`
    SELECT COUNT(*) AS n FROM quest_completions qc
    JOIN quest_templates qt ON qt.id = qc.quest_id
    WHERE qc.user_id = ? AND qt.slug = 'weekly_review'
  `).get(userId).n)
  const major = db.prepare(`
    SELECT id FROM savings_goals
    WHERE user_id = ? AND category = 'emergency_repair' AND current_amount >= 1000000
  `).get(userId)
  const user = db.prepare('SELECT last_active_date, created_at FROM users WHERE id = ?').get(userId)
  const ledgerDays = db.prepare(`
    SELECT DISTINCT substr(created_at, 1, 10) AS day FROM reward_ledger WHERE user_id = ? ORDER BY day
  `).all(userId).map((row) => row.day)
  let comeback = false
  for (let i = 1; i < ledgerDays.length; i += 1) {
    const prev = new Date(`${ledgerDays[i - 1]}T12:00:00`)
    const next = new Date(`${ledgerDays[i]}T12:00:00`)
    if ((next - prev) / 86400000 >= 3) comeback = true
  }

  const rules = {
    first_savings: savingsCount >= 1,
    seven_checkins: checkins >= 7,
    emergency_goal: Boolean(emergencyDone),
    four_reviews: reviews >= 4,
    major_emergency: Boolean(major),
    comeback,
  }

  const now = new Date().toISOString()
  for (const achievement of achievements) {
    if (owned.has(achievement.id)) continue
    const passed = achievement.rule_key.startsWith('custom:')
      ? false
      : Boolean(rules[achievement.rule_key])
    if (!passed) continue
    db.prepare('INSERT INTO user_achievements (user_id, achievement_id, earned_at) VALUES (?, ?, ?)').run(
      userId,
      achievement.id,
      now,
    )
    unlocked.push(achievement)
  }
  void user
  return unlocked
}
