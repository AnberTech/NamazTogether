// hesap.js: saf hesap fonksiyonları (Excel kurallarıyla aynı). DOM ve depolama bilmez.
// Tarihler yerel saatle "YYYY-AA-GG" metnidir. Gün aritmetiği UTC gün numarasıyla yapılır;
// böylece yaz saati geçişi ya da saat dilimi sonucu değiştirmez.
//
// Kayıt yapısı: kayitlar = { "2026-12-15": { sabah: "v", ogle: "k" }, ... }
// Durum: "v" vaktinde, "k" kaza, alan yoksa boş.

export const VAKITLER = ['sabah', 'ogle', 'ikindi', 'aksam', 'yatsi'];
export const HAFTA_EN_FAZLA = 35;

const iki = (n) => String(n).padStart(2, '0');

/** Date nesnesinin YEREL gününü "YYYY-AA-GG" yapar. */
export function gunStr(tarih = new Date()) {
  return `${tarih.getFullYear()}-${iki(tarih.getMonth() + 1)}-${iki(tarih.getDate())}`;
}

export function gunAyir(gun) {
  const [y, a, g] = gun.split('-').map(Number);
  return { yil: y, ay: a, gun: g };
}

export function gunYap(yil, ay, gun) {
  return `${yil}-${iki(ay)}-${iki(gun)}`;
}

function gunNo(gun) {
  const { yil, ay, gun: g } = gunAyir(gun);
  return Math.round(Date.UTC(yil, ay - 1, g) / 86400000);
}

function gunNodan(no) {
  const d = new Date(no * 86400000);
  return `${d.getUTCFullYear()}-${iki(d.getUTCMonth() + 1)}-${iki(d.getUTCDate())}`;
}

export function gecerliGun(gun) {
  if (typeof gun !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(gun)) return false;
  return gunNodan(gunNo(gun)) === gun;
}

/** b - a, gün olarak. */
export function gunFarki(a, b) {
  return gunNo(b) - gunNo(a);
}

export function gunEkle(gun, n) {
  return gunNodan(gunNo(gun) + n);
}

/** 0 = Pazartesi ... 4 = Cuma ... 6 = Pazar */
export function haftaGunu(gun) {
  const { yil, ay, gun: g } = gunAyir(gun);
  return (new Date(Date.UTC(yil, ay - 1, g)).getUTCDay() + 6) % 7;
}

export function haftaBasi(gun) {
  return gunEkle(gun, -haftaGunu(gun));
}

export function ayGunSayisi(yil, ay) {
  return new Date(Date.UTC(yil, ay, 0)).getUTCDate();
}

/** Ayı pazartesi başlayan haftalara böler; ay dışı hücreler null. */
export function ayIzgarasi(yil, ay) {
  const bos = haftaGunu(gunYap(yil, ay, 1));
  const hucreler = Array(bos).fill(null);
  for (let g = 1; g <= ayGunSayisi(yil, ay); g++) hucreler.push(gunYap(yil, ay, g));
  while (hucreler.length % 7) hucreler.push(null);
  const haftalar = [];
  for (let i = 0; i < hucreler.length; i += 7) haftalar.push(hucreler.slice(i, i + 7));
  return haftalar;
}

export function vaktindeSayisi(kayit) {
  return kayit ? VAKITLER.filter((v) => kayit[v] === 'v').length : 0;
}

export function kazaSayisi(kayit) {
  return kayit ? VAKITLER.filter((v) => kayit[v] === 'k').length : 0;
}

/** Günün toplamı = vaktinde + kaza (0-5). */
export function gunToplami(kayit) {
  return vaktindeSayisi(kayit) + kazaSayisi(kayit);
}

export function tamGunMu(kayit) {
  return gunToplami(kayit) === 5;
}

/** Geçen gün = max(0, bugün - başlangıç + 1); bugün dahil. */
export function gecenGun(baslangic, bugun) {
  return Math.max(0, gunFarki(baslangic, bugun) + 1);
}

/**
 * Günün serisi: o gün tam (5) ise önceki günün serisi + 1, değilse 0.
 * (Arka arkaya tam günleri geriye doğru sayar.)
 */
