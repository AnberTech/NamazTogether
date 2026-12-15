// Profil: ad, renk, kurtarma kodu, görünüm, çıkış ve kayıt silme.
import { t } from '../metin.js';
import { dilSecimi, googleDugmesi, h, ikon, imza, kopyala, metinAlani, rozet, doldur } from '../dom.js';

export function profilEkrani(kok, ctx) {
  const { durum, veri } = ctx;
  let kurtarmaKodu = null; // yalnız bu ekran açıkken gösterilir
  let mesgul = false;
  async function tekSefer(islem) {
    if (mesgul) return false;
    mesgul = true;
    try { return await ctx.dene(islem); } finally { mesgul = false; }
  }

  async function kodAl() {
    const kod = await tekSefer(() => veri.kurtarmaKodu());
    if (!kod) return;
    kurtarmaKodu = kod;
    guncelle();
    kok.querySelector('.kurtarma-kod')?.scrollIntoView({ block: 'center' });
  }

  async function cikisYap() {
    const google = veri.googleBagli();
    if (!google && !veri.kurtarmaVar()) {
      if (await ctx.onayla({ baslik: t('cikisKodSoru'), aciklama: t('cikisKodAciklama'), evet: t('koduAl') })) await kodAl();
      return;
    }
    if (!(await ctx.onayla({ baslik: t('cikisSoru'), aciklama: t(google ? 'cikisGoogle' : 'cikisAciklama'), evet: t('cikisYap') }))) return;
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

    const varMi = veri.uzak && veri.kurtarmaVar();
    doldur(kok,
      h('header', { class: 'sayfa-ust' }, h('h1', { text: t('sekme.profil') })),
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

        h('section', { class: 'kart' },
          h('div', { class: 'kart-baslik' }, h('h2', { class: 'kart-ad', text: t('dil') })),
          dilSecimi(),
        ),

        veri.uzak && (veri.googleBagli() || veri.googleAcik()) && h('section', { class: 'kart' },
          h('div', { class: 'kart-baslik' }, h('h2', { class: 'kart-ad', text: t('googleHesap') })),
          h('p', { class: 'kart-aciklama', text: t(veri.googleBagli() ? 'googleBagli' : 'googleBagla') }),
          !veri.googleBagli() && googleDugmesi(t('googleBaglaDugme'), () => tekSefer(() => veri.googleBasla({ bagla: true })), 'google-bagla'),
        ),

        // Google'ı bağlı olana kişisel kod gerekmez
        veri.uzak && !veri.googleBagli() && h('section', { class: 'kart' },
          h('div', { class: 'kart-baslik' }, h('h2', { class: 'kart-ad', text: t('telefon') })),
          h('p', { class: 'kart-aciklama', text: t('telefonAciklama') }),
          kurtarmaKodu ? [
            h('p', { class: 'kurtarma-kod', text: kurtarmaKodu }),
            h('p', { class: 'kart-aciklama', role: 'status', text: t('kodSakla') }),
            h('div', { class: 'dugme-sira' }, h('button', {
              type: 'button', class: 'dugme', 'data-odak': 'kurtarma-kopyala',
              onClick: async () => ctx.bildir((await kopyala(kurtarmaKodu)) ? t('kopyalandi') : t('kopyalanamadi', { kod: kurtarmaKodu })),
            }, ikon('kopya', 20), t('koduKopyala'))),
          ] : [
            varMi && h('p', { class: 'kart-aciklama', text: t('telefonVar') }),
            h('button', {
              type: 'button', class: 'dugme ikincil', text: varMi ? t('kodYenile') : t('kodAl'), 'data-odak': 'kurtarma-al',
              onClick: async () => {
                if (varMi && !(await ctx.onayla({ baslik: t('kodYenileSoru'), aciklama: t('telefonVar'), evet: t('kodYenile') }))) return;
                await kodAl();
              },
            }),
          ],
        ),

        veri.uzak && h('section', { class: 'kart cikis-kart' },
          h('button', { type: 'button', class: 'dugme ikincil', text: t('cikisYap'), 'data-odak': 'cikis', onClick: cikisYap }),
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
