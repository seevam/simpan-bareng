import { ChevronDown, ChevronRight, Disc3, Droplet, IdCard, Landmark, MapPin, Motorbike, Wind } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import Image from 'next/image'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { FundSummary } from '@/components/fund-summary'
import { LanguageSwitch } from '@/components/language-switch'
import { Route, Stop } from '@/components/route'
import { SavingsCalculator } from '@/components/savings-calculator'
import { ServiceText } from '@/components/service-text'
import { LOG_BACKFILL_DAYS } from '@/lib/dates'
import { formatIdr, formatWholeNumber } from '@/lib/money'
import { serviceStatus } from '@/lib/service'
import { getUser } from '@/server/session'

const SURVEY =
  'https://databoks.katadata.co.id/en/transportation-logistics/statistics/6aec6ca2ac466/ideas-majority-of-online-taxi-drivers-earn-less-than-rp100-thousand-daily'

const sections = [
  { id: 'how', label: 'navHow' },
  { id: 'calculator', label: 'navCalc' },
  { id: 'features', label: 'navFeatures' },
  { id: 'questions', label: 'navFaq' },
] as const

const questions = ['faqFree', 'faqMoney', 'faqApps', 'faqInstall', 'faqForgot', 'faqDelete'] as const

const wrap = 'mx-auto w-full max-w-md px-4 lg:max-w-6xl lg:px-8'
const example = { rides: 14, earningsIdr: 180_000, costsIdr: 38_000, currentKm: 28_760 }

