// Sayt ishga tushganda bir marta chaqiriladi: Telegram bot va fon ishlari shu yerda boshlanadi.
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.NEXT_PHASE !== 'phase-production-build') {
    const [{ startBot }, { startJobs }] = await Promise.all([import('./lib/bot/index.ts'), import('./lib/jobs.ts')])
    startBot()
    startJobs()
  }
}
