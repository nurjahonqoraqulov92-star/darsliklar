// Jarvis: saytdan foydalanishni o'rgatadigan yordamchi. Javoblar shu faylda, tashqi xizmatga hech narsa yuborilmaydi.
// Yangi javob qo'shish: TOPICS ga qator qo'shing. ask ichida bo'sh joy "va", | esa "yoki" degani, so'zning boshi yetarli.
import { latin } from './auth.js';

// kim uchun: all | student | teacher | sert (sertifikat o'quvchisi) | sertUstoz
export const TOPICS = [
  // ---- Hamma uchun
  { for: 'student', q: 'Parolni qanday almashtiraman?', ask: ['parol almashtir|ozgartir|yangila|boshqa|qoy', 'kod almashtir|ozgartir', 'parol'],
    text: "1. Yuqori o'ngdagi profil belgisini bosing.\n2. «Parolni almashtirish» qismiga hozirgi parolni, keyin yangisini ikki marta yozing (kamida 8 belgi).\n3. «Saqlash»ni bosing.", links: [['#/hisob', 'Profilim']] },
  { for: 'teacher', q: 'Parolimni qanday almashtiraman?', ask: ['parolim almashtir|ozgartir|yangila', 'parol almashtir|ozgartir', 'ozim parol'],
    text: "1. Ustoz panelida «Parolim» bo'limini oching.\n2. Hozirgi parolni, keyin yangisini ikki marta yozing (kamida 8 belgi).\n3. «Saqlash»ni bosing.", links: [['#/ustoz/parol', 'Parolim']] },
  { for: 'student', q: "Parolni unutsam nima bo'ladi?", ask: ['parol unut|esimda|esdan|yoqot|bilmay|topolma', 'login unut|esimda|yoqot|bilmay'],
    text: "Ustozingizga ayting, u sizga yangi parol yaratib beradi. Eski natijalaringiz saqlanib qoladi. Loginingiz profilingizda yozilgan.", links: [['#/hisob', 'Profilim']] },
  { for: 'all', q: "Profilimga rasm qanday qo'yaman?", ask: ['profil rasm|surat|foto', 'rasm qoy|almashtir|joyla|ozgartir', 'ozim rasm', 'avatar', 'rasm profil'],
    text: "1. Yuqori o'ngdagi profil belgisini bosing.\n2. «Rasm qo'yish» tugmasini yoki rasm yonidagi kamerani bosing.\n3. Rasmni tanlang, u o'zi qirqiladi.\nXohlasangiz, keyin «Rasmni olib tashlash»ni bosasiz.", links: [['#/hisob', 'Profilim']] },
  { for: 'student', q: "Natijalarimni qayerdan ko'raman?", ask: ['natija|ball|baho|foiz qayer|qanday|kor|bil', 'natija', 'baho', 'ozim ball'],
    text: "Yuqori o'ngdagi profil belgisini bosing. U yerda ishlangan testlar soni, o'rtacha natija, o'yin balli va oxirgi testlar turadi.", links: [['#/hisob', 'Profilim']] },
  { for: 'all', q: 'Darslarni qanday ochaman?', ask: ['dars|mavzu och|top|qayer|kor|kir|oqi|organ', 'dars', 'mavzu', 'sinf almashtir|tanla|boshqa|och'],
    text: "1. Yuqoridagi menyuda «Darslar»ni bosing.\n2. Sinf raqamini tanlang (5–11).\n3. Mavzuni bosing: rasm, matn, atamalar va oxirida test ochiladi.", links: [['#/', 'Darslar']] },
  { for: 'student', q: 'Testni qanday ishlayman?', ask: ['test ishla|yech|topshir|qayer|qanday|boshla|qil', 'test qayta|yana', 'test', 'savol javob'],
    text: "Ikki xil test bor.\n• Dars testi: darsni oching, pastdagi «O'zingizni tekshiring» qismida javob belgilang va «Tekshirish»ni bosing. Qayta ishlash mumkin.\n• Ustoz testi: menyudagi «Testlar»da turadi, belgilangan vaqtda ochiladi va bir marta ishlanadi.", links: [['#/', 'Darslar'], ['#/testlar', 'Testlar']] },
  { for: 'student', q: 'Ustoz qo\'ygan testni qanday ishlayman?', ask: ['ostoz test', 'testlar', 'test pdf|varaq|varaqa|bolim|belgila', 'javob belgila|varaqa|topshir|yubor'],
    text: "1. Menyuda «Testlar»ni oching, vaqti kelgan testni tanlab, «Testni boshlash»ni bosing.\n2. Savollarni oynada o'qing, javobni varaqaga belgilang. Har bir javob darrov saqlanadi.\n3. Tugatgach, «Topshirish»ni bosing. Shundan keyin javobni o'zgartirib bo'lmaydi.", links: [['#/testlar', 'Testlar']] },
  { for: 'student', q: 'Test natijasi va xatolarim qachon chiqadi?', ask: ['test natija|hato|ball|baho|tekshir', 'natija qachon', 'hato qayer|kor|qachon|qaysi', 'togri javob'],
    text: "Ustoz testining vaqti tugagach chiqadi. Men javoblarni tekshirib, natijani shu chatga yozaman. «Testlar»da testni ochsangiz, qaysi savol xato ekani va to'g'ri javobi ko'rinadi.", links: [['#/testlar', 'Testlar']] },
  { for: 'student', q: "Test vaqti tugab qolsa nima bo'ladi?", ask: ['test vaqt|muddat|kech|olgor|yetish', 'vaqt toga|toda|qolma|yetma', 'topshirolma|topshirmay|olgorma'],
    text: "Javoblar boshqa qabul qilinmaydi, lekin shu paytgacha belgilaganlaringiz hisoblanadi, «Topshirish»ni bosmagan bo'lsangiz ham.\nInternet uzilsa, javoblar qurilmangizda turadi va vaqt tugamasdan ulansangiz, o'zi yuboriladi.", links: [['#/testlar', 'Testlar']] },
  { for: 'all', q: 'Rasmdagi raqamlar nima uchun?', ask: ['rasm nuqta|raqam|bos|dogla', 'nuqta', 'raqam'],
    text: "Rasm ustidagi raqamni bossangiz, o'sha qismning nomi va vazifasi chiqadi. Rasm yonidagi nomlarni bossangiz, joyi rasmda ko'rinadi.", links: [['#/', 'Darslar']] },
  { for: 'all', q: "«Joyini top» o'yini qanday o'ynaladi?", ask: ['oyin', 'joyini top', 'oyna', 'reyting', 'oyin ball'],
    text: "1. Menyuda «Joyini top»ni oching va rasm tanlang.\n2. Sayt qism nomini aytadi, siz uni rasmdan topib bosasiz.\n3. Qancha tez va xatosiz bo'lsa, ball shuncha ko'p.\nReytingda har bir rasmdan eng yaxshi natija hisoblanadi.", links: [['#/oyin', 'Joyini top']] },
  { for: 'student', q: 'Kitoblarni qanday ochaman?', ask: ['kitob|darslik|pdf', 'kitob yoq|chiqma|ochilma|och|yukla'],
    text: "Menyuda «Kitoblar»ni bosing. Darsliklarni ustoz qo'shadi. Kerakli kitob ro'yxatda bo'lmasa, ustozingizga ayting.", links: [['#/kitoblar', 'Kitoblar']] },
  { for: 'student', q: "Videolarni qayerdan ko'raman?", ask: ['video|rolik|kino', 'video kor|top|qayer|och'],
    text: "Menyuda «Videolar»ni bosing va sinfni tanlang. Darsga biriktirilgan video o'sha darsning ichida ham turadi.", links: [['#/videolar', 'Videolar']] },
  { for: 'all', q: 'Video ochilmayapti', ask: ['video ochilma|ishlama|yuklanma|kormay|korinma|chiqma|qotib|sekin|qora'],
    text: "1. Internetni tekshiring: YouTube videolari sekin internetda kechroq ochiladi.\n2. Sahifani yangilang.\n3. Boshqa brauzerda ko'ring (Chrome yoki Safari).\nShunda ham ochilmasa, qaysi video ekanini operatorga yozing.", links: [['#/videolar', 'Videolar']], operator: true },
  { for: 'all', q: 'Sayt ishlamayapti yoki sekin', ask: ['sayt ishlama|ochilma|sekin|qotib|qotyap|yuklanma|buzil', 'hato|hatolik|oshibka', 'ishlamay', 'ochilmay', 'qotib|qotyap', 'internet'],
    text: "1. Internetni tekshiring.\n2. Sahifani yangilang.\n3. Yordam bermasa, saytdan chiqib, qayta kiring.\nMuammo qolsa, operatorni chaqiring va qaysi sahifada, qanday yozuv chiqqanini yozing.", operator: true },
  { for: 'all', q: 'Saytdan qanday chiqaman?', ask: ['chiq hisob|sayt|profil|akount|akaunt', 'chiqish', 'chiqib ket', 'qanday chiq'],
    text: "Yuqori o'ngdagi «Chiqish»ni bosing. Birovning telefoni yoki kompyuteridan kirgan bo'lsangiz, albatta chiqib qo'ying." },
  { for: 'student', q: 'Ismim yoki sinfim xato yozilgan', ask: ['ism|familiya|sinf|goroh hato|notogri|ozgartir|almashtir|adash'],
    text: "Ism va sinfni o'zingiz o'zgartira olmaysiz. Ustozingizga ayting yoki operatorni chaqiring.", operator: true },
  { for: 'student', q: 'Saytda nimalar bor?', ask: ['nima qil|bor|mumkin|uchun', 'sayt toshonma|ishlat', 'foydalan', 'sayt nima|haqi', 'orgat', 'nimadan boshla', 'yordam'],
    text: "Saytda shular bor:\n• Darslar: rasm, matn va test\n• Testlar: ustoz qo'ygan testlar\n• Joyini top: rasm bo'yicha o'yin\n• Kitoblar va Videolar\n• Profil: rasmingiz va natijalaringiz\n«Darslar»dan boshlang: sinfni tanlab, birinchi mavzuni oching.", links: [['#/', 'Darslar'], ['#/oyin', 'Joyini top']] },

  // ---- Ustoz uchun
  { for: 'teacher', q: 'Saytda nimadan boshlayman?', ask: ['nima qil|bor|mumkin|uchun', 'sayt toshonma|ishlat', 'foydalan', 'nimadan boshla', 'orgat', 'panel', 'yordam', 'sayt haqi'],
    text: "Hamma ish «Ustoz paneli»da:\n• Darslar: qo'shish va tahrirlash\n• Testlar: PDF test, vaqt va avtomatik tekshirish\n• O'quvchilar: arizalar, profillar, parollar\n• Natijalar: kim qanday ishlagan\n• Videolar va Kitoblar: material qo'shish\nSinfda ko'rsatish uchun darsni ochib, «Proyektorda ochish»ni bosing.", links: [['#/ustoz', 'Ustoz paneli']] },
  { for: 'teacher', q: "Yangi o'quvchini qanday qo'shaman?", ask: ['oqovchi|bola|sinf|goroh|royhat qosh|kirit|joyla|yarat', 'login yarat|ber|och', 'oqovchi yangi', 'royhat joyla|qosh'],
    text: "1. Ustoz paneli → «O'quvchilar» bo'limini oching.\n2. «+ O'quvchi qo'shish»ni bosing.\n3. Har qatorga bittadan yozing: Aliyev Vali 8-A.\n4. «Login va parol yaratish»ni bosing va ro'yxatni darhol chop eting: parollar keyin ko'rinmaydi.\nO'quvchi o'zi ro'yxatdan o'tsa, arizasi shu bo'limning tepasida chiqadi.", links: [['#/ustoz/oquvchilar', "O'quvchilar"]] },
  { for: 'teacher', q: 'Arizani qanday tasdiqlayman?', ask: ['ariza', 'tasdiqla', 'royhatdan ot', 'qizil raqam|son', 'rad et'],
    text: "1. Ustoz paneli → «O'quvchilar» bo'limini oching, arizalar eng tepada turadi.\n2. Ism yoki sinf xato bo'lsa, shu yerda to'g'rilang.\n3. «Tasdiqlash» yoki «Rad etish»ni bosing.\nTasdiqlangan o'quvchi o'zi tanlagan parol bilan kiradi. Unga buni o'zingiz aytasiz.", links: [['#/ustoz/oquvchilar', "O'quvchilar"]] },
  { for: 'teacher', q: "O'quvchi parolini unutdi", ask: ['oqovchi|bola parol|login', 'parol onot|yangi|esida|tikla|yoqot', 'parol'],
    text: "1. Ustoz paneli → «O'quvchilar» bo'limida o'quvchi kartochkasini bosing.\n2. «Yangi parol»ni bosing.\n3. Chiqqan parolni o'quvchiga bering: u faqat hozir ko'rinadi. Eski parol ishlamay qoladi.", links: [['#/ustoz/oquvchilar', "O'quvchilar"]] },
  { for: 'teacher', q: "O'quvchini qanday o'chiraman?", ask: ['oqovchi|bola ochir|olib', 'oqovchi otkaz|kochir', 'profil otkaz'],
    text: "Ustoz paneli → «O'quvchilar» bo'limida o'quvchi kartochkasini bosing. Pastda tugmalar bor:\n• «O'chirish»: o'quvchi barcha natijalari bilan o'chadi, qaytarib bo'lmaydi.\n• «Sertifikatga o'tkazish» yoki «Oddiyga o'tkazish»: natijalari saqlanadi, lekin u boshqa ustoz profiliga o'tadi.", links: [['#/ustoz/oquvchilar', "O'quvchilar"]] },
  { for: 'teacher', q: "O'quvchilar natijasini qayerdan ko'raman?", ask: ['natija', 'oqovchi|bola natija|baho|ball|profil|ozlashtir', 'kim ishla|test', 'baho', 'oqovchi'],
    text: "• Hammasi birga: Ustoz paneli → «Natijalar», sinf va mavzu bo'yicha saralash mumkin.\n• Bitta o'quvchi: «O'quvchilar» bo'limida uning kartochkasini bosing.", links: [['#/ustoz/natijalar', 'Natijalar'], ['#/ustoz/oquvchilar', "O'quvchilar"]] },
  { for: 'teacher', q: "Yangi dars qanday qo'shaman?", ask: ['dars|mavzu qosh|yarat|yoz|kirit|joyla', 'yangi dars|mavzu'],
    text: "1. Ustoz paneli → «Darslar» → «Yangi dars qo'shish».\n2. Sinf, mavzu nomi va dars matnini yozing.\n3. Rasm yuklab, kerakli joyini bosing va nuqtaga nom bering.\n4. «Savol qo'shish» bilan test tuzing, to'g'ri javobni doiracha bilan belgilang.\n5. «Saqlash»ni bosing.", links: [['#/ustoz/dars/yangi', "Yangi dars qo'shish"]] },
  { for: 'teacher', q: 'Darsni qanday tahrirlayman?', ask: ['dars|mavzu|matn tahrir|ozgartir|togrila|ochir', 'tahrir'],
    text: "Ustoz paneli → «Darslar»da kerakli mavzu yonidagi «Tahrirlash»ni bosing, o'zgartirib «Saqlash»ni bosing. «O'chirish» darsni testi va natijalari bilan birga o'chiradi.", links: [['#/ustoz/darslar', 'Darslar']] },
  { for: 'teacher', q: "Rasmga nuqta va izoh qanday qo'yaman?", ask: ['rasm nuqta|izoh|dars|yukla|qosh|belgi', 'nuqta qoy|qosh', 'nuqta'],
    text: "1. Darsni tahrirlashga oching va «Rasm yuklash»ni bosing.\n2. Rasmning kerakli joyini bosing, nuqta paydo bo'ladi.\n3. Pastda uning nomi va vazifasini yozing.\n4. «Saqlash»ni bosing.\nKamida 3 nuqtali rasm «Joyini top» o'yiniga o'zi qo'shiladi.", links: [['#/ustoz/darslar', 'Darslar']] },
  { for: 'teacher', q: 'Testni qanday tuzaman?', ask: ['test|savol qosh|toz|yarat|yoz|ozgartir|kirit', 'test', 'savol'],
    text: "PDF test uchun: Ustoz paneli → «Testlar» → «Yangi test qo'yish».\nDars ichidagi test uchun:\n1. Darsni tahrirlashga oching va pastga tushing.\n2. «Savol qo'shish»ni bosib, savol va javoblarni yozing.\n3. To'g'ri javobni doiracha bilan belgilang.\n4. «Saqlash»ni bosing.", links: [['#/ustoz/darslar', 'Darslar']] },
  { for: 'teacher', q: "PDF testni vaqt bilan qanday qo'yaman?", ask: ['test pdf|vaqt|kalit|soat|fayl|yokla', 'pdf test', 'test qoy|och|joyla|elon', 'testlar', 'kalit|klyoch kirit|yoz|joyla|qoy'],
    text: "1. Ustoz paneli → «Testlar» → «Yangi test qo'yish».\n2. PDF tanlang, boshlanish va tugash vaqtini, guruhlarni belgilang.\n3. Kalitni joylang: ABCDA… yoki 1-A 2-C 36-mitoz.\n4. «Testni qo'yish»ni bosing. Vaqti kelganda o'quvchilarda o'zi ochiladi, tugagach javoblar qabul qilinmaydi.", links: [['#/ustoz/test/yangi', "Yangi test qo'yish"]] },
  { for: 'teacher', q: "Test javoblari kimdan kelganini qayerdan ko'raman?", ask: ['test natija|javob|kim|topshir|qatnash|hato', 'javob kim|kel|qayer|kor', 'kim test|topshir|qatnash'],
    text: "Ustoz paneli → «Testlar»da testni oching. Jadvalda har bir o'quvchining rasmi, ismi, holati, bali va xato savollari turadi. «Javoblari»ni bossangiz, hammasi ochiladi. Jadval test paytida ham yangilanib turadi.", links: [['#/ustoz/testlar', 'Testlar']] },
  { for: 'teacher', q: 'Test kalitida xato qilibman', ask: ['kalit|klyoch hato|adash|notogri|togrila|ozgartir|tozat', 'kalit', 'test vaqt ozgartir|ozaytir|cho', 'test togat|toxtat'],
    text: "Ustoz paneli → «Testlar»da testni oching va «Tahrirlash»ni bosing. Kalitni tuzatib saqlasangiz, hamma natija qayta hisoblanadi.\nTest ochiq turganda tugash vaqtini ham o'zgartirish yoki «Hozir tugatish»ni bosish mumkin. Tugagan testni uzaytirib bo'lmaydi.", links: [['#/ustoz/testlar', 'Testlar']] },
  { for: 'teacher', q: "Video qanday qo'shaman?", ask: ['video|rolik qosh|yukla|joyla|qoy', 'yotob|yotobe|youtube', 'video'],
    text: "1. Ustoz paneli → «Videolar» bo'limini oching.\n2. Nomini yozing, xohlasangiz darsga biriktiring.\n3. Faylni tanlang (MP4 yoki WebM, 2 GB gacha) yoki YouTube havolasini qo'ying.\n4. «Qo'shish»ni bosing. Katta fayl yuklanguncha sahifani yopmang.", links: [['#/ustoz/videolar', 'Videolar']] },
  { for: 'teacher', q: "Kitob (PDF) qanday qo'shaman?", ask: ['kitob|darslik|pdf qosh|yukla|joyla|qoy', 'kitob|darslik|pdf'],
    text: "1. Ustoz paneli → «Kitoblar» bo'limini oching.\n2. Sinf va kitob nomini yozing.\n3. PDF tanlang (150 MB gacha) yoki havola qo'ying.\n4. «Qo'shish»ni bosing.", links: [['#/ustoz/kitoblar', 'Kitoblar']] },
  { for: 'teacher', q: "Darsni proyektorda qanday ko'rsataman?", ask: ['proyektor|proektor|ekran|televizor|doska', 'katta ekran', 'sinfda korsat', 'nom yashir'],
    text: "1. Darsni oching va «Proyektorda ochish»ni bosing.\n2. ← va → tugmalari bilan varaqlang.\n3. H tugmasi rasmdagi nomlarni yashiradi: sinfdan so'rash uchun qulay.\n4. Esc bilan yopiladi.", links: [['#/', 'Darslar']] },

  // ---- Sertifikat o'quvchisi
  { for: 'sert', q: 'Sertifikatga qanday tayyorlanaman?', ask: ['sertifikat', 'sertifikat tayyorla|bolim|qayer', 'tayyorla', 'mashq', 'nimadan boshla'],
    text: "1. Menyuda «Sertifikat»ni oching.\n2. Bo'limni tanlab, konspektini o'qing.\n3. «Mashq qilish»ni bosing: javobdan keyin izohi chiqadi.\n4. Tayyor bo'lsangiz, sinov imtihonini topshiring.", links: [['#/sert', 'Sertifikat']] },
  { for: 'sert', q: 'Sinov imtihoni qanday topshiriladi?', ask: ['imtihon|ekzamen', 'sinov', 'imtihon vaqt|daqiqa|topshir|boshla'],
    text: "1. «Sertifikat» sahifasida «Sinov imtihonini boshlash»ni bosing.\n2. Test qismi: 40 ta topshiriq, 100 daqiqa.\n3. Yozma ish: 3 ta masala, 80 daqiqa.\nVaqt darrov yuradi, sahifani yopsangiz ham to'xtamaydi. Qaytib kirsangiz, «Imtihonni davom ettirish» chiqadi.", links: [['#/sert', 'Sertifikat']] },
  { for: 'sert', q: 'Yozma ishni qanday yuboraman?', ask: ['yozma', 'yechim|masala rasm|yukla|yubor|foto', 'daftar', 'masala'],
    text: "1. Yechimni daftarga band raqamlari bilan yozing.\n2. Rasmga olib, «Yechim rasmini yuklash»ni bosing (bitta masalaga 6 tagacha rasm). Shu yerda yozsangiz ham bo'ladi.\n3. Oxirida yozma ishni topshiring. Ustoz tekshirgach, ball va izoh imtihon tahlilida chiqadi.", links: [['#/sert', 'Sertifikat']] },
  // ---- Sertifikat ustozi
  { for: 'sertUstoz', q: 'Yozma ishni qanday baholayman?', ask: ['yozma', 'bahola|tekshir', 'imtihon|ekzamen'],
    text: "1. Ustoz paneli → «Imtihonlar» bo'limini oching.\n2. Tekshirilmagan ish yonidagi «Baholash»ni bosing.\n3. Har bir bandga usul (M) va hisob (A) uchun ball qo'ying, izoh yozing.\n4. «Bahoni saqlash»ni bosing.", links: [['#/ustoz/imtihonlar', 'Imtihonlar']] },
  { for: 'sertUstoz', q: "Kim qaysi bo'limda qiynalayotganini qayerdan ko'raman?", ask: ['osish', 'qiynal|sost|zaif', 'kim bolim', 'bolim natija'],
    text: "Ustoz paneli → «O'sish» bo'limida har bir o'quvchining bo'limlar bo'yicha foizi turadi. Qizil bo'lsa, o'sha bo'limni qayta tushuntirish kerak.", links: [['#/ustoz/osish', "O'sish"]] },
  { for: 'sertUstoz', q: "Sertifikat savolini qanday qo'shaman?", ask: ['sertifikat savol|test', 'baza savol', 'savol qosh sertifikat', 'savol qosh|yoz|kirit|ochir'],
    text: "1. Ustoz paneli → «Savollar» bo'limini oching.\n2. «+ Yangi savol qo'shish»ni bosing.\n3. Bo'lim va savol turini tanlab, javob va izohni yozing.\n4. Saqlang: savol mashq va yangi imtihonlarda chiqa boshlaydi.", links: [['#/ustoz/savollar', 'Savollar']] },
  { for: 'sertUstoz', q: "Konspektni qanday o'zgartiraman?", ask: ['konspekt'],
    text: "Ustoz paneli → «Konspekt» bo'limida mavzuni tanlang, matnni o'zgartirib, saqlang. O'quvchilar yangisini darrov ko'radi.", links: [['#/ustoz/konspekt', 'Konspekt']] },
];

