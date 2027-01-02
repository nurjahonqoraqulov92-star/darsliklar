# Biologiya: repetitor sayti

Biologiya repetitori uchun: davomat, uy vazifa, to'lovlar, testlar va rasmli mavzular bir joyda.

## Kompyuterda ishga tushirish

1. [Node.js](https://nodejs.org) 22.13 yoki undan yangi versiyasini o'rnating.
2. Shu papkada bir marta `npm install`, keyin `npm start`
3. Brauzerda oching: http://localhost:3000

Birinchi ishga tushishda ustoz logini va paroli ekranda **bir marta** chiqadi. Yozib oling. Parol yo'qolsa: `npm run ustoz` yangi parol beradi (sertifikat ustozi uchun `npm run ustoz -- ustoz.sertifikat`, operator uchun `npm run ustoz -- support`).

## Birinchi kuni nima qilinadi

1. **Guruhlar**: guruh oching, to'lov turi (har oy yoki har dars uchun) va narxini yozing.
2. **O'quvchilar**: ro'yxatni qo'shing yoki kelgan arizalarni tasdiqlang.
3. **Profil → Tanishtiruvim**: ism, tajriba, telefon, Telegram, karta raqami. Buni o'quvchilar ko'radi.
4. **Mavzular → + Mavzu qo'shish**: o'z mavzuingizni matn yoki tayyor slaydlar bilan qo'shing.
5. **Profil → Xavfsizlik**: parolni almashtiring va ikki bosqichli kirishni yoqing.

## Repetitor ishi

- **Bugun**: guruhlarning bugungi davomati, qarzdorlar, yangi arizalar, tekshirilmagan vazifalar, ketma-ket kelmaganlar va tug'ilgan kunlar.
- **Davomat**: keldi, kechikdi, sababli, kelmadi, izoh va o'tilgan mavzu. Guruh yoki bitta o'quvchi uchun, bugun yoki o'tgan istalgan kunga qo'yiladi. Oylik jurnal Excel uchun yuklab olinadi. Dars jadvali saytda yuritilmaydi.
- **Uy vazifalar**: matn, rasm yoki PDF bilan, muddat va guruh tanlanadi. O'quvchi yozadi yoki daftarini rasmga olib yuboradi, ustoz ball va izoh qo'yadi yoki qayta ishlashga beradi.
- **To'lovlar**: qarz o'zi hisoblanadi. Oylik to'lov har oy bir marta, dars uchun to'lov davomatga qarab qo'shiladi. Alohida narx, chegirma, bepul o'quvchi, xarajatlar va oylar bo'yicha sof daromad bor. Eslatish, tekshirish, yopish va ochishni Jarvis o'zi qiladi: pastdagi "To'lovlar: Jarvis nima qiladi" bo'limiga qarang.
- **Karta va chek**: Payme yoki Click ulanmagan bo'lsa ham ishlaydi. O'quvchi avval to'laydigan kartasining oxirgi 4 raqamini va summani belgilaydi, shundan keyin ustozning kartasi chiqadi. To'lagach chekni (rasm yoki PDF) yuboradi. Jarvis undagi ikkala karta, summa, vaqt va holatni solishtiradi, takror yuborilgan yoki tahrirlangan chekni belgilaydi. Bu tafsilotni faqat ustoz ko'radi: o'quvchiga hammasi mos bo'lsa «To'lov o'tdi», aks holda «Chek o'qilmadi, pul tushmadi» deb chiqadi. Chek rasmi pul tushganini isbotlamaydi, shuning uchun hisobga faqat ustoz «Pul tushdi»ni bosganda yoziladi. Karta tekshirilishi uchun ustoz Tanishtiruvim'da 16 raqamini to'liq yozgan bo'lsin.
- **E'lonlar**: hammaga yoki tanlangan guruhlarga.
- **O'quvchi kartasi**: telefon, ota-onasining telefoni, maqsadi, izoh, to'lov, davomat, vazifa va test natijalari. O'qishni to'xtatgan o'quvchi arxivga olinadi: sayt unga yopiladi, ma'lumoti saqlanadi.

## To'lovlar: Jarvis nima qiladi

| Kun | Nima bo'ladi |
|---|---|
| 1 | Oylik hisoblanadi, o'quvchiga summa va muddat yoziladi |
| 3 va 5 | Eslatma: to'lov kunidan 2 kun oldin va shu kuni |
| 8, 11, 14 | To'lanmaguncha har 3 kunda eslatma |
| 16, soat 6:00 | To'lamagan o'quvchiga sayt yopiladi, ustozga ro'yxati keladi |
| Istalgan kun | To'lov yozilsa yoki Payme/Click'dan tushsa, sayt o'zi ochiladi |

- **To'lov kuni** (5) va **oxirgi kun** (15) Profil → Ish tartibi'da o'zgartiriladi. Saytni yopish butunlay o'chirib qo'yilsa ham bo'ladi.
- **Sayt yopilgan o'quvchi** faqat "To'lov qiling" oynasini, Jarvisni va "Chiqish"ni ko'radi. Natijalari joyida turadi.
- **Ochish**: To'lovlar'da ismi yonidagi **Naqd to'ladi** (summa yoziladi) yoki **Muhlat berish** (qarz qoladi, tanlangan kungacha ochiq turadi).
- **"To'lov qilingan"** belgisi faqat shu oyning oyligi to'liq yopilganda chiqadi. Uni ustoz (guruhlar, o'quvchilar, to'lovlar, o'quvchi kartasi) va o'quvchining o'zi ko'radi, guruhdoshlari ko'rmaydi.
- **Kimga yopilmaydi**: har dars uchun to'laydigan, bepul va ta'tildagi o'quvchiga. Hisob yozilganiga 7 kun bo'lmagan yangi o'quvchiga ham. Bu tizim ishga tushgunicha yig'ilgan eski qarz uchun ham yopilmaydi: oyning 10-kunigacha ishga tushsa shu oydan, keyin bo'lsa kelasi oydan boshlab hisoblanadi.
- **Jarvisdan so'rash**: ustoz "kim to'lamadi?", "shu oy qancha tushdi?", "Aliyev Vali to'ladimi?" deb, o'quvchi "qancha to'layman?" deb so'raydi.
- Xabarlar sayt ichidagi chatga boradi, SMS yuborilmaydi. Karta raqamiga oddiy o'tkazmani Payme/Click ulanishi ko'rmaydi: o'quvchi chek yuboradi, ustoz tasdiqlaydi (yuqoridagi "Karta va chek").

