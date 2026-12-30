'use client'

import { useClerk } from '@clerk/nextjs'
import { useState } from 'react'
import { stopReminders } from '@/lib/browser-push'

export function SignOutButton({ children }: { children: string }) {
  const { signOut } = useClerk()
  const [leaving, setLeaving] = useState(false)
  return (
    <button
      type="button"
      className="btn btn-quiet"
      disabled={leaving}
      onClick={async () => {
        setLeaving(true)
        // Whoever uses this phone next should not get this driver's reminders.
        await stopReminders().catch(() => {})
        await signOut({ redirectUrl: '/' }).finally(() => setLeaving(false))
      }}
    >
      {children}
    </button>
  )
}
