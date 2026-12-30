import {
  CalendarCheck,
  Cog,
  Disc3,
  Droplet,
  Droplets,
  Ellipsis,
  Fuel,
  Infinity as Belt,
  Wind,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import type { ExpenseInput } from '@/lib/expenses'
import type { ServiceItem } from '@/lib/service'

export const categoryIcons: Record<ExpenseInput['category'], LucideIcon> = {
  repair: Wrench,
  spare_part: Cog,
  routine_service: CalendarCheck,
  fuel: Fuel,
  other: Ellipsis,
}

export const serviceIcons: Record<ServiceItem, LucideIcon> = {
  engine_oil: Droplet,
  gear_oil: Droplets,
  spark_plug: Zap,
  air_filter: Wind,
  brake_pads: Disc3,
  v_belt: Belt,
}

/** An icon on a soft square, for lists. It only decorates; the text beside it carries the meaning. */
export function IconBadge({ icon: Icon, gold }: { icon: LucideIcon; gold?: boolean }) {
  return (
    <span
      className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${gold ? 'bg-gold-soft text-gold-dark' : 'bg-forest-soft text-forest'}`}
    >
      <Icon className="size-5" />
    </span>
  )
}
