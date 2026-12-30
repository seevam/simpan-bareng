import { Flag, Motorbike } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { CSSProperties } from 'react'
import { formatIdr } from '@/lib/money'
import { goalPercent } from '@/lib/savings'

type Props = {
  balanceIdr: number
  goalIdr: number
  /** For a white background. The default is made for green. */
  light?: boolean
  /** The bike rides to its place when this appears. */
  ride?: boolean
}

/** The recorded fund, as a bike on the road to the goal. */
export function FundSummary({ balanceIdr, goalIdr, light, ride }: Props) {
  const t = useTranslations('Savings')
  const percent = goalPercent(balanceIdr, goalIdr)
  const quiet = light ? 'text-muted' : 'text-white/80'
  return (
    <div className="grid gap-3">
      <div>
        <p className={`text-sm font-semibold ${quiet}`}>{t('balance')}</p>
        <p className={`text-3xl leading-tight font-extrabold ${light ? 'text-forest' : ''}`}>{formatIdr(balanceIdr)}</p>
      </div>
      <div
        aria-hidden
        className={`relative h-9 rounded-full ${light ? 'bg-ink' : 'bg-black/35'} ${ride ? 'road-ride' : ''}`}
        style={{ '--road': `${percent}%` } as CSSProperties}
      >
        <div className="absolute inset-x-5 top-1/2 border-t-2 border-dashed border-white/45" />
        <Flag className="absolute top-1/2 right-3 size-4 -translate-y-1/2 text-white" />
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-lime"
          style={{ width: 'calc(2.25rem + (100% - 2.25rem) * (var(--road) / 100%))' }}
        >
          <Motorbike className="absolute top-1/2 right-1.5 size-6 -translate-y-1/2 text-forest" />
        </div>
      </div>
      <div className="flex flex-wrap justify-between gap-x-3 text-sm">
        <p className="font-semibold">{t('progress', { percent, goal: formatIdr(goalIdr) })}</p>
        {balanceIdr < goalIdr && <p className={quiet}>{t('left', { amount: formatIdr(goalIdr - balanceIdr) })}</p>}
      </div>
    </div>
  )
}
