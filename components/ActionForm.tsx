'use client'
import { useState, useTransition } from 'react'
import type { Result } from '@/app/admin/actions.ts'

type Props = {
  action: (f: FormData) => Promise<Result>
  label: string
  children?: React.ReactNode
  className?: string
  button?: string
  /** Berilsa, birinchi bosishda shu savol chiqadi, ikkinchisida bajariladi. */
  confirm?: string
  resetOnOk?: boolean
}

export function ActionForm({ action, label, children, className, button = 'btn', confirm, resetOnOk }: Props) {
  const [state, setState] = useState<Result>({})
  const [ask, setAsk] = useState(false)
  const [busy, start] = useTransition()
  return (
    <form
      className={className}
      onSubmit={(e) => {
        e.preventDefault()
        if (busy) return
        if (confirm && !ask) return setAsk(true)
        const el = e.currentTarget
        const data = new FormData(el)
        setAsk(false)
        setState({})
        start(async () => {
          const r = (await action(data)) ?? {}
          setState(r)
          if (r.ok) {
            el.querySelectorAll<HTMLInputElement>('input[type=file], input[type=password]').forEach((i) => (i.value = ''))
            if (resetOnOk) el.reset()
          }
        })
      }}
    >
      {children}
      <div className="submit">
        {ask && <span className="ask">{confirm}</span>}
        <button className={ask ? 'btn btn-danger' : button} disabled={busy}>{busy ? 'Kuting…' : ask ? 'Ha' : label}</button>
        {ask && <button type="button" className="btn" onClick={() => setAsk(false)}>Yo‘q</button>}
        {state.error && <p className="error" role="alert">{state.error}</p>}
        {state.ok && <p className="ok" role="status">{state.ok}</p>}
      </div>
    </form>
  )
}
