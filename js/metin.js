// metin.js: arayüz metinleri ve dile bağlı biçimler. Metinlerin kaynağı _src/dil/<dil>.json;
// _src/derle.py bunlardan js/diller/<dil>.js dosyalarını ve dil sayfalarını üretir.
import { DILLER } from './diller/liste.js';

const istenen = document.documentElement.lang;
export const DIL = DILLER.some(([k]) => k === istenen) ? istenen : 'tr';
export const SAGDAN = document.documentElement.dir === 'rtl';
const metinler = (await import(`./diller/${DIL.toLowerCase()}.js`)).default;

// Takvim her dilde miladi, rakamlar 0-9: hesap ve ekran aynı günü göstersin.
const YEREL = `${DIL}-u-ca-gregory-nu-latn`;
const tarihci = (secenek) => new Intl.DateTimeFormat(YEREL, { timeZone: 'UTC', ...secenek });
const utc = (gun) => { const [y, a, g] = gun.split('-').map(Number); return new Date(Date.UTC(y, a - 1, g)); };
const uzun = tarihci({ day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' });
const yilsiz = tarihci({ day: 'numeric', month: 'long', weekday: 'long' });
const kisa = tarihci({ day: 'numeric', month: 'short' });
const yuzdeci = new Intl.NumberFormat(YEREL, { style: 'percent', maximumFractionDigits: 0 });
const cogul = new Intl.PluralRules(DIL);

export const tarihUzun = (gun, yil = true) => (yil ? uzun : yilsiz).format(utc(gun));
export const tarihKisa = (gun) => kisa.format(utc(gun));
/** oran: 0-1 */
export const yuzde = (oran) => yuzdeci.format(oran);
export const buyukHarf = (harf) => harf.toLocaleUpperCase(DIL);

// Ay ve gün adları tarayıcıdan gelir (1 Ocak 2024 pazartesidir).
const ayAdi = tarihci({ month: 'long' });
const gunAdlari = (weekday) => Array.from({ length: 7 }, (_, i) => tarihci({ weekday }).format(new Date(Date.UTC(2024, 0, 1 + i))));
const sozluk = {
  uygulama: 'NamazTogether',
  ezan: 'حَيَّ عَلَى الصَّلَاة',
  aylar: Array.from({ length: 12 }, (_, i) => ayAdi.format(new Date(Date.UTC(2024, i, 1)))),
  gunler: gunAdlari('long'),
  gunlerKisa: gunAdlari('short').map((g) => (g.length > 5 && /^\p{Script=Latin}/u.test(g) ? g.slice(0, 3) : g)), // pt-PT: segunda → seg
  ...metinler,
};

/** t('vakit.sabah'), t('isaretlendi', { vakit: 'Öğle' }) ya da sayıya göre değişen metin: t('uyeSayisi', { n: 3 }) */
export function t(anahtar, degerler) {
  let m = anahtar.split('.').reduce((o, k) => (o == null ? o : o[k]), sozluk);
  if (m == null) return anahtar;
  if (degerler && typeof m === 'object' && 'other' in m) m = m[cogul.select(Number(degerler.n) || 0)] ?? m.other;
  if (degerler && typeof m === 'string') {
    m = m.replace(/\{(\w+)\}/g, (_, k) => (k in degerler ? String(degerler[k]) : `{${k}}`));
  }
  return m;
}

/** Seçilen dili hatırlar ve aynı yeri (davet, açık ekran) o dilin sayfasında açar. */
export function dilSec(kod) {
  try {
    const ayar = JSON.parse(localStorage.getItem('nt.ayar') || '{}');
    localStorage.setItem('nt.ayar', JSON.stringify({ ...ayar, dil: kod }));
  } catch { /* hatırlanmasa da sayfa açılır */ }
  const adres = new URL(kod === 'tr' ? '../' : `../${kod.toLowerCase()}/`, import.meta.url);
  adres.search = location.search;
  adres.hash = location.hash;
  location.assign(adres);
}
