import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dir = mkdtempSync(join(tmpdir(), 'sb-test-'))
process.env.SB_DB = join(dir, 'test.sqlite')

const { initDb, db, todayJakarta } = await import('../server/db.js')
const { grantQuest } = await import('../server/rewards.js')

initDb()

function driverId() {
  return db.prepare('SELECT id FROM users WHERE username = ?').get('budi').id
}

test('duplicate quest rewards are rejected for the same period', () => {
  const userId = driverId()
  const today = todayJakarta()
  db.prepare(`
    INSERT INTO savings_entries (user_id, goal_id, amount, note, entry_date, created_at)
    VALUES (?, 1, 10000, 'test', ?, ?)
  `).run(userId, today, new Date().toISOString())

  const quest = db.prepare('SELECT id FROM quest_templates WHERE slug = ?').get('daily_savings')
  const first = grantQuest(userId, quest.id)
  const second = grantQuest(userId, quest.id)
  assert.equal(first.ok, true)
  assert.equal(second.ok, false)
  assert.match(second.error, /sudah diambil/)
})

test('daily reward cap prevents extra XP after the limit', () => {
  const userId = driverId()
  db.prepare('UPDATE settings SET value = ? WHERE key = ?').run('0', 'dailyXp')
  db.prepare('UPDATE settings SET value = ? WHERE key = ?').run('0', 'dailyGears')
  db.prepare(`
    INSERT INTO finance_entries (user_id, kind, amount, note, entry_date, created_at)
    VALUES (?, 'fuel', 10000, 'cap', ?, ?)
  `).run(userId, todayJakarta(), new Date().toISOString())
  const quest = db.prepare('SELECT id FROM quest_templates WHERE slug = ?').get('daily_finance')
  const result = grantQuest(userId, quest.id)
  assert.equal(result.ok, false)
})
