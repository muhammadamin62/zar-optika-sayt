'use client'
import { useEffect } from 'react'

/** Sahifa tepasida menyu ostida hech narsa yo'q, u yerda xiralik bekorga quvvat yeydi. Varaqlangandagina yoqiladi. */
export function Scrolled() {
  useEffect(() => {
    const check = () => document.documentElement.toggleAttribute('data-scrolled', scrollY > 8)
    check()
    addEventListener('scroll', check, { passive: true })
    return () => removeEventListener('scroll', check)
  }, [])
  return null
}
