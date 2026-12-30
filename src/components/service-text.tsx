import { useTranslations } from 'next-intl'
import { formatWholeNumber } from '@/lib/money'
import type { ServiceStatus } from '@/lib/service'

/** 'About 300 km to go', in words so it never depends on colour. */
export function ServiceText({ status: { leftKm, state } }: { status: ServiceStatus }) {
  const t = useTranslations('Service')
  const tone = { due: 'font-bold text-danger', soon: 'font-bold text-gold-dark', ok: 'text-muted', unset: 'text-muted' }
  // The distance is an estimate, so it is not shown to the kilometre.
  const km = formatWholeNumber(Math.round(Math.abs(leftKm ?? 0) / 10) * 10)
  return (
    <span className={`text-sm ${tone[state]}`}>
      {leftKm === null ? t('unset') : t(leftKm <= 0 ? 'overdue' : 'left', { km })}
    </span>
  )
}