/** Turlicha yozilishini tenglashtiradi: qo'shish = qushish = қўшиш, xato = hato. */
export const norm = s => latin(String(s).toLowerCase()).replace(/['’‘ʻʼ`´]/g, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/x/g, 'h').replace(/u/g, 'o').replace(/([a-z])\1+/g, '$1').split(/[^a-z0-9]+/).filter(Boolean);

function near(a, b) { // bitta harf xatosi: almashgan, tushib qolgan yoki ortiqcha
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
}
const hits = (word, stem) => word.startsWith(stem) || (stem.length >= 5 && [0, 1, -1].some(d => word.length >= stem.length + d && near(word.slice(0, stem.length + d), stem)));

const compile = p => p.split(' ').map(g => g.split('|').map(w => norm(w)[0]));
const READY = TOPICS.map(t => ({ ...t, ask: t.ask.map(compile) }));
function score(words, pattern) {
  let s = 0; const used = new Set();
  for (const alts of pattern) {
    let best = 0, at = -1;
    words.forEach((w, i) => { if (!used.has(i)) for (const a of alts) if (hits(w, a) && a.length > best) { best = a.length; at = i; } });
    if (!best) return 0;
    used.add(at); s += 20 + 2 * best;
  }
  return s;
}

const any = (words, ...ps) => ps.some(p => score(words, compile(p)) > 0);
const tags = u => u.role === 'teacher' ? ['all', 'teacher', ...(u.track === 'sertifikat' ? ['sertUstoz'] : [])] : ['all', 'student', ...(u.track === 'sertifikat' ? ['sert'] : [])];

export const wantsOperator = (text, offered) => { const w = norm(text);
  return any(w, 'operator', 'opertator', 'admin', 'soport', 'jonli odam', 'odam bilan gaplash|yoz|ola', 'haqiqiy odam') || (offered && w.length <= 3 && /^(ha|hop|hay|mayli|ok|kerak|ola|olang|chaqir|yes|da)/.test(w[0] ?? '')); };

/** Ko'p so'raladigan savollar: tugma bo'lib chiqadi. */
export function chips(user) {
  const sert = user.track === 'sertifikat';
  if (user.role === 'teacher') return ['Saytda nimadan boshlayman?', sert ? 'Yozma ishni qanday baholayman?' : "Darsni proyektorda qanday ko'rsataman?", 'Arizani qanday tasdiqlayman?', "PDF testni vaqt bilan qanday qo'yaman?"];
  return [...(sert ? ['Sertifikatga qanday tayyorlanaman?', 'Sinov imtihoni qanday topshiriladi?'] : ['Saytda nimalar bor?', 'Testni qanday ishlayman?']), "Profilimga rasm qanday qo'yaman?", 'Parolni qanday almashtiraman?'];
}

function find(text, user) {
  const mine = READY.filter(t => tags(user).includes(t.for)), exact = mine.find(t => t.q === text.trim());
  if (exact) return exact;
  const words = norm(text); let best = null, top = 0;
  // Umumiy javobdan ko'ra shu foydalanuvchiga atalgani afzal
  const extra = { all: 0, student: 4, teacher: 4, sert: 8, sertUstoz: 8 };
  for (const t of mine) { const m = Math.max(...t.ask.map(p => score(words, p))), s = m && m + extra[t.for]; if (s > top) { top = s; best = t; } }
  return best;
}

/** lessons: [{id, title, grade}], fanga oid savolda mos darsni ko'rsatish uchun. previous: Jarvisning oldingi javobi. */
export function answer(text, user, lessons = [], previous = '') {
  const words = norm(text), t = find(text, user);
  if (t ? t.text === previous : any(words, 'toshonma', 'toshonarsiz', 'yordam bermadi', 'boshqacha')) return { text: "Uzr, aniq tushuntira olmadim. Savolni boshqacha yozib ko'ring yoki operatorni chaqiring, u o'zi tushuntirib beradi.", operator: true };
  // Fan savoli: "fotosintez nima" — bitta umumiy so'z ("dars") emas, dars nomidagi so'z muhim
  const lesson = lessons.map(l => ({ l, n: norm(l.title).filter(w => w.length >= 5 && words.some(x => x.length >= 5 && x.slice(0, 6) === w.slice(0, 6))).length })).sort((a, b) => b.n - a.n)[0];
  if (lesson?.n && (!t || Math.max(...t.ask.map(p => score(words, p))) < 48)) return { text: `Fanga oid savollarga javob bermayman, lekin bu mavzu shu darsda bor: «${lesson.l.title}» (${lesson.l.grade}-sinf). Tushunmagan joyingizni ustozingizdan so'rang.`, links: [['#/dars/' + lesson.l.id, 'Darsni ochish']] };
  if (t) return { text: t.text, links: t.links, operator: t.operator };
  if (any(words, 'rahmat', 'raxmat', 'tashakor', 'spasibo', 'zor', 'yahshi', 'toshondim')) return { text: "Arzimaydi! Yana savol bo'lsa, yozing." };
  if (any(words, 'salom', 'asalom', 'qalay', 'privet', 'hayrli')) return { text: "Salom! Men Jarvisman. Saytda nima qilishni bilmasangiz, so'rang: masalan, «rasmimni qanday qo'yaman?»", chips: chips(user) };
  if (any(words, 'kimsan|kimsiz|isming|robot|jarvis')) return { text: "Men Jarvisman, shu saytning yordamchi dasturiman. Odam emasman: saytdan qanday foydalanishni tushuntiraman. Odam bilan gaplashmoqchi bo'lsangiz, operatorni chaqiring.", operator: true };
  return { text: "Buni tushunmadim. Men faqat saytdan foydalanish bo'yicha yordam beraman. Boshqacha yozib ko'ring, quyidagilardan birini tanlang yoki operatorni chaqiring.", chips: chips(user), operator: true };
}
