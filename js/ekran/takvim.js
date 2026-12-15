// Takvim: ay görünümü. Kendi günlerim dokununca açılır; üyelerin takvimi salt okunur.
import { t } from '../metin.js';
import { dilDugmesi, h, s, ikon, boncuk, rozet, temizle, doldur } from '../dom.js';
import { VAKITLER, gunAyir, gunYap, ayIzgarasi, gunToplami, kazaSayisi, tamGunMu } from '../hesap.js';
import { tarihYaz } from './bugun.js';

const R = 15;
const CEVRE = 2 * Math.PI * R;
const DILIM = CEVRE / 5;
const BOSLUK = 3.2;

/** Beş dilimli halka: her dilim bir vakit (sabah üstten başlar, saat yönünde). */
function halka(kayit) {
  const svg = s('svg', { class: 'halka', viewBox: '0 0 36 36', 'aria-hidden': 'true', focusable: 'false' });
  if (tamGunMu(kayit) && !kazaSayisi(kayit)) {
    svg.append(s('circle', { class: 'halka-dolu', cx: 18, cy: 18, r: 16.5 }));
    return svg;
  }
  VAKITLER.forEach((v, i) => {
    svg.append(s('circle', {
      class: `halka-dilim ${kayit?.[v] === 'v' ? 'v' : kayit?.[v] === 'k' ? 'k' : ''}`, cx: 18, cy: 18, r: R, fill: 'none',
      'stroke-dasharray': `${(DILIM - BOSLUK).toFixed(2)} ${(CEVRE - DILIM + BOSLUK).toFixed(2)}`,
      transform: `rotate(${-90 + i * 72 + (BOSLUK / 2 / CEVRE) * 360} 18 18)`,
    }));
  });
  return svg;
}

