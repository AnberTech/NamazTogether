// uzak.js: veri arayüzünün Supabase uygulaması (ARAYUZ.md'deki sözleşme). Kütüphane yok, yalnız fetch.
// Sunucuda tablolar kapalıdır; yalnız nt_* fonksiyonları çağrılır (supabase/migrations).
// Okuma tek çağrıdır: nt_hal, görmeye yetkili olduğum her şeyi verir; değişiklik yoksa "ayni" der.

import { VAKITLER, gunStr, gecerliGun } from '../hesap.js';

const ADRES = 'https://ipjtcuidxpzvvqmdlajx.supabase.co';
const ANAHTAR = 'sb_publishable_Xs6Z0xl5BKpARpl__UDGDw_FtLZghPw'; // herkese açık anahtar, gizli değildir
const OTURUM = 'nt.oturum';
const HAL = 'nt.hal.v1';
const CIKIS = 'nt.cikis'; // bu cihazdan çıkış yapıldı: karşılama önce kişisel kodu sorar
const GIRIS = 'nt.giris'; // Google'a gidip dönene kadar: doğrulama anahtarı, yazılan ad, davet
const GOOGLE = 'nt.google'; // Google girişi sunucuda açık mı (son bilinen)
const YOKLAMA = 8000;
const OTURUM_YOK = new Set(['refresh_token_not_found', 'refresh_token_already_used', 'session_not_found', 'session_expired', 'user_not_found', 'user_banned', 'invalid_grant']);
const BOS = { surum: null, ben: null, kurtarma: false, google: false, gruplar: [], istekler: [], onaylar: [], bekleyen: [], kayitlar: {}, notlar: {} };

const dinleyiciler = new Set();
let hal = halOku();
let bekleyen = 0; // sunucuya gitmekte olan yazmalar
let yazim = 0; // her yazmada artar; yazma sırasında gelen eski okuma atılır
const onayli = new Map(); // bekleyen yazması olan alan -> sunucunun onayladığı son değer
let sira = Promise.resolve();
let sayac = null;
let hataSayisi = 0;

function oku(ad) {
  try { return JSON.parse(localStorage.getItem(ad)); } catch { return null; }
}
function sakla(ad, deger) {
  try {
    if (deger == null) localStorage.removeItem(ad);
    else localStorage.setItem(ad, JSON.stringify(deger));
  } catch { /* saklanamasa da bu açılışta çalışır */ }
}
function halOku() { return { ...BOS, ...(oku(HAL) || {}) }; }
const kopya = (x) => JSON.parse(JSON.stringify(x));
function hata(kod) { const h = new Error(kod); h.kod = kod; return h; }

function duyur() { for (const d of [...dinleyiciler]) d(); }
function halYaz() { sakla(HAL, hal.ben ? hal : null); duyur(); }

// ---- Oturum (cihaz kimliği) ----
async function istek(yol, govde, jeton) { // govde yoksa GET
  const kesici = new AbortController();
  const z = setTimeout(() => kesici.abort(), 12000);
  try {
    const y = await fetch(ADRES + yol, {
      method: govde ? 'POST' : 'GET', signal: kesici.signal, cache: 'no-store',
      headers: { apikey: ANAHTAR, 'Content-Type': 'application/json', ...(jeton && { Authorization: `Bearer ${jeton}` }) },
      body: govde && JSON.stringify(govde),
    });
    const metin = await y.text();
    let veri = null;
    try { veri = metin ? JSON.parse(metin) : null; } catch { throw hata('baglanti-yok'); } // araya giren ağ sayfası (otel, kafe)
    return { durum: y.status, veri };
  } catch {
    throw hata('baglanti-yok');
  } finally {
    clearTimeout(z);
  }
}

const kilitle = (is) => (navigator.locks ? navigator.locks.request('nt-oturum', is) : is());

function oturumKaydet(v) {
  let o = oku(OTURUM);
  o = { jeton: v.access_token, yenileme: v.refresh_token, bitis: Date.now() + (v.expires_in || 3600) * 1000 };
  sakla(OTURUM, o);
  return o.jeton;
}

