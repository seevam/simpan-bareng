export type Lang = 'id' | 'en'

export type Cosmetics = {
  livery: string
  accent: string
  windshield: boolean
  exhaust: string
  badge: string
  rack: boolean
  tier: 'street' | 'chainbreaker'
}

export type User = {
  id: number
  username: string
  email: string
  displayName: string
  role: 'driver' | 'admin'
  lang: Lang
  xp: number
  gears: number
  streak: number
  bestStreak: number
  lastActiveDate: string | null
  cosmetics: Cosmetics
  level: number
  xpIntoLevel: number
  xpToNext: number
  rankId: string
  rankTitle: { id: string; en: string }
}

export type Quest = {
  id: number
  slug: string
  titleId: string
  titleEn: string
  cadence: 'daily' | 'weekly' | 'once'
  conditionKey: string
  xp: number
  gears: number
  ready: boolean
  completed: boolean
}

export type Goal = {
  id: number
  title: string
  category: string
  targetAmount: number
  currentAmount: number
  targetDate: string | null
  cadence: string
  progress: number
  remaining: number
  daysLeft: number
  suggestedDaily: number
  suggestedWeekly: number
  entries?: SavingsEntry[]
}

export type SavingsEntry = {
  id: number
  goal_id: number
  amount: number
  note: string
  entry_date: string
}

export type FinanceSummary = {
  income: number
  fuel: number
  food: number
  maintenance: number
  other: number
  savings: number
  operating: number
  net: number
}

export type Tab = 'home' | 'quests' | 'savings' | 'garage' | 'profile'
