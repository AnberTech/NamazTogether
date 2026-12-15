// Bugün: seçili günün beş vakti, kendi serim, grubun o günkü durumu, günün notu.
// İşaretleme sırasında odak ve animasyon bozulmasın diye bu ekran yerinde güncellenir.
import { SAGDAN, t, tarihUzun } from '../metin.js';
import { googleDugmesi, h, ikon, boncuk, rozet, temizle } from '../dom.js';
import { VAKITLER, HAFTA_EN_FAZLA, gunEkle, haftaGunu, gunToplami, suAnkiSeri, enUzunSeri, buHafta } from '../hesap.js';
import { yayCiz } from './yay.js';
import { bekleyenler, istekSatiri } from './istek.js';

export function tarihYaz(gun, { yil = true } = {}) {
  return tarihUzun(gun, yil);
}

export function bugunEkrani(kok, ctx) {
  const { durum } = ctx;
  let cizilenGun = null;
  let notSayaci = null;

  // --- Üst bölüm: gün gezinme + yay + sayı ---
  const onceki = h('button', { type: 'button', class: 'gun-dugme', 'data-odak': 'onceki', onClick: () => ctx.gunSec(gunEkle(durum.seciliGun, -1)) });
  const sonraki = h('button', { type: 'button', class: 'gun-dugme', 'data-odak': 'sonraki', 'aria-label': t('sonrakiGun'), onClick: () => ctx.gunSec(gunEkle(durum.seciliGun, 1)) }, ikon('sag', 22));
  const baslik = h('h1', { class: 'gun-baslik' });
  const altTarih = h('p', { class: 'gun-tarih' });
  const yay = yayCiz();
  const sayi = h('p', { class: 'gun-sayi', dir: 'ltr' });
  const altSatir = h('div', { class: 'gun-alt' });
  const ust = h('header', { class: 'gun-ust' },
    h('div', { class: 'gun-gezinme' }, onceki, h('div', { class: 'gun-orta', 'aria-live': 'polite' }, baslik, altTarih), sonraki),
    h('div', { class: 'gun-yay' }, yay.svg, sayi),
    altSatir,
  );

  // --- Beş vakit ---
  const satirlar = VAKITLER.map((vakit) => {
    const ad = t(`vakit.${vakit}`);
    const durumMetni = h('span', { class: 'vakit-durum' });
    const isaret = h('span', { class: 'vakit-isaret', 'aria-hidden': 'true' }, ikon('tik', 26), h('span', { class: 'vakit-k', text: t('kazaHarf') }));
    const anaDugme = h('button', {
      type: 'button', class: 'vakit-ana', 'data-odak': `ana-${vakit}`,
      onClick: () => ctx.isaretle(durum.seciliGun, vakit, satir.dataset.durum === 'v' ? null : 'v'),
    }, isaret, h('span', { class: 'vakit-yazi' }, h('span', { class: 'vakit-ad', text: ad }), durumMetni), h('span', { class: 'vakit-simge' }, ikon(vakit, 26)));
    const kazaDugme = h('button', {
      type: 'button', class: 'vakit-kaza', 'data-odak': `kaza-${vakit}`,
      onClick: () => ctx.isaretle(durum.seciliGun, vakit, satir.dataset.durum === 'k' ? null : 'k'),
    }, h('span', { class: 'kaza-harf', 'aria-hidden': 'true', text: t('kazaHarf') }), h('span', { class: 'kaza-yazi', text: t('kaza') }));
    const satir = h('li', { class: 'vakit', 'data-durum': 'bos' }, anaDugme, kazaDugme);
    satir.addEventListener('animationend', () => satir.classList.remove('yeni'));
    return { vakit, ad, satir, anaDugme, kazaDugme, durumMetni };
  });
  const liste = h('ul', { class: 'vakitler', 'aria-label': t('gununVakitleri') }, satirlar.map((x) => x.satir));

  // --- Alt bölümler ---
  const seriKutu = h('section', { class: 'kart seri-kart', 'aria-label': t('serim') });
  const grupKutu = h('section', { class: 'kart grup-kart' });
  const kodKutu = h('section', { class: 'kart kod-kart', hidden: true },
    h('p', { text: t('kodHatirlat') }),
    h('div', { class: 'dugme-sira' },
      h('a', { class: 'dugme', href: '#profil', text: t('kodAl') }),
      h('button', { type: 'button', class: 'dugme ikincil', text: t('kodSonra'), onClick: () => ctx.hatirlatmaKapat() })),
  );
  const googleKutu = h('section', { class: 'kart google-kart', hidden: true },
    h('p', { text: t('googleHatirlat') }),
    h('div', { class: 'dugme-sira' },
      googleDugmesi(t('googleBaglaDugme'), () => ctx.dene(() => ctx.veri.googleBasla({ bagla: true })), 'google-bagla'),
      h('button', { type: 'button', class: 'dugme ikincil', text: t('kodSonra'), onClick: () => ctx.googleSonra() })),
  );
  const notAlani = h('textarea', { id: 'gun-not', class: 'giris not-alani', rows: 2, maxlength: 280, placeholder: t('notOrnek'), 'data-odak': 'not' });
  const notDurum = h('span', { class: 'not-durum', role: 'status' });
  let bekleyenNot = null; // yazılıp henüz kaydedilmemiş not: { gun, metin }
  async function notKaydet() {
    if (!bekleyenNot) return;
    clearTimeout(notSayaci);
    const { gun, metin } = bekleyenNot;
    bekleyenNot = null;
    if ((await ctx.notYaz(gun, metin)) && gun === durum.seciliGun && !bekleyenNot) notDurum.textContent = t('kaydedildi');
  }
  notAlani.addEventListener('input', () => {
    bekleyenNot = { gun: cizilenGun, metin: notAlani.value };
    notDurum.textContent = '';
    clearTimeout(notSayaci);
    notSayaci = setTimeout(notKaydet, 600);
  });
  notAlani.addEventListener('blur', notKaydet);
  document.addEventListener('visibilitychange', function arkaPlan() {
    if (!notAlani.isConnected) document.removeEventListener('visibilitychange', arkaPlan);
    if (document.hidden) notKaydet();
  });
  const notKutu = h('section', { class: 'kart not-kart' },
    h('div', { class: 'kart-baslik' }, h('label', { for: 'gun-not', class: 'kart-ad', text: t('not') }), h('span', { class: 'kart-yan', text: t('notAciklama') }), notDurum),
    notAlani,
  );

  const istekKutu = h('div', { class: 'istek-kutu' });
  kok.append(
    h('div', { class: 'bugun-sol' }, ust, istekKutu, liste),
    h('div', { class: 'bugun-sag' }, googleKutu, seriKutu, grupKutu, notKutu, kodKutu),
  );

  // Yana kaydırınca gün değişir (sağa: önceki gün). Ekran kenarı tarayıcının geri hareketine bırakılır.
  let dokunma = null;
  const sol = kok.querySelector('.bugun-sol');
  sol.addEventListener('touchstart', (e) => {
    const d = e.touches[0];
    dokunma = e.touches.length === 1 && d.clientX > 28 && d.clientX < innerWidth - 28 ? { x: d.clientX, y: d.clientY, an: Date.now() } : null;
  }, { passive: true });
  sol.addEventListener('touchend', (e) => {
    if (!dokunma) return;
    const dx = e.changedTouches[0].clientX - dokunma.x;
    const dy = Math.abs(e.changedTouches[0].clientY - dokunma.y);
    if (Math.abs(dx) > 70 && dy < 40 && Date.now() - dokunma.an < 600) ctx.gunSec(gunEkle(durum.seciliGun, (dx > 0) !== SAGDAN ? -1 : 1));
    dokunma = null;
  }, { passive: true });

  function istatistik(ad, deger, birim) {
    return h('div', { class: 'olcu' }, h('span', { class: 'olcu-deger', dir: birim?.startsWith('/') ? 'ltr' : null }, deger, birim && h('small', { text: ` ${birim}` })), h('span', { class: 'olcu-ad', text: ad }));
  }

  function grupCiz(gun) {
    temizle(grupKutu);
    const g = ctx.grup();
    const uyeler = ctx.uyeler();
    grupKutu.append(h('div', { class: 'kart-baslik' },
      h('h2', { class: 'kart-ad', text: gun === durum.bugun ? t('grupBugun') : t('grupOGun') }),
      g && (durum.gruplar.length > 1
        ? h('select', { class: 'secim grup-degis', 'aria-label': t('seciliGrup'), 'data-odak': 'grup-degis', onChange: (e) => ctx.grupSec(e.target.value) },
          durum.gruplar.map((x) => h('option', { value: x.id, selected: x.id === g.id, text: x.ad })))
        : h('span', { class: 'kart-yan', text: g.ad })),
    ));
    if (!g) {
      grupKutu.append(h('p', { class: 'bos-metin', text: bekleyenler(ctx.veri).bekleyen.length ? t('bekliyorAciklama', { grup: bekleyenler(ctx.veri).bekleyen[0].ad }) : t('grupYok') }), h('a', { class: 'dugme ikincil', href: '#grup', text: t('grubaGit') }));
      return;
    }
    const tablo = h('div', { class: 'grup-tablo', role: 'table', 'aria-label': t('grupBugun') });
    tablo.append(h('div', { class: 'grup-satir grup-baslik', 'aria-hidden': 'true' }, h('span'),
      VAKITLER.map((v) => h('span', { class: 'grup-harf', title: t(`vakit.${v}`), text: t(`vakitKisa.${v}`) }))));
    let toplam = 0;
    for (const u of uyeler) {
      const kayit = ctx.kayitlar(u.id)[gun];
      toplam += gunToplami(kayit);
      tablo.append(h('div', { class: 'grup-satir', role: 'row' },
        h('span', { class: 'grup-kisi', role: 'cell' }, rozet(u), h('span', { class: 'grup-ad', text: u.ad }), u.id === durum.ben.id && h('span', { class: 'etiket', text: t('sen') })),
        VAKITLER.map((v) => h('span', { class: 'grup-hucre', role: 'cell' }, boncuk(kayit?.[v], `${t(`vakit.${v}`)}: ${t(`durumKisa.${kayit?.[v] || 'bos'}`)}`))),
      ));
    }
    grupKutu.append(tablo);
    if (uyeler.length === 1) {
      grupKutu.append(h('p', { class: 'bos-metin', text: t('yalnizsin') }), h('a', { class: 'dugme ikincil', href: '#grup', text: t('davetEt') }));
    } else {
      grupKutu.append(h('p', { class: 'grup-toplam', text: toplam ? t('birlikte', { n: toplam }) : t('birlikteBos') }));
    }
  }

  function guncelle() {
    const gun = durum.seciliGun;
    const bugunMu = gun === durum.bugun;
    const gunDegisti = gun !== cizilenGun;
    const benim = ctx.kayitlar(durum.ben.id);
    const kayit = benim[gun];
    const toplam = gunToplami(kayit);

    // başlık
    baslik.textContent = bugunMu ? t('bugun') : gun === gunEkle(durum.bugun, -1) ? t('dun') : t('gunler')[haftaGunu(gun)];
    altTarih.textContent = tarihYaz(gun);
    const yazili = bugunMu && t('dun').length <= 5; // uzunsa tarihin üstüne biner, yalnız ok kalır
    temizle(onceki).append(ikon('sol', 22), yazili ? h('span', { text: t('dun') }) : '');
    onceki.setAttribute('aria-label', bugunMu ? t('dun') : t('oncekiGun'));
    onceki.classList.toggle('yazili', yazili);
    sonraki.disabled = bugunMu;
    sonraki.classList.toggle('gizli', bugunMu);

    // yay ve sayı
    yay.ayarla(kayit);
    temizle(sayi).append(
      h('span', { class: 'gun-sayi-n', 'aria-hidden': 'true', text: String(toplam) }),
      h('span', { class: 'gun-sayi-5', 'aria-hidden': 'true', text: ' / 5' }),
      h('span', { class: 'gizli-metin', text: t('vakitSayisiOku', { n: toplam }) }),
    );
    ust.classList.toggle('tam', toplam === 5);
    if (durum.kutlama === gun) {
      ust.classList.remove('kutla');
      void ust.offsetWidth;
      ust.classList.add('kutla');
    } else if (gunDegisti) ust.classList.remove('kutla');

    const seri = suAnkiSeri(benim, durum.bugun);
    temizle(altSatir);
    if (!bugunMu) {
      altSatir.append(h('button', { type: 'button', class: 'hap', 'data-odak': 'bugune', onClick: () => ctx.gunSec(durum.bugun) }, t('bugunDon'), ikon('sag', 16)));
    } else if (seri > 0) {
      altSatir.append(h('p', { class: 'gun-seri' }, h('span', { class: 'seri-nokta', 'aria-hidden': 'true' }), t('seriVar', { n: seri })));
    } else {
      altSatir.append(h('p', { class: 'ezan kucuk', lang: 'ar', dir: 'rtl', title: t('ezanAnlam'), text: t('ezan') }));
    }

    // satırlar
    for (const x of satirlar) {
      const d = kayit?.[x.vakit] || 'bos';
      const eski = x.satir.dataset.durum;
      if (eski !== d) {
        x.satir.dataset.durum = d;
        x.satir.classList.toggle('yeni', !gunDegisti && d !== 'bos');
      } else if (gunDegisti) x.satir.classList.remove('yeni');
      x.durumMetni.textContent = t(`durum.${d}`);
      x.anaDugme.setAttribute('aria-pressed', String(d === 'v'));
      x.anaDugme.setAttribute('aria-label', `${d === 'v' ? t('vakitKaldir', { vakit: x.ad }) : t('vakitIsaretle', { vakit: x.ad })}. ${t(`durum.${d}`)}`);
      x.kazaDugme.setAttribute('aria-pressed', String(d === 'k'));
      x.kazaDugme.setAttribute('aria-label', d === 'k' ? t('kazaKaldir', { vakit: x.ad }) : t('kazaIsaretle', { vakit: x.ad }));
    }

    // serim
    const enUzun = enUzunSeri(benim, durum.bugun);
    temizle(seriKutu).append(
      istatistik(t('serim'), String(seri), t('gunBirim', { n: seri })),
      istatistik(t('buHafta'), String(buHafta(benim, durum.bugun)), `/ ${HAFTA_EN_FAZLA}`),
      istatistik(t('enUzunSeri'), String(enUzun), t('gunBirim', { n: enUzun })),
    );

    const satir = istekSatiri(ctx);
    temizle(istekKutu).append(satir || '');
    istekKutu.hidden = !satir;

    grupCiz(gun);
    // Kişisel kod önerisi: gerçek kayıtta, en az iki günlük kaydı olup kod almamış kişiye
    googleKutu.hidden = !(ctx.veri.uzak && ctx.veri.googleAcik() && !ctx.veri.googleBagli() && ctx.ayar.googleHatirlat);
    kodKutu.hidden = !(ctx.veri.uzak && !ctx.veri.googleBagli() && !ctx.veri.googleAcik() && ctx.ayar.kodHatirlat && !ctx.veri.kurtarmaVar() && Object.keys(benim).length > 1);

    // not (yazarken üzerine yazma; gün değişirse bekleyen not kendi gününe kaydedilir)
    if (gunDegisti && bekleyenNot) notKaydet();
    if (gunDegisti) notDurum.textContent = '';
    if (gunDegisti || (document.activeElement !== notAlani && !bekleyenNot)) {
      const metin = durum.notlar[gun] || '';
      if (notAlani.value !== metin) notAlani.value = metin;
    }
    cizilenGun = gun;
  }

  return { guncelle };
}
