const PATHS = {
  search: 'M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 5 5',
  heart: 'M12 20.2 4.6 12.9a4.7 4.7 0 0 1 6.7-6.7l.7.8.7-.8a4.7 4.7 0 0 1 6.7 6.7L12 20.2Z',
  cart: 'M3 4h2.2l2.3 11.2h10.2L20 7.5H6.2M9 20h.01M16.5 20h.01',
  glasses: 'M2.5 9.5 5 6M21.5 9.5 19 6M10.2 13.5c.5-.9 3.1-.9 3.6 0M2.5 13.5a3.85 3.85 0 1 0 7.7 0 3.85 3.85 0 0 0-7.7 0Zm11.3 0a3.85 3.85 0 1 0 7.7 0 3.85 3.85 0 0 0-7.7 0ZM2.5 13.5v-4M21.5 13.5v-4',
  box: 'M4 8l8-4.5L20 8v8l-8 4.5L4 16V8Zm0 0 8 4.5L20 8m-8 4.5v8',
  phone: 'M6.5 3.5h3l1.5 4.3-2 1.5a12 12 0 0 0 5.7 5.7l1.5-2 4.3 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2Z',
  share: 'M12 15V3.5m0 0L7.8 7.7M12 3.5l4.2 4.2M5 12v6.5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V12',
  scan: 'M3.5 8V6a2.5 2.5 0 0 1 2.5-2.5h2M16 3.5h2A2.5 2.5 0 0 1 20.5 6v2M20.5 16v2a2.5 2.5 0 0 1-2.5 2.5h-2M8 20.5H6A2.5 2.5 0 0 1 3.5 18v-2M9 9.5v1M15 9.5v1M8.8 14.5a4.4 4.4 0 0 0 6.4 0',
  close: 'M6 6l12 12M18 6 6 18',
  tune: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM11 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
  percent: 'M18.5 5.5l-13 13M7.5 10a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM16.5 19a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  chart: 'M5 20V11M12 20V4M19 20v-6',
  gear: 'M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4ZM12 2.8v2.7M12 18.5v2.7M21.2 12h-2.7M5.5 12H2.8M18.5 5.5l-1.9 1.9M7.4 16.6l-1.9 1.9M18.5 18.5l-1.9-1.9M7.4 7.4 5.5 5.5',
  lens: 'M12 20.5c4.7 0 8.5-3.8 8.5-8.5S16.7 3.5 12 3.5 3.5 7.3 3.5 12s3.8 8.5 8.5 8.5ZM7.5 11A4.8 4.8 0 0 1 11 7.5',
} as const
export type IconName = keyof typeof PATHS

export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className="icon" aria-hidden="true">
      <path d={PATHS[name]} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
