import { useFormatter, useTranslations } from 'next-intl'
import { toDbDate, type IsoDate } from '@/lib/dates'
import { EXTRA_PER_RIDE_IDR, type Forecast } from '@/lib/goal'
import { formatIdr } from '@/lib/money'

/** When the goal is reached at the driver's own pace, and what a little more per ride would do. */
export function GoalForecast({ forecast }: { forecast: Forecast | null }) {
  const t = useTranslations('Goal')
  const format = useFormatter()
  if (!forecast) return null
  const { date, withExtra } = forecast
  const written = (day: IsoDate) => format.dateTime(toDbDate(day), { day: 'numeric', month: 'long', year: 'numeric' })
  const extra = formatIdr(EXTRA_PER_RIDE_IDR)
  return (
    <div className="grid gap-0.5 text-sm">
      <p className="font-semibold">{date ? t('date', { date: written(date) }) : t('far')}</p>
      {withExtra && (
        <p>
          {withExtra.daysSooner === null
            ? t('extraDate', { extra, date: written(withExtra.date) })
            : t('extraSooner', { extra, days: withExtra.daysSooner })}
        </p>
      )}
    </div>
  )
}
