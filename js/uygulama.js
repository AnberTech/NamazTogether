// uygulama.js: durum, gezinme, iyimser işaretleme, bildirim ve tarih takibi.
// Ekranlar (js/ekran/*) yalnız buradaki `ctx` üzerinden çalışır; veriye `veri` arayüzünden erişilir.

import { veri } from './veri/index.js';
import { gunStr, gunAyir, gunToplami, gecerliGun } from './hesap.js';
import { t } from './metin.js';
import { say } from './sayac.js';
import { h, ikon, gorsel, temizle } from './dom.js';
import { karsilamaEkrani } from './ekran/karsilama.js';
import { bugunEkrani } from './ekran/bugun.js';
import { takvimEkrani } from './ekran/takvim.js';
import { ozetEkrani } from './ekran/ozet.js';
import { grupEkrani } from './ekran/grup.js';
import { profilEkrani } from './ekran/profil.js';
import { bekleyenler, cevapSayisi } from './ekran/istek.js';

// Sekmede ve sık kullanılanlarda yalnız ad görünür; açıklamalı <title> arama motorları ve paylaşım içindir.
document.title = 'NamazTogether';

const AYAR_ANAHTARI = 'nt.ayar';
const EKRANLAR = { bugun: bugunEkrani, takvim: takvimEkrani, ozet: ozetEkrani, grup: grupEkrani, profil: profilEkrani };
const kok = document.getElementById('uyg');

// ---- Cihaz tercihleri (veri katmanından ayrı) ----
const ayar = { tema: 'sistem', grupId: null };
try {
  Object.assign(ayar, JSON.parse(localStorage.getItem(AYAR_ANAHTARI) || '{}'));
} catch { /* yok say */ }

function ayarYaz(degisen) {
  Object.assign(ayar, degisen);
  try {
    localStorage.setItem(AYAR_ANAHTARI, JSON.stringify(ayar));
  } catch { /* tercih kaydedilemese de uygulama çalışır */ }
}

// ---- Durum ----
const bugun0 = gunStr();
const durum = {
  ben: null,
  gruplar: [],
  grupId: ayar.grupId,
  kayitlar: {},
  notlar: {},
  bugun: bugun0,
  seciliGun: bugun0,
  ekran: 'bugun',
  takvim: { yil: gunAyir(bugun0).yil, ay: gunAyir(bugun0).ay, kisiId: null, gun: null },
  ozet: { tur: 'ay', yil: gunAyir(bugun0).yil, ay: gunAyir(bugun0).ay },
};

let aktif = null; // { guncelle, yazarkenBekle }
let ana = null;
let iptaller = [];
let kayitIptal = null;
let kayitAnahtari = '';
let bekleyenCizim = false;
let bekledigim = []; // onay bekleyen isteklerim; onaylanınca haber vermek için

// ---- Tema ----
const koyuSorgu = window.matchMedia('(prefers-color-scheme: dark)');
function temaUygula() {
  const kokEl = document.documentElement;
  if (ayar.tema === 'acik' || ayar.tema === 'koyu') kokEl.dataset.tema = ayar.tema;
  else delete kokEl.dataset.tema;
  const koyu = ayar.tema === 'koyu' || (ayar.tema !== 'acik' && koyuSorgu.matches);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', koyu ? '#12338F' : '#1746C7');
}
koyuSorgu.addEventListener('change', temaUygula);

// ---- Bildirim (alt şerit) ----
const bildirimKutu = h('div', { class: 'bildirim', role: 'status', 'aria-live': 'polite' });
document.body.append(bildirimKutu);
let bildirimSayaci = null;

function bildirimKapat() {
  clearTimeout(bildirimSayaci);
  bildirimKutu.classList.remove('acik');
  temizle(bildirimKutu);
}

function bildir(metin, { tur, sure = 3600 } = {}) {
  clearTimeout(bildirimSayaci);
  temizle(bildirimKutu);
  // Kart dokunuşu geçirir (stil): alttaki sekmeler ilk dokunuşta çalışır.
  const kart = h('div', { class: `bildirim-kart ${tur || ''}` }, h('span', { class: 'bildirim-metin', text: metin }));
  bildirimKutu.append(kart);
  bildirimKutu.classList.add('acik');
  bildirimSayaci = setTimeout(bildirimKapat, sure);
}

