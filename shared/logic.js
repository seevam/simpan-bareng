export const RANKS = [
  { id: 'rookie', min: 1, max: 4, idTitle: 'Rookie Rider', enTitle: 'Rookie Rider' },
  { id: 'street', min: 5, max: 9, idTitle: 'Street Rider', enTitle: 'Street Rider' },
  { id: 'warrior', min: 10, max: 19, idTitle: 'Road Warrior', enTitle: 'Road Warrior' },
  { id: 'master', min: 20, max: 34, idTitle: 'Gear Master', enTitle: 'Gear Master' },
  { id: 'legend', min: 35, max: 49, idTitle: 'Road Legend', enTitle: 'Road Legend' },
  { id: 'chainbreaker', min: 50, max: 999, idTitle: 'Chainbreaker', enTitle: 'Chainbreaker' },
]

export function xpToAdvance(level) {
  return 80 + level * 25
}

export function levelFromXp(totalXp) {
  let level = 1
  let remaining = Math.max(0, Math.floor(totalXp))
  while (level < 99 && remaining >= xpToAdvance(level)) {
    remaining -= xpToAdvance(level)
    level += 1
  }
  return {
    level,
    xpIntoLevel: remaining,
    xpToNext: xpToAdvance(level),
  }
}

export function rankForLevel(level) {
  return RANKS.find((rank) => level >= rank.min && level <= rank.max) ?? RANKS[RANKS.length - 1]
}

export function goalProgress(current, target) {
  if (!target || target <= 0) return 0
  return Math.min(100, Math.round((Math.max(0, current) / target) * 100))
}

export function remainingAmount(current, target) {
  return Math.max(0, Math.round(target) - Math.round(current))
}

export function daysUntil(fromIso, toIso) {
  const from = new Date(`${fromIso}T12:00:00`)
  const to = new Date(`${toIso}T12:00:00`)
  const diff = Math.ceil((to.getTime() - from.getTime()) / 86400000)
  return Math.max(1, diff)
}

export function suggestedContribution(remaining, days, cadence = 'daily') {
  const left = Math.max(0, Math.round(remaining))
  if (left === 0) return 0
  const daily = Math.ceil(left / Math.max(1, days))
  return cadence === 'weekly' ? daily * 7 : daily
}

export function sumByKind(entries, kind) {
  return entries.filter((entry) => entry.kind === kind).reduce((sum, entry) => sum + Number(entry.amount || 0), 0)
}

export function netEarnings(entries) {
  const income = sumByKind(entries, 'income')
  const operating =
    sumByKind(entries, 'fuel') +
    sumByKind(entries, 'food') +
    sumByKind(entries, 'maintenance') +
    sumByKind(entries, 'other')
  return income - operating
}

export function financeSummary(entries) {
  const income = sumByKind(entries, 'income')
  const fuel = sumByKind(entries, 'fuel')
  const food = sumByKind(entries, 'food')
  const maintenance = sumByKind(entries, 'maintenance')
  const other = sumByKind(entries, 'other')
  const savings = sumByKind(entries, 'savings')
  const operating = fuel + food + maintenance + other
  return {
    income,
    fuel,
    food,
    maintenance,
    other,
    savings,
    operating,
    net: income - operating,
  }
}

export function applyRewardCaps({ xp, gears, earnedTodayXp, earnedTodayGears, earnedWeekXp, earnedWeekGears, caps }) {
  const xpRoomDay = Math.max(0, caps.dailyXp - earnedTodayXp)
  const xpRoomWeek = Math.max(0, caps.weeklyXp - earnedWeekXp)
  const gearRoomDay = Math.max(0, caps.dailyGears - earnedTodayGears)
  const gearRoomWeek = Math.max(0, caps.weeklyGears - earnedWeekGears)
  return {
    xp: Math.max(0, Math.min(xp, xpRoomDay, xpRoomWeek)),
    gears: Math.max(0, Math.min(gears, gearRoomDay, gearRoomWeek)),
  }
}

export function periodKey(cadence, isoDate) {
  if (cadence === 'weekly') {
    const date = new Date(`${isoDate}T12:00:00`)
    const day = date.getDay()
    const mondayOffset = day === 0 ? -6 : 1 - day
    date.setDate(date.getDate() + mondayOffset)
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const dayNum = String(date.getDate()).padStart(2, '0')
    return `W:${year}-${month}-${dayNum}`
  }
  if (cadence === 'once') return 'ONCE'
  return `D:${isoDate}`
}

export function motorcycleTier(level) {
  return level >= 10 ? 'chainbreaker' : 'street'
}