### Payme va Click'ni ulash

Tugmalar kalitlar kiritilgandan keyin chiqadi. Kalitsiz ham qolgan hammasi ishlaydi. Kalitlar faqat serverning sozlamasiga (Railway → Variables) yoziladi, kodga emas.

| O'zgaruvchi | Qayerdan olinadi |
|---|---|
| `PAYME_ID`, `PAYME_KEY` | Payme Business: kassa ID va kaliti (Merchant API) |
| `PAYME_URL` | Ixtiyoriy: sinov uchun `https://test.paycom.uz` (sinov kaliti bilan) |
| `PAYME_IKPU`, `PAYME_PACKAGE`, `PAYME_VAT` | Ixtiyoriy: fiskal chek kerak bo'lsa, MXIK kodi, qadoq kodi va QQS foizi |
| `CLICK_MERCHANT`, `CLICK_SERVICE`, `CLICK_SECRET` | Click Merchant: `merchant_id`, `service_id`, `secret_key` (SHOP API) |

Ularning kabinetida ko'rsatiladigan manzillar (`sayt-manzili` o'rniga o'z manzilingiz):

- Payme, Endpoint URL: `https://sayt-manzili/api/pay/payme`, hisob maydoni (account) nomi: `order_id`
- Click, Prepare URL va Complete URL ikkalasi ham: `https://sayt-manzili/api/pay/click`

