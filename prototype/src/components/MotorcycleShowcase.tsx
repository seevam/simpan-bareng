import { accents, badges, liveries, normalizeCosmetics } from '../cosmetics'
import type { Cosmetics, Lang } from '../types'

type Props = {
  level: number
  cosmetics: Cosmetics
  lang: Lang
  compact?: boolean
}

export function MotorcycleShowcase({ level, cosmetics, lang, compact = false }: Props) {
  const look = normalizeCosmetics(cosmetics, level)
  const tier = level >= 10 && look.tier === 'chainbreaker' ? 'chainbreaker' : 'street'
  const src = tier === 'chainbreaker' ? '/art/moto-chainbreaker.webp' : '/art/moto-street-rider.webp'
  const livery = liveries.find((item) => item.id === look.livery) ?? liveries[0]
  const accent = accents.find((item) => item.id === look.accent) ?? accents[0]
  const badge = badges.find((item) => item.id === look.badge) ?? badges[0]
  const title = tier === 'chainbreaker'
    ? (lang === 'id' ? 'Chainbreaker Edition' : 'Chainbreaker Edition')
    : (lang === 'id' ? 'Street Rider' : 'Street Rider')

  return (
    <figure className={`moto-stage ${compact ? 'compact' : ''}`} style={{ ['--accent' as string]: accent.color }}>
      <img src={src} alt={title} width={1280} height={720} />
      <span className="moto-wash" style={{ background: livery.wash }} />
      <span className="moto-glow" />
      {look.windshield && level >= 10 ? <span className="moto-part windshield">{lang === 'id' ? 'Windshield' : 'Windshield'}</span> : null}
      {look.rack && level >= 10 ? <span className="moto-part rack">{lang === 'id' ? 'Rak belakang' : 'Rear rack'}</span> : null}
      {level >= 20 ? <span className={`moto-part exhaust ${look.exhaust}`}>{look.exhaust === 'gold' ? 'Gold exhaust' : look.exhaust === 'stealth' ? 'Stealth exhaust' : 'Stock exhaust'}</span> : null}
      <figcaption>
        <strong>{title}</strong>
        <span className="moto-badge">{badge.label}</span>
        <span>{livery.label} · {accent.label}</span>
      </figcaption>
    </figure>
  )
}