// ---- Onay penceresi ----
function onayla({ baslik, aciklama, evet, tehlikeli }) {
  return new Promise((coz) => {
    const pencere = h('dialog', { class: 'onay', 'aria-labelledby': 'onay-baslik' },
      h('h2', { id: 'onay-baslik', text: baslik }),
      aciklama && h('p', { text: aciklama }),
      h('div', { class: 'onay-dugmeler' },
        h('button', { type: 'button', class: 'dugme ikincil', text: t('vazgec'), onClick: () => pencere.close('hayir') }),
        h('button', { type: 'button', class: `dugme ${tehlikeli ? 'tehlike' : ''}`, text: evet, onClick: () => pencere.close('evet') }),
      ),
    );
    pencere.addEventListener('close', () => {
      pencere.remove();
      coz(pencere.returnValue === 'evet');
    });
    document.body.append(pencere);
    pencere.showModal();
  });
}

// ---- Yardımcılar ----
const grup = () => durum.gruplar.find((g) => g.id === durum.grupId) || null;

/** Açık grubun üyeleri; ben her zaman başta. Grup yoksa yalnız ben. */
function uyeler() {
  const g = grup();
  const digerleri = g ? g.uyeler.filter((u) => u.id !== durum.ben.id) : [];
  return [durum.ben, ...digerleri];
}

const kayitlar = (kisiId) => durum.kayitlar[kisiId] || {};

/** Özet ve haftaların sayıldığı ilk gün: grubun başlangıcı; grup yoksa ilk kaydım. */
function baslangic() {
  const g = grup();
  if (g) return g.baslangic;
  const gunler = Object.keys(kayitlar(durum.ben.id)).sort();
  return gunler[0] && gunler[0] < durum.bugun ? gunler[0] : durum.bugun;
}

/** Açık ekranı yeniden çizer. Kullanıcı bir alana yazarken çizim ertelenir (zorla = true hariç). */
function yenile(zorla = false) {
  if (!aktif) return;
  const odak = document.activeElement;
  if (zorla !== true && aktif.yazarkenBekle && ana.contains(odak) && odak.matches('input, textarea, select')) {
    bekleyenCizim = true;
    return;
  }
  bekleyenCizim = false;
  const odakAnahtari = ana.contains(odak) ? odak.dataset.odak : null;
  aktif.guncelle();
  if (odakAnahtari && !ana.contains(document.activeElement)) {
    ana.querySelector(`[data-odak="${CSS.escape(odakAnahtari)}"]`)?.focus({ preventScroll: true });
  }
}

function git(ekran) {
  if (location.hash === `#${ekran}`) ekranAc();
  else location.hash = ekran;
}

function gunSec(gun) {
  if (!gecerliGun(gun) || gun > durum.bugun) return;
  durum.seciliGun = gun;
  if (durum.ekran === 'bugun') yenile();
  else git('bugun');
}

// ---- İşaretleme (iyimser) ----
function yerelIsaret(gun, vakit, deger) {
  const benim = (durum.kayitlar[durum.ben.id] ||= {});
  const kayit = (benim[gun] ||= {});
  if (deger) kayit[vakit] = deger;
  else delete kayit[vakit];
  if (!Object.keys(kayit).length) delete benim[gun];
}