export function gunSerisi(kayitlar, gun) {
  let seri = 0;
  let g = gun;
  while (tamGunMu(kayitlar?.[g])) {
    seri++;
    g = gunEkle(g, -1);
  }
  return seri;
}

/** Şu anki seri = max(bugünün serisi, dünün serisi). */
export function suAnkiSeri(kayitlar, bugun) {
  return Math.max(gunSerisi(kayitlar, bugun), gunSerisi(kayitlar, gunEkle(bugun, -1)));
}

/** En uzun seri: bugüne kadarki (bugün dahil) en büyük günlük seri. */
export function enUzunSeri(kayitlar, bugun) {
  const tamlar = Object.keys(kayitlar || {})
    .filter((g) => (!bugun || g <= bugun) && tamGunMu(kayitlar[g]))
    .sort();
  let enUzun = 0;
  let seri = 0;
  let onceki = null;
  for (const g of tamlar) {
    seri = onceki && gunFarki(onceki, g) === 1 ? seri + 1 : 1;
    if (seri > enUzun) enUzun = seri;
    onceki = g;
  }
  return enUzun;
}

/** bas..son (ikisi dahil) günlük toplamların toplamı. */
export function aralikToplami(kayitlar, bas, son) {
  let t = 0;
  for (let g = bas; g <= son; g = gunEkle(g, 1)) t += gunToplami(kayitlar?.[g]);
  return t;
}

/** Bu hafta = pazartesiden bugüne günlük toplamların toplamı. */
export function buHafta(kayitlar, bugun) {
  return aralikToplami(kayitlar, haftaBasi(bugun), bugun);
}

/**
 * bas..son aralığının özeti (ikisi dahil). Excel'deki genel özet için
 * bas = başlangıç tarihi, son = bugün verilir.
 * Başarı oranı = vaktinde / (geçen gün x 5); kaza orana girmez.
 */
export function ozet(kayitlar, bas, son) {
  const gun = gecenGun(bas, son);
  let vaktinde = 0;
  let kaza = 0;
  let tamGun = 0;
  for (let i = 0, g = bas; i < gun; i++, g = gunEkle(g, 1)) {
    const k = kayitlar?.[g];
    if (!k) continue;
    vaktinde += vaktindeSayisi(k);
    kaza += kazaSayisi(k);
    if (tamGunMu(k)) tamGun++;
  }
  return {
    gecenGun: gun,
    vaktinde,
    kaza,
    toplam: vaktinde + kaza,
    tamGun,
    oran: gun > 0 ? vaktinde / (gun * 5) : 0,
  };
}

/**
 * Haftalık tablo: başlangıç tarihinden 7'şer günlük dilimler (hafta günü fark etmez),
 * her dilimde günlük toplamların toplamı (en fazla 35). Son dilim bugünde kesilir.
 */
export function haftalikTablo(kayitlar, baslangic, bugun) {
  const haftalar = [];
  for (let bas = baslangic, no = 1; bas <= bugun; bas = gunEkle(bas, 7), no++) {
    const tamSon = gunEkle(bas, 6);
    const son = tamSon <= bugun ? tamSon : bugun;
    haftalar.push({ no, bas, son, tamSon, toplam: aralikToplami(kayitlar, bas, son) });
  }
  return haftalar;
}

/**
 * Özet ekranının tarih aralığı. tur: "hafta" | "ay" | "aysec" | "tumu".
 * Aralık başlangıç tarihinden öncesine ve bugünden sonrasına taşmaz.
 * Dönen bas > son ise aralık boştur.
 */
export function aralik(tur, bugun, baslangic, secim) {
  let bas = baslangic;
  let son = bugun;
  if (tur === 'hafta') bas = haftaBasi(bugun);
  else if (tur === 'ay') {
    const { yil, ay } = gunAyir(bugun);
    bas = gunYap(yil, ay, 1);
  } else if (tur === 'aysec' && secim) {
    bas = gunYap(secim.yil, secim.ay, 1);
    son = gunYap(secim.yil, secim.ay, ayGunSayisi(secim.yil, secim.ay));
  }
  if (bas < baslangic) bas = baslangic;
  if (son > bugun) son = bugun;
  return { bas, son };
}
