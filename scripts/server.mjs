// Doim yoniq serverda saytni ishga tushiradi: diskni tekshiradi, birinchi marta tovarlarni joylaydi, keyin saytni yoqadi.
import { spawn } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readdirSync } from 'node:fs'
import path from 'node:path'

process.umask(0o077) // baza, rasmlar va nusxalarni shu hostingdagi boshqa foydalanuvchilar o'qiy olmaydi
// Hosting: oddiy sozlamalar va maxfiy kalitlar kod papkasidan tashqarida, alohida fayllarda turadi.
for (const f of ['../sozlama.env', '../maxfiy.env']) if (existsSync(f)) process.loadEnvFile(f)
const env = { ...process.env }
const disk = env.RAILWAY_VOLUME_MOUNT_PATH
if (env.RAILWAY_ENVIRONMENT_ID && !disk) {
  console.error('TO‘XTADI: serverga disk (Volume) ulanmagan. Usiz har yangilanishda buyurtmalar o‘chib ketadi. Volume qo‘shing, joyi: /data')
  process.exit(1)
}
env.DATA_DIR ||= disk || path.resolve('data')
env.SITE_URL ||= env.RAILWAY_PUBLIC_DOMAIN ? `https://${env.RAILWAY_PUBLIC_DOMAIN}` : ''
for (const k of ['ADMIN_PASSWORD', 'TELEGRAM_BOT_TOKEN']) if (!env[k]) console.warn(`Eslatma: ${k} yozilmagan.`)

// Faqat butunlay bo'sh diskka: baza yoki uning nusxasi bo'lsa, hech narsaga tegilmaydi.
const zaxira = path.join(env.DATA_DIR, 'zaxira')
const bosh = !existsSync(path.join(env.DATA_DIR, 'dokon.db')) && !(existsSync(zaxira) && readdirSync(zaxira).length)
if (bosh && existsSync('boshlangich/dokon.db')) {
  mkdirSync(env.DATA_DIR, { recursive: true })
  cpSync('boshlangich/rasmlar', path.join(env.DATA_DIR, 'rasmlar'), { recursive: true })
  cpSync('boshlangich/dokon.db', path.join(env.DATA_DIR, 'dokon.db'))
  console.log('Birinchi ishga tushirish: tovarlar joylandi.')
}
process.send?.('ready')
const sayt = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', env.PORT || '3000', ...(env.INSTANCE_HOST ? ['-H', env.INSTANCE_HOST] : [])], { stdio: 'inherit', env })
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => sayt.kill(s))
sayt.on('exit', (code) => process.exit(code ?? 0))