async function isaretle(gun, vakit, yeni, { sessiz = false } = {}) {
  if (gun > durum.bugun) return;
  const onceki = kayitlar(durum.ben.id)[gun]?.[vakit] || null;
  if (onceki === (yeni || null)) return;
  const oncekiToplam = gunToplami(kayitlar(durum.ben.id)[gun]);
  yerelIsaret(gun, vakit, yeni);
  const toplam = gunToplami(kayitlar(durum.ben.id)[gun]);
  durum.kutlama = toplam === 5 && oncekiToplam < 5 ? gun : null;
  yenile();
  durum.kutlama = null;
  if (yeni) navigator.vibrate?.(12);

  if (!sessiz) {
    const ad = t(`vakit.${vakit}`);
    let metin = yeni === 'v' ? t('isaretlendi', { vakit: ad }) : yeni === 'k' ? t('kazaIsaretlendi', { vakit: ad }) : t('isaretKalkti', { vakit: ad });
    if (toplam === 5 && oncekiToplam < 5) metin = t('besTamam');
    bildir(metin, {
      tur: toplam === 5 && oncekiToplam < 5 ? 'kutlama' : '',
      sure: 2000, // geri almak için aynı yere yeniden dokunmak yeter; düğme alt menünün üstüne binerdi
    });
  }

  try {
    await veri.vakitIsaretle(durum.ben.id, gun, vakit, yeni || null);
  } catch {
    // Gerçek kayıtta geri almayı veri katmanı yapar; burada yalnız üstüne yenisi yazılmadıysa.
    if (!veri.uzak && (kayitlar(durum.ben.id)[gun]?.[vakit] || null) === (yeni || null)) yerelIsaret(gun, vakit, onceki);
    yenile();
    bildir(t('kaydedilemedi'), { tur: 'hata' });
  }
}

async function notYaz(gun, metin) {
  const onceki = durum.notlar[gun];
  if (metin.trim()) durum.notlar[gun] = metin.trim();
  else delete durum.notlar[gun];
  try {
    await veri.notYaz(durum.ben.id, gun, metin);
    return true;
  } catch {
    if (!veri.uzak) {
      if (onceki) durum.notlar[gun] = onceki;
      else delete durum.notlar[gun];
    }
    bildir(t('kaydedilemedi'), { tur: 'hata' });
    return false;
  }
}

/** Veri işlemini çalıştırır; hata olursa sade mesaj gösterir. Başarıyı true/false döner. */
async function dene(islem, hataMetni) {
  try {
    return (await islem()) ?? true;
  } catch (hata) {
    const bilinen = t('hataKodu')[hata?.kod];
    bildir(bilinen || hataMetni || t('kaydedilemedi'), { tur: 'hata' });
    return false;
  }
}

function grupSec(grupId) {
  durum.grupId = grupId;
  ayarYaz({ grupId });
  durum.takvim.kisiId = null;
  durum.takvim.gun = null;
  kayitAboneligi();
  yenile(true);
}

/** Karşılama ekranına döner (çıkış, kayıt silme, örneği kapatma sonrası). */
function bastanAc() {
  ayarYaz({ grupId: null });
  location.hash = '';
  location.reload();
}

/** Örnekte ya da Google bağlıyken çıkılabilir; Google'ı bağlı olmayan çıkarsa geri dönemez. */
const cikilir = () => !veri.uzak || veri.googleBagli();

/** Sorar, çıkar, karşılama ekranına döner. Örnekte cihazdaki örnek veriler silinir, gerçek hesapta kayıtlar durur. */
let cikiyor = false;
async function cikis() {
  if (cikiyor) return;
  cikiyor = true;
  try {
    const soru = veri.uzak ? { baslik: t('cikisSoru'), aciklama: t('cikisAciklama') } : { baslik: t('ornekKapatSoru'), aciklama: t('ornekKapatAciklama') };
    if (!(await onayla({ ...soru, evet: t('cikisYap') }))) return;
    if (await dene(() => (veri.uzak ? veri.cikis() : veri.ornekKapat()))) bastanAc();
  } finally { cikiyor = false; }
}

const ctx = {
  durum, ayar, veri, grup, uyeler, kayitlar, baslangic,
  git, gunSec, isaretle, notYaz, bildir, onayla, dene, grupSec, cikilir, cikis, bastanAc, yenile,
  temaSec(tema) {
    ayarYaz({ tema });
    temaUygula();
    yenile();
  },
};

// ---- Abonelikler ----
function kayitAboneligi() {
  const idler = uyeler().map((u) => u.id);
  const anahtar = idler.join('|');
  if (anahtar === kayitAnahtari) return;
  kayitAnahtari = anahtar;
  kayitIptal?.();
  kayitIptal = veri.kayitlariDinle(idler, (gelen) => {
    durum.kayitlar = gelen;
    yenile();
  });
}

