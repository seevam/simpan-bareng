/** Stops along a line, like the pick-up and drop-off line in a ride app. */
export function Route({
  children,
  ordered,
  across,
}: {
  children: React.ReactNode
  ordered?: boolean
  /** Side by side on a laptop. */
  across?: boolean
}) {
  const List = ordered ? 'ol' : 'ul'
  return (
    <List className={`group/route grid ${across ? 'lg:grid-cols-3 lg:gap-8' : ''}`} data-across={across}>
      {children}
    </List>
  )
}

type StopProps = {
  children: React.ReactNode
  /** Sits on the line. */
  marker: React.ReactNode
  tone?: 'here' | 'ok' | 'soon' | 'due' | 'unset'
}

const tones = {
  here: 'bg-lime text-forest',
  ok: 'bg-forest text-white',
  soon: 'bg-gold-soft text-gold-dark ring-2 ring-gold ring-inset',
  due: 'bg-danger text-white',
  unset: 'bg-white text-muted border-2 border-dashed border-muted/60',
}

export function Stop({ children, marker, tone = 'ok' }: StopProps) {
  return (
    <li className="group relative grid grid-cols-[2.5rem_1fr] gap-3 pb-5 last:pb-0">
      <span
        aria-hidden
        className="absolute top-10 bottom-0 left-5 -translate-x-1/2 border-l-3 border-dotted border-muted/50 group-last:hidden lg:group-data-across/route:hidden"
      />
      <span
        aria-hidden
        className={`flex size-10 items-center justify-center rounded-full font-extrabold ${tones[tone]}`}
      >
        {marker}
      </span>
      <div className="min-w-0 self-center lg:group-data-across/route:self-start lg:group-data-across/route:pt-2">
        {children}
      </div>
    </li>
  )
}
