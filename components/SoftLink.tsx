'use client'
import Link from 'next/link'
import { useState, type ComponentProps } from 'react'

/**
 * Oddiy Link ekranda ko'ringan har bir sahifani oldindan yuklaydi. Katalogda bu birdan 40 ta so'rov bo'ladi va
 * hosting ortig'iga 503 qaytaradi. Bu havola sahifani faqat sichqoncha yoki barmoq tegganda oldindan yuklaydi.
 */
export function SoftLink(props: Omit<ComponentProps<typeof Link>, 'prefetch' | 'onPointerEnter' | 'onFocus'>) {
  const [near, setNear] = useState(false)
  const warm = () => setNear(true)
  return <Link {...props} prefetch={near ? null : false} onPointerEnter={warm} onFocus={warm} />
}
