'use client'
import { useState } from 'react'
import { Icon } from './Icon.tsx'
import { useT } from './Til.tsx'

/** Telefonda tizimning ulashish oynasi ochiladi, bo'lmasa havola nusxalanadi. */
export function ShareButton({ title }: { title: string }) {
  const t = useT()
  const [done, setDone] = useState(false)
  async function share() {
    const url = location.href.split(/[?#]/)[0]
    if (navigator.share) return void navigator.share({ title, url }).catch(() => {}) // odam oynani yopgan
    try {
      await navigator.clipboard.writeText(url)
      setDone(true)
      setTimeout(() => setDone(false), 2500)
    } catch {
      window.open(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`, '_blank', 'noreferrer')
    }
  }
  return <button type="button" className="btn" onClick={share}><Icon name="share" size={20} /><span role="status">{t(done ? 'Havola nusxalandi' : 'Ulashish')}</span></button>
}