/** Geçerli jeton. Oturum yoksa: ac = true ise cihaz için yeni anonim oturum açar, değilse null. */
function jetonAl(ac, zorla) {
  return kilitle(async () => {
    const o = oku(OTURUM);
    if (o && o.jeton !== zorla && o.bitis - Date.now() > 60000) return o.jeton;
    if (o) {
      const y = await istek('/auth/v1/token?grant_type=refresh_token', { refresh_token: o.yenileme });
      if (y.durum === 200 && y.veri?.access_token) return oturumKaydet(y.veri);
      // Kimlik yalnız sunucu "bu oturum yok" derse bırakılır; başka her hatada korunur.
      if (!OTURUM_YOK.has(y.veri?.error_code || y.veri?.error)) throw hata('baglanti-yok');
      sakla(OTURUM, null);
    }
    if (!ac) return null;
    const y = await istek('/auth/v1/signup', {});
    if (y.durum !== 200 || !y.veri?.access_token) throw hata(y.durum === 429 ? 'cok-deneme' : 'baglanti-yok');
    return oturumKaydet(y.veri);
  });
}

async function cagir(ad, govde = {}, { ac = false } = {}) {
  let jeton = await jetonAl(ac);
  if (!jeton) throw hata('oturum-yok');
  let y = await istek(`/rest/v1/rpc/${ad}`, govde, jeton);
  if (y.durum === 401) {
    jeton = await jetonAl(ac, jeton);
    if (!jeton) throw hata('oturum-yok');
    y = await istek(`/rest/v1/rpc/${ad}`, govde, jeton);
  }
  if (y.durum >= 300) throw hata(y.durum === 400 && y.veri?.message ? y.veri.message : 'baglanti-yok');
  if (y.veri?.hata) throw hata(y.veri.hata);
  return y.veri;
}

// ---- Okuma ----
let okunan = null;
function tazele() {
  return (okunan ||= (async () => {
    try {
      const baslangic = yazim;
      const y = await cagir('nt_hal', { p_surum: hal.surum });
      hataSayisi = 0;
      if (bekleyen || yazim !== baslangic) return;
      if (y.ayni) {
        if (y.google !== hal.google) { hal.google = y.google; halYaz(); }
        return;
      }
      if (!y.ben) {
        // Kişi başka cihazdan silinmiş: karşılamaya dön
        const vardi = !!hal.ben;
        if (vardi) sakla(OTURUM, null); // giriş kimliği de silindi
        hal = { ...BOS };
        halYaz();
        if (vardi) location.reload();
        return;
      }
      hal = { ...BOS, ...y };
      halYaz();
    } finally {
      okunan = null;
    }
  })());
}

function yokla() {
  clearTimeout(sayac);
  sayac = setTimeout(async () => {
    if (!document.hidden && hal.ben) {
      try { await tazele(); } catch (h) {
        hataSayisi++;
        if (h.kod === 'oturum-yok') oturumDustu();
      }
    }
    yokla();
  }, YOKLAMA * Math.min(6, 1 + hataSayisi));
}

function oturumDustu() {
  if (!hal.ben || oku(OTURUM)) return;
  hal = { ...BOS };
  halYaz();
  location.reload();
}

const simdiTazele = () => { if (hal.ben && !document.hidden) tazele().catch((h) => { if (h.kod === 'oturum-yok') oturumDustu(); }); };
document.addEventListener('visibilitychange', simdiTazele);
window.addEventListener('focus', simdiTazele);
window.addEventListener('online', simdiTazele);
window.addEventListener('storage', (e) => {
  if (e.key !== HAL || bekleyen) return;
  const vardi = !!hal.ben;
  hal = halOku();
  if (vardi && !hal.ben) location.reload(); // başka sekmede çıkıldı ya da kayıt silindi
  else duyur();
});