export default async function LandingPage() {
  if (await getUser()) redirect('/home')
  const t = await getTranslations('Landing')
  const service = await getTranslations('Service')
  const week = await getTranslations('Week')
  const picture = await getTranslations('Share')
  const keptIdr = formatIdr(example.earningsIdr - example.costsIdr)
  return (
    <>
      <div className="on-dark relative overflow-hidden bg-forest text-white">
        <header className={`${wrap} relative z-10 flex items-center justify-between gap-2 py-3 lg:py-5`}>
          <Link href="/" className="flex min-h-11 items-center gap-2 text-lg font-extrabold">
            {/* eslint-disable-next-line @next/next/no-img-element -- a tiny SVG needs no resizing */}
            <img src="/favicon.svg" alt="" width={32} height={32} />
            Freewheel
          </Link>
          <nav aria-label={t('menu')} className="hidden gap-7 font-semibold lg:flex">
            {sections.map(({ id, label }) => (
              <a key={id} href={`#${id}`} className="flex min-h-11 items-center underline-offset-8 hover:underline">
                {t(label)}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-1 lg:gap-3">
            <LanguageSwitch />
            <Link
              href="/sign-in"
              className="flex min-h-11 items-center px-2 font-bold underline-offset-8 hover:underline"
            >
              {t('signIn')}
            </Link>
          </div>
        </header>
        <div className={`${wrap} grid pb-8 lg:min-h-136 lg:grid-cols-2 lg:items-center lg:gap-10 lg:pb-16`}>
          <div className="relative z-10 grid gap-4 lg:gap-6">
            <h1 className="text-[2rem] leading-[1.12] font-extrabold text-balance lg:text-6xl">{t('promise')}</h1>
            <p className="text-white/85 lg:max-w-lg lg:text-xl">{t('intro')}</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:max-w-md">
              <Link href="/sign-up" className="btn btn-lime">
                {t('signUp')}
              </Link>
              <a href="#calculator" className="btn btn-glass">
                {t('tryIt')}
              </a>
            </div>
          </div>
          <div className="relative -mx-4 mt-2 h-60 lg:absolute lg:inset-y-0 lg:right-0 lg:left-[46%] lg:mx-0 lg:mt-0 lg:h-auto">
            <Image
              src="/moto-street-rider.webp"
              alt=""
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 60vw"
              className="mask-t-from-80% mask-b-from-75% object-cover lg:mask-t-from-100% lg:mask-l-from-65%"
            />
          </div>
          <div className="relative z-10 -mt-10 rounded-2xl bg-white p-4 text-ink lg:absolute lg:right-8 lg:bottom-6 lg:mt-0 lg:w-80">
            <p className="absolute top-4 right-4 text-xs font-semibold text-muted">{t('example')}</p>
            <FundSummary light ride balanceIdr={640_000} goalIdr={1_000_000} />
          </div>
        </div>
      </div>

      <main>
        <section className={`${wrap} grid gap-6 py-12 lg:grid-cols-2 lg:items-center lg:gap-16 lg:py-24`}>
          <div className="grid gap-3">
            <h2 className="landing-title">{t('factTitle')}</h2>
            <p className="lg:text-lg">{t('fact')}</p>
            <a href={SURVEY} className="link justify-self-start text-sm" rel="noopener">
              {t('factSource')}
            </a>
          </div>
          <div role="img" aria-label={t('factChart')} className="grid grid-cols-5 gap-2 lg:gap-3">
            {Array.from({ length: 15 }, (_, index) => (
              <span
                key={index}
                className={`flex h-14 items-center justify-center rounded-xl lg:h-20 ${index < 11 ? 'bg-gold text-ink' : 'border-2 border-line bg-white text-muted'}`}
              >
                <Motorbike className="size-7 lg:size-9" />
              </span>
            ))}
          </div>
        </section>

        <section id="how" className="border-y border-line bg-white">
          <div className={`${wrap} grid gap-6 py-12 lg:gap-10 lg:py-20`}>
            <h2 className="landing-title">{t('howTitle')}</h2>
            <Route ordered across>
              {([1, 2, 3] as const).map((step) => (
                <Stop key={step} marker={step}>
                  <h3 className="text-lg font-bold">{t(`step${step}Title`)}</h3>
                  <p className="text-muted">{t(`step${step}`)}</p>
                </Stop>
              ))}
            </Route>
          </div>
        </section>

        <section id="calculator" className="bg-forest-soft">
          <div className={`${wrap} grid gap-6 py-12 lg:gap-8 lg:py-20`}>
            <div className="grid gap-2">
              <h2 className="landing-title">{t('calcTitle')}</h2>
              <p className="lg:text-lg">{t('calcIntro')}</p>
            </div>
            <SavingsCalculator />
          </div>
        </section>

        <section id="features" className={`${wrap} grid gap-6 py-12 lg:gap-8 lg:py-20`}>
          <div className="grid gap-2">
            <h2 className="landing-title">{t('featuresTitle')}</h2>
            <p className="text-muted">{t('sample')}</p>
          </div>
          <div className="grid gap-4 lg:grid-cols-5 lg:gap-6">
            <Feature className="lg:col-span-2" name="service" to="bike">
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
                <Stop marker={<Wind className="size-5" />}>
                  <p className="font-bold">{service('air_filter')}</p>
                  <ServiceText status={serviceStatus('air_filter', 16_000, 22_000, example.currentKm)} />
                </Stop>
              </Route>
            </Feature>
            <Feature className="lg:col-span-3" name="kept" to="log">
              <div className="grid gap-4">
                <p className="text-4xl font-extrabold text-forest lg:text-5xl">{keptIdr}</p>
                <div className="flex h-5 gap-0.5" aria-hidden>
                  <div className="grow-142 rounded-l-sm bg-kept" />
                  <div className="grow-38 rounded-r-sm bg-cost" />
                </div>
                <dl className="grid gap-1.5">
                  <Row label={week('earnings', { rides: example.rides })} value={formatIdr(example.earningsIdr)} />
                  <Row label={week('costs')} value={`−${formatIdr(example.costsIdr)}`} />
                  <Row label={week('kept')} value={keptIdr} />
                </dl>
              </div>
            </Feature>
            <Feature className="lg:col-span-3" name="fund" to="savings">
              <FundSummary light balanceIdr={640_000} goalIdr={1_000_000} />
            </Feature>
            <Feature className="lg:col-span-2" name="share" to="week">
              <div className="relative overflow-hidden rounded-2xl bg-forest p-4 pt-32 text-white">
                <Image
                  src="/moto-street-rider.webp"
                  alt=""
                  width={640}
                  height={360}
                  className="absolute inset-x-0 top-0 h-36 w-full mask-b-from-60% object-cover"
                />
                <p className="relative text-xl font-extrabold">{picture('heading')}</p>
                <dl className="relative mt-2 flex flex-wrap gap-x-6 gap-y-2">
                  {[
                    [picture('kept'), formatIdr(852_000)],
                    [picture('ridesLabel'), picture('rides', { rides: 84 })],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-sm text-white/80">{label}</dt>
                      <dd className="font-extrabold">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </Feature>
          </div>
        </section>

        <section className="border-y border-line bg-white">
          <div className={`${wrap} grid gap-6 py-12 lg:grid-cols-2 lg:items-center lg:gap-16 lg:py-20`}>
            <div className="grid gap-2">
              <h2 className="landing-title">{t('safeTitle')}</h2>
              <p className="lg:text-lg">{t('safe')}</p>
            </div>
            <ul className="divide-y divide-line">
              {(
                [
                  ['noId', IdCard],
                  ['noBank', Landmark],
                  ['noLocation', MapPin],
                ] as const
              ).map(([label, Icon]) => (
                <li key={label} className="flex items-center gap-4 py-4 text-lg font-bold">
                  <span className="relative flex size-11 shrink-0 items-center justify-center rounded-full bg-canvas text-muted">
                    <Icon className="size-6" />
                    <span aria-hidden className="absolute h-0.5 w-12 -rotate-45 rounded-full bg-danger" />
                  </span>
                  {t(label)}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="questions" className={`${wrap} grid gap-4 py-12 lg:grid-cols-[2fr_3fr] lg:gap-16 lg:py-20`}>
          <h2 className="landing-title">{t('faqTitle')}</h2>
          <div className="divide-y divide-line border-y border-line">
            {questions.map((question) => (
              <details key={question} className="group">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 py-3 font-bold lg:text-lg [&::-webkit-details-marker]:hidden">
                  {t(question)}
                  <ChevronDown className="size-5 shrink-0 text-forest transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                </summary>
                <p className="pb-4 text-muted">
                  {question === 'faqForgot'
                    ? t('faqForgotAnswer', { days: LOG_BACKFILL_DAYS })
                    : t(`${question}Answer`)}
                </p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="on-dark overflow-hidden bg-forest text-white">
        <div className={`${wrap} grid lg:grid-cols-2 lg:items-center lg:gap-10`}>
          <div className="grid gap-4 pt-10 lg:py-20">
            <h2 className="text-3xl leading-tight font-extrabold text-balance lg:text-5xl">{t('endTitle')}</h2>
            <p className="text-white/85 lg:text-lg">{t('end')}</p>
            <Link href="/sign-up" className="btn btn-lime lg:max-w-xs">
              {t('signUp')}
            </Link>
          </div>
          <div className="relative -mx-4 h-52 lg:mx-0 lg:h-96">
            <Image
              src="/moto-chainbreaker.webp"
              alt=""
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="mask-t-from-75% mask-b-from-75% object-cover lg:mask-x-from-85%"
            />
          </div>
        </div>
      </footer>
    </>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="font-semibold whitespace-nowrap">{value}</dd>
    </div>
  )
}

type FeatureProps = {
  name: 'service' | 'kept' | 'fund' | 'share'
  to: 'bike' | 'log' | 'savings' | 'week'
  className: string
  children: React.ReactNode
}

async function Feature({ name, to, className, children }: FeatureProps) {
  const t = await getTranslations('Landing')
  return (
    <section className={`card grid content-between gap-5 p-5 lg:p-7 ${className}`}>
      <div className="grid gap-1">
        <h3 className="text-xl font-extrabold text-balance text-forest lg:text-2xl">{t(`${name}Title`)}</h3>
        <p className="text-muted">{t(name)}</p>
      </div>
      {children}
      {/* Clerk goes on to setup after signing up or in, and setup goes on to this screen. */}
      <Link
        href={`/sign-up?redirect_url=${encodeURIComponent(`/setup?next=${to}`)}`}
        className="link justify-self-start"
      >
        {t(`${name}Action`)}
        <ChevronRight className="size-5" />
      </Link>
    </section>
  )
}
