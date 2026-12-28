import { ChevronRight, Droplet, Disc3, Motorbike, ShieldCheck } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { BikeArt } from '@/components/bike-art'
import { FundSummary } from '@/components/fund-summary'
import { Route, Stop } from '@/components/route'
import { Screen } from '@/components/screen'
import { ServiceText } from '@/components/service-text'
import { formatIdr, formatWholeNumber } from '@/lib/money'
import { serviceStatus } from '@/lib/service'
import { getUser } from '@/server/session'

export default async function LandingPage() {
  if (await getUser()) redirect('/home')
  const t = await getTranslations('Landing')
  const service = await getTranslations('Service')
  const week = await getTranslations('Week')
  const example = { earningsIdr: 180_000, costsIdr: 38_000, currentKm: 28_760 }
  const signUp = (
    <Link href="/sign-up" className="btn btn-lime">
      {t('signUp')}
    </Link>
  )
  return (
    <Screen
      wide
      hero={
        <div className="grid gap-4 lg:grid-cols-2 lg:items-center lg:gap-10">
          <BikeArt src="/moto-street-rider.webp" className="h-44 lg:order-last lg:mx-0 lg:h-96" />
          <div className="grid gap-4">
            <h1 className="text-3xl leading-tight font-extrabold text-balance lg:text-5xl">{t('promise')}</h1>
            <p className="text-white/80 lg:text-lg">{t('intro')}</p>
            <div className="grid gap-3 lg:max-w-sm">
              {signUp}
              <Link href="/sign-in" className="btn btn-glass">
                {t('signIn')}
              </Link>
            </div>
          </div>
        </div>
      }
    >
      <section className="grid gap-4 py-2 lg:gap-6 lg:py-4">
        <h2 className="text-2xl font-extrabold text-balance text-forest">{t('howTitle')}</h2>
        <Route ordered across>
          {([1, 2, 3] as const).map((step) => (
            <Stop key={step} marker={step}>
              <h3 className="font-bold">{t(`step${step}Title`)}</h3>
              <p className="text-muted">{t(`step${step}`)}</p>
            </Stop>
          ))}
        </Route>
      </section>

      <section className="grid gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-balance text-forest">{t('featuresTitle')}</h2>
          <p className="text-sm text-muted">{t('sample')}</p>
        </div>
        <div className="grid gap-5 lg:grid-cols-2 lg:gap-8">
          <Feature title={t('serviceTitle')} body={t('service')} action={t('serviceAction')} to="bike">
            <Route>
              <Stop tone="here" marker={<Motorbike className="size-5" />}>
                <p className="font-bold">{service('now', { km: formatWholeNumber(example.currentKm) })}</p>
              </Stop>
              <Stop tone="soon" marker={<Droplet className="size-5" />}>
                <p className="font-bold">{service('engine_oil')}</p>
                <ServiceText status={serviceStatus('engine_oil', 3_000, 26_060, example.currentKm)} />
              </Stop>
              <Stop marker={<Disc3 className="size-5" />}>
                <p className="font-bold">{service('brake_pads')}</p>
                <ServiceText status={serviceStatus('brake_pads', 16_000, 18_000, example.currentKm)} />
              </Stop>
            </Route>
          </Feature>
          <Feature title={t('keptTitle')} body={t('kept')} action={t('keptAction')} to="log">
            <dl className="grid gap-1.5">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{week('earnings', { rides: 14 })}</dt>
                <dd className="font-semibold whitespace-nowrap">{formatIdr(example.earningsIdr)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{week('costs')}</dt>
                <dd className="font-semibold whitespace-nowrap">−{formatIdr(example.costsIdr)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3 border-t border-line pt-2">
                <dt className="font-bold">{week('kept')}</dt>
                <dd className="text-2xl font-extrabold text-forest">
                  {formatIdr(example.earningsIdr - example.costsIdr)}
                </dd>
              </div>
            </dl>
            <div className="flex h-3 gap-0.5" aria-hidden>
              <div className="grow-142 rounded-l-sm bg-kept" />
              <div className="grow-38 rounded-r-sm bg-cost" />
            </div>
          </Feature>
          <Feature title={t('fundTitle')} body={t('fund')} action={t('fundAction')} to="savings">
            <FundSummary light balanceIdr={640_000} goalIdr={1_000_000} />
          </Feature>
          <section className="on-dark grid content-start gap-4 rounded-2xl bg-forest p-5 text-white">
            <ShieldCheck className="size-9 text-lime" />
            <h3 className="text-xl font-extrabold text-balance">{t('safeTitle')}</h3>
            <p className="text-white/80">{t('safe')}</p>
            {signUp}
          </section>
        </div>
      </section>
    </Screen>
  )
}

function Feature(props: {
  title: string
  body: string
  action: string
  to: 'bike' | 'log' | 'savings'
  children: React.ReactNode
}) {
  return (
    <section className="card grid content-between gap-4 p-5">
      <div className="grid gap-1">
        <h3 className="text-xl font-extrabold text-balance text-forest">{props.title}</h3>
        <p className="text-muted">{props.body}</p>
      </div>
      {props.children}
      {/* Clerk goes on to setup after signing up or in, and setup goes on to this screen. */}
      <Link
        href={`/sign-up?redirect_url=${encodeURIComponent(`/setup?next=${props.to}`)}`}
        className="link justify-self-start"
      >
        {props.action}
        <ChevronRight className="size-5" />
      </Link>
    </section>
  )
}
