// Katılma istekleri: kurucunun cevabı, "bu tarayıcı benim" onayı ve kendi bekleyen isteklerim.
import { t } from '../metin.js';
import { h, ikon, rozet } from '../dom.js';

const BOS = { istekler: [], onaylar: [], bekleyen: [] };
export const bekleyenler = (veri) => veri.bekleyenler?.() || BOS;
/** Benden cevap bekleyen iş sayısı (sekmedeki sayı). */
export const cevapSayisi = (veri) => bekleyenler(veri).istekler.filter((i) => !i.hedef).length + bekleyenler(veri).onaylar.length;

/** Bugün ekranındaki tek satır; iş yoksa null. */
export function istekSatiri(ctx) {
  const n = cevapSayisi(ctx.veri);
  const { onaylar, bekleyen } = bekleyenler(ctx.veri);
  const metin = onaylar.length ? t('sahipSatir') : n ? t('istekSatir', { n }) : bekleyen.length ? t('bekliyorSatir', { grup: bekleyen[0].ad }) : null;
  return metin && h('a', { class: `istek-satir ${n ? '' : 'sakin'}`, href: '#grup', 'data-odak': 'istek-satir' }, h('span', { text: metin }), ikon('sag', 18));
}

/** Grup ekranının üstündeki kartlar. */
export function istekKartlari(ctx, { tekSefer, yenile }) {
  const { veri, durum } = ctx;
  const { istekler, onaylar, bekleyen } = bekleyenler(veri);
  const dugme = (metin, odak, tur, onClick) => h('button', { type: 'button', class: `dugme ${tur}`, 'data-odak': odak, text: metin, onClick });

  const yanitla = async (i, karar, hedef, sonuc) => {
    if (await tekSefer(() => veri.istekYanitla(i.grup, i.kisi, karar, hedef))) ctx.bildir(sonuc);
  };

  const sahip = onaylar.map((i) => h('section', { class: 'kart istek-kart' },
    h('h2', { class: 'kart-ad', text: t('sahipBaslik') }),
    h('p', { class: 'kart-aciklama', text: t('sahipAciklama', { ad: i.ad, grup: i.grupAd }) }),
    h('div', { class: 'dugme-sira' },
      dugme(t('sahipEvet'), `sahip-evet-${i.kisi}`, '', async () => { if (await tekSefer(() => veri.istekSahibi(i.grup, i.kisi, true))) ctx.bildir(t('baglandi')); }),
      dugme(t('sahipHayir'), `sahip-hayir-${i.kisi}`, 'ikincil', async () => { if (await tekSefer(() => veri.istekSahibi(i.grup, i.kisi, false))) ctx.bildir(t('sahipRed')); })),
  ));

  const kurucu = istekler.map((i) => {
    const uyeler = durum.gruplar.find((g) => g.id === i.grup)?.uyeler || [];
    const adi = (id) => uyeler.find((u) => u.id === id)?.ad;
    const seciliyor = durum.eslenen === `${i.grup}|${i.kisi}`;
    const sec = (acik) => { durum.eslenen = acik ? `${i.grup}|${i.kisi}` : null; yenile(); };
    const bilgi = i.hedef ? t('hedefBekliyor', { ad: adi(i.hedef) }) : i.hedefRed ? t('hedefRed') : i.benzer ? t('benzerVar', { ad: adi(i.benzer) }) : null;
    const ekle = (tur) => dugme(t('istekKabul'), `istek-kabul-${i.kisi}`, tur, () => yanitla(i, 'kabul', null, t('istekEklendi', { ad: i.ad })));
    const zaten = (tur) => dugme(t('istekZaten'), `istek-zaten-${i.kisi}`, tur, () => sec(true));
    return h('section', { class: 'kart istek-kart' },
      h('div', { class: 'istek-ust' }, rozet(i), h('div', null,
        h('h2', { class: 'kart-ad', text: t('istekBaslik', { ad: i.ad }) }), h('p', { class: 'kart-yan', text: i.grupAd }))),
      bilgi && !seciliyor && h('p', { class: 'istek-bilgi', text: bilgi }),
      seciliyor ? [
        h('p', { class: 'kart-aciklama', text: t('hangisi') }),
        h('div', { class: 'istek-uyeler' }, [...uyeler].sort((a, b) => (b.id === i.benzer) - (a.id === i.benzer)).map((u) => h('button', {
          type: 'button', class: 'grup-sec', 'data-odak': `esle-${u.id}`,
          onClick: async () => {
            const benim = u.id === durum.ben.id;
            if (benim && !(await ctx.onayla({ baslik: t('benimSoru'), aciklama: t('benimAciklama'), evet: t('sahipEvet') }))) return;
            durum.eslenen = null;
            await yanitla(i, 'esle', u.id, benim ? t('baglandi') : t('hedefBekliyor', { ad: u.ad }));
            yenile();
          },
        }, rozet(u), h('span', { class: 'grup-sec-ad', text: u.ad }), u.id === durum.ben.id && h('span', { class: 'etiket', text: t('sen') })))),
        dugme(t('vazgec'), `esle-vazgec-${i.kisi}`, 'ikincil', () => sec(false)),
      ] : h('div', { class: 'dugme-sira' },
        i.hedef ? ekle('ikincil') : i.benzer ? [zaten(''), ekle('ikincil')] : [ekle(''), zaten('ikincil')],
        dugme(t('istekRed'), `istek-red-${i.kisi}`, 'tehlike-ikincil', async () => {
          if (await ctx.onayla({ baslik: t('istekRedSoru', { ad: i.ad }), evet: t('istekRed'), tehlikeli: true })) await yanitla(i, 'red', null, t('istekRedOldu'));
        })));
  });

  const benim = bekleyen.map((g) => h('section', { class: 'kart istek-kart sakin' },
    h('h2', { class: 'kart-ad', text: t('bekliyorBaslik') }),
    h('p', { class: 'kart-aciklama', text: t('bekliyorAciklama', { grup: g.ad }) }),
    dugme(t('istekGeri'), `istek-geri-${g.id}`, 'ikincil', () => tekSefer(() => veri.istekGeri(g.id))),
  ));
  return [sahip, kurucu, benim];
}
