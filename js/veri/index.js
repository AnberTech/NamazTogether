// Ekranların veriye eriştiği TEK yer. Arayüzün tanımı: ARAYUZ.md
// Gerçek veri sunucudadır (uzak.js). "Örnek grupla gez" ise yalnız bu tarayıcıda çalışır (yerel.js);
// böylece uydurma kayıtlar sunucuya hiç gitmez.
import uzak from './uzak.js';
import yerel from './yerel.js';
import { say } from '../sayac.js';

const MOD = 'nt.mod'; // 'ornek': örnek grup · 'yerel': yalnız deneme script'leri
const mod = () => { try { return localStorage.getItem(MOD); } catch { return null; } };

// Kısa davet linki: ?K7MN4PQR → ?davet=K7MN4PQR
const kisa = location.search.match(/^\?([A-Za-z0-9]{8})(?:=?&|=?$)/);
if (kisa) {
  const adres = new URL(location.href);
  adres.search = new URLSearchParams({ davet: kisa[1].toUpperCase() });
  history.replaceState(null, '', adres);
}

// Örnekteyken gerçek bir davet linki açıldıysa örnek kapanır.
if (mod() === 'ornek' && new URLSearchParams(location.search).has('davet')) {
  await yerel.sifirla();
  localStorage.removeItem(MOD);
}

let secili = mod() ? yerel : uzak;

const ek = {
  /** Uydurma kişilerle dolu örnek grubu bu tarayıcıda açar. */
  async ornekAc(ad) {
    say('ornek-grup');
    localStorage.setItem(MOD, 'ornek');
    secili = yerel;
    const ben = await yerel.oturumAc(ad);
    return { ben, grup: await yerel.ornekGrubaKatil() };
  },
  async ornekKapat() {
    await yerel.sifirla();
    localStorage.removeItem(MOD);
  },
};

// Gerçek veride başarılı olunca sayılanlar; örnek grup sayılmaz.
const SAYILAN = { grupOlustur: 'grup-kur', kodlaKatil: 'gruba-katil' };

export const veri = new Proxy({}, {
  get(_, ad) {
    if (ad in ek) return ek[ad];
    const d = secili[ad];
    if (secili === uzak && SAYILAN[ad]) return async (...a) => { const s = await d.apply(uzak, a); say(SAYILAN[ad]); return s; };
    return typeof d === 'function' ? d.bind(secili) : d;
  },
});