**Hali haqiqiy pul bilan sinalmagan.** Avval sinov muhitida, keyin kichik summada bitta haqiqiy to'lov bilan tekshiring. Payme orqali tushgan to'lov saytdan o'chirilmaydi: pulni Payme kabinetidan qaytarsangiz, saytda o'zi bekor bo'ladi.

## Materiallar va o'quvchilar

- **Mavzular**: mavzuni ustoz o'zi qo'shadi va tahrirlaydi, ikki ko'rinishda:
  - *Matnli*: matn, rasm, atamalar va test. Rasm ustiga bosib nuqta qo'yasiz, kamida 3 nuqtali rasm "Joyini top" o'yiniga o'zi qo'shiladi.
  - *Slaydli*: PDF tanlansa, har bir sahifasi slayd bo'ladi (60 sahifagacha). Rasmlardan yoki yozma slayd ham qo'shiladi, tartibi almashtiriladi. PowerPoint faylini avval PDF qilib saqlang. O'quvchi slaydlarni `←` `→` yoki barmoq bilan varaqlaydi, to'liq ekranda ham ochadi.
- **Bo'limlar**: Ustoz paneli → Mavzular'da yangi bo'lim ochiladi, nomi va rangi o'zgartiriladi, bo'shi o'chiriladi. Boshlang'ich yettita nom `public/bolim.js` da.
- **Ikki profil**: `ustoz` oddiy guruhlar, `ustoz.sertifikat` sertifikatga tayyorlanuvchilar uchun. Har biri faqat o'z o'quvchilarini ko'radi. O'quvchilar bo'limidagi tugma o'quvchini boshqa profilga o'tkazadi. Mavzular, bo'limlar va videolar umumiy.
- **Sertifikat ustozi**: Imtihonlar (yozma ishni baholash), O'sish (kim qaysi bo'limda qiynalyapti), Savollar (qo'shish, tahrirlash), Konspekt.
- **Kunduzgi va tungi rejim**: yuqori o'ngdagi oy yoki quyosh belgisi bilan almashadi, kirish sahifasida ham bor. Tanlanmaguncha telefon yoki kompyuterning o'z sozlamasiga ergashadi. Tanlov shu qurilmada saqlanadi, «Ko'rinish» sozlamasida avtomatikka qaytarsa bo'ladi.
- **Profil** (yuqori o'ngdagi belgi): rasm, shaxsiy ma'lumot, yozuv o'lchami, bezak, bildirishnomalar, xavfsizlik. O'quvchining rasmini o'zi, ustozi va operator ko'radi, nojo'ya rasmni ustoz olib tashlay oladi.
- **O'quvchilar**: hamma o'quvchining profil kartochkasi. Ustiga bossangiz, to'liq natijalari ochiladi. Yangi o'quvchi uchun guruhni yozib, ro'yxatni joylang (`Aliyev Vali`, har qatorda bittadan). Login va parollar yaratiladi, ularni darhol chop eting: keyin ko'rib bo'lmaydi, faqat yangilash mumkin.
- **Yangi arizalar**: saytga birinchi marta kirgan odamga ro'yxatdan o'tish sahifasi ochiladi. O'quvchi ismini yozadi, 1-guruh yoki 2-guruhni tanlaydi, parol o'ylab topadi va login oladi, lekin siz (O'quvchilar bo'limida) yoki operator tasdiqlamaguncha kira olmaydi. Tasdiqlashdan oldin ism va guruhni to'g'rilash mumkin. Joy qolmasa, Profil → Ish tartibi'da yangi arizalarni yopib qo'yasiz. 1-guruh (biologiya kursi) arizalari `ustoz` profiliga, 2-guruh (milliy sertifikat) arizalari `ustoz.sertifikat` profiliga tushadi. Bu ro'yxat `public/bolim.js` dagi `GROUPS`da.
- **Natijalar**: har bir o'quvchining eng yaxshi test natijasi.
- **Videolar**: o'z video darsingizni yuklash (MP4 yoki WebM, 2 GB gacha) yoki YouTube havolasini qo'yish. Darsga biriktirilsa, dars sahifasida ham chiqadi.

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

- Har bir o'quvchi va ustozda pastki o'ngda **Jarvis** tugmasi bor. U saytdan foydalanishni tushuntiradi, to'lovlarni kuzatadi va to'lov haqidagi savolga bazadagi aniq raqam bilan javob beradi. Javoblari `lib/jarvis.js` faylida, yozishmalar tashqi xizmatga yuborilmaydi.
- Foydalanuvchi "operator" deb yozsa yoki tugmani bossa, suhbat **support** hisobiga tushadi. Operator o'sha hisob bilan kirib, "Murojaatlar"da javob beradi va oxirida suhbatni yakunlaydi.
- O'z xabari yonida vaqti va belgisi turadi: bitta belgi — yuborildi, ikkita belgi — qarshi tomon suhbatni ochib o'qidi. Ikkala tomonda ham bor. Jarvisga yozilgani darrov o'qilgan bo'ladi.
- Operator "Profillar"da hamma o'quvchi va ustozlarni (rasm, login, natijalar) ko'radi, lekin ularni o'zgartira olmaydi va parollarni ko'rmaydi. Suhbatlardan faqat o'zi chaqirilganlarini o'qiydi.
- Operator "Arizalar"da ikkala guruhning yangi arizalarini tasdiqlaydi, faqat o'quvchi yuborgan holicha. Ism yoki guruhni tuzatish va rad etish ustozda qoladi. Kimni operator tasdiqlagani o'sha ustozning Profil → Amallar tarixi'da turadi.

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

## Xavfsizlik

- **Ikki bosqichli kirish** (ixtiyoriy): paroldan keyin telefondagi ilova (Google Authenticator va shunga o'xshash) kodi so'raladi. 8 ta bir martalik zaxira kod beriladi. Telefon ham, kodlar ham yo'qolsa: `npm run ustoz` parolni yangilaydi va ikkinchi bosqichni o'chiradi.
- **Qurilmalar va kirishlar**: Profil → Xavfsizlik'da qayerdan kirilgani, xato urinishlar ko'rinadi, begona qurilmani chiqarib yuborish mumkin. Ustoz yangi qurilmadan kirsa, chatiga xabar keladi.
- **Amallar tarixi**: to'lov, qarz, parol va o'chirish kabi ishlar yozib boriladi.
- Ustoz va operator hisobi 14 kun ishlatilmasa, qayta kirish so'raladi.

## Zaxira nusxa

Saytni to'xtatib, `data/` papkasini boshqa joyga nusxalang. Mavzular, o'quvchilar, to'lovlar, natijalar va yuklangan fayllar shu yerda.

## Dasturchi uchun

- Sertifikat: savollar `content/sertifikat/` da, birinchi ishga tushishda bazaga bir marta yuklanadi. Tuzilishi BMBA ning biologiya test spetsifikatsiyasiga asoslangan (gov.uz/oz/uzbmb/sections/view/49468), savollar o'zimizniki.
- Dizayn: ranglar `public/style.css` boshida (`data-grade` har bo'lim uchun), jonli rasmlar `public/scenes.js` da. Shriftlar (Rubik, Onest, OFL litsenziyasi) `public/fonts/` da, tashqi saytga murojaat yo'q.

- Chek: qoidalar `lib/chek.js`, rasm va PDF'dan matn o'qish `lib/oqish.js`, sahifalar `public/chek.js`. O'qish serverning o'zida bo'ladi, chek tashqi xizmatga yuborilmaydi. Yangi ilovaning cheki o'qilmasa, `lib/chek.js` boshidagi so'zlarga qo'shing.
- Repetitor qismi: server `lib/repetitor.js`, ustoz sahifalari `public/repetitor.js`, o'quvchi sahifalari `public/kabinet.js`. Payme va Click: `lib/tolov.js`. Sozlama va xavfsizlik: `lib/hisob.js`, `public/sozlama.js`.
- Kutish belgisi: qaysi tugma kamida necha soniya kutishi `public/ui.js` dagi `PACE` ro'yxatida. Kirishdagi 3 soniya `public/app.js` dagi `loginPage` da. Server uzoqroq ishlasa, ustiga vaqt qo'shilmaydi.
- Qishki bezak: `public/winter.css` va `public/winter.js`. 1-dekabrda o'zi yoqiladi, 1-martda o'zi o'chadi. Manzilga `?qish=0` yoki `?qish=1` qo'shib, ikkala ko'rinishni istalgan kuni ko'rish mumkin.
- Sayt orqasidagi manzara: `public/fon.css` va `public/img/fon-*.webp` (`-kichik` telefon uchun). Qishda qorli o'rmon, 1-martdan yashil bog', kirish sahifasida qishda quyosh botishi. Rasmlar Blender'da 3D qilib yasalgan, modellari polyhaven.com dan (CC0, muallif ko'rsatish shart emas). Matn o'qilishi uchun o'rtasini sahifa rangidagi parda (`--veil`) ochartiradi. Telefonda ham, kompyuterda ham qimirlamaydi.
- Butunlay o'chirish uchun `winter.js` dagi `isWinter` funksiyasi `false` qaytarsin.
- Tungi rejim: `public/rejim.js` (qaysi rejim yoqilishi) va `public/tun.css` (ranglari). `style.css` da yangi rang qo'shsangiz, tayyor nomlardan foydalaning (`--card`, `--ink`, `--acc`, `--bad-bg`…): shunda tungi rejim o'zi ishlaydi. `#fff` kabi yozilgan rang tunda ham oq qoladi.
- Testlar: `npm test`
- `content/*.json` boshlang'ich darslar, faqat baza bo'sh bo'lganda yuklanadi. Savolda to'g'ri javob birinchi yoziladi, saytda o'rni almashadi.
- Hamma o'quvchini birdaniga o'chirish: `node scripts/oquvchilar.js sanash`, keyin `node scripts/oquvchilar.js ochir <soni>`. Oldin zaxira oladi, ustozlar va arizalar qoladi. Sayt to'xtatilgan paytda ishlatiladi.
- Chizmalar: `scripts/rasmlar.mjs`. Fotosuratlarning muallifi va litsenziyasi har bir rasm ostida yozilgan.

## GitHub va maxfiylik

`data/` papkasi (o'quvchilar ro'yxati, parollar, profil rasmlari, yuklangan fayllar) `.gitignore` orqali GitHub'dan chetda qoladi. Uni qo'lda ham qo'shmang. Kodda parol yo'q: ustoz parollari birinchi ishga tushishda yaratiladi.

## Boshqa manbalar

- `public/vendor/pdfjs/`: Mozilla pdf.js 6.5.438 (Apache 2.0, litsenziyalari shu papkada). Ustozning brauzeri PDF sahifalarini u bilan rasmga aylantiradi, o'quvchi faqat rasmlarni oladi.

- `public/vendor/qr.mjs`: qrcode-generator 2.0.4 (MIT). Ikki bosqichli kirishdagi QR kodni brauzerning o'zi chizadi, kalit tashqi saytga yuborilmaydi.

- Tesseract.js 7.0.0 (Apache 2.0), ingliz va rus tili fayllari bilan: chekdagi yozuvni o'qiydi, `npm install` bilan o'rnatiladi.

## Rasm va shriftlar

Suratlar ochiq litsenziyali, muallifi har birining tagida ko'rsatilgan. Rubik va Onest shriftlari SIL Open Font License asosida ishlatilgan (`public/fonts/OFL-*.txt`).
