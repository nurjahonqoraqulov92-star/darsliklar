/** Sayt orqasidagi manzara: qishda qorli o'rmon, qolgan paytda yashil bog'. Rasmi (public/img/fon-*.webp) va joylashuvi fon.css da. */
import { h } from './ui.js';

export const backdrop = () => h('div', { id: 'fon', 'aria-hidden': 'true' });
