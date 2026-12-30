'use client'

import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { useId, useState } from 'react'
import { formatIdr } from '@/lib/money'
import { useReady } from '@/lib/use-ready'

const GOAL_IDR = 1_000_000

/** Shows a visitor what a small amount per ride adds up to. Nothing is sent or kept. */
export function SavingsCalculator() {
  const t = useTranslations('Landing')
  const [rides, setRides] = useState(12)
  const [perRideIdr, setPerRideIdr] = useState(3_000)
  const [days, setDays] = useState(6)
  const weekIdr = rides * perRideIdr * days
  return (
    <div className="grid gap-6 rounded-3xl bg-white p-5 lg:grid-cols-2 lg:gap-12 lg:p-8">
      <div className="grid content-center gap-6">
        <Slider label={t('calcRides')} value={rides} text={`${rides}`} min={1} max={30} onChange={setRides} />
        <Slider
          label={t('calcPerRide')}
          value={perRideIdr}
          text={formatIdr(perRideIdr)}
          min={1_000}
          max={10_000}
          step={500}
          onChange={setPerRideIdr}
        />
        <Slider label={t('calcDays')} value={days} text={`${days}`} min={1} max={7} onChange={setDays} />
      </div>
      <div className="on-dark grid content-between gap-5 rounded-2xl bg-forest p-5 text-white lg:p-7">
        <div className="grid gap-1" aria-live="polite">
          <p className="font-semibold text-white/80">{t('calcMonth')}</p>
          <p className="text-4xl leading-tight font-extrabold text-lime lg:text-5xl">
            {formatIdr(Math.round((weekIdr * 52) / 12 / 1_000) * 1_000)}
          </p>
          <p>{t('calcWeek', { amount: formatIdr(weekIdr) })}</p>
          <p className="mt-3 font-bold">
            {t('calcGoal', { goal: formatIdr(GOAL_IDR), weeks: Math.ceil(GOAL_IDR / weekIdr) })}
          </p>
          <p className="text-sm text-white/80">{t('calcNote')}</p>
        </div>
        <Link href="/sign-up" className="btn btn-lime">
          {t('calcAction')}
        </Link>
      </div>
    </div>
  )
}

type SliderProps = {
  label: string
  value: number
  /** The value as it is shown and read out. */
  text: string
  min: number
  max: number
  step?: number
  onChange: (value: number) => void
}

function Slider({ label, value, text, min, max, step = 1, onChange }: SliderProps) {
  const id = useId()
  const ready = useReady()
  return (
    <div className="grid gap-1">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="font-semibold">
          {label}
        </label>
        <output htmlFor={id} className="text-xl font-extrabold whitespace-nowrap text-forest">
          {text}
        </output>
      </div>
      <input
        id={id}
        type="range"
        className="h-11 w-full accent-forest"
        disabled={!ready}
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={text}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  )
}
