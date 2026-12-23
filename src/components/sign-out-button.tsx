'use client'

import { useClerk } from '@clerk/nextjs'

export function SignOutButton({ children }: { children: string }) {
  const { signOut } = useClerk()
  return (
    <button type="button" className="btn btn-quiet" onClick={() => signOut({ redirectUrl: '/' })}>
      {children}
    </button>
  )
}
