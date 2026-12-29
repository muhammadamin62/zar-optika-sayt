'use client'
import dynamic from 'next/dynamic'
import { useState } from 'react'
import { Dialog } from './Dialog.tsx'
import { Icon } from './Icon.tsx'
import { useT } from './Til.tsx'

// Kamera oynasi faqat tugma bosilganda yuklanadi.
const open = () => import('./FaceRoom.tsx').then((m) => m.FaceRoom)
const load = () => open().catch(() => new Promise((r) => setTimeout(r, 1200)).then(open)) // aloqa uzilsa, yana bir urinadi
const FaceRoom = dynamic(load, { ssr: false, loading: () => <div className="scan-stage" /> })

/** hrefs: har yuz shakli uchun katalog havolasi. */
export function FaceScan({ hrefs }: { hrefs: Record<string, string> }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  return (
    <>
      <button type="button" className="btn btn-main" onPointerEnter={() => void load()} onClick={() => setOpen(true)}><Icon name="scan" size={20} />{t('Kamera bilan aniqlash')}</button>
      <Dialog open={open} onClose={close} title={t('Yuz shaklini aniqlash')}><FaceRoom hrefs={hrefs} onDone={close} /></Dialog>
    </>
  )
}
