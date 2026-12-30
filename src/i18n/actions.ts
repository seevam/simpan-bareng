'use server'

import { auth } from '@clerk/nextjs/server'
import { cookies } from 'next/headers'
import { unstable_rethrow } from 'next/navigation'
import { getDb } from '@/lib/db'
import { isLocale, LOCALE_COOKIE } from './config'

export async function setLocale(formData: FormData) {
  const locale = formData.get('locale')
  if (!isLocale(locale)) return
  ;(await cookies()).set(LOCALE_COOKIE, locale, {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
  })
  try {
    const { userId: clerkId } = await auth()
    if (clerkId) await getDb().user.updateMany({ where: { clerkId }, data: { language: locale } })
  } catch (error) {
    // Lets Next.js's own signals through. The choice still counts on this phone.
    unstable_rethrow(error)
    console.error('Saving the language with the account failed', error)
  }
}
