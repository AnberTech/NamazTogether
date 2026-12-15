// Profil: ad, renk, Google hesabı, görünüm, çıkış ve kayıt silme.
import { t } from '../metin.js';
import { dilDugmesi, googleDugmesi, h, ikon, imza, metinAlani, rozet, doldur } from '../dom.js';

export function profilEkrani(kok, ctx) {
  const { durum, veri } = ctx;
  let mesgul = false;
  async function tekSefer(islem) {
    if (mesgul) return false;
    mesgul = true;
    try { return await ctx.dene(islem); } finally { mesgul = false; }
  }

  async function cikisYap() {
    if (!(await ctx.onayla({ baslik: t('cikisSoru'), aciklama: t('cikisAciklama'), evet: t('cikisYap') }))) return;
    if (await tekSefer(() => veri.cikis())) ctx.bastanAc();
  }

  async function hesapSil() {
    if (!(await ctx.onayla({ baslik: t('hesapSilSoru'), aciklama: t('hesapSilAciklama'), evet: t('evetSil'), tehlikeli: true }))) return;
    if (await tekSefer(() => veri.hesapSil())) ctx.bastanAc();
  }

  function guncelle() {
    const { ben } = durum;

    const kaydet = h('button', { type: 'submit', class: 'dugme', text: t('kaydet'), hidden: true, 'data-odak': 'p-kaydet' });
    const adGiris = h('input', {
      type: 'text', class: 'giris', id: 'p-ad', maxlength: 24, value: ben.ad, autocomplete: 'given-name', 'data-odak': 'p-ad', enterkeyhint: 'done',
      onInput: () => { const ad = adGiris.value.trim(); kaydet.hidden = !ad || ad === durum.ben.ad; },
    });
    const adForm = h('form', {
      class: 'ad-form',
      onSubmit: async (e) => {
        e.preventDefault();
        const yeni = adGiris.value.trim();
        if (!yeni) { adGiris.value = durum.ben.ad; return; }
        if (yeni === durum.ben.ad) { adGiris.blur(); return; }
        if (await tekSefer(() => veri.profilGuncelle({ ad: yeni }))) {
          ctx.bildir(t('adKaydedildi'));
          adGiris.blur();
          ctx.yenile(true);
        }
      },
    }, metinAlani(adGiris, t('adin'), 'kisi'), kaydet);

    doldur(kok,
      h('header', { class: 'sayfa-ust' }, h('h1', { text: t('sekme.profil') }), dilDugmesi()),
      h('div', { class: 'grup-bolumler' },
        h('section', { class: 'kart' },
          h('div', { class: 'profil-ust' }, rozet(ben, 'buyuk'), h('div', null,
            h('h2', { class: 'profil-ad', text: ben.ad }),
            h('p', { class: 'kart-yan', text: durum.gruplar.length ? durum.gruplar.map((g) => g.ad).join(', ') : t('grupsuz') }))),
          adForm,
          h('span', { class: 'alan-ad', id: 'renk-ad', text: t('rengin') }),
          h('div', { class: 'renkler', role: 'radiogroup', 'aria-labelledby': 'renk-ad' }, t('renkler').map((ad, i) => h('button', {
            type: 'button', class: 'renk', role: 'radio', 'aria-checked': String(ben.renk === i), 'aria-label': ad, title: ad, 'data-odak': `renk-${i}`,
            style: { '--kisi': `var(--kisi-${i})` },
            onClick: () => ctx.dene(() => veri.profilGuncelle({ renk: i })),
          }, ikon('tik', 18)))),
        ),

        h('section', { class: 'kart' },
          h('div', { class: 'kart-baslik' }, h('h2', { class: 'kart-ad', id: 'tema-ad', text: t('gorunum') })),
          h('div', { class: 'dilimler', role: 'radiogroup', 'aria-labelledby': 'tema-ad' }, ['sistem', 'acik', 'koyu'].map((tema) => h('button', {
            type: 'button', class: 'dilim', role: 'radio', 'aria-checked': String(ctx.ayar.tema === tema), 'data-odak': `tema-${tema}`, text: t(`tema.${tema}`),
            onClick: () => ctx.temaSec(tema),
          }))),
        ),

        veri.uzak && (veri.googleBagli() || veri.googleAcik()) && h('section', { class: 'kart' },
          h('div', { class: 'kart-baslik' }, h('h2', { class: 'kart-ad', text: t('googleHesap') })),
          h('p', { class: 'kart-aciklama', text: t(veri.googleBagli() ? 'googleBagli' : 'googleBagla') }),
          !veri.googleBagli() && googleDugmesi(t('googleBaglaDugme'), () => tekSefer(() => veri.googleBasla({ bagla: true })), 'google-bagla'),
        ),

        veri.uzak && h('section', { class: 'kart cikis-kart' },
          // Google'ı bağlı olmayan çıkarsa geri dönemez
          veri.googleBagli() && h('button', { type: 'button', class: 'dugme ikincil', text: t('cikisYap'), 'data-odak': 'cikis', onClick: cikisYap }),
          h('button', { type: 'button', class: 'dugme tehlike-ikincil', text: t('hesapSil'), 'data-odak': 'hesap-sil', onClick: hesapSil }),
        ),
      ),
      h('footer', { class: 'alt-yazi' },
        h('p', { class: 'ezan', lang: 'ar', dir: 'rtl', title: t('ezanAnlam'), text: t('ezan') }),
        h('p', { text: `${t('uygulama')} · ${t('altBaslik')}` }),
        h('p', { text: t('cihazNotu') }),
        imza(),
      ),
    );
  }

  return { guncelle, yazarkenBekle: true };
}
