'use client'

import { Share2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { formatIdr } from '@/lib/money'
import { useReady } from '@/lib/use-ready'
import type { Week } from '@/server/report'

const WIDTH = 1080
const HEIGHT = 1350

function load(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = src
  })
}

/** A picture of the week, drawn on the phone. It is only sent where the driver sends it. */
export function ShareWeek({ week, range }: { week: Week; range: string }) {
  const t = useTranslations('Share')
  const ready = useReady()
  const canvas = useRef<HTMLCanvasElement>(null)
  const [showMoney, setShowMoney] = useState(true)
  const [failed, setFailed] = useState(false)
  // Until then the picture is empty, and must not be shared.
  const [drawn, setDrawn] = useState(false)
  const days = week.days.filter(({ logged }) => logged).length
  const lines: [string, string][] = [
    ...(showMoney ? ([[t('kept'), formatIdr(week.keptIdr)]] as [string, string][]) : []),
    [t('ridesLabel'), t('rides', { rides: week.rides })],
    showMoney ? [t('setAside'), formatIdr(week.setAsideIdr)] : [t('daysLabel'), t('days', { days })],
  ]
  const drawing = JSON.stringify([range, lines, t('heading'), t('madeWith')])

  useEffect(() => {
    let stale = false
    async function draw() {
      const [when, rows, heading, madeWith] = JSON.parse(drawing) as [string, [string, string][], string, string]
      const family = getComputedStyle(document.body).fontFamily
      // Rejects when the fallback font is not on the phone, as on Android. The picture is fine without it.
      await document.fonts.load(`800 80px ${family}`).catch(() => {})
      const art = await load('/moto-street-rider.webp').catch(() => null)
      const pen = canvas.current?.getContext('2d')
      if (stale || !pen) return
      const write = (text: string, y: number, size: number, weight: number, color: string) => {
        pen.fillStyle = color
        pen.font = `${weight} ${size}px ${family}`
        // Shrinks a long amount instead of cutting it off.
        const width = pen.measureText(text).width
        if (width > WIDTH - 160) pen.font = `${weight} ${Math.floor((size * (WIDTH - 160)) / width)}px ${family}`
        pen.fillText(text, 80, y)
      }
      pen.fillStyle = '#0f3d2e'
      pen.fillRect(0, 0, WIDTH, HEIGHT)
      if (art) {
        pen.drawImage(art, -60, 0, 1200, 675)
        const fade = pen.createLinearGradient(0, 330, 0, 676)
        fade.addColorStop(0, '#0f3d2e00')
        fade.addColorStop(1, '#0f3d2e')
        pen.fillStyle = fade
        pen.fillRect(0, 330, WIDTH, 346)
      }
      write(heading, 660, 64, 800, '#ffffff')
      write(when, 720, 38, 600, '#ffffffcc')
      rows.forEach(([label, value], index) => {
        const y = 830 + index * 150
        write(label, y, 36, 600, '#ffffffcc')
        write(value, y + 70, 72, 800, index === 0 ? '#a3e635' : '#ffffff')
      })
      write(madeWith, 1290, 34, 700, '#ffffff')
      setDrawn(true)
    }
    draw().catch((error) => {
      console.error('Drawing the week failed', error)
      if (!stale) setFailed(true)
    })
    return () => {
      stale = true
    }
  }, [drawing])

  async function share() {
    setFailed(false)
    try {
      const blob = await new Promise<Blob | null>((resolve) => canvas.current!.toBlob(resolve, 'image/png'))
      if (!blob) throw new Error('No picture')
      const file = new File([blob], `freewheel-${week.start}.png`, { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] })
        return
      }
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = file.name
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
    } catch (error) {
      // Closing the share sheet is not a failure.
      if (!(error instanceof DOMException && error.name === 'AbortError')) setFailed(true)
    }
  }

  return (
    <section className="card grid gap-4">
      <div>
        <h2 className="section-title">{t('title')}</h2>
        <p className="text-sm text-muted">{t('body')}</p>
      </div>
      <canvas
        ref={canvas}
        width={WIDTH}
        height={HEIGHT}
        role="img"
        aria-label={[t('heading'), range, ...lines.map((line) => line.join(': '))].join('. ')}
        className="mx-auto w-full max-w-72 rounded-2xl bg-forest"
      />
      <label className="flex min-h-11 items-center gap-3 font-semibold">
        <input
          type="checkbox"
          className="size-6 accent-forest"
          disabled={!ready}
          checked={showMoney}
          onChange={(event) => setShowMoney(event.target.checked)}
        />
        {t('showMoney')}
      </label>
      <p aria-live="polite" className="text-sm font-semibold text-danger empty:hidden">
        {failed && t('failed')}
      </p>
      <button type="button" className="btn btn-primary" disabled={!ready || !drawn} onClick={share}>
        <Share2 className="size-5" />
        {t('share')}
      </button>
    </section>
  )
}
