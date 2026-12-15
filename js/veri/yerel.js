// yerel.js: veri arayüzünün localStorage uygulaması (ARAYUZ.md'deki sözleşme).
// Sunucu yok: "bütün dünya" bu tarayıcının deposudur. Bu yüzden davet koduyla
// katılma yalnız aynı tarayıcıda bilinen gruplarda (örnek grup, daha önce kurulmuş grup) çalışır.

import { VAKITLER, gunStr, gunEkle, gecerliGun } from '../hesap.js';
import { t } from '../metin.js';

const ANAHTAR = 'nt.veri.v1';
const KOD_HARFLERI = 'ABCDEFGHJKMNPRSTUVYZ23456789';
export const ORNEK_KOD = 'ORNEK5';
const RENK_SAYISI = 8;
const SINIR = { ad: 24, grupAdi: 32, not: 280 };

const bosDepo = () => ({ ben: null, kisiler: {}, gruplar: {}, kayitlar: {}, notlar: {} });

let depo = oku();
const dinleyiciler = new Set();

function oku() {
  try {
    const ham = localStorage.getItem(ANAHTAR);
    if (ham) return { ...bosDepo(), ...JSON.parse(ham) };
  } catch { /* bozuk ya da erişilemeyen depo: boş başla */ }
  return bosDepo();
}

function yaz() {
  // Deneme anahtarı: kayıt hatasını (iyimser güncellemenin geri alınmasını) sınamak için.
  if (localStorage.getItem('nt.deneme.hata') === '1') throw new Error('deneme-hatasi');
  localStorage.setItem(ANAHTAR, JSON.stringify(depo));
}

/** Değişikliği uygular, yazar; yazılamazsa bellekteki hali de geri alır. */
function degistir(islem) {
  const yedek = JSON.stringify(depo);
  try {
    const sonuc = islem();
    yaz();
    duyur();
    return sonuc;
  } catch (hata) {
    depo = JSON.parse(yedek);
    throw hata;
  }
}

function duyur() {
  for (const d of [...dinleyiciler]) d();
}

// Başka sekmede yapılan değişiklik (canlı güncellemenin yerel karşılığı)
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== null && e.key !== ANAHTAR) return;
    depo = oku();
    duyur();
  });
}

function abone(uret, geriCagri) {
  let iptal = false;
  const calistir = () => {
    if (!iptal) geriCagri(uret());
  };
  dinleyiciler.add(calistir);
  queueMicrotask(calistir);
  return () => {
    iptal = true;
    dinleyiciler.delete(calistir);
  };
}

const kopya = (x) => JSON.parse(JSON.stringify(x));
const kimlik = () => (crypto.randomUUID ? crypto.randomUUID() : `k${Date.now()}${Math.random().toString(36).slice(2)}`);
const kirp = (metin, sinir) => String(metin ?? '').replace(/\s+/g, ' ').trim().slice(0, sinir);

function hata(kod) {
  const h = new Error(kod);
  h.kod = kod;
  return h;
}

function benGerek() {
  const ben = depo.ben && depo.kisiler[depo.ben];
  if (!ben) throw hata('oturum-yok');
  return ben;
}

