'use client'
import { useRouter } from 'next/navigation'
import { createContext, use, useMemo, useTransition } from 'react'
import { makeT, type Lang, type T, type Words } from '@/lib/til.ts'

const Til = createContext<T>(makeT('uz', null))
export const useT = () => use(Til)

export function TilProvider({ lang, words, children }: { lang: Lang; words: Words | null; children: React.ReactNode }) {
  const t = useMemo(() => makeT(lang, words), [lang, words])
  return <Til value={t}>{children}</Til>
}

const LANGS: [Lang, string, string][] = [['uz', 'UZ', 'O‘zbekcha'], ['ru', 'RU', 'Русский']]
/** Til almashganda sahifa qayta yuklanmaydi: savat, forma va joy saqlanadi. */
export function LangSwitch() {
  const { lang } = useT()
  const router = useRouter()
  const [busy, start] = useTransition()
  const choose = (l: Lang) => {
    if (l === lang) return
    document.cookie = `til=${l}; path=/; max-age=31536000; samesite=lax`
    start(() => router.refresh())
  }
  return (
    <div className="lang" role="group" aria-label="Til / Язык" data-lang={lang} data-busy={busy || undefined}>
      {LANGS.map(([l, short, full]) => (
        <button key={l} type="button" lang={l} aria-label={full} aria-pressed={l === lang} onClick={() => choose(l)}>{short}</button>
      ))}
    </div>
  )
}
