// npm run tiklash            nusxalar ro'yxati
// npm run tiklash -- NOMI    shu nusxani qaytaradi. Hozirgi baza o'chmaydi, data/eski-baza-… papkasiga olinadi.
import { existsSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { backups, DB_FILE, putBack, sound } from '../lib/safe.ts'

const list = backups()
const name = process.argv[2]
if (!name) {
  console.log(list.length ? 'Nusxalar, eng yangisi birinchi:\n' : 'Zaxira nusxa hali yo‘q.')
  for (const b of list) console.log(`  ${b.name}   ${b.day} ${b.time.slice(0, 2)}:${b.time.slice(2)}`)
  if (list.length) console.log(`\nQaytarish uchun saytni to‘xtating va yozing:\n  npm run tiklash -- ${list[0].name}`)
  process.exit(0)
}
const copy = list.find((b) => b.name === name)
if (!copy) { console.error('Bunday nusxa yo‘q. Ro‘yxat uchun: npm run tiklash'); process.exit(1) }
if (!sound(copy.file)) { console.error('Bu nusxa buzilgan, boshqasini tanlang.'); process.exit(1) }
if (existsSync(DB_FILE)) {
  // Baza bilan boshqa dastur ishlayotgan bo'lsa, bu rejimga o'tib bo'lmaydi: demak sayt yoniq.
  let busy = false
  try {
    const d = new DatabaseSync(DB_FILE, { timeout: 500 })
    try { busy = (d.prepare('PRAGMA journal_mode = DELETE').get() as { journal_mode: string }).journal_mode !== 'delete' } finally { d.close() }
  } catch (e) { busy = /locked|busy/i.test(String(e)) }
  if (busy) { console.error('Sayt ishlab turibdi. Avval uni to‘xtating.'); process.exit(1) }
}
const aside = putBack(copy)
console.log(`Tayyor: ${copy.day} soat ${copy.time.slice(0, 2)}:${copy.time.slice(2)} dagi baza qaytarildi.\nOldingi baza shu yerda turibdi: ${aside}`)
