import type { Cosmetics } from './types'

export const defaultCosmetics: Cosmetics = {
  livery: 'forest',
  accent: 'lime',
  windshield: false,
  exhaust: 'stock',
  badge: 'street',
  rack: false,
  tier: 'street',
}

export function normalizeCosmetics(value: Partial<Cosmetics> | undefined, level: number): Cosmetics {
  const next = { ...defaultCosmetics, ...(value || {}) }
  if (level < 10) next.tier = 'street'
  if (level >= 10 && next.tier !== 'street' && next.tier !== 'chainbreaker') next.tier = 'chainbreaker'
  if (level < 10) {
    next.windshield = false
    next.rack = false
  }
  if (level < 20) next.exhaust = 'stock'
  return next
}

export const liveries = [
  { id: 'forest', label: 'Forest', unlock: 1, wash: 'rgba(15, 61, 46, 0.08)' },
  { id: 'midnight', label: 'Midnight', unlock: 5, wash: 'rgba(8, 18, 28, 0.38)' },
  { id: 'sand', label: 'Sand', unlock: 10, wash: 'rgba(180, 140, 70, 0.28)' },
  { id: 'ember', label: 'Ember', unlock: 20, wash: 'rgba(180, 70, 20, 0.28)' },
]

export const accents = [
  { id: 'lime', label: 'Lime', unlock: 1, color: '#A3E635' },
  { id: 'gold', label: 'Gold', unlock: 5, color: '#F59E0B' },
  { id: 'ice', label: 'Ice', unlock: 35, color: '#E0F2FE' },
]

export const badges = [
  { id: 'rookie', label: 'Rookie', unlock: 1 },
  { id: 'street', label: 'Street', unlock: 5 },
  { id: 'warrior', label: 'Warrior', unlock: 10 },
  { id: 'master', label: 'Master', unlock: 20 },
  { id: 'legend', label: 'Legend', unlock: 35 },
  { id: 'chainbreaker', label: 'Chainbreaker', unlock: 50 },
]
