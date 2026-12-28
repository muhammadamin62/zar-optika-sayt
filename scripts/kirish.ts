// npm run kod     admin panelga kirish uchun zaxira kod: Telegramga kod kelmay qolganda, parol yozilgandan keyin so'raladi
// npm run parol   admin parolini almashtiradi: parol esdan chiqqanda. Hamma qurilma chiqariladi
import { createHash, randomBytes, randomInt, scryptSync } from 'node:crypto'
import { run, setSetting } from '../lib/db.ts'

const sha = (s: string) => createHash('sha256').update(s).digest('hex')
if (process.argv[2] === 'kod') {
  const code = String(randomInt(0, 100_000_000)).padStart(8, '0')
  run(`DELETE FROM login_codes WHERE hash LIKE 'zaxira:%'`)
  run('INSERT INTO login_codes(hash, code, expires_at) VALUES(?, ?, ?)', `zaxira:${sha(code)}`, '', Date.now() + 10 * 60_000)
  console.log(`\nKod: ${code.slice(0, 4)} ${code.slice(4)}\nUni 10 daqiqa ichida kirish sahifasiga yozing. Bir marta ishlaydi.`)
} else if (process.argv[2] === 'parol') {
  const letters = 'abcdefghijkmnpqrstuvwxyz23456789' // adashtiradigan l, o, 0, 1 yo'q
  const next = [4, 4, 4, 4].map((n) => Array.from({ length: n }, () => letters[randomInt(letters.length)]).join('')).join('-')
  const salt = randomBytes(16)
  setSetting('admin_hash', `${salt.toString('hex')}:${scryptSync(next, salt, 64).toString('hex')}`)
  run('DELETE FROM sessions')
  console.log(`\nYangi parol: ${next}\nUni yozib oling, qayta ko‘rsatilmaydi. Keyin Sozlamalarda o‘zingizga qulayiga almashtirishingiz mumkin.`)
} else console.log('npm run kod yoki npm run parol')
