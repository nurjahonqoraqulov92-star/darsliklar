// Jarvis: saytdan foydalanishni o'rgatadigan yordamchi. Javoblar shu faylda, tashqi xizmatga hech narsa yuborilmaydi.
// Yangi javob qo'shish: TOPICS ga qator qo'shing. ask ichida bo'sh joy "va", | esa "yoki" degani, so'zning boshi yetarli.
import { latin } from './auth.js';

// kim uchun: all | student | teacher | sert (sertifikat o'quvchisi) | sertUstoz
// live: javob bazadan olinadi (lib/tolov.js, LIVE), text esa faqat zaxira
export const TOPICS = [
  // ---- Hamma uchun
  { for: 'student', q: 'Parolni qanday almashtiraman?', ask: ['parol almashtir|ozgartir|yangila|boshqa|qoy', 'kod almashtir|ozgartir', 'parol'],
    text: "1. Yuqori o'ngdagi profil belgisini bosing va «Xavfsizlik»ni oching.\n2. «Parolni almashtirish» qismiga hozirgi parolni, keyin yangisini ikki marta yozing (kamida 8 belgi).\n3. «Saqlash»ni bosing.", links: [['#/hisob/xavfsizlik', 'Xavfsizlik']] },
  { for: 'teacher', q: 'Parolimni qanday almashtiraman?', ask: ['parolim almashtir|ozgartir|yangila', 'parol almashtir|ozgartir', 'ozim parol'],
    text: "1. Yuqori o'ngda ismingizni bosing va «Xavfsizlik»ni oching.\n2. Hozirgi parolni, keyin yangisini ikki marta yozing (kamida 8 belgi).\n3. «Saqlash»ni bosing.", links: [['#/hisob/xavfsizlik', 'Xavfsizlik']] },
  { for: 'all', q: "Loginimni qanday o'zgartiraman?", ask: ['login almashtir|ozgartir|boshqa|yangila', 'login'],
    text: "Yuqori o'ngdagi profil belgisini bosing, «Xavfsizlik»da «Login» qismidagi «O'zgartirish»ni bosing. Yangi login va hozirgi parolingizni yozasiz. Keyingi safar yangi login bilan kirasiz.", links: [['#/hisob/xavfsizlik', 'Xavfsizlik']] },
  { for: 'all', q: 'Ikki bosqichli kirish nima?', ask: ['ikki bosqich', 'himoya|havfsiz', 'kod sora|ilova|zahira|kiritish', 'zahira kod', 'autentifikator|authenticator'],
    text: "Paroldan keyin telefoningizdagi ilova ko'rsatgan 6 xonali kod ham so'raladi. Parolingizni birov bilib qolsa ham, kira olmaydi.\n1. Profil → «Xavfsizlik» → «Yoqish»ni bosing.\n2. Google Authenticator kabi ilovada QR kodni skanerlang.\n3. Chiqqan kodni yozing va zaxira kodlarni saqlab qo'ying: telefon yo'qolsa, shular bilan kirasiz.", links: [['#/hisob/xavfsizlik', 'Xavfsizlik']] },
  { for: 'all', q: "Hisobimga begona odam kirgan bo'lsa-chi?", ask: ['begona|kimdir|birov kir|hisob|parol', 'boshqa odam kir', 'qurilma', 'parol ogirla|bilib', 'hisob buz|ogirla'],
    text: "1. Profil → «Xavfsizlik»ni oching: qaysi qurilmadan kirilgani va oxirgi kirishlar ko'rinadi.\n2. «Boshqa hammasidan chiqish»ni bosing.\n3. Parolni almashtiring va ikki bosqichli kirishni yoqing.", links: [['#/hisob/xavfsizlik', 'Xavfsizlik']], operator: true },
  { for: 'all', q: 'Tungi rejimni qanday yoqaman?', ask: ['tungi|tunda|kunduzgi|qorongi|kechasi rejim|fon|rang|korinish|yoq|ochir', 'rejim', 'qora|oq fon|rang', 'rang|fon ozgartir|almashtir', 'koz charcha|ogri|qamash', 'dark'],
    text: "Yuqori o'ngdagi oy belgisini bosing: sayt tungi rejimga o'tadi. Quyosh belgisini bossangiz, kunduzgisi qaytadi.\nTelefon yoki kompyuteringiz sozlamasiga qarab o'zi almashsin desangiz, profil → «Ko'rinish»da «Avtomatik»ni tanlang. Tanlov shu qurilmada saqlanadi.", links: [['#/hisob/korinish', "Ko'rinish"]] },
  { for: 'all', q: 'Yozuvlarni qanday kattalashtiraman?', ask: ['yozuv|harf|shrift|matn katta|kichik|olcham|kormay', 'qor|bezak ochir|olib|halaqit|kerakmas', 'harakat kamaytir|ochir', 'korinish'],
    text: "Yuqori o'ngdagi profil belgisini bosing va «Ko'rinish»ni oching. U yerda yozuvlar o'lchami, qishki bezak va harakatlarni kamaytirish bor. Sozlama faqat sizning hisobingizga tegishli.", links: [['#/hisob/korinish', "Ko'rinish"]] },
  { for: 'student', q: "Parolni unutsam nima bo'ladi?", ask: ['parol unut|esimda|esdan|yoqot|bilmay|topolma', 'login unut|esimda|yoqot|bilmay'],
    text: "Ustozingizga ayting, u sizga yangi parol yaratib beradi. Eski natijalaringiz saqlanib qoladi. Loginingiz profilingizda yozilgan.", links: [['#/hisob', 'Profilim']] },
  { for: 'all', q: "Profilimga rasm qanday qo'yaman?", ask: ['profil rasm|surat|foto', 'rasm qoy|almashtir|joyla|ozgartir', 'ozim rasm', 'avatar', 'rasm profil'],
    text: "1. Yuqori o'ngdagi profil belgisini bosing.\n2. «Rasm qo'yish» tugmasini yoki rasm yonidagi kamerani bosing.\n3. Rasmni tanlang, u o'zi qirqiladi.\nXohlasangiz, keyin «Rasmni olib tashlash»ni bosasiz.", links: [['#/hisob', 'Profilim']] },
  { for: 'student', q: "Natijalarimni qayerdan ko'raman?", ask: ['natija|ball|baho|foiz qayer|qanday|kor|bil', 'natija', 'baho', 'ozim ball'],
    text: "Yuqori o'ngdagi profil belgisini bosing. U yerda ishlangan testlar soni, o'rtacha natija, o'yin balli va oxirgi testlar turadi.", links: [['#/hisob', 'Profilim']] },
  { for: 'all', q: 'Darslarni qanday ochaman?', ask: ['dars|mavzu och|top|qayer|kor|kir|oqi|organ', 'dars', 'mavzu', 'bolim almashtir|tanla|boshqa|och'],
    text: "1. Yuqoridagi menyuda «Mavzular»ni bosing.\n2. Bo'limni tanlang: Botanika, Zoologiya, Odam anatomiyasi va boshqalar.\n3. Mavzuni bosing: rasm, matn yoki slaydlar ochiladi, oxirida test bo'lishi mumkin. Slaydni ← → tugmalari yoki barmoq bilan surib varaqlaysiz.", links: [['#/darslar', 'Mavzular']] },
  { for: 'student', q: 'Onlayn darsga qanday kiraman?', ask: ['onlayn|online dars|kir|havola', 'dars havola', 'dars qachon|vaqt|soat|kochdi|bekor', 'jadval', 'dars bugun|ertaga|bolama|bormi'],
    text: "Ustoz onlayn dars havolasini qo'ygan bo'lsa, bosh sahifaning tepasida «Onlayn darsga kirish» tugmasi turadi.\nDars kunlari va vaqti saytda yozilmaydi, uni ustozingizdan so'rang.", links: [['#/', 'Bosh sahifa']] },
  { for: 'student', q: 'Uy vazifani qanday topshiraman?', ask: ['vazifa', 'uy vazifa|ish', 'vazifa topshir|yubor|rasm|qayer|qanday', 'daftar rasm|yubor|foto'],
    text: "1. Menyuda «Vazifalar»ni oching va vazifani tanlang.\n2. Javobni yozing yoki daftaringizni rasmga olib, «+ Rasm yoki PDF qo'shish» bilan qo'shing.\n3. «Topshirish»ni bosing.\nUstoz tekshirguncha o'zgartirib, qayta yuborsangiz bo'ladi. Bahosi va izohi shu sahifada chiqadi.", links: [['#/vazifalar', 'Vazifalar']] },
  { for: 'student', live: 'men', q: 'Qancha to\'lashim kerak?', ask: ['tolov', 'pul tola|qancha|qarz|otkaz', 'qarz', 'narx', 'tola qancha|kerak', 'tolaganman|toladim'],
    text: "Bosh sahifadagi «To'lovlarim»ni bosing: qarzingiz, to'laganlaringiz va ustozning to'lov ma'lumoti turadi.", links: [['#/tolov', "To'lovlarim"]] },
  { for: 'student', q: 'Chekni qanday yuboraman?', ask: ['chek', 'skrinshot|kvitansiya', 'chek yubor|yokla|qabul|rad|tekshir'],
    text: "1. «To'lovlarim»da kartangizning oxirgi 4 raqami va summani yozib, «Davom etish»ni bosing.\n2. Chiqqan ustoz kartasiga aynan o'sha kartangizdan pul o'tkazing.\n3. Chekni kesmasdan, rasm yoki PDF qilib yuboring.\n«To'lov o'tdi» deb chiqsa, ustoz tasdiqlashini kutib turing. Chek o'qilmasa, asl chekni to'liq holda qayta yuboring.", links: [['#/tolov', "To'lovlarim"]] },
  { for: 'student', q: "Qanday to'layman?", ask: ['payme|klik|click|karta', 'tolov|tola|pul qanday|qaer|qayer|payme|klik|click|karta', 'karta raqam', 'onlayn|online tola|tolov'],
    text: "1. «To'lovlarim»ni oching.\n2. Payme yoki Click tugmasi turgan bo'lsa, summani tekshirib, uni bosing va kartangizdan to'lang. Pul tushganini o'zim tekshirib, hisobingizga yozaman.\n3. Tugma bo'lmasa, «Karta orqali to'lash»da kartangizni belgilang, pulni ustozning kartasiga o'tkazib, chekni yuboring. Naqd bersangiz, ustoz o'zi belgilab qo'yadi.\nHisob noto'g'ri tuyulsa ham, ustozdan so'rang.", links: [['#/tolov', "To'lovlarim"]] },
  { for: 'student', q: 'Sayt nega yopilib qoldi?', ask: ['yopil|yopiq|qolf|blok', 'sayt yopil|yopiq|qolf|blok'],
    text: "Oylik to'lov muddati o'tsa, sayt vaqtincha yopiladi. To'lov tushishi bilan o'zi ochiladi, natijalaringiz saqlanib turadi.\nNaqd to'lagan bo'lsangiz yoki kechroq to'lamoqchi bo'lsangiz, ustozingizga ayting: u ochib beradi.", links: [['#/tolov', "To'lovlarim"]] },
  { for: 'student', q: "Davomatimni qayerdan ko'raman?", ask: ['davomat', 'dars kelma|kelgan|qoldir', 'necha marta kelma|kech'],
    text: "Bosh sahifada «Davomatim» turadi: qaysi darsga kelganingiz va ustoz izohi. Belgi xato bo'lsa, ustozingizga ayting.", links: [['#/', 'Bosh sahifa']] },
  { for: 'student', q: 'Qaysi xabarlar kelishini qanday tanlayman?', ask: ['habar|eslatma|bildirishnoma ochir|kelma|kerakmas|sozla|tanla|kop', 'bildirishnoma', 'eslatma'],
    text: "Yuqori o'ngdagi profil belgisini bosing va «Bildirishnomalar»ni oching. Uy vazifa, to'lov va e'lon xabarlarini alohida yoqib-o'chirasiz. Qarz haqidagi eslatma esa baribir keladi.", links: [['#/hisob/bildirishnoma', 'Bildirishnomalar']] },
  { for: 'student', q: 'Testni qanday ishlayman?', ask: ['test ishla|yech|topshir|qayer|qanday|boshla|qil', 'test qayta|yana', 'test', 'savol javob'],
    text: "Ikki xil test bor.\n• Mavzu testi: mavzuni oching, pastdagi «O'zingizni tekshiring» qismida javob belgilang va «Tekshirish»ni bosing. Qayta ishlash mumkin.\n• Ustoz testi: menyudagi «Testlar»da turadi, belgilangan vaqtda ochiladi va bir marta ishlanadi.", links: [['#/darslar', 'Mavzular'], ['#/testlar', 'Testlar']] },
  { for: 'student', q: 'Ustoz qo\'ygan testni qanday ishlayman?', ask: ['ostoz test', 'testlar', 'test pdf|varaq|varaqa|bolim|belgila', 'javob belgila|varaqa|topshir|yubor'],
    text: "1. Menyuda «Testlar»ni oching, vaqti kelgan testni tanlab, «Testni boshlash»ni bosing.\n2. Savollarni oynada o'qing, javobni varaqaga belgilang. Har bir javob darrov saqlanadi.\n3. Tugatgach, «Topshirish»ni bosing. Shundan keyin javobni o'zgartirib bo'lmaydi.", links: [['#/testlar', 'Testlar']] },
  { for: 'student', q: 'Test natijasi va xatolarim qachon chiqadi?', ask: ['test natija|hato|ball|baho|tekshir', 'natija qachon', 'hato qayer|kor|qachon|qaysi', 'togri javob'],
    text: "Ustoz testining vaqti tugagach chiqadi. Men javoblarni tekshirib, natijani shu chatga yozaman. «Testlar»da testni ochsangiz, qaysi savol xato ekani va to'g'ri javobi ko'rinadi.", links: [['#/testlar', 'Testlar']] },
  { for: 'student', q: "Test vaqti tugab qolsa nima bo'ladi?", ask: ['test vaqt|muddat|kech|olgor|yetish', 'vaqt toga|toda|qolma|yetma', 'topshirolma|topshirmay|olgorma'],
    text: "Javoblar boshqa qabul qilinmaydi, lekin shu paytgacha belgilaganlaringiz hisoblanadi, «Topshirish»ni bosmagan bo'lsangiz ham.\nInternet uzilsa, javoblar qurilmangizda turadi va vaqt tugamasdan ulansangiz, o'zi yuboriladi.", links: [['#/testlar', 'Testlar']] },
  { for: 'all', q: 'Rasmdagi raqamlar nima uchun?', ask: ['rasm nuqta|raqam|bos|dogla', 'nuqta', 'raqam'],
    text: "Rasm ustidagi raqamni bossangiz, o'sha qismning nomi va vazifasi chiqadi. Rasm yonidagi nomlarni bossangiz, joyi rasmda ko'rinadi.", links: [['#/darslar', 'Mavzular']] },
  { for: 'all', q: "«Joyini top» o'yini qanday o'ynaladi?", ask: ['oyin', 'joyini top', 'oyna', 'reyting', 'oyin ball'],
    text: "1. Menyuda «Joyini top»ni oching va rasm tanlang.\n2. Sayt qism nomini aytadi, siz uni rasmdan topib bosasiz.\n3. Qancha tez va xatosiz bo'lsa, ball shuncha ko'p.\nReytingda har bir rasmdan eng yaxshi natija hisoblanadi.", links: [['#/oyin', 'Joyini top']] },
  { for: 'student', q: "Videolarni qayerdan ko'raman?", ask: ['video|rolik|kino', 'video kor|top|qayer|och'],
    text: "Menyuda «Videolar»ni bosing va bo'limni tanlang. Darsga biriktirilgan video o'sha darsning ichida ham turadi.", links: [['#/videolar', 'Videolar']] },
  { for: 'all', q: 'Video ochilmayapti', ask: ['video ochilma|ishlama|yuklanma|kormay|korinma|chiqma|qotib|sekin|qora'],
    text: "1. Internetni tekshiring: YouTube videolari sekin internetda kechroq ochiladi.\n2. Sahifani yangilang.\n3. Boshqa brauzerda ko'ring (Chrome yoki Safari).\nShunda ham ochilmasa, qaysi video ekanini operatorga yozing.", links: [['#/videolar', 'Videolar']], operator: true },
  { for: 'all', q: 'Sayt ishlamayapti yoki sekin', ask: ['sayt ishlama|ochilma|sekin|qotib|qotyap|yuklanma|buzil', 'hato|hatolik|oshibka', 'ishlamay', 'ochilmay', 'qotib|qotyap', 'internet'],
    text: "1. Internetni tekshiring.\n2. Sahifani yangilang.\n3. Yordam bermasa, saytdan chiqib, qayta kiring.\nMuammo qolsa, operatorni chaqiring va qaysi sahifada, qanday yozuv chiqqanini yozing.", operator: true },
  { for: 'all', q: 'Saytdan qanday chiqaman?', ask: ['chiq hisob|sayt|profil|akount|akaunt', 'chiqish', 'chiqib ket', 'qanday chiq'],
    text: "Yuqori o'ngdagi «Chiqish»ni bosing. Birovning telefoni yoki kompyuteridan kirgan bo'lsangiz, albatta chiqib qo'ying." },
  { for: 'student', q: 'Ismim yoki guruhim xato yozilgan', ask: ['ism|familiya|goroh hato|notogri|ozgartir|almashtir|adash'],
    text: "Ism va guruhni o'zingiz o'zgartira olmaysiz. Ustozingizga ayting yoki operatorni chaqiring.", operator: true },
  { for: 'student', q: 'Saytda nimalar bor?', ask: ['nima qil|bor|mumkin|uchun', 'sayt toshonma|ishlatish|ishlatam|ishlatib', 'foydalan', 'sayt nima|haqi', 'orgat', 'nimadan boshla', 'yordam'],
    text: "Saytda shular bor:\n• Bosh sahifa: e'lonlar, uy vazifa, davomat va to'lov\n• Vazifalar: uy vazifani shu yerda topshirasiz\n• Testlar: ustoz qo'ygan testlar\n• Mavzular: rasm, matn, slaydlar va qisqa test\n• Joyini top: rasm bo'yicha o'yin\n• Videolar\n• Profil: rasmingiz, natijalaringiz va sozlamalar", links: [['#/', 'Bosh sahifa'], ['#/darslar', 'Mavzular']] },

  // ---- Ustoz uchun
  { for: 'teacher', q: 'Saytda nimadan boshlayman?', ask: ['nima qil|bor|mumkin|uchun', 'sayt toshonma|ishlatish|ishlatam|ishlatib', 'foydalan', 'nimadan boshla', 'orgat', 'panel', 'yordam', 'sayt haqi'],
    text: "1. «Guruhlar»da guruh oching va narxini yozing: oylik to'lov o'zi hisoblanadi.\n2. «O'quvchilar»da o'quvchilarni qo'shing yoki arizalarini tasdiqlang.\n3. Har kuni «Bugun»dan boshlang: davomat, qarzdorlar va kutayotgan ishlar shu yerda.\n4. «Mavzular»da o'z mavzularingizni matn yoki slayd qilib qo'shing.\n5. O'zingiz haqingizda va karta raqamingizni «Tanishtiruvim»ga yozing.", links: [['#/ustoz/guruhlar', 'Guruhlar'], ['#/ustoz', 'Bugun'], ['#/hisob/tanishtiruv', 'Tanishtiruvim']] },
  { for: 'teacher', q: "Slaydli mavzu qanday qo'shaman?", ask: ['slayd', 'taqdimot|prezentat', 'pauerpoint|powerpoint|pover|pptx|ppt', 'pdf mavzu|dars|mavzuga', 'slayd qosh|yukla|joyla|kerak'],
    text: "1. Menyuda «Mavzular»ni oching va «+ Mavzu qo'shish»ni bosing.\n2. «Slaydli mavzu»ni tanlang.\n3. «PDF yoki PowerPoint» tugmasi bilan faylni tanlang: har bir sahifa bitta slayd bo'ladi. PowerPoint faylini avval PDF qilib saqlang.\n4. Rasmlardan yoki yozma slayd qo'shsa ham bo'ladi. ← va → joyini almashtiradi.\n5. Nomini yozib, «Saqlash»ni bosing.", links: [['#/ustoz/dars/yangi', "Mavzu qo'shish"]] },
  { for: 'teacher', q: "Yangi bo'lim qanday ochaman?", ask: ['bolim och|qosh|yarat|nom|ozgartir|ochir|rang|yangi', 'yangi bolim'],
    text: "Ustoz paneli → «Mavzular» → «+ Yangi bo'lim»: nomini yozing, rangi va rasmini tanlang. Eski bo'limni ochib, «Bo'lim nomi va rangi»ni bossangiz, uni o'zgartirasiz. Bo'sh bo'limni o'chirish ham shu yerda.", links: [['#/ustoz/darslar', 'Mavzular']] },
  { for: 'teacher', q: "Davomatni qanday qo'yaman?", ask: ['davomat', 'keldi|kelma belgila', 'jurnal', 'yoqlama', 'yakka dars'],
    text: "1. «Bugun» bo'limida guruh yonidagi «Davomat qo'yish»ni bosing. Boshqa kun yoki yakka dars uchun pastdagi tugma bor.\n2. «Hammasi keldi»ni bosib, faqat kelmaganlarni o'zgartiring.\n3. Mavzuni yozib, «Saqlash»ni bosing.\nOylik jurnal «Davomat» bo'limida turadi, Excel uchun yuklab olsa ham bo'ladi.", links: [['#/ustoz/bugun', 'Bugun'], ['#/ustoz/davomat', 'Davomat']] },
  { for: 'teacher', q: 'Guruh va dars narxini qanday kiritaman?', ask: ['guruh och|qosh|yarat|narx|tahrir|yangi', 'narx', 'guruh', 'oylik tolov|summa'],
    text: "Ustoz paneli → «Guruhlar» → «+ Yangi guruh». Nomi, to'lov turi (har oy yoki har dars uchun) va narxini yozing. Qarz shunga qarab o'zi hisoblanadi.\nBitta o'quvchi bilan alohida kelishgan bo'lsangiz, narxni uning kartasida, «Ma'lumotlarini tahrirlash»da yozasiz.", links: [['#/ustoz/guruhlar', 'Guruhlar']] },
  { for: 'teacher', q: "O'quvchi yuborgan chekni qanday tekshiraman?", ask: ['chek', 'sohta|feyk|qalbaki', 'chek sohta|tekshir|haqiqiy|tasdiqla'],
    text: "Cheklar «To'lovlar» sahifasining tepasida turadi. Karta, summa, vaqt va takror emasligini o'zim solishtirib qo'yaman: yashil mos, qizil mos emas, ? o'qilmagan. O'quvchi buni ko'rmaydi, unga faqat «To'lov o'tdi» yoki «Chek o'qilmadi, pul tushmadi» deb chiqadi.\n1. Kartangizga pul tushganini SMS yoki ilovadan ko'ring. Yaxshi yasalgan soxta chekni rasmdan ajratib bo'lmaydi.\n2. «Pul tushdi, hisobga yozish»ni yoki «Rad etish»ni bosing.\nPul sizga kelganini solishtirishim uchun «Tanishtiruvim»da kartangizning 16 raqami to'liq yozilgan bo'lsin.", links: [['#/ustoz/tolovlar', "To'lovlar"], ['#/hisob/tanishtiruv', 'Tanishtiruvim']] },
  { for: 'teacher', q: "To'lovni qanday yozaman?", ask: ['tolov', 'pul tola|yoz|ber|qabul|kirit', 'qarz', 'naqd', 'harajat'],
    text: "1. Ustoz paneli → «To'lovlar» → «+ To'lov».\n2. O'quvchini tanlang: qarzi bo'lsa, summa o'zi chiqadi.\n3. Turi va sanasini belgilab, yozing.\nPayme yoki Click orqali kelganini o'zim yozaman, siz faqat naqd va karta o'tkazmasini kiritasiz. Xarajat va oylar bo'yicha sof daromad ham shu yerda.", links: [['#/ustoz/tolovlar', "To'lovlar"]] },
  { for: 'teacher', live: 'qarz', q: "Kim to'lamadi?", ask: ['kim tolama|tola|qarz', 'tolamagan|tolamadi|tolamayap', 'qarzdor', 'qarz kim|qancha|bor|royhat', 'tolagan kim|royhat'],
    text: "«To'lovlar»da har bir o'quvchining shu oygi holati va qarzi turadi.", links: [['#/ustoz/tolovlar', "To'lovlar"]] },
  { for: 'teacher', live: 'tushum', q: 'Shu oy qancha tushdi?', ask: ['qancha tushdi|yigil|pul|daromad|ishla', 'oy|pul tushdi|tushgan|daromad', 'tushum', 'daromad'],
    text: "«To'lovlar»da shu oygi tushum, xarajat va sof daromad turadi.", links: [['#/ustoz/tolovlar', "To'lovlar"]] },
  { for: 'teacher', q: "To'lamagan o'quvchiga sayt qanday ochiladi?", ask: ['qolf|blok|yopiq|yopil', 'qolf|blok|yopiq och|ochir|olib|sozla', 'mohlat', 'naqd och|qolf|blok', 'sayt och oqovchi|bola'],
    text: "Oylik muddati o'tsa, saytni o'zim yopaman, to'lov tushsa o'zim ochaman.\n• Naqd to'lagan bo'lsa: «To'lovlar»da ismi yonidagi «Naqd to'ladi»ni bosing.\n• Keyinroq to'laydigan bo'lsa: «Muhlat berish»ni bosib, kunni tanlang.\nTo'lov kuni, yopiladigan kun va qulfning o'zi «Ish tartibi»da sozlanadi.", links: [['#/ustoz/tolovlar', "To'lovlar"], ['#/hisob/ish', 'Ish tartibi']] },
  { for: 'teacher', q: 'Eslatmalar qachon boradi?', ask: ['eslat', 'qarz|tolov eslat|habar', 'eslatma qachon|yubor|sozla'],
    text: "Qarzi borlarga o'zim eslataman: to'lov kunidan 2 kun oldin, shu kuni va keyin har 3 kunda. Sayt yopilishidan oldin ham aytaman.\nHozir yubormoqchi bo'lsangiz: «To'lovlar» → «Qarzdorlarga eslatma yuborish». To'lov kunini «Ish tartibi»da o'zgartirasiz.", links: [['#/ustoz/tolovlar', "To'lovlar"], ['#/hisob/ish', 'Ish tartibi']] },
  { for: 'teacher', q: "Chegirma yoki bepul o'quvchini qanday belgilayman?", ask: ['chegirma', 'bepul|tekin', 'alohida|kelishilgan narx', 'qarz notogri|hato|kechir|kamaytir|ozgartir'],
    text: "• Doimiy: o'quvchi kartasida «Ma'lumotlarini tahrirlash»ni bosing, «Kelishilgan narx»ni yozing yoki «Bepul o'qiydi»ni belgilang.\n• Bir martalik: kartadagi «To'lov» qismida o'sha oy yonidagi «O'zgartirish»ni bosib, yangi summani yozing.", links: [['#/ustoz/oquvchilar', "O'quvchilar"]] },
  { for: 'teacher', q: 'Uy vazifani qanday beraman?', ask: ['vazifa', 'uy vazifa|ish', 'vazifa ber|tekshir|bahola|qosh|yubor'],
    text: "1. Ustoz paneli → «Uy vazifalar» → «+ Yangi vazifa».\n2. Topshiriq, muddat va guruhni belgilang, rasm yoki PDF qo'shsa ham bo'ladi.\nO'quvchi javobini yozadi yoki daftarini rasmga olib yuboradi. Vazifani ochib, ball va izoh yozasiz yoki «Qayta ishlashga berish»ni bosasiz.", links: [['#/ustoz/vazifa/yangi', 'Yangi vazifa'], ['#/ustoz/vazifalar', 'Uy vazifalar']] },
  { for: 'teacher', q: "E'lonni qanday yuboraman?", ask: ['elon', 'hamma|guruh yoz|habar|ayt', 'habar yubor|ber|yoz'],
    text: "Ustoz paneli → «E'lonlar» → «+ Yangi e'lon». Guruhni belgilasangiz, faqat o'sha guruhga boradi. O'quvchilar uni bosh sahifasida va shu chatda ko'radi.", links: [['#/ustoz/elonlar', "E'lonlar"]] },
  { for: 'teacher', q: "O'zim haqimda va karta raqamimni qayerda yozaman?", ask: ['tanishtir', 'ozim haqi', 'karta raqam', 'telefon|manzil|telegram|tajriba yoz|qoy|ozgartir|qayer', 'ismim ozgartir|almashtir', 'profil toldir|tahrir|ozgartir'],
    text: "Yuqori o'ngda ismingizni bosing va «Tanishtiruvim»ni oching. Ism, tajriba, telefon, Telegram, manzil, ish vaqti va to'lov kartasini yozasiz. Yonida o'quvchi ko'radigan ko'rinishi turadi.", links: [['#/hisob/tanishtiruv', 'Tanishtiruvim']] },
  { for: 'teacher', q: "Ro'yxatni Excel'ga qanday yuklab olaman?", ask: ['eksel|excel', 'yuklab ol', 'royhat yuklab|chop'],
    text: "«O'quvchilar», «Davomat» va «To'lovlar» sahifalarining tepasida «Excel uchun yuklab olish» tugmasi bor. Fayl Excel yoki Google Sheets'da ochiladi.", links: [['#/ustoz/oquvchilar', "O'quvchilar"], ['#/ustoz/tolovlar', "To'lovlar"]] },
  { for: 'teacher', q: "Yangi o'quvchini qanday qo'shaman?", ask: ['oqovchi|bola|royhat qosh|kirit|joyla|yarat', 'login yarat|ber|och', 'oqovchi yangi', 'royhat joyla|qosh'],
    text: "1. Ustoz paneli → «O'quvchilar» bo'limini oching.\n2. «+ O'quvchi qo'shish»ni bosing.\n3. Guruhni yozing, keyin har qatorga bitta o'quvchi: Aliyev Vali.\n4. «Login va parol yaratish»ni bosing va ro'yxatni darhol chop eting: parollar keyin ko'rinmaydi.\nO'quvchi o'zi ro'yxatdan o'tsa, arizasi shu bo'limning tepasida chiqadi.", links: [['#/ustoz/oquvchilar', "O'quvchilar"]] },
  { for: 'teacher', q: 'Arizani qanday tasdiqlayman?', ask: ['ariza', 'tasdiqla', 'royhatdan ot', 'qizil raqam|son', 'rad et'],
    text: "1. Ustoz paneli → «O'quvchilar» bo'limini oching, arizalar eng tepada turadi.\n2. Guruhini o'quvchi o'zi tanlagan. Guruhi yoki ismi xato bo'lsa, to'g'rilang.\n3. «Tasdiqlash» yoki «Rad etish»ni bosing.\nTasdiqlangan o'quvchi o'zi tanlagan parol bilan kiradi. Unga buni o'zingiz aytasiz.\nArizani operator ham tasdiqlay oladi, bu «Amallar tarixi»da yoziladi.", links: [['#/ustoz/oquvchilar', "O'quvchilar"]] },
  { for: 'teacher', q: "O'quvchi parolini unutdi", ask: ['oqovchi|bola parol|login', 'parol onot|yangi|esida|tikla|yoqot', 'parol'],
    text: "1. Ustoz paneli → «O'quvchilar» bo'limida o'quvchi kartochkasini bosing.\n2. «Boshqa amallar» → «Yangi parol»ni bosing.\n3. Chiqqan parolni o'quvchiga bering: u faqat hozir ko'rinadi. Eski parol ishlamay qoladi.", links: [['#/ustoz/oquvchilar', "O'quvchilar"]] },
  { for: 'teacher', q: "O'quvchini qanday o'chiraman?", ask: ['oqovchi|bola ochir|olib|ket|tashla|toxtat', 'oqovchi otkaz|kochir', 'profil otkaz', 'arhiv', 'tatil'],
    text: "O'qishni to'xtatgan bo'lsa, o'chirmang: kartasida «Ma'lumotlarini tahrirlash» → holatini «Arxivda» qiling. Saytga kira olmaydi, to'lov va natijalari saqlanadi. Vaqtincha kelmasa, «Ta'tilda»ni tanlang.\n«Boshqa amallar»da:\n• «O'chirish»: o'quvchi hamma ma'lumoti bilan o'chadi, qaytarib bo'lmaydi.\n• «Sertifikatga o'tkazish» yoki «Oddiyga o'tkazish»: natijalari saqlanadi, lekin u boshqa ustoz profiliga o'tadi.", links: [['#/ustoz/oquvchilar', "O'quvchilar"]] },
  { for: 'teacher', q: "O'quvchilar natijasini qayerdan ko'raman?", ask: ['natija', 'oqovchi|bola natija|baho|ball|profil|ozlashtir', 'kim ishla|test', 'baho', 'oqovchi'],
    text: "• Hammasi birga: Ustoz paneli → «Natijalar», guruh va mavzu bo'yicha saralash mumkin.\n• Bitta o'quvchi: «O'quvchilar» bo'limida uning kartochkasini bosing.", links: [['#/ustoz/natijalar', 'Natijalar'], ['#/ustoz/oquvchilar', "O'quvchilar"]] },
  { for: 'teacher', q: "Yangi mavzu qanday qo'shaman?", ask: ['dars|mavzu qosh|yarat|yoz|kirit|joyla', 'yangi dars|mavzu'],
    text: "1. Menyuda «Mavzular»ni oching va «+ Mavzu qo'shish»ni bosing.\n2. «Matnli mavzu» yoki «Slaydli mavzu»ni tanlang, nomi va bo'limini yozing.\n3. Matnni yozing yoki Word'dan nusxalab qo'ying, xohlasangiz rasm yuklang. Slaydli bo'lsa, PDF yoki rasmlarni tanlang.\n4. Pastda atamalar va test qo'shsa bo'ladi, shart emas.\n5. «Saqlash»ni bosing: mavzu o'quvchilarda darrov chiqadi.", links: [['#/ustoz/dars/yangi', "Mavzu qo'shish"], ['#/ustoz/darslar', 'Mavzular']] },
  { for: 'teacher', q: 'Darsni qanday tahrirlayman?', ask: ['dars|mavzu|matn tahrir|ozgartir|togrila|ochir', 'tahrir'],
    text: "Ustoz paneli → «Mavzular»da kerakli mavzu yonidagi «Tahrirlash»ni bosing, o'zgartirib «Saqlash»ni bosing. «O'chirish» mavzuni testi va natijalari bilan birga o'chiradi.", links: [['#/ustoz/darslar', 'Mavzular']] },
  { for: 'teacher', q: "Rasmga nuqta va izoh qanday qo'yaman?", ask: ['rasm nuqta|izoh|dars|yukla|qosh|belgi', 'nuqta qoy|qosh', 'nuqta'],
    text: "1. Darsni tahrirlashga oching va «Rasm yuklash»ni bosing.\n2. Rasmning kerakli joyini bosing, nuqta paydo bo'ladi.\n3. Pastda uning nomi va vazifasini yozing.\n4. «Saqlash»ni bosing.\nKamida 3 nuqtali rasm «Joyini top» o'yiniga o'zi qo'shiladi.", links: [['#/ustoz/darslar', 'Mavzular']] },
  { for: 'teacher', q: 'Testni qanday tuzaman?', ask: ['test|savol qosh|toz|yarat|yoz|ozgartir|kirit', 'test', 'savol'],
    text: "PDF test uchun: Ustoz paneli → «Testlar» → «Yangi test qo'yish».\nMavzu oxiridagi test uchun:\n1. Mavzuni tahrirlashga oching va pastdagi «Mavzu oxiridagi test»ni bosing.\n2. «Savol qo'shish»ni bosib, savol va javoblarni yozing.\n3. To'g'ri javobni doiracha bilan belgilang.\n4. «Saqlash»ni bosing.", links: [['#/ustoz/darslar', 'Mavzular']] },
  { for: 'teacher', q: "PDF testni vaqt bilan qanday qo'yaman?", ask: ['test pdf|vaqt|kalit|soat|fayl|yokla', 'pdf test', 'test qoy|och|joyla|elon', 'testlar', 'kalit|klyoch kirit|yoz|joyla|qoy'],
    text: "1. Ustoz paneli → «Testlar» → «Yangi test qo'yish».\n2. PDF tanlang, boshlanish va tugash vaqtini, guruhlarni belgilang.\n3. Kalitni joylang: ABCDA… yoki 1-A 2-C 36-mitoz.\n4. «Testni qo'yish»ni bosing. Vaqti kelganda o'quvchilarda o'zi ochiladi, tugagach javoblar qabul qilinmaydi.", links: [['#/ustoz/test/yangi', "Yangi test qo'yish"]] },
  { for: 'teacher', q: "Test javoblari kimdan kelganini qayerdan ko'raman?", ask: ['test natija|javob|kim|topshir|qatnash|hato', 'javob kim|kel|qayer|kor', 'kim test|topshir|qatnash'],
    text: "Ustoz paneli → «Testlar»da testni oching. Jadvalda har bir o'quvchining rasmi, ismi, holati, bali va xato savollari turadi. «Javoblari»ni bossangiz, hammasi ochiladi. Jadval test paytida ham yangilanib turadi.", links: [['#/ustoz/testlar', 'Testlar']] },
  { for: 'teacher', q: 'Test kalitida xato qilibman', ask: ['kalit|klyoch hato|adash|notogri|togrila|ozgartir|tozat', 'kalit', 'test vaqt ozgartir|ozaytir|cho', 'test togat|toxtat'],
    text: "Ustoz paneli → «Testlar»da testni oching va «Tahrirlash»ni bosing. Kalitni tuzatib saqlasangiz, hamma natija qayta hisoblanadi.\nTest ochiq turganda tugash vaqtini ham o'zgartirish yoki «Hozir tugatish»ni bosish mumkin. Tugagan testni uzaytirib bo'lmaydi.", links: [['#/ustoz/testlar', 'Testlar']] },
  { for: 'teacher', q: "Video qanday qo'shaman?", ask: ['video|rolik qosh|yukla|joyla|qoy', 'yotob|yotobe|youtube', 'video'],
    text: "1. Ustoz paneli → «Videolar» bo'limini oching.\n2. Nomini yozing, xohlasangiz darsga biriktiring.\n3. Faylni tanlang (MP4 yoki WebM, 2 GB gacha) yoki YouTube havolasini qo'ying.\n4. «Qo'shish»ni bosing. Katta fayl yuklanguncha sahifani yopmang.", links: [['#/ustoz/videolar', 'Videolar']] },
  { for: 'teacher', q: "Darsni proyektorda qanday ko'rsataman?", ask: ['proyektor|proektor|ekran|televizor|doska', 'katta ekran', 'darsda korsat', 'nom yashir'],
    text: "1. Darsni oching va «Proyektorda ochish»ni bosing.\n2. ← va → tugmalari bilan varaqlang.\n3. H tugmasi rasmdagi nomlarni yashiradi: o'quvchilardan so'rash uchun qulay.\n4. Esc bilan yopiladi.", links: [['#/darslar', 'Mavzular']] },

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

export function near(a, b) { // bitta harf xatosi: almashgan, tushib qolgan yoki ortiqcha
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
  if (user.role === 'teacher') return ['Saytda nimadan boshlayman?', sert ? 'Yozma ishni qanday baholayman?' : "Yangi mavzu qanday qo'shaman?", "Davomatni qanday qo'yaman?", "Kim to'lamadi?", 'Shu oy qancha tushdi?', "To'lovni qanday yozaman?", 'Uy vazifani qanday beraman?'];
  return [...(sert ? ['Sertifikatga qanday tayyorlanaman?', 'Sinov imtihoni qanday topshiriladi?'] : ['Saytda nimalar bor?', 'Testni qanday ishlayman?']), 'Uy vazifani qanday topshiraman?', "Qancha to'lashim kerak?", "Davomatimni qayerdan ko'raman?", 'Parolni qanday almashtiraman?'];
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

/** lessons: [{id, title, section}], fanga oid savolda mos darsni ko'rsatish uchun. previous: Jarvisning oldingi javobi. */
export function answer(text, user, lessons = [], previous = '') {
  const words = norm(text), t = find(text, user);
  if (t ? t.text === previous : any(words, 'toshonma', 'toshonarsiz', 'yordam bermadi', 'boshqacha')) return { text: "Uzr, aniq tushuntira olmadim. Savolni boshqacha yozib ko'ring yoki operatorni chaqiring, u o'zi tushuntirib beradi.", operator: true };
  // Fan savoli: "fotosintez nima" — bitta umumiy so'z ("dars") emas, dars nomidagi so'z muhim
  const lesson = lessons.map(l => ({ l, n: norm(l.title).filter(w => w.length >= 5 && words.some(x => x.length >= 5 && x.slice(0, 6) === w.slice(0, 6))).length })).sort((a, b) => b.n - a.n)[0];
  if (lesson?.n && (!t || Math.max(...t.ask.map(p => score(words, p))) < 48)) return { text: `Fanga oid savollarga javob bermayman, lekin bu mavzu shu darsda bor: «${lesson.l.title}» (${lesson.l.section ?? 'Mavzular'}). Tushunmagan joyingizni ustozingizdan so'rang.`, links: [['#/dars/' + lesson.l.id, 'Darsni ochish']] };
  if (t) return { text: t.text, links: t.links, operator: t.operator, live: t.live };
  if (any(words, 'rahmat', 'raxmat', 'tashakor', 'spasibo', 'zor', 'yahshi', 'toshondim')) return { text: "Arzimaydi! Yana savol bo'lsa, yozing." };
  if (any(words, 'salom', 'asalom', 'qalay', 'privet', 'hayrli')) return { text: "Salom! Men Jarvisman. Saytda nima qilishni bilmasangiz, so'rang: masalan, «rasmimni qanday qo'yaman?»", chips: chips(user) };
  if (any(words, 'kimsan|kimsiz|isming|robot|jarvis')) return { text: "Men Jarvisman, shu saytning yordamchi dasturiman. Odam emasman: saytdan qanday foydalanishni tushuntiraman. Odam bilan gaplashmoqchi bo'lsangiz, operatorni chaqiring.", operator: true };
  return { text: "Buni tushunmadim. Men faqat saytdan foydalanish bo'yicha yordam beraman. Boshqacha yozib ko'ring, quyidagilardan birini tanlang yoki operatorni chaqiring.", chips: chips(user), operator: true };
}
