import { useTranslations } from 'next-intl'
import { formatIdr } from '@/lib/money'
import { goalPercent } from '@/lib/savings'

/** The recorded fund and its goal. Made for a green background. */
export function FundSummary({ balanceIdr, goalIdr }: { balanceIdr: number; goalIdr: number }) {
  const t = useTranslations('Savings')
  const percent = goalPercent(balanceIdr, goalIdr)
  return (
    <div className="grid gap-2">
      <div>
        <p className="text-sm font-semibold text-white/80">{t('balance')}</p>
        <p className="text-4xl leading-tight font-extrabold">{formatIdr(balanceIdr)}</p>
      </div>
      <div className="h-3.5 overflow-hidden rounded-full bg-white/20" aria-hidden>
        <div className="h-full rounded-full bg-lime" style={{ width: `${percent}%` }} />
      </div>
      <div className="flex flex-wrap justify-between gap-x-3 text-sm">
        <p className="font-semibold">{t('progress', { percent, goal: formatIdr(goalIdr) })}</p>
        {balanceIdr < goalIdr && (
          <p className="text-white/80">{t('left', { amount: formatIdr(goalIdr - balanceIdr) })}</p>
        )}
      </div>
    </div>
  )
}
