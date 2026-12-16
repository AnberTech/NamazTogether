// sayac.js: GoatCounter'a anonim ziyaret ve düğme sayımı (bütün sayfalarda). Olay adları: nt/<dil>/<olay>.
// Hazır count.js kullanılmaz: o, adresin ? kısmını da gönderir; burada orada davet kodu ve grup adı var.
// Ad, grup, davet kodu, vakit işareti hiçbir zaman gönderilmez. Sayaç çalışmasa da sayfa etkilenmez.
const ADRES = 'https://anbertech.goatcounter.com/count';
const SITE = 'namaz.anbertech.app'; // sayfa yolları sayaçta eskisi gibi /NamazTogether/… diye durur

/** Nereden geldi: yalnız site + yol. Sayfanın kendisi ve giriş dönüşü (Google, Supabase) sayılmaz. */
export function kaynak(ref) {
  try {
    const u = new URL(ref);
    if (u.hostname === SITE || u.pathname.startsWith('/NamazTogether/') || u.hostname === 'accounts.google.com' || u.hostname.endsWith('.supabase.co')) return '';
    return u.origin + u.pathname;
  } catch { return ''; }
}

function gonder(veri) {
  try {
    if (location.hostname !== SITE || navigator.webdriver || window !== window.parent) return;
    if (localStorage.getItem('skipgc') === 't') return; // diğer sitelerdeki #toggle-goatcounter ile ortak
    const s = new URLSearchParams({ ...veri, s: String(screen.width), rnd: Math.random().toString(36).slice(2, 7) });
    navigator.sendBeacon(`${ADRES}?${s}`);
  } catch { /* sayılmadı, önemi yok */ }
}

/** Düğme/olay sayar: say('grup-kur') → nt/tr/grup-kur */
export function say(olay) {
  gonder({ p: `nt/${document.documentElement.lang.toLowerCase()}/${olay}`, t: olay, e: 'true' });
}

if (typeof document !== 'undefined') {
  const r = kaynak(document.referrer);
  gonder({ p: '/NamazTogether' + location.pathname.replace(/index\.html$/, ''), t: document.title, ...(r && { r }) });
}
