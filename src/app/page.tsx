import { ChartNoAxesColumn, NotebookPen, PiggyBank } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { BikeArt } from '@/components/bike-art'
import { IconBadge } from '@/components/icons'
import { Screen } from '@/components/screen'
import { getUser } from '@/server/session'

const points = [
  { icon: NotebookPen, text: 'pointLog' },
  { icon: PiggyBank, text: 'pointSave' },
  { icon: ChartNoAxesColumn, text: 'pointCosts' },
] as const

export default async function LandingPage() {
  if (await getUser()) redirect('/home')
  const t = await getTranslations('Landing')
  return (
    <Screen
      hero={
        <>
          <BikeArt src="/moto-street-rider.webp" className="h-48" />
          <h1 className="text-3xl leading-tight font-extrabold text-balance">{t('promise')}</h1>
        </>
      }
    >
      <div className="grid gap-3">
        <Link href="/sign-up" className="btn btn-primary">
          {t('signUp')}
        </Link>
        <Link href="/sign-in" className="btn btn-quiet">
          {t('signIn')}
        </Link>
      </div>
      <ul className="grid gap-3">
        {points.map(({ icon, text }) => (
          <li key={text} className="flex items-center gap-3 font-semibold">
            <IconBadge icon={icon} />
            {t(text)}
          </li>
        ))}
      </ul>
    </Screen>
  )
}