// ---- Yazma: sırayla gönderilir; ekrandaki değişiklik hemen, sunucu arkadan ----
function gonder(uygula, geriAl, is) {
  yazim++;
  bekleyen++;
  uygula?.();
  const sonuc = sira.then(is).then((y) => { bekleyen--; yazim++; return y; }, (h) => {
    bekleyen--;
    yazim++;
    geriAl?.();
    halYaz();
    if (h.kod === 'oturum-yok') oturumDustu();
    throw h;
  });
  sira = sonuc.catch(() => {});
  return sonuc;
}

/** Tek alanı yazar. Hata olursa, üstüne yenisi yazılmadıysa, sunucunun bildiği son değere döner. */
function alanYaz(anahtar, oku, koy, yeni, is) {
  const a = onayli.get(anahtar) || { deger: oku(), adet: 0 };
  a.adet++;
  onayli.set(anahtar, a);
  const bitti = () => { if (!--a.adet) onayli.delete(anahtar); };
  return gonder(
    () => { koy(yeni); halYaz(); },
    () => { if (hal.ben && oku() === yeni) koy(a.deger); bitti(); },
    async () => { await is(); a.deger = yeni; bitti(); },
  );
}

/** Grup ve profil işlemleri: önce sunucu, sonra taze hal. */
async function islem(ad, govde, ayar) {
  const y = await gonder(null, null, () => cagir(ad, govde, ayar));
  hal.surum = null;
  try {
    if (okunan) await okunan.catch(() => {});
    await tazele();
  } catch { /* işlem oldu; hal sonraki yoklamada gelir */ }
  return y;
}

function benGerek(kisiId) {
  if (!hal.ben) throw hata('oturum-yok');
  if (kisiId !== undefined && kisiId !== hal.ben.id) throw hata('yetki-yok');
}

function abone(uret, geriCagri) {
  let iptal = false;
  const calistir = () => { if (!iptal) geriCagri(uret()); };
  dinleyiciler.add(calistir);
  queueMicrotask(calistir);
  return () => { iptal = true; dinleyiciler.delete(calistir); };
}

function isaretKoy(gun, vakit, durum) {
  const gunler = (hal.kayitlar[hal.ben.id] ||= {});
  const kayit = (gunler[gun] ||= {});
  if (durum) kayit[vakit] = durum;
  else delete kayit[vakit];
  if (!Object.keys(kayit).length) delete gunler[gun];
}
function notKoy(gun, metin) {
  if (metin) hal.notlar[gun] = metin;
  else delete hal.notlar[gun];
}

