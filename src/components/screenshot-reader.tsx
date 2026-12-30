'use client'

import { ImageUp } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { useReady } from '@/lib/use-ready'
import { generalFailure, useSend } from '@/lib/use-send'

const MAX_SIDE = 1568
const READ_TIMEOUT_MS = 58_000

/** Makes the picture small enough for a slow connection, and into a JPEG whatever the phone made. */
async function toSmallJpeg(file: File): Promise<string> {
  const picture = await createImageBitmap(file)
  const scale = Math.min(1, MAX_SIDE / Math.max(picture.width, picture.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(picture.width * scale)
  canvas.height = Math.round(picture.height * scale)
  const pen = canvas.getContext('2d')!
  pen.fillStyle = '#ffffff'
  pen.fillRect(0, 0, canvas.width, canvas.height)
  pen.drawImage(picture, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.8).split(',')[1]!
}

type Found = { rides: number | null; earningsIdr: number | null }

/** Fills in the log from a screenshot. Nothing is saved until the driver checks it and saves. */
export function ScreenshotReader({ onFound }: { onFound: (found: Found) => void }) {
  const t = useTranslations('Screenshot')
  const errors = useTranslations('Errors')
  const ready = useReady()
  const { sending, send } = useSend()
  const [note, setNote] = useState<{ good: boolean; text: string } | null>(null)

  async function read(file: File) {
    setNote(null)
    let image: string
    try {
      image = await toSmallJpeg(file)
    } catch {
      return setNote({ good: false, text: t('notPicture') })
    }
    const result = await send('POST', '/api/screenshot', { image }, READ_TIMEOUT_MS)
    if (!result.ok) {
      if (result.reason === 'invalid' && result.fields.includes('limit'))
        return setNote({ good: false, text: t('limit') })
      const reason = generalFailure(result)
      return setNote({ good: false, text: reason === 'signedOut' ? errors(reason) : t('failed') })
    }
    const { rides, earningsIdr } = result.data as Found
    if (rides === null && earningsIdr === null) return setNote({ good: false, text: t('nothing') })
    onFound({ rides, earningsIdr })
    setNote({ good: true, text: t(rides === null || earningsIdr === null ? 'partly' : 'found') })
  }

  return (
    <div className="grid gap-1.5">
      <label className="btn btn-quiet cursor-pointer has-disabled:opacity-60 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-forest">
        <ImageUp className="size-5" />
        {t(sending ? 'reading' : 'choose')}
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          disabled={!ready || sending}
          onChange={(event) => {
            const file = event.target.files?.[0]
            // Lets the driver choose the same picture again.
            event.target.value = ''
            if (file) void read(file)
          }}
        />
      </label>
      <p className="text-sm text-muted">{t('hint')}</p>
      <p role="status" className={`text-sm font-semibold empty:hidden ${note?.good ? 'text-forest' : 'text-danger'}`}>
        {note?.text}
      </p>
    </div>
  )
}
