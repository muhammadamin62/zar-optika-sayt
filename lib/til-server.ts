// Tanlangan til cookie'da turadi. Faqat serverda ishlatiladi: lug'at o'zbekcha ochgan odamga yuborilmaydi.
import { cookies } from 'next/headers'
import { RU } from './ru.ts'
import { makeT, type Lang, type T } from './til.ts'

const UZ_T = makeT('uz', null)
const RU_T = makeT('ru', RU)
export const tOf = (lang: string): T => (lang === 'ru' ? RU_T : UZ_T)
export const getLang = async (): Promise<Lang> => ((await cookies()).get('til')?.value === 'ru' ? 'ru' : 'uz')
export const getT = async () => tOf(await getLang())
export const wordsOf = (lang: Lang) => (lang === 'ru' ? RU : null)