export function kodDuzelt(kod) {
  return String(kod ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
}

function kodUret() {
  let kod;
  do {
    const sayilar = crypto.getRandomValues(new Uint8Array(6));
    kod = [...sayilar].map((n) => KOD_HARFLERI[n % KOD_HARFLERI.length]).join('');
  } while (Object.values(depo.gruplar).some((g) => g.kod === kod));
  return kod;
}

function grupGorunumu(g) {
  return {
    id: g.id,
    ad: g.ad,
    kod: g.kod,
    baslangic: g.baslangic,
    ornek: !!g.ornek,
    uyeler: g.uyeler.map((id) => depo.kisiler[id]).filter(Boolean).map((k) => ({ id: k.id, ad: k.ad, renk: k.renk })),
  };
}

function gruplarimListe() {
  if (!depo.ben) return [];
  return Object.values(depo.gruplar)
    .filter((g) => g.uyeler.includes(depo.ben))
    .sort((a, b) => (a.sira || 0) - (b.sira || 0))
    .map(grupGorunumu);
}

// ---- Örnek grup (uydurma kişiler) ----

const ORNEK_KISILER = [
  { id: 'ornek-ahmet', ad: 'Ahmet', renk: 3, duzen: 0.9 },
  { id: 'ornek-elif', ad: 'Elif', renk: 6, duzen: 0.97 },
  { id: 'ornek-zeynep', ad: 'Zeynep', renk: 1, duzen: 0.8 },
  { id: 'ornek-mustafa', ad: 'Mustafa', renk: 2, duzen: 0.7 },
];
const VAKIT_SAATI = [6, 13, 16, 18, 20];

// (metin) -> 0..1 arası kararlı sayı; örnek veriler her açılışta aynı çıksın diye.
function rastgele(metin) {
  let h = 2166136261;
  for (let i = 0; i < metin.length; i++) {
    h ^= metin.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

function ornekGun(kisiId, duzen, gun, saat) {
  const kayit = {};
  const gunSansi = rastgele(`${kisiId}|${gun}`);
  VAKITLER.forEach((v, i) => {
    if (saat != null && saat < VAKIT_SAATI[i]) return;
    if (gunSansi < duzen * 0.75) {
      kayit[v] = 'v';
      return;
    }
    const r = rastgele(`${kisiId}|${gun}|${v}`);
    if (r < duzen) kayit[v] = r > duzen - 0.12 ? 'k' : 'v';
  });
  return kayit;
}

/** Örnek üyelerin günlerini bugüne kadar tamamlar (bugün: saate göre kısmi). */
function ornekDoldur() {
  const g = Object.values(depo.gruplar).find((x) => x.ornek);
  if (!g) return false;
  const bugun = gunStr();
  const saat = new Date().getHours();
  let degisti = false;
  for (const k of ORNEK_KISILER) {
    const kayitlar = (depo.kayitlar[k.id] ||= {});
    for (let gun = g.baslangic; gun <= bugun; gun = gunEkle(gun, 1)) {
      const yeni = ornekGun(k.id, k.duzen, gun, gun === bugun ? saat : null);
      if (JSON.stringify(yeni) !== JSON.stringify(kayitlar[gun] || {})) {
        kayitlar[gun] = yeni;
        degisti = true;
      }
    }
  }
  return degisti;
}

function ornekKur() {
  let g = Object.values(depo.gruplar).find((x) => x.ornek);
  if (!g) {
    const id = 'ornek-grup';
    for (const k of ORNEK_KISILER) depo.kisiler[k.id] = { id: k.id, ad: k.ad, renk: k.renk };
    g = depo.gruplar[id] = {
      id,
      ad: t('ornekGrup'),
      kod: ORNEK_KOD,
      baslangic: gunEkle(gunStr(), -37),
      uyeler: ORNEK_KISILER.map((k) => k.id),
      ornek: true,
      sira: Date.now(),
    };
  }
  ornekDoldur();
  return g;
}

try {
  if (ornekDoldur()) yaz();
} catch { /* açılışta yazılamadıysa sorun değil */ }

// ---- Arayüz ----

const veri = {
  async oturum() {
    const ben = depo.ben && depo.kisiler[depo.ben];
    return ben ? kopya(ben) : null;
  },

  async oturumAc(ad) {
    const temiz = kirp(ad, SINIR.ad);
    if (!temiz) throw hata('ad-gerekli');
    return degistir(() => {
      const id = kimlik();
      depo.kisiler[id] = { id, ad: temiz, renk: 0 };
      depo.ben = id;
      return kopya(depo.kisiler[id]);
    });
  },

  async profilGuncelle({ ad, renk } = {}) {
    return degistir(() => {
      const ben = benGerek();
      if (ad !== undefined) {
        const temiz = kirp(ad, SINIR.ad);
        if (!temiz) throw hata('ad-gerekli');
        ben.ad = temiz;
      }
      if (renk !== undefined) ben.renk = Math.min(RENK_SAYISI - 1, Math.max(0, Number(renk) || 0));
      return kopya(ben);
    });
  },

  async grupOlustur(ad) {
    const temiz = kirp(ad, SINIR.grupAdi);
    if (!temiz) throw hata('grup-adi-gerekli');
    return degistir(() => {
      const ben = benGerek();
      const id = kimlik();
      depo.gruplar[id] = { id, ad: temiz, kod: kodUret(), baslangic: gunStr(), uyeler: [ben.id], sira: Date.now() };
      return grupGorunumu(depo.gruplar[id]);
    });
  },

  async kodlaKatil(kod) {
    const temiz = kodDuzelt(kod);
    if (!temiz) throw hata('kod-gerekli');
    return degistir(() => {
      const ben = benGerek();
      let g = Object.values(depo.gruplar).find((x) => x.kod === temiz);
      if (!g && temiz === ORNEK_KOD) g = ornekKur();
      if (!g) throw hata('kod-bulunamadi');
      if (!g.uyeler.includes(ben.id)) g.uyeler.push(ben.id);
      return grupGorunumu(g);
    });
  },

  /** Deneme için: uydurma kişilerle dolu örnek gruba katılır. */
  async ornekGrubaKatil() {
    const g = await this.kodlaKatil(ORNEK_KOD);
    // Örnek dolu görünsün diye, hiç kaydım yoksa geçmiş günlerime uydurma işaretler konur (bugün boş kalır).
    if (!Object.keys(depo.kayitlar[depo.ben] || {}).length) {
      degistir(() => {
        const benim = (depo.kayitlar[depo.ben] = {});
        const bugun = gunStr();
        for (let gun = g.baslangic; gun < bugun; gun = gunEkle(gun, 1)) {
          const kayit = ornekGun('ornek-ben', 0.88, gun, null);
          if (Object.keys(kayit).length) benim[gun] = kayit;
        }
      });
    }
    return g;
  },

  async gruplarim() {
    return kopya(gruplarimListe());
  },

  async gruptanAyril(grupId) {
    return degistir(() => {
      const ben = benGerek();
      const g = depo.gruplar[grupId];
      if (g) g.uyeler = g.uyeler.filter((id) => id !== ben.id);
    });
  },

  async grupGuncelle(grupId, { ad, baslangic } = {}) {
    return degistir(() => {
      const ben = benGerek();
      const g = depo.gruplar[grupId];
      if (!g || !g.uyeler.includes(ben.id)) throw hata('grup-yok');
      if (ad !== undefined) {
        const temiz = kirp(ad, SINIR.grupAdi);
        if (!temiz) throw hata('grup-adi-gerekli');
        g.ad = temiz;
      }
      if (baslangic !== undefined) {
        if (!gecerliGun(baslangic) || baslangic > gunStr()) throw hata('tarih-gecersiz');
        g.baslangic = baslangic;
      }
      return grupGorunumu(g);
    });
  },

  /** durum: "v" | "k" | null (boş). Yalnız kendi işaretini değiştirebilirsin; gelecek günler yazılamaz. */
  async vakitIsaretle(kisiId, gun, vakit, durum) {
    return degistir(() => {
      const ben = benGerek();
      if (kisiId !== ben.id) throw hata('yetki-yok');
      if (!gecerliGun(gun) || gun > gunStr()) throw hata('tarih-gecersiz');
      if (!VAKITLER.includes(vakit)) throw hata('vakit-gecersiz');
      const gunler = (depo.kayitlar[ben.id] ||= {});
      const kayit = (gunler[gun] ||= {});
      if (durum === 'v' || durum === 'k') kayit[vakit] = durum;
      else delete kayit[vakit];
      if (!Object.keys(kayit).length) delete gunler[gun];
    });
  },

  async notYaz(kisiId, gun, metin) {
    return degistir(() => {
      const ben = benGerek();
      if (kisiId !== ben.id) throw hata('yetki-yok');
      if (!gecerliGun(gun)) throw hata('tarih-gecersiz');
      const notlar = (depo.notlar[ben.id] ||= {});
      const temiz = String(metin ?? '').trim().slice(0, SINIR.not);
      if (temiz) notlar[gun] = temiz;
      else delete notlar[gun];
    });
  },

  /** Kimliğim değişince (ad, renk) çağrılır. */
  oturumuDinle(geriCagri) {
    return abone(() => (depo.ben && depo.kisiler[depo.ben] ? kopya(depo.kisiler[depo.ben]) : null), geriCagri);
  },

  /** Gruplarım (üyeleriyle) her değiştiğinde çağrılır. */
  gruplariDinle(geriCagri) {
    return abone(() => kopya(gruplarimListe()), geriCagri);
  },

  /** Verilen kişilerin vakit kayıtları: { kisiId: { gun: { vakit: durum } } } */
  kayitlariDinle(kisiIdler, geriCagri) {
    const idler = [...kisiIdler];
    return abone(() => {
      const sonuc = {};
      for (const id of idler) sonuc[id] = kopya(depo.kayitlar[id] || {});
      return sonuc;
    }, geriCagri);
  },

  /** Yalnız kendi notlarım: { gun: metin } */
  notlariDinle(geriCagri) {
    return abone(() => kopya((depo.ben && depo.notlar[depo.ben]) || {}), geriCagri);
  },

  /** Bu cihazdaki bütün veriyi siler (örnekten çıkış). */
  async sifirla() {
    localStorage.removeItem(ANAHTAR);
    depo = bosDepo();
    duyur();
  },
};

export default veri;
