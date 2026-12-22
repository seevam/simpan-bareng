export function GearIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <linearGradient id="gearGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FBBF24" />
          <stop offset="55%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#EA580C" />
        </linearGradient>
      </defs>
      <path
        fill="url(#gearGold)"
        d="M20.2 4.5h7.6l1.2 5.1a15 15 0 0 1 3.7 2.1l4.9-1.8 3.8 6.6-3.8 3.6c.3 1.3.5 2.6.5 4s-.2 2.7-.5 4l3.8 3.6-3.8 6.6-4.9-1.8a15 15 0 0 1-3.7 2.1l-1.2 5.1h-7.6l-1.2-5.1a15 15 0 0 1-3.7-2.1l-4.9 1.8-3.8-6.6 3.8-3.6A15 15 0 0 1 12 24c0-1.4.2-2.7.5-4l-3.8-3.6 3.8-6.6 4.9 1.8a15 15 0 0 1 3.7-2.1L20.2 4.5Z"
      />
      <circle cx="24" cy="24" r="7.2" fill="#0F3D2E" />
      <circle cx="24" cy="24" r="3.4" fill="#FDE68A" />
    </svg>
  )
}
