/** Mavzular bo'limlari. id bazadagi lessons.grade bilan bir xil, look esa rang (style.css) va jonli rasmni (scenes.js) tanlaydi.
 *  Shu yettitasi boshlang'ich ro'yxat: keyin ustoz nomini o'zgartirishi va yangisini qo'shishi mumkin. */
export const SECTIONS = { 5: 'Biologiyaga kirish', 6: 'Botanika', 7: 'Zoologiya', 8: 'Odam anatomiyasi', 9: 'Sitologiya va genetika', 10: 'Molekulyar biologiya', 11: 'Evolyutsiya va ekologiya' };
/** Ro'yxatdan o'tishda tanlanadigan guruhlar. track arizani qaysi ustoz ko'rishini belgilaydi. */
export const GROUPS = [{ name: '1-guruh', track: 'oddiy', about: 'Biologiya kursi' }, { name: '2-guruh', track: 'sertifikat', about: 'Milliy sertifikat' }];
let rows = Object.entries(SECTIONS).map(([id, name]) => ({ id: Number(id), name, look: Number(id) }));
export const sections = () => rows;
export const setSections = list => { if (list?.length) rows = list; };
const find = id => rows.find(s => s.id === Number(id));
export const section = id => find(id)?.name ?? 'Boshqa mavzular';
export const look = id => find(id)?.look ?? 5;
