'use client'
import { useState, ViewTransition } from 'react'
import type { Shape } from '@/lib/const.ts'
import { Loupe } from './Loupe.tsx'
import { ShapeIcon } from './ShapeIcon.tsx'
import { useT } from './Til.tsx'

type Props = { id: number; files: string[]; name: string; shape: Shape }

export function Gallery({ id, files, name, shape }: Props) {
  const t = useT()
  const [i, setI] = useState(0)
  return (
    <div className="gallery glass">
      <ViewTransition name={`oprava-${id}`} share="morph" default="none">
        <div className="tile tile-big">
          {files.length ? <img key={files[i]} src={`/rasm/${files[i]}.webp`} alt={`${name}, ${t('{n}-rasm', { n: i + 1 })}`} width="1400" height="1050" /> : <ShapeIcon shape={shape} />}
          {files.length > 0 && <Loupe src={`/rasm/${files[i]}.webp`} />}
        </div>
      </ViewTransition>
      {files.length > 1 && (
        <div className="thumbs">
          {files.map((f, n) => (
            <button key={f} type="button" className="tile" aria-label={t('{n}-rasm', { n: n + 1 })} aria-pressed={n === i} onClick={() => setI(n)}>
              <img src={`/rasm/${f}-s.webp`} alt="" width="140" height="105" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