function abonelikleriKur() {
  iptaller.forEach((f) => f());
  iptaller = [
    veri.oturumuDinle((ben) => {
      if (!ben) return;
      durum.ben = ben;
      yenile();
    }),
    veri.gruplariDinle((gruplar) => {
      durum.gruplar = gruplar;
      const onaylanan = gruplar.find((g) => bekledigim.includes(g.id));
      bekledigim = bekleyenler(veri).bekleyen.map((g) => g.id);
      if (onaylanan) bildir(t('katildin', { grup: onaylanan.ad }));
      sekmeSayisi();
      if (!grup()) {
        durum.grupId = gruplar[0]?.id || null;
        ayarYaz({ grupId: durum.grupId });
      }
      kayitAboneligi();
      yenile();
    }),
    veri.notlariDinle((notlar) => {
      durum.notlar = notlar;
      yenile();
    }),
  ];
}

// ---- Kabuk ve gezinme ----
/** Grup sekmesinde cevap bekleyen istek sayısı. */
function sekmeSayisi() {
  const sekme = kok.querySelector('.sekme-dugme[data-ekran="grup"]');
  if (!sekme) return;
  const n = cevapSayisi(veri);
  sekme.querySelector('.sekme-sayi')?.remove();
  if (n) sekme.append(h('span', { class: 'sekme-sayi', 'aria-label': t('istekSatir', { n }), text: String(n) }));
}

function kabukKur() {
  temizle(kok);
  kok.className = 'kabuk';
  ana = h('main', { id: 'ekran', tabindex: '-1' });
  const sekmeler = Object.keys(EKRANLAR).map((ad) =>
    h('a', {
      class: 'sekme-dugme', href: `#${ad}`, 'data-ekran': ad,
      onClick: () => {
        if (ad === 'bugun') durum.seciliGun = durum.bugun;
        if (ad === durum.ekran) {
          yenile();
          window.scrollTo(0, 0);
        }
      },
    }, ikon(ad, 24), h('span', { text: t(`sekme.${ad}`) })));
  kok.append(
    h('button', { type: 'button', class: 'atla', text: t('icerigeGec'), onClick: () => ana.focus() }),
    h('nav', { class: 'sekme', 'aria-label': t('sekmeler') },
      h('div', { class: 'sekme-marka', 'aria-hidden': 'true' },
        h('img', { src: gorsel('simge.svg'), alt: '', width: 40, height: 40 }),
        h('div', null, h('strong', { text: t('uygulama') }), h('span', { text: t('altBaslik') })),
      ),
      sekmeler,
      h('p', { class: 'sekme-ezan', lang: 'ar', dir: 'rtl', 'aria-hidden': 'true', text: t('ezan') }),
    ),
    ana,
  );
  ana.addEventListener('focusout', () => {
    if (bekleyenCizim) setTimeout(yenile, 0);
  });
}

