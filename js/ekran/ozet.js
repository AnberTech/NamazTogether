// Özet: üstte haftalık grafik, altında kişi kartları. Sıralama yok; üyeler katılma sırasıyla, ben başta.
import { buyukHarf, t, tarihKisa, yuzde as yuzdeYaz } from '../metin.js';
import { dilDugmesi, h, rozet, temizle, doldur } from '../dom.js';
import { HAFTA_EN_FAZLA, gunAyir, ozet, aralik, haftalikTablo, suAnkiSeri, enUzunSeri, buHafta } from '../hesap.js';

export function ozetEkrani(kok, ctx) {
  const { durum } = ctx;
  let seciliCubuk = null;

  function guncelle() {
    const oz = durum.ozet;
    const bugun = gunAyir(durum.bugun);
    const baslangic = ctx.baslangic();
    const ilk = gunAyir(baslangic);
    const { bas, son } = aralik(oz.tur, durum.bugun, baslangic, { yil: oz.yil, ay: oz.ay });
    const bos = bas > son;
    const uyeler = ctx.uyeler();

    // aralık seçimi
    const turler = [['hafta', 'aralikHafta'], ['ay', 'aralikAy'], ['aysec', 'aralikAySec'], ['tumu', 'aralikTumu']];
    const secim = h('div', { class: 'dilimler', role: 'group', 'aria-label': t('aralik') },
      turler.map(([tur, ad]) => h('button', {
        type: 'button', class: 'dilim', 'aria-pressed': String(oz.tur === tur), 'data-odak': `tur-${tur}`, text: t(ad),
        onClick: () => { oz.tur = tur; seciliCubuk = null; ctx.yenile(); },
      })));

    let aySecim = null;
    if (oz.tur === 'aysec') {
      const aySec = h('select', { class: 'secim', 'aria-label': t('ay'), 'data-odak': 'oz-ay', onChange: (e) => { oz.ay = Number(e.target.value); ctx.yenile(); } },
        t('aylar').map((ad, i) => h('option', { value: i + 1, selected: i + 1 === oz.ay, text: ad })));
      const yilSec = h('select', { class: 'secim', 'aria-label': t('yil'), 'data-odak': 'oz-yil', onChange: (e) => { oz.yil = Number(e.target.value); ctx.yenile(); } });
      for (let y = bugun.yil; y >= Math.min(ilk.yil, bugun.yil); y--) yilSec.append(h('option', { value: y, selected: y === oz.yil, text: String(y) }));
      aySecim = h('div', { class: 'ay-secimler orta' }, aySec, yilSec);
    }

    const aralikYazi = bos ? t('aralikBos') : `${tarihKisa(bas)} – ${tarihKisa(son)} ${gunAyir(son).yil} · ${t('gunSayisi', { n: ozet({}, bas, son).gecenGun })}`;

    // kişi kartları
    const kartlar = h('div', { class: 'kisi-kartlar' }, uyeler.map((u) => {
      const k = ctx.kayitlar(u.id);
      const o = ozet(k, bas, son);
      const yuzde = Math.round(o.oran * 100);
      const olcu = (ad, deger) => h('div', { class: 'olcu' }, h('dd', { class: 'olcu-deger', dir: 'ltr', text: String(deger) }), h('dt', { class: 'olcu-ad', text: ad }));
      return h('article', { class: 'kart kisi-kart', style: { '--kisi': `var(--kisi-${u.renk ?? 0})` } },
        h('div', { class: 'kisi-ust' }, rozet(u), h('h2', { class: 'kisi-ad' }, u.ad, u.id === durum.ben.id && h('span', { class: 'etiket', text: t('sen') })),
          h('span', { class: 'kisi-yuzde' }, h('strong', { text: yuzdeYaz(yuzde / 100) }))),
        h('div', { class: 'oran', role: 'img', 'aria-label': `${t('basari')}: ${yuzdeYaz(yuzde / 100)}` }, h('span', { class: 'oran-dolu', style: { width: `${yuzde}%` } })),
        h('p', { class: 'oran-ad', text: t('basari') }),
        h('dl', { class: 'olculer' },
          olcu(t('vaktinde'), o.vaktinde), olcu(t('kazaEdilen'), o.kaza), olcu(t('tamGun'), o.tamGun),
          olcu(t('buHafta'), `${buHafta(k, durum.bugun)}/${HAFTA_EN_FAZLA}`), olcu(t('seri'), suAnkiSeri(k, durum.bugun)), olcu(t('enUzunSeri'), enUzunSeri(k, durum.bugun)),
        ),
      );
    }));

    // haftalık grafik: haftalar başlangıç gününden 7'şer gün; seçili aralığa değen haftalar
    const tablolar = uyeler.map((u) => haftalikTablo(ctx.kayitlar(u.id), baslangic, durum.bugun));
    const haftalar = (tablolar[0] || []).filter((hf) => !bos && hf.son >= bas && hf.bas <= son);
    const etiketGoster = uyeler.length <= 5;
    const okuma = h('p', { class: 'grafik-okuma', role: 'status' });
    const haftaAdi = (hf) => `${t('haftaNo', { n: hf.no })} (${tarihKisa(hf.bas)} – ${tarihKisa(hf.tamSon)})`;
    const oku = (u, hf, n) => {
      temizle(okuma).append(rozet(u, 'kucuk'), h('span', { text: `${u.ad} · ${haftaAdi(hf)} · ` }), h('strong', { dir: 'ltr', text: `${n} / ${HAFTA_EN_FAZLA}` }));
    };

    const grafik = h('div', { class: 'grafik-kaydir', tabindex: haftalar.length > 3 ? '0' : null, role: 'group', 'aria-label': t('haftalik') },
      h('div', { class: 'grafik' }, haftalar.map((hf) => {
        const sira = hf.no - 1;
        return h('div', { class: 'grafik-hafta' },
          h('div', { class: 'cubuklar' }, uyeler.map((u, i) => {
            const n = tablolar[i][sira]?.toplam ?? 0;
            const anahtar = `${u.id}-${hf.no}`;
            const dugme = h('button', {
              type: 'button', class: `cubuk ${seciliCubuk === anahtar ? 'secili' : ''}`, 'data-odak': `cubuk-${anahtar}`,
              style: { '--kisi': `var(--kisi-${u.renk ?? 0})`, '--oran': String(n / HAFTA_EN_FAZLA) },
              'aria-label': t('cubukOku', { ad: u.ad, hafta: haftaAdi(hf), n }),
              onClick: () => {
                seciliCubuk = anahtar;
                grafik.querySelector('.cubuk.secili')?.classList.remove('secili');
                dugme.classList.add('secili');
                oku(u, hf, n);
              },
              onMouseenter: () => oku(u, hf, n),
              onFocus: () => oku(u, hf, n),
            },
              h('span', { class: 'cubuk-dolu' }, etiketGoster && h('span', { class: 'cubuk-deger', 'aria-hidden': 'true', text: String(n) })),
              h('span', { class: 'cubuk-harf', 'aria-hidden': 'true', text: buyukHarf([...u.ad.trim()][0] || '?') }),
            );
            return dugme;
          })),
          h('p', { class: 'grafik-etiket' }, h('strong', { text: t('haftaNo', { n: hf.no }) }), h('span', { text: hf.son < hf.tamSon ? t('haftaDevam') : `${tarihKisa(hf.bas)}–${tarihKisa(hf.tamSon)}` })),
        );
      })),
    );

    const gosterge = h('ul', { class: 'gosterge' }, uyeler.map((u) => h('li', { style: { '--kisi': `var(--kisi-${u.renk ?? 0})` } }, h('span', { class: 'gosterge-renk', 'aria-hidden': 'true' }), u.id === durum.ben.id ? `${u.ad} (${t('sen')})` : u.ad)));

    const tablo = h('details', { class: 'tablo-ac' },
      h('summary', { text: t('tabloGor') }),
      h('div', { class: 'tablo-kaydir' }, h('table', { class: 'tablo' },
        h('thead', null, h('tr', null, h('th', { scope: 'col', text: t('hafta') }), uyeler.map((u) => h('th', { scope: 'col', text: u.ad })))),
        h('tbody', null, haftalar.map((hf) => h('tr', null,
          h('th', { scope: 'row', text: `${hf.no}. (${tarihKisa(hf.bas)})` }),
          uyeler.map((u, i) => h('td', { text: String(tablolar[i][hf.no - 1]?.toplam ?? 0) }))))),
      )),
    );

    const acikti = kok.querySelector('.tablo-ac')?.open;
    const eskiGrafik = kok.querySelector('.grafik-kaydir');
    const kaydir = eskiGrafik && eskiGrafik.scrollWidth - eskiGrafik.clientWidth - eskiGrafik.scrollLeft > 4 ? eskiGrafik.scrollLeft : null;
    tablo.open = !!acikti;

    doldur(kok, 
      h('header', { class: 'sayfa-ust' }, h('h1', { text: t('ozet') }), h('div', { class: 'ust-sag' }, ctx.grup() && h('span', { class: 'sayfa-yan', text: ctx.grup().ad }), dilDugmesi())),
      secim, aySecim,
      h('p', { class: 'aralik-yazi', text: aralikYazi }),
      haftalar.length > 0 && h('section', { class: 'kart grafik-kart' },
        h('div', { class: 'kart-baslik' }, h('h2', { class: 'kart-ad', text: t('haftalik') })),
        h('p', { class: 'kart-aciklama', text: t('haftalikAciklama') }),
        uyeler.length > 1 && gosterge,
        h('div', { class: 'grafik-cerceve' },
          h('div', { class: 'grafik-eksen', 'aria-hidden': 'true' }, [35, 28, 21, 14, 7, 0].map((n) => h('span', { text: String(n) }))),
          grafik),
        okuma, tablo,
      ),
      kartlar,
    );
    // en yeni hafta görünsün; kişi geriye kaydırdıysa yerinde kalsın
    grafik.scrollLeft = kaydir ?? grafik.scrollWidth;
  }

  return { guncelle };
}
