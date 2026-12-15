// Grup: davet, üyeler, gruplar arası geçiş, profil, görünüm, gruptan ayrılma.
import { t } from '../metin.js';
import { davetKodu, metinAlani, imza, h, ikon, rozet, temizle, doldur } from '../dom.js';
import { gunEkle } from '../hesap.js';

async function kopyala(metin) {
  try {
    await navigator.clipboard.writeText(metin);
    return true;
  } catch {
    // Eski tarayıcı ya da izin yok: geçici alanla dene
    const alan = h('textarea', { class: 'kopya-alani', readonly: true });
    alan.value = metin;
    document.body.append(alan);
    alan.select();
    alan.setSelectionRange(0, metin.length); // iOS
    let oldu = false;
    try {
      oldu = document.execCommand('copy');
    } catch { /* kopyalanamadı */ }
    alan.remove();
    return oldu;
  }
}

export function grupEkrani(kok, ctx) {
  const { durum, veri } = ctx;
  let acikForm = null; // 'yeni' | 'katil'
  let kurtarmaKodu = null; // yalnız bu ekran açıkken gösterilir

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
    adres.search = `?davet=${encodeURIComponent(g.kod)}`;
    return adres.toString();
  }

  function guncelle() {
    const g = ctx.grup();
    const uyeler = ctx.uyeler();
    const bolumler = [];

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
          const katilinan = await tekSefer(() => veri.kodlaKatil(giris.value));
          if (katilinan) { acikForm = null; ctx.grupSec(katilinan.id); }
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

    // --- Profil ---
    const adGiris = h('input', { type: 'text', class: 'giris', id: 'p-ad', maxlength: 24, value: durum.ben.ad, autocomplete: 'given-name', 'data-odak': 'p-ad', enterkeyhint: 'done' });
    const adKaydet = async () => {
      const yeni = adGiris.value.trim();
      if (!yeni) { adGiris.value = durum.ben.ad; return; }
      if (yeni === durum.ben.ad) return;
      if (await ctx.dene(() => veri.profilGuncelle({ ad: yeni }))) ctx.bildir(t('adKaydedildi'));
    };
    adGiris.addEventListener('blur', adKaydet);
    adGiris.addEventListener('keydown', (e) => { if (e.key === 'Enter') adGiris.blur(); });
    bolumler.push(h('section', { class: 'kart' },
      h('div', { class: 'kart-baslik' }, h('h2', { class: 'kart-ad', text: t('profil') })),
      metinAlani(adGiris, t('adin'), 'kisi'),
      h('div', { class: 'alan' }, h('span', { class: 'alan-ad', id: 'renk-ad', text: t('rengin') }),
        h('div', { class: 'renkler', role: 'radiogroup', 'aria-labelledby': 'renk-ad' }, t('renkler').map((ad, i) => h('button', {
          type: 'button', class: 'renk', role: 'radio', 'aria-checked': String(durum.ben.renk === i), 'aria-label': ad, title: ad, 'data-odak': `renk-${i}`,
          style: { '--kisi': `var(--kisi-${i})` },
          onClick: () => ctx.dene(() => veri.profilGuncelle({ renk: i })),
        }, ikon('tik', 18))))),
    ));

    // --- Başka telefonda devam (yalnız gerçek kayıtta) ---
    if (veri.uzak) {
      const varMi = veri.kurtarmaVar();
      bolumler.push(h('section', { class: 'kart' },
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
              const kod = await tekSefer(() => veri.kurtarmaKodu());
              if (kod) { kurtarmaKodu = kod; guncelle(); }
            },
          }),
        ],
      ));
    }

    // --- Görünüm ---
    bolumler.push(h('section', { class: 'kart' },
      h('div', { class: 'kart-baslik' }, h('h2', { class: 'kart-ad', id: 'tema-ad', text: t('gorunum') })),
      h('div', { class: 'dilimler', role: 'radiogroup', 'aria-labelledby': 'tema-ad' }, ['sistem', 'acik', 'koyu'].map((tema) => h('button', {
        type: 'button', class: 'dilim', role: 'radio', 'aria-checked': String(ctx.ayar.tema === tema), 'data-odak': `tema-${tema}`, text: t(`tema.${tema}`),
        onClick: () => ctx.temaSec(tema),
      }))),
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

    if (veri.uzak) {
      bolumler.push(h('section', { class: 'kart' }, h('button', {
        type: 'button', class: 'dugme tehlike-ikincil', text: t('hesapSil'), 'data-odak': 'hesap-sil',
        onClick: async () => {
          if (!(await ctx.onayla({ baslik: t('hesapSilSoru'), aciklama: t('hesapSilAciklama'), evet: t('evetSil'), tehlikeli: true }))) return;
          if (await ctx.dene(() => veri.hesapSil())) { location.hash = ''; location.reload(); }
        },
      })));
    }

    doldur(kok, 
      h('header', { class: 'sayfa-ust' }, h('h1', { text: t('grup') })),
      h('div', { class: 'grup-bolumler' }, bolumler),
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
