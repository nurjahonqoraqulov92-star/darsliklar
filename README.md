# Biologiya sayti (5–11-sinflar)

## Kompyuterda ishga tushirish

1. [Node.js](https://nodejs.org) 22.13 yoki undan yangi versiyasini o'rnating.
2. Shu papkada: `npm start`
3. Brauzerda oching: http://localhost:3000

Birinchi ishga tushishda ustoz logini va paroli ekranda **bir marta** chiqadi. Yozib oling. Parol yo'qolsa: `npm run ustoz` yangi parol beradi (sertifikat ustozi uchun `npm run ustoz -- ustoz.sertifikat`, operator uchun `npm run ustoz -- support`).

## Ustoz uchun

- **Darslar**: dars qo'shish va tahrirlash. Rasm yuklab, ustiga bosib nuqta qo'yasiz. Kamida 3 nuqtali rasm "Joyini top" o'yiniga o'zi qo'shiladi.
- **Ikki profil**: `ustoz` oddiy guruhlar, `ustoz.sertifikat` sertifikatga tayyorlanuvchilar uchun. Har biri faqat o'z o'quvchilarini ko'radi. O'quvchilar bo'limidagi tugma o'quvchini boshqa profilga o'tkazadi. Darslar, videolar va kitoblar umumiy.
- **Sertifikat ustozi**: Imtihonlar (yozma ishni baholash), O'sish (kim qaysi bo'limda qiynalyapti), Savollar (qo'shish, tahrirlash), Konspekt.
- **Profil** (yuqori o'ngdagi belgi): rasm qo'yish, natijalarni ko'rish, parolni almashtirish. O'quvchining rasmini o'zi, ustozi va operator ko'radi, nojo'ya rasmni ustoz olib tashlay oladi.
- **O'quvchilar**: hamma o'quvchining profil kartochkasi. Ustiga bossangiz, to'liq natijalari ochiladi. Yangi o'quvchi uchun ro'yxatni joylang (`Aliyev Vali 8-A`, har qatorda bittadan). Login va parollar yaratiladi, ularni darhol chop eting: keyin ko'rib bo'lmaydi, faqat yangilash mumkin.
- **Yangi arizalar**: o'quvchi kirish sahifasida o'zi ro'yxatdan o'tadi va login oladi, lekin siz O'quvchilar bo'limida tasdiqlamaguningizcha kira olmaydi. Tasdiqlashdan oldin ism va sinfni to'g'rilash mumkin. Ariza o'quvchi tanlagan yo'nalishga qarab `ustoz` yoki `ustoz.sertifikat` profiliga tushadi.
- **Natijalar**: har bir o'quvchining eng yaxshi test natijasi.
- **Videolar**: o'z video darsingizni yuklash (MP4 yoki WebM, 2 GB gacha) yoki YouTube havolasini qo'yish. Darsga biriktirilsa, dars sahifasida ham chiqadi.
- **Kitoblar**: PDF yuklash yoki havola qo'yish. Faqat tarqatishga huquqingiz bor fayllarni yuklang.

## Testlar (PDF, vaqt bilan)

1. **Ustoz paneli → Testlar → Yangi test qo'yish.** PDF tanlang (60 sahifagacha), boshlanish va tugash vaqtini, guruhlarni belgilang. Guruh belgilanmasa, test shu ustozning hamma o'quvchilariga ochiladi.
2. Kalitni joylang: `ABCDA…` yoki `1-A 2-C 36-mitoz`. Bitta testda variantli (A–F gacha) va yozma javobli savollar aralash bo'la oladi. Yozma javobning bir nechta to'g'ri yozilishi `;` bilan ajratiladi.
3. O'quvchi menyudagi **Testlar**da PDF'ni sayt oynasida ko'rib, javobni yonidagi varaqaga belgilaydi. Topshirguncha javobni o'zgartirsa bo'ladi, keyin qayta ishlab bo'lmaydi.
4. Vaqt tugagach javoblar qabul qilinmaydi. Topshirilmagan, lekin belgilangan javoblar ham hisoblanadi. Natija va xatolar shundan keyin ochiladi, Jarvis har bir o'quvchi va ustozga chatda xabar yozadi.
5. Natijalar jadvalida har bir o'quvchining rasmi, ismi (profiliga havola), holati, bali va xato savollari turadi. Kalit tuzatilsa, ballar o'zi qayta hisoblanadi.

- Vaqt serverning soati bo'yicha yuradi. Kompyuter uxlab qolsa, sayt ham, test ham to'xtaydi.
- Xabar sayt ichida chiqadi, yopiq telefonga bildirishnoma bormaydi.
- Tugagan testni uzaytirib bo'lmaydi: to'g'ri javoblar ochilib bo'lgan.

## Yordam: Jarvis va operator

- Har bir o'quvchi va ustozda pastki o'ngda **Jarvis** tugmasi bor. U faqat saytdan foydalanishni tushuntiradi. Javoblari `lib/jarvis.js` faylida, yozishmalar tashqi xizmatga yuborilmaydi.
- Foydalanuvchi "operator" deb yozsa yoki tugmani bossa, suhbat **support** hisobiga tushadi. Operator o'sha hisob bilan kirib, "Murojaatlar"da javob beradi va oxirida suhbatni yakunlaydi.
- Operator "Profillar"da hamma o'quvchi va ustozlarni (rasm, login, natijalar) ko'radi, lekin hech narsani o'zgartira olmaydi va parollarni ko'rmaydi. Suhbatlardan faqat o'zi chaqirilganlarini o'qiydi.

Proyektorda: `←` `→` varaqlash, `H` nomlarni yashirish, `Esc` yopish.

## Internetga joylash

Doimiy diskli server (VPS) kerak. Sayt oldida HTTPS beradigan proksi (Caddy yoki nginx) turishi shart, aks holda parollar ochiq uzatiladi.

| O'zgaruvchi | Vazifasi |
|---|---|
| `PORT` | Port, odatda 3000 |
| `DATA_DIR` | Baza va yuklangan fayllar papkasi (doimiy diskda bo'lsin) |
| `TRUST_PROXY=1` | HTTPS proksi ortida **albatta** yoqing. Sayt shunda faqat `127.0.0.1` da tinglaydi, cookie faqat HTTPS'da yuboriladi. Proksisiz yoqmang |
| `IP_HEADER` | Ixtiyoriy: proksi foydalanuvchi manzilini qaysi sarlavhada berishi. Railway'da o'zi `X-Real-IP` bo'ladi. Noto'g'ri bo'lsa, parol terish chegarasi ishlamaydi |
| `ACCOUNTS` | Vaqtinchalik: hisoblarni ko'chirish. `node scripts/hisoblar.js` chiqargan maxfiy matn, faqat bo'sh bazada bir marta o'qiladi, keyin o'chiriladi |
| `HOST` | Ixtiyoriy: tinglanadigan manzil (masalan, Docker ichida `0.0.0.0`) |
| `TEACHER_PASSWORD` | Ixtiyoriy: ustozning birinchi paroli |
| `SERT_PASSWORD` | Ixtiyoriy: sertifikat ustozining birinchi paroli |
| `SUPPORT_PASSWORD` | Ixtiyoriy: operatorning birinchi paroli |

**Railway:** `TRUST_PROXY=1`, `HOST=0.0.0.0` qo'ying va doimiy disk (Volume) ulab, `DATA_DIR` ga uning yo'lini yozing. Disksiz har yangilanishda o'quvchilar va natijalar o'chib ketadi.

Caddy uchun yetarli sozlama:

```
sayt-nomi.uz {
    reverse_proxy 127.0.0.1:3000
}
```

nginx ishlatilsa, `client_max_body_size 2g;` va `proxy_request_buffering off;` qo'shing, aks holda katta videolar yuklanmaydi. Videolar serverda ko'p joy oladi: diskni shunga qarab tanlang yoki YouTube havolasidan foydalaning.

## Zaxira nusxa

Saytni to'xtatib, `data/` papkasini boshqa joyga nusxalang. Darslar, o'quvchilar, natijalar va yuklangan fayllar shu yerda.

## Dasturchi uchun

- Sertifikat: savollar `content/sertifikat/` da, birinchi ishga tushishda bazaga bir marta yuklanadi. Tuzilishi BMBA ning biologiya test spetsifikatsiyasiga asoslangan (gov.uz/oz/uzbmb/sections/view/49468), savollar o'zimizniki.
- Dizayn: ranglar `public/style.css` boshida (`data-grade` har sinf uchun), jonli rasmlar `public/scenes.js` da. Shriftlar (Rubik, Onest, OFL litsenziyasi) `public/fonts/` da, tashqi saytga murojaat yo'q.

- Testlar: `npm test`
- `content/*.json` boshlang'ich darslar, faqat baza bo'sh bo'lganda yuklanadi. Savolda to'g'ri javob birinchi yoziladi, saytda o'rni almashadi.
- Chizmalar: `scripts/rasmlar.mjs`. Fotosuratlarning muallifi va litsenziyasi har bir rasm ostida yozilgan.

## GitHub va maxfiylik

`data/` papkasi (o'quvchilar ro'yxati, parollar, profil rasmlari, yuklangan fayllar) `.gitignore` orqali GitHub'dan chetda qoladi. Uni qo'lda ham qo'shmang. Kodda parol yo'q: ustoz parollari birinchi ishga tushishda yaratiladi.

## Boshqa manbalar

- `public/vendor/pdfjs/`: Mozilla pdf.js 6.5.438 (Apache 2.0, litsenziyalari shu papkada). Ustozning brauzeri PDF sahifalarini u bilan rasmga aylantiradi, o'quvchi faqat rasmlarni oladi.

## Rasm va shriftlar

Suratlar ochiq litsenziyali, muallifi har birining tagida ko'rsatilgan. Rubik va Onest shriftlari SIL Open Font License asosida ishlatilgan (`public/fonts/OFL-*.txt`).
