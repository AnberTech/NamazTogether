// Grup: davet, üyeler, gruplar arası geçiş, grup ayarları, gruptan ayrılma.
import { t } from '../metin.js';
import { davetKodu, kodTuru, metinAlani, kopyala, h, ikon, rozet, doldur } from '../dom.js';
import { gunEkle } from '../hesap.js';
import { istekKartlari } from './istek.js';

export function grupEkrani(kok, ctx) {
  const { durum, veri } = ctx;
  let acikForm = null; // 'yeni' | 'katil'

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
    adres.search = new URLSearchParams({ davet: g.kod, grup: g.ad }).toString(); // ad yalnız karşılamada gösterilir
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

    // --- Davet ---
    if (g) {
      const link = davetLinki(g);
      const kopyaDugme = (ad, metin, odak) => h('button', {
        type: 'button', class: 'dugme ikincil', 'data-odak': odak,
        onClick: async () => ctx.bildir((await kopyala(metin)) ? t('kopyalandi') : t('kopyalanamadi', { kod: g.kod })),
      }, ikon('kopya', 20), ad);
      bolumler.push(h('section', { class: 'kart davet-kart' },
        h('div', { class: 'kart-baslik' }, h('h2', { class: 'kart-ad', text: t('davet') }), h('span', { class: 'kart-yan', text: g.ad })),
        h('p', { class: 'davet-kod', 'aria-label': `${t('davetKodu')}: ${g.kod.split('').join(' ')}` }, g.kod.split('').map((c) => h('span', { 'aria-hidden': 'true', text: c }))),
        h('p', { class: 'kart-aciklama', text: t('davetAciklama') }),
        h('div', { class: 'dugme-sira' },
          navigator.share && h('button', {
            type: 'button', class: 'dugme', 'data-odak': 'paylas',
            onClick: () => navigator.share({ title: t('uygulama'), text: t('paylasMetni', { grup: g.ad }), url: link }).catch(() => {}),
          }, ikon('paylas', 20), t('paylas')),
          kopyaDugme(t('linkKopyala'), link, 'link-kopyala'),
          kopyaDugme(t('koduKopyala'), g.kod, 'kod-kopyala'),
        ),
      ));

      bolumler.push(h('section', { class: 'kart' },
        h('div', { class: 'kart-baslik' }, h('h2', { class: 'kart-ad', text: t('uyeler') }), h('span', { class: 'kart-yan', text: t('uyeSayisi', { n: uyeler.length }) })),
        h('ul', { class: 'uye-liste' }, uyeler.map((u) => h('li', null, rozet(u), h('span', { class: 'uye-ad', text: u.ad }), u.id === durum.ben.id && h('span', { class: 'etiket', text: t('sen') }),
          g.kurucu === durum.ben.id && u.id !== durum.ben.id && h('button', {
            type: 'button', class: 'uye-cikar', text: t('cikar'), 'aria-label': t('cikarOku', { ad: u.ad }), 'data-odak': `cikar-${u.id}`,
            onClick: async () => {
              if (!(await ctx.onayla({ baslik: t('cikarSoru', { ad: u.ad }), aciklama: t('cikarAciklama'), evet: t('evetCikar'), tehlikeli: true }))) return;
              if (await ctx.dene(() => veri.uyeCikar(g.id, u.id))) ctx.bildir(t('cikarildi', { ad: u.ad }));
            },
          })))),
      ));
    }

    // --- Gruplarım ---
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
      h('div', { class: 'kart-baslik' }, h('h2', { class: 'kart-ad', text: t('gruplarim') })),
      durum.gruplar.length === 0 && h('p', { class: 'bos-metin', text: t('grupYok') }),
      durum.gruplar.length > 0 && h('div', { class: 'grup-liste', role: 'radiogroup', 'aria-label': t('seciliGrup') },
        durum.gruplar.map((x) => h('button', {
          type: 'button', class: 'grup-sec', role: 'radio', 'aria-checked': String(x.id === durum.grupId), 'data-odak': `grup-${x.id}`,
          onClick: () => ctx.grupSec(x.id),
        }, h('span', { class: 'radyo', 'aria-hidden': 'true' }, ikon('tik', 14)), h('span', { class: 'grup-sec-ad', text: x.ad }), h('span', { class: 'kart-yan', text: t('uyeSayisi', { n: x.uyeler.length }) })))),
      yeniForm, katilForm,
      !acikForm && h('div', { class: 'dugme-sira' },
        h('button', { type: 'button', class: 'dugme ikincil', 'data-odak': 'yeni-grup', onClick: () => { acikForm = 'yeni'; guncelle(); kok.querySelector('#g-yeni')?.focus(); } }, ikon('arti', 20), t('yeniGrup')),
        h('button', { type: 'button', class: 'dugme ikincil', 'data-odak': 'kodla-katil', text: t('kodlaKatil'), onClick: () => { acikForm = 'katil'; guncelle(); kok.querySelector('#g-kod')?.focus(); } }),
      ),
    ));

    // --- Grup ayarları ---
    if (g) {
      const benimGrubum = !g.kurucu || g.kurucu === durum.ben.id;
      bolumler.push(h('section', { class: 'kart' },
        h('div', { class: 'kart-baslik' }, h('h2', { class: 'kart-ad', text: t('grupAyar') }), h('span', { class: 'kart-yan', text: g.ad })),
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
            if (await ctx.dene(() => veri.gruptanAyril(g.id))) ctx.bildir(t('ayrildin'));
          },
        }),
      ));
    }

    doldur(kok, 
      h('header', { class: 'sayfa-ust' }, h('h1', { text: t('grup') })),
      h('div', { class: 'grup-bolumler' }, bolumler),
    );
  }

  return { guncelle, yazarkenBekle: true };
}
