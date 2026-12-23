import test from 'node:test'
import assert from 'node:assert/strict'
import {
  applyRewardCaps,
  financeSummary,
  goalProgress,
  levelFromXp,
  netEarnings,
  periodKey,
  rankForLevel,
  suggestedContribution,
} from '../shared/logic.js'

test('suggested daily contribution for a Rp 300.000 tire goal in 30 days is Rp 10.000', () => {
  assert.equal(suggestedContribution(300000, 30, 'daily'), 10000)
  assert.equal(suggestedContribution(300000, 30, 'weekly'), 70000)
})

test('goal progress and remaining savings stay within bounds', () => {
  assert.equal(goalProgress(150000, 300000), 50)
  assert.equal(goalProgress(400000, 300000), 100)
})

test('net earnings exclude savings contributions to avoid double counting', () => {
  const entries = [
    { kind: 'income', amount: 200000 },
    { kind: 'fuel', amount: 30000 },
    { kind: 'food', amount: 20000 },
    { kind: 'maintenance', amount: 10000 },
    { kind: 'other', amount: 5000 },
    { kind: 'savings', amount: 25000 },
  ]
  assert.equal(netEarnings(entries), 135000)
  const summary = financeSummary(entries)
  assert.equal(summary.savings, 25000)
  assert.equal(summary.operating, 65000)
  assert.equal(summary.net, 135000)
})

test('driver ranks follow the brief thresholds', () => {
  assert.equal(rankForLevel(1).id, 'rookie')
  assert.equal(rankForLevel(5).id, 'street')
  assert.equal(rankForLevel(10).id, 'warrior')
  assert.equal(rankForLevel(20).id, 'master')
  assert.equal(rankForLevel(35).id, 'legend')
  assert.equal(rankForLevel(50).id, 'chainbreaker')
})

test('XP permanently advances levels and is never spent by the formula', () => {
  const start = levelFromXp(0)
  assert.equal(start.level, 1)
  const later = levelFromXp(500)
  assert.ok(later.level > start.level)
  assert.equal(levelFromXp(500).level, later.level)
})

test('reward caps trim XP and Gears without going negative', () => {
  const granted = applyRewardCaps({
    xp: 50,
    gears: 15,
    earnedTodayXp: 100,
    earnedTodayGears: 25,
    earnedWeekXp: 100,
    earnedWeekGears: 25,
    caps: { dailyXp: 120, weeklyXp: 400, dailyGears: 30, weeklyGears: 100 },
  })
  assert.equal(granted.xp, 20)
  assert.equal(granted.gears, 5)
})

test('period keys separate daily and weekly reward windows', () => {
  assert.equal(periodKey('daily', '2026-12-19'), 'D:2026-12-19')
  assert.equal(periodKey('once', '2026-12-19'), 'ONCE')
  assert.match(periodKey('weekly', '2026-12-19'), /^W:/)
})
