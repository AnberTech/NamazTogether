// Grup: her grup bir kart. Açık olanın içinde davet, üyeler ve ayarlar durur; başlığa dokununca öbür grup açılır.
import { t } from '../metin.js';
import { davetKodu, kodTuru, metinAlani, kopyala, h, ikon, rozet, doldur } from '../dom.js';
import { gunEkle } from '../hesap.js';
import { istekKartlari } from './istek.js';

export function grupEkrani(kok, ctx) {
  const { durum, veri } = ctx;
  let acikForm = null; // 'yeni' | 'katil'
  let ayarAcik = false;

  // Aynı düğmeye art arda basılınca işlem bir kez gider.
  let mesgul = false;
  async function tekSefer(islem) {
    if (mesgul) return false;
    mesgul = true;
    try { return await ctx.dene(islem); } finally { mesgul = false; }
  }

  function davetLinki(g) {
    const adres = new URL(location.href);
    adres.hash = '';
    adres.search = g.kod; // kısa link: ?K7MN4PQR (veri/index.js açar)
    return adres.toString();
  }

  function guncelle() {
    const g = ctx.grup();
    const uyeler = ctx.uyeler();
    const bolumler = [istekKartlari(ctx, { tekSefer, yenile: guncelle })];

    if (g?.ornek) {
      bolumler.push(h('section', { class: 'kart ornek-kart' },
        h('p', { text: t('ornekBilgi') }),
        h('button', {
          type: 'button', class: 'dugme ikincil', text: t('ornekKapat'), 'data-odak': 'ornek-kapat',
          onClick: async () => {
            if (await ctx.onayla({ baslik: t('ornekKapatSoru'), aciklama: t('ornekKapatAciklama'), evet: t('evetKapat'), tehlikeli: true })) ctx.cikis();
          },
        }),
      ));
    }

    // --- Açık grubun içi ---
    const grupIci = () => {
      const link = davetLinki(g);
      const kopyala1 = async (metin) => ctx.bildir((await kopyala(metin)) ? t('kopyalandi') : t('kopyalanamadi', { kod: g.kod }));
      const benimGrubum = !g.kurucu || g.kurucu === durum.ben.id;
      return h('div', { class: 'grup-ici' },
        h('div', { class: 'davet-kart' },
          h('button', { type: 'button', class: 'davet-kod', 'data-odak': 'kod-kopyala', title: t('koduKopyala'), 'aria-label': `${t('davetKodu')}: ${g.kod.split('').join(' ')}. ${t('koduKopyala')}`, onClick: () => kopyala1(g.kod) },
            g.kod.split('').map((c) => h('span', { 'aria-hidden': 'true', text: c })), ikon('kopya', 20)),
          h('div', { class: 'dugme-sira' },
            navigator.share && h('button', {
              type: 'button', class: 'dugme', 'data-odak': 'paylas',
              onClick: () => navigator.share({ title: t('uygulama'), text: t('paylasMetni', { grup: g.ad }), url: link }).catch(() => {}),
            }, ikon('paylas', 20), t('paylas')),
            h('button', { type: 'button', class: `dugme ${navigator.share ? 'ikincil' : ''}`, 'data-odak': 'link-kopyala', onClick: () => kopyala1(link) }, ikon('kopya', 20), t('linkKopyala'))),
          h('p', { class: 'kart-aciklama', text: t(veri.googleAcik?.() ? 'davetAciklamaGoogle' : 'davetAciklama') })),

        h('h3', { class: 'grup-alt', text: t('uyeler') }),
        h('ul', { class: 'uye-liste' }, uyeler.map((u) => h('li', null, rozet(u), h('span', { class: 'uye-ad', text: u.ad }), u.id === durum.ben.id && h('span', { class: 'etiket', text: t('sen') }),
          g.kurucu === durum.ben.id && u.id !== durum.ben.id && h('button', {
            type: 'button', class: 'uye-cikar', text: t('cikar'), 'aria-label': t('cikarOku', { ad: u.ad }), 'data-odak': `cikar-${u.id}`,
            onClick: async () => {
              if (!(await ctx.onayla({ baslik: t('cikarSoru', { ad: u.ad }), aciklama: t('cikarAciklama'), evet: t('evetCikar'), tehlikeli: true }))) return;
              if (await ctx.dene(() => veri.uyeCikar(g.id, u.id))) ctx.bildir(t('cikarildi', { ad: u.ad }));
            },
          })))),

        h('details', { class: 'grup-ayar', open: ayarAcik, onToggle: (e) => { if (e.target.isConnected) ayarAcik = e.target.open; } },
          h('summary', { 'data-odak': 'grup-ayar' }, t('grupAyar'), ikon('sag', 18)),
          h('div', { class: 'alan' }, h('label', { for: 'g-bas', text: t('baslangic') }),
            h('input', {
              type: 'date', class: 'giris', id: 'g-bas', value: g.baslangic, min: gunEkle(durum.bugun, -1095), max: durum.bugun, disabled: !benimGrubum, 'data-odak': 'g-bas',
              onChange: async (e) => {
                if (!e.target.value || e.target.value > durum.bugun) { e.target.value = g.baslangic; return; }
                if (!(await ctx.dene(() => veri.grupGuncelle(g.id, { baslangic: e.target.value })))) e.target.value = g.baslangic;
              },
            }),
            h('p', { class: 'kart-aciklama', text: `${t('baslangicAciklama')}${benimGrubum ? '' : ` ${t('baslangicKurucu')}`}` })),
          h('button', {
            type: 'button', class: 'dugme tehlike-ikincil', text: t('ayril'), 'data-odak': 'ayril',
            onClick: async () => {
              if (!(await ctx.onayla({ baslik: t('ayrilSoru', { grup: g.ad }), aciklama: t('ayrilAciklama'), evet: t('evetAyril'), tehlikeli: true }))) return;
              if (await ctx.dene(() => veri.gruptanAyril(g.id))) { ayarAcik = false; ctx.bildir(t('ayrildin')); }
            },
          })),
      );
    };

    for (const x of durum.gruplar) {
      const acik = x.id === g?.id;
      bolumler.push(h('section', { class: 'kart grup-kutu' },
        h('h2', null, h('button', {
          type: 'button', class: 'grup-sec', 'aria-expanded': String(acik), 'data-odak': `grup-${x.id}`,
          onClick: () => { if (!acik) { ayarAcik = false; ctx.grupSec(x.id); } },
        }, h('span', { class: 'radyo', 'aria-hidden': 'true' }, ikon('tik', 14)), h('span', { class: 'grup-sec-ad', text: x.ad }), h('span', { class: 'kart-yan', text: t('uyeSayisi', { n: x.uyeler.length }) }))),
        acik && grupIci(),
      ));
    }

    // --- Başka bir grup: yeni kur ya da kodla katıl ---
    const formKapat = () => { acikForm = null; guncelle(); };
    const yeniForm = acikForm === 'yeni' && (() => {
      const giris = h('input', { type: 'text', class: 'giris', id: 'g-yeni', maxlength: 32, 'data-odak': 'g-yeni' });
      return h('form', {
        class: 'satir-form',
        onSubmit: async (e) => {
          e.preventDefault();
          if (!giris.value.trim()) return giris.focus();
          const yeni = await tekSefer(() => veri.grupOlustur(giris.value));
          if (yeni) { acikForm = null; ctx.grupSec(yeni.id); }
        },
      }, metinAlani(giris, t('grupAdi'), 'grup'),
        h('div', { class: 'dugme-sira' }, h('button', { type: 'submit', class: 'dugme', text: t('olustur') }), h('button', { type: 'button', class: 'dugme ikincil', text: t('vazgec'), onClick: formKapat })));
    })();
    const katilForm = acikForm === 'katil' && (() => {
      const giris = davetKodu(h('input', { type: 'text', class: 'giris kod-giris', id: 'g-kod', maxlength: 400, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', 'data-odak': 'g-kod' }));
      return h('form', {
        class: 'satir-form',
        onSubmit: async (e) => {
          e.preventDefault();
          if (!giris.value.trim()) return giris.focus();
          if (kodTuru(giris.value) === 'kisisel') return ctx.bildir(t('kisiselKodBurada'), { tur: 'hata' });
          const katilinan = await tekSefer(() => veri.kodlaKatil(giris.value));
          if (!katilinan) return;
          acikForm = null;
          if (katilinan.bekliyor) { guncelle(); ctx.bildir(t('istekGitti')); } else ctx.grupSec(katilinan.id);
        },
      }, metinAlani(giris, t('davetKoduAlan'), 'davet'),
        h('p', { class: 'kart-aciklama', text: t('katilinca') }),
        h('div', { class: 'dugme-sira' }, h('button', { type: 'submit', class: 'dugme', text: t('katil') }), h('button', { type: 'button', class: 'dugme ikincil', text: t('vazgec'), onClick: formKapat })));
    })();

    bolumler.push(h('section', { class: 'kart' },
      h('div', { class: 'kart-baslik' }, h('h2', { class: 'kart-ad', text: t(durum.gruplar.length ? 'baskaGrup' : 'grup') })),
      durum.gruplar.length === 0 && h('p', { class: 'bos-metin', text: t('grupYok') }),
      yeniForm, katilForm,
      !acikForm && h('div', { class: 'dugme-sira' },
        h('button', { type: 'button', class: 'dugme ikincil', 'data-odak': 'yeni-grup', onClick: () => { acikForm = 'yeni'; guncelle(); kok.querySelector('#g-yeni')?.focus(); } }, ikon('arti', 20), t('yeniGrup')),
        h('button', { type: 'button', class: 'dugme ikincil', 'data-odak': 'kodla-katil', text: t('kodlaKatil'), onClick: () => { acikForm = 'katil'; guncelle(); kok.querySelector('#g-kod')?.focus(); } }),
      ),
    ));

    doldur(kok, 
      h('header', { class: 'sayfa-ust' }, h('h1', { text: t('grup') })),
      h('div', { class: 'grup-bolumler' }, bolumler),
    );
  }

  return { guncelle, yazarkenBekle: true };
}
