// Bugün: seçili günün beş vakti, kendi serim, grubun o günkü durumu, günün notu.
// İşaretleme sırasında odak ve animasyon bozulmasın diye bu ekran yerinde güncellenir.
import { t } from '../metin.js';
import { h, ikon, boncuk, rozet, temizle } from '../dom.js';
import { VAKITLER, HAFTA_EN_FAZLA, gunEkle, gunAyir, haftaGunu, gunToplami, suAnkiSeri, enUzunSeri, buHafta } from '../hesap.js';
import { yayCiz } from './yay.js';

export function tarihYaz(gun, { yil = true } = {}) {
  const a = gunAyir(gun);
  return `${a.gun} ${t('aylar')[a.ay - 1]}${yil ? ` ${a.yil}` : ''}, ${t('gunler')[haftaGunu(gun)]}`;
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
  const sayi = h('p', { class: 'gun-sayi' });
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
    const isaret = h('span', { class: 'vakit-isaret', 'aria-hidden': 'true' }, ikon('tik', 26), h('span', { class: 'vakit-k', text: 'K' }));
    const anaDugme = h('button', {
      type: 'button', class: 'vakit-ana', 'data-odak': `ana-${vakit}`,
      onClick: () => ctx.isaretle(durum.seciliGun, vakit, satir.dataset.durum === 'v' ? null : 'v'),
    }, isaret, h('span', { class: 'vakit-yazi' }, h('span', { class: 'vakit-ad', text: ad }), durumMetni), h('span', { class: 'vakit-simge' }, ikon(vakit, 26)));
    const kazaDugme = h('button', {
      type: 'button', class: 'vakit-kaza', 'data-odak': `kaza-${vakit}`,
      onClick: () => ctx.isaretle(durum.seciliGun, vakit, satir.dataset.durum === 'k' ? null : 'k'),
    }, h('span', { class: 'kaza-harf', 'aria-hidden': 'true', text: 'K' }), h('span', { class: 'kaza-yazi', text: t('kaza') }));
    const satir = h('li', { class: 'vakit', 'data-durum': 'bos' }, anaDugme, kazaDugme);
    satir.addEventListener('animationend', () => satir.classList.remove('yeni'));
    return { vakit, ad, satir, anaDugme, kazaDugme, durumMetni };
  });
  const liste = h('ul', { class: 'vakitler', 'aria-label': t('gununVakitleri') }, satirlar.map((x) => x.satir));

  // --- Alt bölümler ---
  const seriKutu = h('section', { class: 'kart seri-kart', 'aria-label': t('serim') });
  const grupKutu = h('section', { class: 'kart grup-kart' });
  const notAlani = h('textarea', { id: 'gun-not', class: 'giris not-alani', rows: 2, maxlength: 280, placeholder: t('notOrnek'), 'data-odak': 'not' });
  const notDurum = h('span', { class: 'not-durum', role: 'status' });
  let bekleyenNot = null; // yazılıp henüz kaydedilmemiş notun günü
  async function notKaydet() {
    if (!bekleyenNot) return;
    clearTimeout(notSayaci);
    const gun = bekleyenNot;
    bekleyenNot = null;
    if ((await ctx.notYaz(gun, notAlani.value)) && gun === durum.seciliGun) notDurum.textContent = t('kaydedildi');
  }
  notAlani.addEventListener('input', () => {
    bekleyenNot = durum.seciliGun;
    notDurum.textContent = '';
    clearTimeout(notSayaci);
    notSayaci = setTimeout(notKaydet, 600);
  });
  notAlani.addEventListener('blur', notKaydet);
  const notKutu = h('section', { class: 'kart not-kart' },
    h('div', { class: 'kart-baslik' }, h('label', { for: 'gun-not', class: 'kart-ad', text: t('not') }), h('span', { class: 'kart-yan', text: t('notAciklama') }), notDurum),
    notAlani,
  );

  kok.append(
    h('div', { class: 'bugun-sol' }, ust, liste),
    h('div', { class: 'bugun-sag' }, seriKutu, grupKutu, notKutu),
  );

  function istatistik(ad, deger, birim) {
    return h('div', { class: 'olcu' }, h('span', { class: 'olcu-deger' }, deger, birim && h('small', { text: ` ${birim}` })), h('span', { class: 'olcu-ad', text: ad }));
  }

  function grupCiz(gun) {
    temizle(grupKutu);
    const g = ctx.grup();
    const uyeler = ctx.uyeler();
    grupKutu.append(h('div', { class: 'kart-baslik' },
      h('h2', { class: 'kart-ad', text: gun === durum.bugun ? t('grupBugun') : t('grupOGun') }),
      g && h('span', { class: 'kart-yan', text: g.ad }),
    ));
    if (!g) {
      grupKutu.append(h('p', { class: 'bos-metin', text: t('grupYok') }), h('a', { class: 'dugme ikincil', href: '#grup', text: t('grubaGit') }));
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
    temizle(onceki).append(ikon('sol', 22), bugunMu ? h('span', { text: t('dun') }) : '');
    onceki.setAttribute('aria-label', bugunMu ? t('dun') : t('oncekiGun'));
    onceki.classList.toggle('yazili', bugunMu);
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
    temizle(seriKutu).append(
      istatistik(t('serim'), String(seri), t('seriGun', { n: '' }).trim()),
      istatistik(t('buHafta'), String(buHafta(benim, durum.bugun)), `/ ${HAFTA_EN_FAZLA}`),
      istatistik(t('enUzunSeri'), String(enUzunSeri(benim, durum.bugun)), t('seriGun', { n: '' }).trim()),
    );

    grupCiz(gun);

    // not (yazarken üzerine yazma)
    if (gunDegisti) notDurum.textContent = '';
    if (gunDegisti || (document.activeElement !== notAlani && !bekleyenNot)) {
      const metin = durum.notlar[gun] || '';
      if (notAlani.value !== metin) notAlani.value = metin;
    }
    cizilenGun = gun;
  }

  return { guncelle };
}