function ekranAc() {
  const ad = location.hash.slice(1);
  durum.ekran = EKRANLAR[ad] ? ad : 'bugun';
  for (const a of kok.querySelectorAll('.sekme-dugme')) {
    if (a.dataset.ekran === durum.ekran) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  bildirimKapat();
  temizle(ana);
  ana.className = `ekran ekran-${durum.ekran}`;
  aktif = EKRANLAR[durum.ekran](ana, ctx);
  aktif.guncelle();
  window.scrollTo(0, 0);
}

// ---- Tarih takibi: gece yarısı ve arka plandan dönüş ----
function tarihDenetle() {
  const yeni = gunStr();
  if (yeni === durum.bugun) return;
  const eski = durum.bugun;
  durum.bugun = yeni;
  if (durum.seciliGun === eski || durum.seciliGun > yeni) durum.seciliGun = yeni;
  const e = gunAyir(eski);
  const y = gunAyir(yeni);
  if (durum.takvim.yil === e.yil && durum.takvim.ay === e.ay) Object.assign(durum.takvim, { yil: y.yil, ay: y.ay });
  yenile();
}

async function davetIsle() {
  const adres = new URL(location.href);
  const kod = adres.searchParams.get('davet');
  if (!kod) return;
  let baglantiYok = false;
  const g = await dene(() => veri.kodlaKatil(kod).catch((e) => { baglantiYok = e?.kod === 'baglanti-yok'; throw e; }));
  if (!baglantiYok) { // bağlantı yoksa link adreste kalır, yenileyince yeniden denenir
    adres.searchParams.delete('davet');
    adres.searchParams.delete('grup');
    adres.hash = location.hash;
    history.replaceState(null, '', adres);
  }
  if (g?.bekliyor) bildir(t('istekGitti'));
  else if (g) {
    grupSec(g.id);
    bildir(t('katildin', { grup: g.ad }));
  }
}

function basla() {
  kabukKur();
  abonelikleriKur();
  ekranAc();
  davetIsle();
}

window.addEventListener('hashchange', () => {
  if (durum.ben && ana) ekranAc();
});
setInterval(tarihDenetle, 20000);
for (const olay of ['visibilitychange', 'focus', 'pageshow']) {
  (olay === 'visibilitychange' ? document : window).addEventListener(olay, () => {
    if (!document.hidden && durum.ben) tarihDenetle();
  });
}

temaUygula();
const donus = veri.uzak ? await veri.googleDonus() : null;
try {
  durum.ben = await veri.oturum();
  if (donus && !donus.hata && !donus.bagla) {
    say('giris-tamam');
    const davetli = new URLSearchParams(location.search).has('davet'); // davetIsle katar
    durum.ben ||= await veri.oturumAc(donus.ad || t('misafir'));
    const gruplar = await veri.gruplarim();
    if (!gruplar.length && !davetli) history.replaceState(null, '', '#grup'); // grup kur ya da kodla katıl
    durum.grupId = gruplar[0]?.id || null;
    ayarYaz({ grupId: durum.grupId });
  }
} catch {
  // Oturum var ama kayıtlar getirilemedi: karşılamayı gösterme, yoksa kişi kaydı silindi sanır.
  temizle(kok).append(h('main', { class: 'karsilama' }, h('div', { class: 'karsilama-govde' },
    h('h1', { text: t('uygulama') }), h('p', { role: 'alert', text: t('acilmadi') }),
    h('button', { type: 'button', class: 'dugme buyuk', text: t('tekrarDene'), onClick: () => location.reload() }))));
  throw new Error('acilmadi');
}
if (durum.ben) {
  basla();
  if (donus?.hata) { if (donus.hata !== 'google-vazgecildi') bildir(t('hataKodu')[donus.hata] || t('kaydedilemedi'), { tur: 'hata' }); }
  else if (donus?.bagla) bildir(t('googleBaglandi'));
  if (veri.uzak) veri.googleSor();
} else {
  const davet = new URLSearchParams(location.search).get('davet') || '';
  if (davet && !donus) say('davetle-geldi');
  const davetGrubu = (new URLSearchParams(location.search).get('grup') || '').replace(/\s+/g, ' ').trim().slice(0, 32);
  karsilamaEkrani(kok, {
    veri, bildir, davet, davetGrubu, hata: donus?.hata,
    async tamam(ben, g) {
      durum.ben = ben;
      durum.grupId = (!g?.bekliyor && g?.id) || null;
      ayarYaz({ grupId: durum.grupId });
      const adres = new URL(location.href);
      if (!davet || g?.ornek || g?.bekliyor || g?.kod === davet.toUpperCase()) for (const ad of ['davet', 'grup']) adres.searchParams.delete(ad);
      adres.hash = '';
      history.replaceState(null, '', adres);
      basla();
      if (g?.bekliyor) bildir(t('istekGitti'));
    },
  });
}

// Dil menüsünün bayrakları sayfa açıldıktan sonra hazırlanır; menü ilk dokunuşta dolu gelir.
setTimeout(() => { new Image().src = gorsel('bayrak.webp'); }, 1500);
