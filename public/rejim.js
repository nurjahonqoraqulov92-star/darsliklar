/* Kunduzgi va tungi rejim. Sahifa chizilishidan oldin ishlashi shart, aks holda tunda oq chaqnaydi: shuning uchun modul emas, oddiy skript.
   Tanlov shu qurilmada saqlanadi: 'kun', 'tun' yoki '' (avtomatik: telefon yoki kompyuterning o'z sozlamasi). Ranglari tun.css da. */
(() => {
  const root = document.documentElement, dark = matchMedia('(prefers-color-scheme: dark)'), KEY = 'rejim';
  const known = v => v === 'kun' || v === 'tun' ? v : '';
  const saved = () => { try { return known(localStorage.getItem(KEY)); } catch { return ''; } }; // brauzer xotirasi yopiq bo'lishi mumkin
  let choice = saved();
  const night = () => choice ? choice === 'tun' : dark.matches;
  function apply() {
    root.classList.add('almash');
    root.classList.toggle('tun', night());
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', night() ? '#17212e' : '#ffffff');
    void root.offsetWidth; // ranglar harakatsiz almashib bo'lsin
    root.classList.remove('almash');
    dispatchEvent(new Event('rejim'));
  }
  globalThis.rejim = {
    get choice() { return choice; },
    get night() { return night(); },
    set(v) { choice = known(v); try { if (choice) localStorage.setItem(KEY, choice); else localStorage.removeItem(KEY); } catch {} apply(); },
  };
  dark.addEventListener?.('change', () => { if (!choice) apply(); });
  addEventListener('storage', e => { if (e.key === KEY || e.key === null) { choice = saved(); apply(); } }); // boshqa oynada almashtirilsa
  apply();
})();
