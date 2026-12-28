# ZAR OPTIKA

## Ishga tushirish
Shu papkada terminal ochib:

    npm run build
    npm run start

Sayt: http://localhost:3000, admin panel: http://localhost:3000/admin
Kod o‘zgarsa, `npm run build` qaytadan yoziladi. `npm run dev` faqat dasturchi uchun: sekinroq va himoyasi kuchsizroq, internetga unda chiqarmang.

## Telegram bot
Bot sayt bilan birga ishga tushadi, alohida yoqilmaydi. Sayt o‘chiq paytda bosilgan tugma sayt yonganda bajariladi.
Sayt faqat bitta joyda ishlasin: ikkita nusxa bitta botni tinglasa, Telegram xato beradi.
- Buyurtma kartasidagi tugmalar holatni o‘zgartiradi, admin paneldagi o‘zgarish ham kartada ko‘rinadi
- `/menu`, `/yangi`, `/jarayonda`, `/tayyor`, `/hisobot`; raqam, ism yoki telefon yozilsa, buyurtmani topadi
- Yangi oprava: botga rasmini yuboring, keyin bir qatorda yozing: `Terra Pro 7001 C5, 320 ming, 3 ta, 50-17-145`. Shakl va rangini tugmadan tanlab, "Saytga qo‘yish"ni bosing
- "📦 Tovarlar": narx, qoldiq, yashirish va ko‘rsatish. "📞 Qo‘ng‘iroqlar": qo‘ng‘iroq so‘raganlar
- Har kuni soat 20:00 dan keyin kun yakuni keladi (Sozlamalarda o‘chiriladi). Oprava tugasa ham xabar keladi
- Mijoz buyurtma sahifasidagi tugma orqali ulansa, holat o‘zgarganda 10 soniyadan keyin xabar oladi

## Admin panelga kirish
Avval parol, keyin Telegramga kelgan 6 xonali kod. Kirgan qurilma 30 kun eslab qolinadi.
- Telegram ishlamay qolsa: `npm run kod` bir martalik zaxira kod beradi
- Parol esdan chiqsa: `npm run parol` yangi parol beradi va hamma qurilmani chiqaradi
- Begona kirsa: Telegramdagi "Bu men emasman, hammani chiqar" tugmasini bosing va parolni almashtiring
- Telefondan faqat https manzilda kiriladi

## Baza va zaxira
- `data/`: baza, oprava rasmlari va mijozlar retseptlari
- `data/zaxira/`: biror narsa o‘zgarsa, 15 daqiqa ichida yangi nusxa olinadi va tekshiriladi. Oxirgi 24 ta, keyin 48 soat, 30 kun va 12 oyning bittadan nusxasi turadi
- `.env.local` dagi `BACKUP_DIR`: ikkinchi nusxa turadigan papka. Fleshka yoki boshqa disk bo‘lsa yanada yaxshi
- Baza buzilsa yoki yo‘qolsa, sayt yonayotganda oxirgi butun nusxadan o‘zi tiklaydi va Telegramga xabar beradi. Eski fayl `data/eski-baza-…` papkasida qoladi
- Eski holatga qo‘lda qaytarish: saytni to‘xtating, `npm run tiklash` ro‘yxatni ko‘rsatadi, `npm run tiklash -- NOMI` qaytaradi
- Boshqa kompyuterga ko‘chirish: butun papkani `data/` va `.env.local` bilan birga ko‘chiring

## Muhim fayllar
- `.env.local`: boshlang‘ich parol va Telegram bot tokeni. Hech kimga bermang

## Internetga chiqarish (kompyutersiz, Railway)
- Loyiha GitHub'dagi `main` dan yig‘iladi (`Dockerfile`), `scripts/server.mjs` ishga tushiradi
- Disk (Volume) shart, joyi `/data`: baza, rasmlar va retseptlar shunda. Usiz sayt ataylab yonmaydi
- O‘zgaruvchilar: `ADMIN_PASSWORD`, `TELEGRAM_BOT_TOKEN`. Ular faqat Railway'da yoziladi, GitHub'ga emas
- Server ishlayotganda kompyuterdagi saytni yoqmang: ikkalasi bitta botni tinglay olmaydi
- `boshlangich/`: birinchi yoqilishda bo‘sh diskka joylanadigan tovarlar

## Boshqa serverga chiqarish
- Faqat https bilan: sayt oldida Caddy yoki nginx tursin, u `X-Forwarded-For` va `X-Forwarded-Proto` ni o‘zi yozsin
- `.env.local` da `SITE_URL=https://…` ni yozib, `npm run build` qiling

## Boshqa buyruqlar
- `npm run namuna`: bo‘sh bazaga namuna tovarlar qo‘shadi

## Ko‘p tovarni birdan yuklash
`tovarlar/narxlar.xlsx` ni to‘ldiring, rasmlarni `tovarlar/rasmlar/<kod>/` papkalariga soling.
- `npm run tovarlar`: tekshiradi, saytga hech narsa yozmaydi
- `npm run tovarlar -- --yukla`: saytga yuklaydi. Kodi bor tovar yangilanadi, qoldig‘i o‘zgarmaydi
- Chegirma uchun jadvalga `Eski narxi` ustunini qo‘shsa bo‘ladi, shart emas
