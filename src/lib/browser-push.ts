/** This browser's subscription, or null. Browsers without notifications give null too. */
export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null
  const registration = await navigator.serviceWorker.getRegistration('/')
  return (await registration?.pushManager.getSubscription()) ?? null
}

/** Stops them on the server and in the browser. Used when signing out. */
export async function stopReminders() {
  const subscription = await currentSubscription()
  if (!subscription) return
  await fetch('/api/push', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ endpoint: subscription.endpoint }),
    signal: AbortSignal.timeout(4_000),
  }).catch(() => {})
  await subscription.unsubscribe()
}
