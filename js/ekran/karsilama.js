// Karşılama: adını yaz, grup kur ya da davet koduyla katıl. Kayıt ve şifre yok.
import { t } from '../metin.js';
import { anberTech, davetKodu, h, imza, metinAlani, temizle } from '../dom.js';
import { yayCiz } from './yay.js';

export function karsilamaEkrani(kok, { veri, davet, tamam }) {
  const cikilmis = !!veri.uzak && veri.cikilmis(); // çıkış yapan önce kurtarma kodunu görür
  let mod = cikilmis ? 'kurtar' : davet ? 'katil' : 'kur';
  let mesgul = false;
  let davetli = !!davet; // linkle gelen: yalnız adını yazar
  const yay = yayCiz();
  yay.ayarla({ sabah: 'v', ogle: 'v', ikindi: 'v' });

  const adGiris = h('input', { id: 'k-ad', type: 'text', class: 'giris', maxlength: 24, autocomplete: 'given-name', enterkeyhint: 'next' });
  const grupGiris = h('input', { id: 'k-grup', type: 'text', class: 'giris', maxlength: 32, enterkeyhint: 'go' });
  const kodGiris = davetKodu(h('input', { id: 'k-kod', type: 'text', class: 'giris kod-giris', maxlength: 400, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', enterkeyhint: 'go', value: davet }));
  const kurtarmaGiris = h('input', { id: 'k-kurtarma', type: 'text', class: 'giris kod-giris', maxlength: 24, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', enterkeyhint: 'go' });
  const hataEl = h('p', { class: 'form-hata', role: 'alert' });
  const gonder = h('button', { type: 'submit', class: 'dugme buyuk' });

  const secenek = (deger, metin) => h('button', {
    type: 'button', class: 'dilim', role: 'tab', id: `k-sekme-${deger}`, 'data-mod': deger, text: metin,
    onClick: () => {
      mod = deger;
      ciz();
      (!adGiris.value.trim() ? adGiris : mod === 'kur' ? grupGiris : kodGiris).focus();
    },
  });
  const dilimler = h('div', { class: 'dilimler', role: 'tablist' }, secenek('kur', t('grupKur')), secenek('katil', t('davetleKatil')));
  const kurAlan = metinAlani(grupGiris, t('grupAdi'), 'grup');
  const katilAlan = metinAlani(kodGiris, t('davetKoduAlan'), 'davet');

  const kurtarmaAlan = h('div', { class: 'kurtarma-alan' }, h('p', { class: 'kart-aciklama', text: t(cikilmis ? 'tekrarHosgeldin' : 'kurtarmaGiris') }), metinAlani(kurtarmaGiris, t('kurtarmaKodu'), 'anahtar'));
  const adAlan = metinAlani(adGiris, t('adin'), 'kisi');
  const kurtarmaDugme = h('button', {
    type: 'button', class: 'dugme ikincil',
    onClick: () => {
      mod = mod !== 'kurtar' ? 'kurtar' : davetli ? 'katil' : 'kur';
      ciz();
      (mod === 'kurtar' ? kurtarmaGiris : adGiris).focus();
    },
  });

  const davetBilgi = davet && h('p', { class: 'davet-bilgi', text: t('davetGeldi') });

  function ciz() {
    for (const d of dilimler.children) d.setAttribute('aria-selected', String(d.dataset.mod === mod));
    kurAlan.hidden = mod !== 'kur';
    katilAlan.hidden = mod !== 'katil' || davetli;
    adAlan.hidden = mod === 'kurtar';
    dilimler.hidden = mod === 'kurtar' || davetli;
    if (davetBilgi) davetBilgi.hidden = !davetli || mod !== 'katil';
    kurtarmaAlan.hidden = mod !== 'kurtar';
    kurtarmaDugme.textContent = mod === 'kurtar' ? t('kurtarmaGeri') : t('kurtarmaVarMi');
    gonder.textContent = mod === 'kur' ? t('basla') : mod === 'katil' ? t('katil') : t('kurtarmaGonder');
    hataEl.textContent = '';
  }

  const hataMetni = (hata) => t('hataKodu')[hata?.kod] || t('kaydedilemedi');

  /** Tek seferlik iş: hazır kişi ve grup döner (örnek grup, kurtarma kodu). */
  async function dogrudan(islem) {
    if (mesgul) return;
    mesgul = true;
    gonder.disabled = true;
    hataEl.textContent = '';
    try {
      const { ben, grup } = await islem();
      tamam(ben, grup);
    } catch (hata) {
      hataEl.textContent = hataMetni(hata);
    } finally {
      mesgul = false;
      gonder.disabled = false;
    }
  }

  async function calistir(islem) {
    if (mesgul) return;
    const ad = adGiris.value.trim();
    if (!ad) {
      hataEl.textContent = t('adGerekli');
      adGiris.focus();
      return;
    }
    mesgul = true;
    gonder.disabled = true;
    hataEl.textContent = '';
    try {
      const ben = await veri.oturumAc(ad);
      try {
        const g = await islem();
        tamam(ben, g);
      } catch (hata) {
        if (ben.yeni !== false) await veri.sifirla(); // yarım kalan kimliği bırakma; önceden var olana dokunma
        if (davetli && !['baglanti-yok', 'ayni-ad'].includes(hata?.kod)) { davetli = false; ciz(); } // kod düzeltilebilsin
        hataEl.textContent = hataMetni(hata);
      }
    } catch (hata) {
      hataEl.textContent = hataMetni(hata);
    } finally {
      mesgul = false;
      gonder.disabled = false;
    }
  }

  const form = h('form', {
    class: 'karsilama-kart', novalidate: true,
    onSubmit: (e) => {
      e.preventDefault();
      if (mod === 'kurtar') {
        if (!kurtarmaGiris.value.trim()) {
          hataEl.textContent = t('kodGerekli');
          kurtarmaGiris.focus();
          return;
        }
        dogrudan(async () => {
          const ben = await veri.kurtar(kurtarmaGiris.value);
          return { ben, grup: (await veri.gruplarim())[0] };
        });
        return;
      }
      if (mod === 'kur') {
        if (adGiris.value.trim() && !grupGiris.value.trim()) {
          hataEl.textContent = t('grupAdiGerekli');
          grupGiris.focus();
          return;
        }
        calistir(() => veri.grupOlustur(grupGiris.value));
      } else {
        if (adGiris.value.trim() && !kodGiris.value.trim()) {
          hataEl.textContent = t('kodGerekli');
          kodGiris.focus();
          return;
        }
        calistir(() => veri.kodlaKatil(kodGiris.value));
      }
    },
  },
    davetBilgi,
    dilimler, adAlan, kurAlan, katilAlan, kurtarmaAlan, hataEl, gonder, kurtarmaDugme,
  );

  temizle(kok).append(
    h('main', { class: 'karsilama' },
      h('header', { class: 'karsilama-ust' },
        h('div', { class: 'karsilama-yay' }, yay.svg),
        h('p', { class: 'ezan', lang: 'ar', dir: 'rtl', title: t('ezanAnlam'), text: t('ezan') }),
        h('h1', { text: t('uygulama') }),
        h('p', { class: 'alt-baslik', text: t('altBaslik') }),
        anberTech(),
      ),
      h('div', { class: 'karsilama-govde' },
        h('p', { class: 'karsilama-aciklama', text: t('karsilamaAciklama') }),
        form,
        h('div', { class: 'ornek' },
          h('button', { type: 'button', class: 'dugme ikincil', text: t('ornekGez'), onClick: () => dogrudan(() => veri.ornekAc(adGiris.value.trim() || t('misafir'))) }),
          h('p', { text: t('ornekAciklama') }),
        ),
        imza(),
      ),
    ),
  );
  ciz();
}
