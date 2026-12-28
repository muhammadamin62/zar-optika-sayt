import type { Shape } from '@/lib/const.ts'
import { geometry } from '@/lib/frame-art.ts'

export function ShapeIcon({ shape }: { shape: Shape }) {
  const g = geometry(shape, 44, 14, false)
  return (
    <svg viewBox="-58 -26 116 52" className="shape-icon" aria-hidden="true">
      <path d={g.left + g.right + g.bridge + g.ends} fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