// ---- Google ile giriş (Supabase Auth, PKCE) ----
const b64 = (bayt) => btoa(String.fromCharCode(...new Uint8Array(bayt))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');

async function googleSor() {
  const y = await istek('/auth/v1/settings');
  const acik = y.veri?.external?.google === true;
  if (y.durum === 200 && acik !== !!oku(GOOGLE)) { sakla(GOOGLE, acik || null); duyur(); }
  return !!oku(GOOGLE);
}

const veri = {
  uzak: true,

  /** Google girişi açık mı? Son bilinen cevap; googleSor sunucuya sorar. */
  googleAcik: () => !!oku(GOOGLE),
  googleSor: () => googleSor().catch(() => !!oku(GOOGLE)),
  googleBagli: () => !!hal.google,
  /** Google'a gider, sayfa kapanır. bagla: açık olan kayda Google hesabı eklenir. Dönüşü googleDonus karşılar. */
  async googleBasla({ bagla = false, davet } = {}) {
    const anahtar = b64(crypto.getRandomValues(new Uint8Array(48)));
    const ozet = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(anahtar)));
    const p = new URLSearchParams(location.search);
    const s = new URLSearchParams({
      provider: 'google', redirect_to: location.origin + location.pathname, code_challenge: ozet, code_challenge_method: 's256', prompt: 'select_account',
    });
    let hedef = `${ADRES}/auth/v1/authorize?${s}`;
    if (bagla) {
      benGerek();
      s.set('skip_http_redirect', 'true');
      const jeton = await jetonAl(false);
      if (!jeton) throw hata('oturum-yok');
      const y = await istek(`/auth/v1/user/identities/authorize?${s}`, undefined, jeton);
      if (y.durum !== 200 || !y.veri?.url) throw hata('google-olmadi');
      hedef = y.veri.url;
    }
    sakla(GIRIS, { anahtar, bagla, davet: davet || p.get('davet') });
    location.assign(hedef);
  },
  /** Google'dan dönüldüyse oturumu açar: { bagla, ad } ya da { bagla, hata }. Dönüş değilse null. */
  async googleDonus() {
    const u = new URL(location.href);
    const capa = new URLSearchParams(u.hash.slice(1));
    const al = (k) => u.searchParams.get(k) || capa.get(k);
    const kod = u.searchParams.get('code');
    const sorun = al('error_code') || al('error');
    if (!kod && !sorun) return null;
    const g = oku(GIRIS);
    sakla(GIRIS, null);
    for (const k of ['code', 'error', 'error_code', 'error_description']) u.searchParams.delete(k);
    if (g?.davet) u.searchParams.set('davet', g.davet);
    u.hash = '';
    history.replaceState(null, '', u);
    if (!g) return null;
    const { bagla } = g;
    if (sorun) return { bagla, hata: sorun === 'identity_already_exists' ? 'google-dolu' : sorun === 'access_denied' ? 'google-vazgecildi' : 'google-olmadi' };
    let y;
    try {
      y = await kilitle(async () => {
        const c = await istek('/auth/v1/token?grant_type=pkce', { auth_code: kod, code_verifier: g.anahtar });
        if (c.durum !== 200 || !c.veri?.access_token) throw hata('google-olmadi');
        oturumKaydet(c.veri);
        return c.veri;
      });
    } catch (h) { return { bagla, hata: h.kod || 'google-olmadi' }; }
    sakla(CIKIS, null);
    if (bagla) hal.surum = null;
    else { hal = { ...BOS }; halYaz(); }
    const tam = String(y.user?.user_metadata?.full_name || y.user?.user_metadata?.name || '').trim().split(/\s+/);
    return { bagla, ad: (tam.length > 1 ? tam.slice(0, -1) : tam).join(' ').slice(0, 24) }; // soyadı alınmaz
  },

  async oturum() {
    if (!oku(OTURUM)) return null;
    if (!hal.ben) await tazele().catch((h) => { if (h.kod !== 'oturum-yok') throw h; });
    else simdiTazele();
    yokla();
    return hal.ben ? kopya(hal.ben) : null;
  },

  async oturumAc(ad) {
    if (!String(ad ?? '').trim()) throw hata('ad-gerekli');
    const ben = await islem('nt_oturum_ac', { p_ad: ad }, { ac: true });
    yokla();
    return ben;
  },

  /** Kurtarma koduyla bu cihazı var olan kişiye bağlar. */
  async kurtar(kod) {
    const ben = await islem('nt_kurtar', { p_kod: kod }, { ac: true });
    sakla(CIKIS, null);
    yokla();
    return ben;
  },
  /** Yeni kurtarma kodu (XXXX-XXXX-XXXX-XXXX); eskisi geçersiz olur. */
  async kurtarmaKodu() {
    return (await islem('nt_kurtarma_kodu')).match(/.{4}/g).join('-');
  },
  kurtarmaVar: () => !!hal.kurtarma,
  /** Bu cihazdan çıkış yapılmış ve henüz geri girilmemiş mi? */
  cikilmis: () => !!oku(CIKIS),
  cikisUnut: () => sakla(CIKIS, null),

  profilGuncelle: ({ ad, renk } = {}) => islem('nt_profil', { p_ad: ad ?? null, p_renk: renk ?? null }),
  grupOlustur: (ad) => islem('nt_grup_olustur', { p_ad: ad, p_bugun: gunStr() }),
  /** Üyeysem grup; değilsem istek açılır: { bekliyor: true, id, ad }. */
  kodlaKatil: (kod) => islem('nt_katil', { p_kod: kod }),
  /** Davet kodunun grup adı; kod yanlışsa ya da bağlantı yoksa null. Oturum gerekmez. */
  davetAdi: (kod) => istek('/rest/v1/rpc/nt_davet', { p_kod: kod }).then((y) => (y.durum === 200 ? y.veri : null), () => null),
  bekleyenler: () => ({ istekler: hal.istekler, onaylar: hal.onaylar, bekleyen: hal.bekleyen }),
  /** karar: 'kabul' | 'red' | 'esle' (hedef: var olan üye). Yalnız kurucu. */
  istekYanitla: (grupId, kisiId, karar, hedef) => islem('nt_istek_yanitla', { p_grup: grupId, p_kisi: kisiId, p_karar: karar, p_hedef: hedef ?? null }),
  /** Kurucu yeni bir tarayıcıyı bana bağlamak istedi: benim mi? */
  istekSahibi: (grupId, kisiId, evet) => islem('nt_istek_sahibi', { p_grup: grupId, p_kisi: kisiId, p_evet: evet }),
  istekGeri: (grupId) => islem('nt_istek_geri', { p_grup: grupId }),
  gruptanAyril: (grupId) => islem('nt_ayril', { p_grup: grupId }),
  uyeCikar: (grupId, kisiId) => islem('nt_uye_cikar', { p_grup: grupId, p_kisi: kisiId }),
  grupGuncelle: (grupId, { ad, baslangic } = {}) => islem('nt_grup_guncelle', { p_grup: grupId, p_ad: ad ?? null, p_baslangic: baslangic ?? null }),
  async gruplarim() { return kopya(hal.gruplar); },

  async vakitIsaretle(kisiId, gun, vakit, durum) {
    benGerek(kisiId);
    if (!gecerliGun(gun) || gun > gunStr()) throw hata('tarih-gecersiz');
    if (!VAKITLER.includes(vakit)) throw hata('vakit-gecersiz');
    const yeni = durum === 'v' || durum === 'k' ? durum : null;
    await alanYaz(
      `${gun}|${vakit}`,
      () => hal.kayitlar[hal.ben.id]?.[gun]?.[vakit] || null,
      (d) => isaretKoy(gun, vakit, d),
      yeni,
      () => cagir('nt_isaretle', { p_gun: gun, p_vakit: vakit, p_durum: yeni }),
    );
  },

  async notYaz(kisiId, gun, metin) {
    benGerek(kisiId);
    if (!gecerliGun(gun)) throw hata('tarih-gecersiz');
    const yeni = String(metin ?? '').trim().slice(0, 280);
    await alanYaz(
      `${gun}|not`,
      () => hal.notlar[gun] || '',
      (m) => notKoy(gun, m),
      yeni,
      () => cagir('nt_not', { p_gun: gun, p_metin: yeni }),
    );
  },

  oturumuDinle: (cb) => abone(() => (hal.ben ? kopya(hal.ben) : null), cb),
  gruplariDinle: (cb) => abone(() => kopya(hal.gruplar), cb),
  kayitlariDinle(kisiIdler, cb) {
    const idler = [...kisiIdler];
    return abone(() => Object.fromEntries(idler.map((id) => [id, kopya(hal.kayitlar[id] || {})])), cb);
  },
  notlariDinle: (cb) => abone(() => kopya(hal.notlar), cb),

  /** Bu cihazdan çıkar; kayıtlar durur, Google ya da kurtarma koduyla geri girilir. */
  async cikis() {
    const google = hal.google;
    await gonder(null, null, () => cagir('nt_cikis'));
    const jeton = oku(OTURUM)?.jeton;
    if (google && jeton) await istek('/auth/v1/logout?scope=local', {}, jeton).catch(() => {});
    sakla(CIKIS, google ? null : 1);
    sakla(OTURUM, null);
    hal = { ...BOS };
    halYaz();
  },

  /** Kişiyi ve bütün kayıtlarını sunucudan siler. */
  async hesapSil() {
    await gonder(null, null, () => cagir('nt_hesap_sil'));
    sakla(OTURUM, null);
    hal = { ...BOS };
    halYaz();
  },
  /** Karşılamada yarım kalan kimliği temizler; silinemezse de bu cihazda unutulur. */
  async sifirla() {
    await this.hesapSil().catch(() => {});
    sakla(OTURUM, null);
    hal = { ...BOS };
    halYaz();
  },
};

export default veri;
