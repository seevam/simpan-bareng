import { Motorbike } from 'lucide-react'
import { getFormatter, getTranslations } from 'next-intl/server'
import { BikeArt } from '@/components/bike-art'
import { FreshDay } from '@/components/fresh-day'
import { serviceIcons } from '@/components/icons'
import { OdometerForm } from '@/components/odometer-form'
import { Route, Stop } from '@/components/route'
import { Screen } from '@/components/screen'
import { ServicePlanForm } from '@/components/service-plan-form'
import { ServiceText } from '@/components/service-text'
import { toDbDate, todayInJakarta } from '@/lib/dates'
import { getDb } from '@/lib/db'
import { formatIdr, formatWholeNumber } from '@/lib/money'
import { getBike, getPrices } from '@/server/bike'
import { requireDriver } from '@/server/session'

export default async function BikePage() {
  const { id: userId, settings } = await requireDriver()
  const today = todayInJakarta()
  const db = getDb()
  const [{ currentKm, readOn, services }, prices] = await Promise.all([
    getBike(db, userId, settings, today),
    getPrices(db, today),
  ])
  const t = await getTranslations('Bike')
  const service = await getTranslations('Service')
  const format = await getFormatter()
  return (
    <Screen
      nav
      title={settings.bikeModel}
      hero={
        <>
          <BikeArt src="/moto-chainbreaker.webp" className="-my-4 h-36 lg:h-52" />
          <div className="grid gap-1">
            <p className="text-sm font-semibold text-white/80">{t('odometer')}</p>
            <p className="text-3xl font-extrabold">{t('km', { km: formatWholeNumber(currentKm) })}</p>
            <p className="text-sm text-white/80">
              {t('estimate', {
                km: formatWholeNumber(settings.odometerKm),
                date: format.dateTime(toDbDate(readOn), { day: 'numeric', month: 'long' }),
              })}
            </p>
          </div>
          <OdometerForm key={settings.odometerKm} />
        </>
      }
    >
      <FreshDay today={today} />
      <section className="grid gap-4">
        <div>
          <h2 className="section-title">{service('ahead')}</h2>
          <p className="text-sm text-muted">{t('planNote')}</p>
        </div>
        <Route>
          <Stop tone="here" marker={<Motorbike className="size-5" />}>
            <p className="font-bold">{service('now', { km: formatWholeNumber(currentKm) })}</p>
          </Stop>
          {services.map((status) => {
            const Icon = serviceIcons[status.item]
            const price = prices.get(status.item)
            return (
              <Stop key={status.item} tone={status.state} marker={<Icon className="size-5" />}>
                <div id={status.item} className="grid scroll-mt-4">
                  <h3 className="font-bold">{service(status.item)}</h3>
                  <ServiceText status={status} />
                  {price && (
                    <p className="text-sm">
                      {service('price', {
                        low: formatIdr(price.low),
                        high: formatIdr(price.high),
                        drivers: price.drivers,
                      })}
                    </p>
                  )}
                  <ServicePlanForm
                    key={`${status.intervalKm}-${status.doneKm}`}
                    status={status}
                    name={service(status.item)}
                  />
                </div>
              </Stop>
            )
          })}
        </Route>
      </section>
    </Screen>
  )
}
