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
| `TRUST_PROXY=1` | Faqat proksi ortida ishlatilganda yoqing |
| `TEACHER_PASSWORD` | Ixtiyoriy: ustozning birinchi paroli |
| `SERT_PASSWORD` | Ixtiyoriy: sertifikat ustozining birinchi paroli |
| `SUPPORT_PASSWORD` | Ixtiyoriy: operatorning birinchi paroli |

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

## Rasm va shriftlar

Suratlar ochiq litsenziyali, muallifi har birining tagida ko'rsatilgan. Rubik va Onest shriftlari SIL Open Font License asosida ishlatilgan (`public/fonts/OFL-*.txt`).
