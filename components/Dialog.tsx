'use client'
import { useEffect, useRef } from 'react'
import { Icon } from './Icon.tsx'
import { useT } from './Til.tsx'

type Props = { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean }

/** Shisha oyna: fonga bosilsa, Esc yoki yopish tugmasi bilan yopiladi. */
export function Dialog({ open, onClose, title, children, wide }: Props) {
  const t = useT()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} className="dialog" data-wide={wide || undefined} aria-label={title} onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog-body">
        <div className="dialog-head">
          <h2>{title}</h2>
          <button type="button" className="round" aria-label={t('Yopish')} onClick={onClose}><Icon name="close" /></button>
        </div>
        {open && children}
      </div>
    </dialog>
  )
}
