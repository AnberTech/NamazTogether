// dom.js: küçük DOM yardımcıları. Metin her zaman textContent ile basılır (innerHTML yok).
import { DIL, buyukHarf, dilSec, t } from './metin.js';
import { DILLER } from './diller/liste.js';

export const SURUM = '1.5.3';
const SVG_NS = 'http://www.w3.org/2000/svg';

function kur(el, ozellik, cocuklar) {
  for (const [ad, deger] of Object.entries(ozellik || {})) {
    if (deger == null || deger === false) continue;
    if (ad === 'text') el.textContent = deger;
    else if (ad.startsWith('on') && typeof deger === 'function') el.addEventListener(ad.slice(2).toLowerCase(), deger);
    else if (ad === 'style' && typeof deger === 'object') {
      for (const [k, v] of Object.entries(deger)) el.style.setProperty(k, v);
    } else el.setAttribute(ad, deger === true ? '' : String(deger));
  }
  for (const c of cocuklar.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

/** h('button', { class: 'x', onClick: fn }, 'metin', cocuk) */
export function h(etiket, ozellik, ...cocuklar) {
  return kur(document.createElement(etiket), ozellik, cocuklar);
}

export function s(etiket, ozellik, ...cocuklar) {
  return kur(document.createElementNS(SVG_NS, etiket), ozellik, cocuklar);
}

export function temizle(el) {
  el.replaceChildren();
  return el;
}

/** İçeriği boşaltıp yeniden doldurur; null/false çocuklar atlanır. */
export function doldur(el, ...cocuklar) {
  el.replaceChildren();
  return kur(el, null, cocuklar);
}

const CIZIM = {
  sol: [['path', { d: 'M15 5l-7 7 7 7' }]],
  sag: [['path', { d: 'M9 5l7 7-7 7' }]],
  tik: [['path', { d: 'M5 12.5l4.5 4.5L19 7.5' }]],
  kapat: [['path', { d: 'M6 6l12 12M18 6L6 18' }]],
  kopya: [['rect', { x: 9, y: 9, width: 11, height: 11, rx: 2.5 }], ['path', { d: 'M15 9V6.5A2.5 2.5 0 0 0 12.5 4h-6A2.5 2.5 0 0 0 4 6.5v6A2.5 2.5 0 0 0 6.5 15H9' }]],
  paylas: [['path', { d: 'M12 15V4m0 0L8 8m4-4l4 4M5 13v4.5A2.5 2.5 0 0 0 7.5 20h9a2.5 2.5 0 0 0 2.5-2.5V13' }]],
  arti: [['path', { d: 'M12 5v14M5 12h14' }]],
  kisi: [['circle', { cx: 12, cy: 8, r: 3.6 }], ['path', { d: 'M5 19.5c.7-3.6 3.5-5.5 7-5.5s6.3 1.9 7 5.5' }]],
  anahtar: [['circle', { cx: 8, cy: 15.5, r: 3.8 }], ['path', { d: 'M10.8 12.7L19 4.5M15.5 8l2.8 2.8M13 10.5l1.8 1.8' }]],
  davet: [['rect', { x: 3.5, y: 6, width: 17, height: 12.5, rx: 2.8 }], ['path', { d: 'M4.5 8l7.5 5.5L19.5 8' }]],
  // sekmeler
  profil: [['circle', { cx: 12, cy: 12, r: 9 }], ['circle', { cx: 12, cy: 10, r: 3 }], ['path', { d: 'M6.3 18.6c1-2.4 3.2-3.8 5.7-3.8s4.7 1.4 5.7 3.8' }]],
  bugun: [['path', { d: 'M3.5 17a8.5 8.5 0 0 1 17 0' }], ['circle', { cx: 12, cy: 8.5, r: 2.2, fill: 'currentColor', stroke: 'none' }], ['path', { d: 'M2 20.5h20' }]],
  takvim: [['rect', { x: 4, y: 5.5, width: 16, height: 14.5, rx: 3 }], ['path', { d: 'M4 10.5h16M8.5 3.5v3.5M15.5 3.5v3.5' }]],
  ozet: [['path', { d: 'M6 20v-7M12 20V5M18 20v-10' }]],
  grup: [['circle', { cx: 9, cy: 9, r: 3.2 }], ['path', { d: 'M3 19.5c.6-3.2 3-5 6-5s5.4 1.8 6 5M15.5 6.2a3.2 3.2 0 0 1 0 5.8M17.5 14.8c1.9.6 3.1 2.2 3.5 4.7' }]],
  // vakitler: günün içinde güneşin yeri
  sabah: [['path', { d: 'M3 18h18M7 18a5 5 0 0 1 10 0M12 7v2.5M5.3 10.3l1.8 1.8M18.7 10.3l-1.8 1.8' }]],
  ogle: [['circle', { cx: 12, cy: 12, r: 4 }], ['path', { d: 'M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6L18 18M18 6l-1.4 1.4M7.4 16.6L6 18' }]],
  ikindi: [['circle', { cx: 14.5, cy: 9.5, r: 3.5 }], ['path', { d: 'M14.5 2.5V4M21.5 9.5H20M19.4 4.6l-1 1M9.6 4.6l1 1M3 18h18M7 21.5h10' }]],
  aksam: [['path', { d: 'M3 15h18M8 15a4 4 0 0 1 8 0M6 18.5h12M9.5 21.5h5M12 6.5V8M6.5 9.5l1.2 1.2M17.5 9.5l-1.2 1.2' }]],
  yatsi: [['path', { d: 'M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z' }], ['path', { d: 'M16.5 5.5v3M15 7h3' }]],
};

/** Dil klasörlerinden de doğru açılan görsel adresi */
export const gorsel = (ad) => new URL(`../simge/${ad}`, import.meta.url).href;

/** Çizgi simge (süs; ekran okuyucudan gizli). */
export function ikon(ad, boyut = 24) {
  const svg = s('svg', {
    class: `ikon ikon-${ad}`, viewBox: '0 0 24 24', width: boyut, height: boyut,
    fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
    'aria-hidden': 'true', focusable: 'false',
  });
  for (const [etiket, oz] of CIZIM[ad] || []) svg.append(s(etiket, oz));
  return svg;
}

/** Metin alanı: simge + kutunun içinde duran etiket (yazınca küçülüp üste çıkar). */
export function metinAlani(giris, etiket, simge) {
  giris.placeholder = ' '; // etiketin yeri :placeholder-shown ile anlaşılır
  return h('div', { class: 'kutu' }, giris, h('label', { for: giris.id, class: etiket.length > 24 && 'uzun', text: etiket }), ikon(simge, 22));
}

/** Davet kodu alanına linkin ya da mesajın tamamı yapıştırılırsa içinden kodu alır. */
export function davetKodu(giris) {
  giris.addEventListener('input', () => {
    const kod = giris.value.match(/(?:[?&]davet=|NamazTogether\/(?:[\w-]+\/)?\?)([A-Za-z0-9]{8})\b/)?.[1];
    if (kod) giris.value = kod.toUpperCase();
  });
  return giris;
}


/** Panoya kopyalar; olmadıysa false döner. */
export async function kopyala(metin) {
  try {
    await navigator.clipboard.writeText(metin);
    return true;
  } catch {
    // Eski tarayıcı ya da izin yok: geçici alanla dene
    const alan = h('textarea', { class: 'kopya-alani', readonly: true });
    alan.value = metin;
    document.body.append(alan);
    alan.select();
    alan.setSelectionRange(0, metin.length); // iOS
    let oldu = false;
    try {
      oldu = document.execCommand('copy');
    } catch { /* kopyalanamadı */ }
    alan.remove();
    return oldu;
  }
}

const GOOGLE_G = [
  ['#4285F4', 'M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.5 5.5 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.8z'],
  ['#34A853', 'M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.2v3.1A12 12 0 0 0 12 24z'],
  ['#FBBC05', 'M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.2a12 12 0 0 0 0 10.8z'],
  ['#EA4335', 'M12 4.8c1.8 0 3.3.6 4.6 1.8L20 3.1A12 12 0 0 0 1.2 6.6l4.1 3.1c.9-2.8 3.6-4.9 6.7-4.9z'],
];
export function googleDugmesi(metin, onClick, odak = 'google') {
  return h('button', { type: 'button', class: 'dugme google', 'data-odak': odak, onClick },
    s('svg', { viewBox: '0 0 24 24', width: 20, height: 20, 'aria-hidden': 'true' }, GOOGLE_G.map(([fill, d]) => s('path', { fill, d }))), metin);
}

/** by [logo] AnberTech: diğer sitelerdeki marka satırı */
export function anberTech() {
  return h('a', { class: 'marka', href: `https://anbertech.github.io/${DIL === 'tr' ? '' : `${DIL.toLowerCase()}/`}`, target: '_blank', rel: 'noopener', 'aria-label': 'by AnberTech' },
    'by ', h('img', { src: gorsel('anbertech.png'), alt: '', width: 20, height: 18 }), h('span', null, 'Anber', h('em', { text: 'Tech' })));
}

/** "by AnberTech · v1.2.0 · Gizlilik" */
export function imza() {
  return h('p', { class: 'imza' }, anberTech(), ` · v${SURUM} · `, h('a', { href: DIL === 'tr' ? 'gizlilik/' : 'privacy/', text: t('gizlilikAd') }));
}

const bayrak = (kod) => h('span', { class: 'bayrak', 'aria-hidden': 'true', style: { '--sira': DILLER.findIndex(([k]) => k === kod), '--bayraklar': `url("${gorsel('bayrak.webp')}")` } });

/** Dil menüsü. Dokununca kurulur; bayrakların hepsi tek küçük resimdir (docs/branding/bayrak), o yüzden takılmadan açılır. */
function dilMenusu() {
  const kapat = () => pencere.close();
  const pencere = h('dialog', {
    class: 'dil-menu', 'aria-label': t('dil'),
    onClick: (e) => { if (e.target === pencere) kapat(); }, // dışına dokunma
    onClose: () => pencere.remove(),
  }, h('div', { class: 'dil-liste' }, DILLER.map(([kod, ad]) => h('button', {
    type: 'button', class: 'dil-secenek', lang: kod, 'data-dil': kod, 'aria-current': kod === DIL && 'true', autofocus: kod === DIL,
    onClick: () => (kod === DIL ? kapat() : dilSec(kod)),
  }, bayrak(kod), h('span', { dir: 'auto', text: ad })))));
  document.body.append(pencere);
  pencere.showModal();
}

/** Sağ üstteki bayraklı dil düğmesi. */
export function dilDugmesi(sinif = '') {
  return h('button', { type: 'button', class: `dil-dugme ${sinif}`, 'aria-haspopup': 'dialog', 'aria-label': `${t('dil')}: ${DILLER.find(([k]) => k === DIL)[1]}`, 'data-odak': 'dil', onClick: dilMenusu },
    bayrak(DIL), h('span', { 'aria-hidden': 'true', text: DIL.split('-')[0].toUpperCase() }));
}

/** Küçük durum boncuğu: v = tik, k = K harfi, boş = halka. Renk tek başına anlam taşımaz. */
export function boncuk(durum, etiket) {
  const el = h('span', { class: 'boncuk', 'data-durum': durum || 'bos', ...(etiket ? { role: 'img', 'aria-label': etiket } : { 'aria-hidden': 'true' }) });
  if (durum === 'v') el.append(ikon('tik', 12));
  else if (durum === 'k') el.append(h('span', { class: 'boncuk-k', 'aria-hidden': 'true', text: t('kazaHarf') }));
  return el;
}

/** Kişi rozeti: baş harf + kişinin rengi (çerçeve). */
export function rozet(kisi, sinif = '') {
  const harf = [...(kisi.ad || '?').trim()][0] || '?';
  return h('span', {
    class: `rozet ${sinif}`, 'aria-hidden': 'true',
    style: { '--kisi': `var(--kisi-${kisi.renk ?? 0})` },
    text: buyukHarf(harf),
  });
}
