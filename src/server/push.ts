import 'server-only'
import { createTranslator } from 'next-intl'
import { sendNotification, WebPushError } from 'web-push'
import en from '../../messages/en.json'
import id from '../../messages/id.json'
import type { SendPush } from './reminders'

/** Null until the keys are set, which hides reminders in the app. */
export function getPushKeys() {
  const { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey, VAPID_SUBJECT: subject } = process.env
  return publicKey && privateKey && subject ? { publicKey, privateKey, subject } : null
}

export const sendPush: SendPush = async ({ endpoint, p256dh, auth }, language, reminder) => {
  const vapidDetails = getPushKeys()
  if (!vapidDetails) throw new Error('VAPID keys are not set')
  const t = createTranslator({ locale: language, messages: language === 'id' ? id : en })
  const message =
    reminder.kind === 'log'
      ? { title: t('Push.logTitle'), body: t('Push.logBody'), url: '/log' }
      : {
          title: t('Push.serviceTitle', { item: t(`Service.${reminder.item}`) }),
          body: t('Push.serviceBody'),
          url: '/bike',
        }
  try {
    await sendNotification({ endpoint, keys: { p256dh, auth } }, JSON.stringify(message), {
      vapidDetails,
      // Not worth showing the next morning.
      TTL: 3 * 60 * 60,
      timeout: 10_000,
    })
    return true
  } catch (error) {
    if (error instanceof WebPushError && (error.statusCode === 404 || error.statusCode === 410)) return false
    throw error
  }
}
