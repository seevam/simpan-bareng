import { Cog } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { DAILY_GEARS } from '@/lib/gears'
import { formatWholeNumber } from '@/lib/money'

type Props = {
  total: number
  /** Gears that were just added. Shows the confirmation instead of how to earn them. */
  added?: number
  earnedToday?: boolean
}

export function GearsCard({ total, added = 0, earnedToday }: Props) {
  const t = useTranslations('Gears')
  return (
    <section className="flex items-center gap-4 rounded-2xl bg-gold-soft p-4">
      <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-gold text-forest">
        <Cog className="size-8" />
      </span>
      <div>
        <h2 className="text-xl font-extrabold text-forest">
          {added > 0 ? t('added', { amount: added }) : t('total', { total: formatWholeNumber(total) })}
        </h2>
        <p className="font-semibold">
          {added > 0
            ? t('newTotal', { total: formatWholeNumber(total) })
            : t(earnedToday ? 'doneToday' : 'how', { amount: DAILY_GEARS })}
        </p>
        <p className="text-sm text-muted">{t('later')}</p>
      </div>
    </section>
  )
}