export function takvimEkrani(kok, ctx) {
  const { durum } = ctx;

  function ayDegistir(fark) {
    const tk = durum.takvim;
    let ay = tk.ay + fark;
    let yil = tk.yil;
    if (ay < 1) { ay = 12; yil--; }
    if (ay > 12) { ay = 1; yil++; }
    Object.assign(tk, { yil, ay, gun: null });
    ctx.yenile();
  }

  function guncelle() {
    const tk = durum.takvim;
    const bugun = gunAyir(durum.bugun);
    if (tk.yil > bugun.yil || (tk.yil === bugun.yil && tk.ay > bugun.ay)) Object.assign(tk, { yil: bugun.yil, ay: bugun.ay });
    const uyeler = ctx.uyeler();
    const kisi = uyeler.find((u) => u.id === tk.kisiId) || durum.ben;
    const benMi = kisi.id === durum.ben.id;
    const kayitlar = ctx.kayitlar(kisi.id);
    const buAyMi = tk.yil === bugun.yil && tk.ay === bugun.ay;

    // kişi seçimi
    const kisiler = uyeler.length > 1 && h('div', { class: 'kisi-secim', role: 'group', 'aria-label': t('kiminTakvimi') },
      uyeler.map((u) => h('button', {
        type: 'button', class: 'kisi-hap', 'aria-pressed': String(u.id === kisi.id), 'data-odak': `kisi-${u.id}`,
        onClick: () => {
          Object.assign(tk, { kisiId: u.id === durum.ben.id ? null : u.id, gun: null });
          ctx.yenile();
        },
      }, rozet(u, 'kucuk'), h('span', { text: u.id === durum.ben.id ? t('ben') : u.ad }))));

    // ay ve yıl
    const ilkYil = Math.min(bugun.yil - 2, gunAyir(ctx.baslangic()).yil, tk.yil, ...Object.keys(kayitlar).map((g) => gunAyir(g).yil));
    const aySec = h('select', { class: 'secim', 'aria-label': t('ay'), 'data-odak': 'ay', onChange: (e) => { Object.assign(tk, { ay: Number(e.target.value), gun: null }); ctx.yenile(); } },
      t('aylar').map((ad, i) => h('option', { value: i + 1, selected: i + 1 === tk.ay, disabled: tk.yil === bugun.yil && i + 1 > bugun.ay, text: ad })));
    const yilSec = h('select', { class: 'secim', 'aria-label': t('yil'), 'data-odak': 'yil', onChange: (e) => { Object.assign(tk, { yil: Number(e.target.value), gun: null }); ctx.yenile(); } });
    for (let y = bugun.yil; y >= ilkYil; y--) yilSec.append(h('option', { value: y, selected: y === tk.yil, text: String(y) }));

    const gezinme = h('div', { class: 'ay-gezinme' },
      h('button', { type: 'button', class: 'yuvarlak', 'aria-label': t('oncekiAy'), 'data-odak': 'onceki-ay', onClick: () => ayDegistir(-1) }, ikon('sol', 22)),
      h('div', { class: 'ay-secimler' }, aySec, yilSec),
      h('button', { type: 'button', class: 'yuvarlak', 'aria-label': t('sonrakiAy'), 'data-odak': 'sonraki-ay', disabled: buAyMi, onClick: () => ayDegistir(1) }, ikon('sag', 22)),
    );

    // ızgara
    const izgara = h('div', { class: 'ay-izgara', role: 'grid', 'aria-label': `${t('aylar')[tk.ay - 1]} ${tk.yil}` });
    izgara.append(h('div', { class: 'hafta-basliklari', role: 'row' },
      t('gunlerKisa').map((g, i) => h('span', { class: i === 4 ? 'cuma' : '', role: 'columnheader', 'aria-label': t('gunler')[i], text: g }))));
    let ayToplam = 0;
    let ayTam = 0;
    for (const hafta of ayIzgarasi(tk.yil, tk.ay)) {
      const satir = h('div', { class: 'hafta', role: 'row' });
      hafta.forEach((gun, i) => {
        if (!gun) {
          satir.append(h('span', { class: `gun-hucre bos ${i === 4 ? 'cuma' : ''}`, role: 'gridcell' }));
          return;
        }
        const kayit = kayitlar[gun];
        const gelecek = gun > durum.bugun;
        const n = gunToplami(kayit);
        const kz = kazaSayisi(kayit);
        if (!gelecek) {
          ayToplam += n;
          if (n === 5) ayTam++;
        }
        const tarih = tarihYaz(gun, { yil: false });
        satir.append(h('span', { class: `gun-hucre ${i === 4 ? 'cuma' : ''}`, role: 'gridcell' },
          h('button', {
            type: 'button',
            class: `gun ${gun === durum.bugun ? 'bugun' : ''} ${n === 5 && !kz ? 'tam' : ''} ${tk.gun === gun ? 'secili' : ''}`,
            disabled: gelecek, 'data-odak': `gun-${gun}`, 'data-gun': gun, 'data-toplam': n,
            'aria-label': gelecek ? t('gunGelecek', { tarih }) : kz ? t('gunOkuKaza', { tarih, n, k: kz }) : t('gunOku', { tarih, n }),
            'aria-current': gun === durum.bugun ? 'date' : null,
            onClick: () => {
              tk.gun = gun;
              ctx.yenile();
              kok.querySelector('.gun-ayrinti')?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
            },
          }, !gelecek && halka(kayit), h('span', { class: 'gun-no', text: String(gunAyir(gun).gun) })),
        ));
      });
      izgara.append(satir);
    }

    // seçili gün: kendi günümde işaretlenir, üyede salt okunur
    let ayrinti = null;
    if (tk.gun) {
      const kayit = kayitlar[tk.gun];
      ayrinti = h('section', { class: 'kart gun-ayrinti', 'aria-live': 'polite' },
        h('div', { class: 'kart-baslik' },
          h('h2', { class: 'kart-ad', text: `${benMi ? '' : `${kisi.ad} · `}${tarihYaz(tk.gun, { yil: false })}` }),
          h('button', { type: 'button', class: 'yuvarlak kucuk', 'aria-label': t('kapat'), onClick: () => { tk.gun = null; ctx.yenile(); } }, ikon('kapat', 18)),
        ),
        benMi ? h('ul', { class: 'ayrinti-liste duzenle' }, VAKITLER.map((v) => {
          const d = kayit?.[v];
          const ad = t(`vakit.${v}`);
          const dugme = (tur, icerik, oku) => h('button', {
            type: 'button', class: `ayrinti-dugme ${tur}`, 'aria-pressed': String(d === tur), 'aria-label': oku, 'data-odak': `ay-${tur}-${v}`,
            onClick: () => ctx.isaretle(tk.gun, v, d === tur ? null : tur, { sessiz: true }),
          }, icerik);
          return h('li', null, h('span', { class: 'ayrinti-vakit', text: ad }),
            dugme('v', [ikon('tik', 18), t('vaktinde')], d === 'v' ? t('vakitKaldir', { vakit: ad }) : t('vakitIsaretle', { vakit: ad })),
            dugme('k', [h('span', { class: 'kaza-harf', 'aria-hidden': 'true', text: t('kazaHarf') }), t('kaza')], d === 'k' ? t('kazaKaldir', { vakit: ad }) : t('kazaIsaretle', { vakit: ad })));
        })) : h('ul', { class: 'ayrinti-liste' }, VAKITLER.map((v) => h('li', null,
          boncuk(kayit?.[v], ''), h('span', { class: 'ayrinti-vakit', text: t(`vakit.${v}`) }), h('span', { class: 'ayrinti-durum', text: t(`durum.${kayit?.[v] || 'bos'}`) })))),
        benMi && h('button', { type: 'button', class: 'hap acik gunu-ac', text: t('gunuAc'), onClick: () => ctx.gunSec(tk.gun) }),
      );
    }

    doldur(kok, 
      h('header', { class: 'sayfa-ust' },
        h('h1', { text: t('takvim') }),
        h('div', { class: 'ust-sag' },
          h('button', { type: 'button', class: 'hap acik', disabled: buAyMi, 'data-odak': 'bugune', onClick: () => { Object.assign(tk, { yil: bugun.yil, ay: bugun.ay, gun: null }); ctx.yenile(); } }, t('bugun')),
          dilDugmesi()),
      ),
      kisiler,
      h('section', { class: 'kart takvim-kart' },
        gezinme,
        !benMi && h('p', { class: 'salt-okunur', text: t('saltOkunur', { ad: kisi.ad }) }),
        izgara,
        h('p', { class: 'ay-sonuc', text: t('aySonucu', { ay: t('aylar')[tk.ay - 1], toplam: ayToplam, tam: ayTam }) }),
      ),
      ayrinti,
      h('div', { class: 'aciklama' },
        h('span', null, halka({ sabah: 'v', ogle: 'v', ikindi: 'v' }), t('aciklamaVakit')),
        h('span', null, halka({ sabah: 'k', ogle: 'k', ikindi: 'k', aksam: 'k', yatsi: 'k' }), t('aciklamaKaza')),
        h('span', null, halka({ sabah: 'v', ogle: 'v', ikindi: 'v', aksam: 'v', yatsi: 'v' }), t('aciklamaTam')),
      ),
      h('p', { class: 'ipucu', text: benMi ? t('gunSecIpucu') : t('gunSecIpucuDiger') }),
    );
  }

  return { guncelle };
}
