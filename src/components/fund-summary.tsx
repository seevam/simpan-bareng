import { useTranslations } from 'next-intl'
import { formatIdr } from '@/lib/money'
import { goalPercent } from '@/lib/savings'

export function FundSummary({ balanceIdr, goalIdr }: { balanceIdr: number; goalIdr: number }) {
  const t = useTranslations('Savings')
  const percent = goalPercent(balanceIdr, goalIdr)
  return (
    <div className="card grid gap-2">
      <p className="text-sm text-muted">{t('balance')}</p>
      <p className="text-3xl font-extrabold text-forest">{formatIdr(balanceIdr)}</p>
      <div className="h-3 overflow-hidden rounded-full bg-line" aria-hidden>
        <div className="h-full rounded-full bg-lime" style={{ width: `${percent}%` }} />
      </div>
      <p className="text-sm font-semibold">{t('progress', { percent, goal: formatIdr(goalIdr) })}</p>
      {balanceIdr < goalIdr && (
        <p className="text-sm text-muted">{t('left', { amount: formatIdr(goalIdr - balanceIdr) })}</p>
      )}
    </div>
  )
}
