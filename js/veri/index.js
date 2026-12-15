// Ekranların veriye eriştiği TEK yer. Arayüzün tanımı: ARAYUZ.md
// Gerçek veri sunucudadır (uzak.js). "Örnek grupla gez" ise yalnız bu tarayıcıda çalışır (yerel.js);
// böylece uydurma kayıtlar sunucuya hiç gitmez.
import uzak from './uzak.js';
import yerel from './yerel.js';

const MOD = 'nt.mod'; // 'ornek': örnek grup · 'yerel': yalnız deneme script'leri
const mod = () => { try { return localStorage.getItem(MOD); } catch { return null; } };

// Örnekteyken gerçek bir davet linki açıldıysa örnek kapanır.
if (mod() === 'ornek' && new URLSearchParams(location.search).has('davet')) {
  await yerel.sifirla();
  localStorage.removeItem(MOD);
}

let secili = mod() ? yerel : uzak;

const ek = {
  /** Uydurma kişilerle dolu örnek grubu bu tarayıcıda açar. */
  async ornekAc(ad) {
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

export const veri = new Proxy({}, {
  get(_, ad) {
    if (ad in ek) return ek[ad];
    const d = secili[ad];
    return typeof d === 'function' ? d.bind(secili) : d;
  },
});
