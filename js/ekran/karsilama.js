// Karşılama: grup kur ya da kodunu yaz. Tek kod alanı var; davet kodu mu (8) kişisel kod mu (16) olduğunu sayfa anlar.
import { t } from '../metin.js';
import { anberTech, googleDugmesi, davetKodu, kodTuru, h, imza, metinAlani, temizle } from '../dom.js';
import { yayCiz } from './yay.js';

export function karsilamaEkrani(kok, { veri, davet, davetGrubu, hata: ilkHata, tamam }) {
  const cikilmis = !!veri.uzak && veri.cikilmis(); // çıkış yapan önce kod alanını görür
  let mod = cikilmis || davet ? 'kod' : 'kur';
  let google = false; // sunucu cevaplayınca açılır
  let kodla = cikilmis; // Google açıkken: kod alanını açtı. Adla giriş yoktur; davet kodu Google'a götürür, kişisel kod kaydı açar.
  let mesgul = false;
  let davetli = !!davet && !cikilmis; // linkle gelen: yalnız adını yazar
  const yay = yayCiz();
  yay.ayarla({ sabah: 'v', ogle: 'v', ikindi: 'v' });

  const adGiris = h('input', { id: 'k-ad', type: 'text', class: 'giris', maxlength: 24, autocomplete: 'given-name', enterkeyhint: 'next' });
  const grupGiris = h('input', { id: 'k-grup', type: 'text', class: 'giris', maxlength: 32, enterkeyhint: 'go' });
  const kodGiris = davetKodu(h('input', { id: 'k-kod', type: 'text', class: 'giris kod-giris', maxlength: 400, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', enterkeyhint: 'go', value: davetli ? davet : '', onInput: () => ciz() }));
  const hataEl = h('p', { class: 'form-hata', role: 'alert' });
  const gonder = h('button', { type: 'submit', class: 'dugme buyuk' });

  const secenek = (deger, metin) => h('button', {
    type: 'button', class: 'dilim', role: 'tab', id: `k-sekme-${deger}`, 'data-mod': deger, text: metin,
    onClick: () => {
      mod = deger;
      ciz();
      (mod === 'kod' ? kodGiris : !adGiris.value.trim() ? adGiris : grupGiris).focus();
    },
  });
  const dilimler = h('div', { class: 'dilimler', role: 'tablist' }, secenek('kur', t('grupKur')), secenek('kod', t('kodumVar')));
  const kurAlan = metinAlani(grupGiris, t('grupAdi'), 'grup');
  const kodAlan = metinAlani(kodGiris, t('kodun'), 'anahtar');
  const kodIpucu = h('p', { class: 'kart-aciklama kod-ipucu', 'aria-live': 'polite' });
  const adAlan = metinAlani(adGiris, t('adin'), 'kisi');
  // Yalnız davet linkiyle gelene: linkteki kod ile başka bir kod arasında geçiş
  const digerDugme = h('button', {
    type: 'button', class: 'dugme ikincil', hidden: !davet,
    onClick: () => {
      davetli = !davetli;
      mod = 'kod';
      kodGiris.value = davetli ? davet : '';
      ciz();
      (davetli ? adGiris : kodGiris).focus();
    },
  });

  const davetBilgi = davet && h('div', { class: 'davet-bilgi' }, h('strong', { hidden: true }), h('p', { class: 'davet-nasil' }));

  const googleDugme = googleDugmesi(t('googleDevam'), () => dogrudanGoogle());
  const kodlaDugme = h('button', { type: 'button', class: 'dugme ikincil', id: 'k-kodla', text: t('kodumVar'), onClick: () => { kodla = true; davetli = false; mod = 'kod'; kodGiris.value = ''; ciz(); kodGiris.focus(); } });
  const ya = h('p', { class: 'ya-da', text: t('yaDa') });
  const googleIpucu = h('p', { class: 'kart-aciklama google-ipucu', text: t('googleIpucu') });

  function davetAdiYaz(grup) {
    if (!davetBilgi || !grup) return;
    const ad = davetBilgi.querySelector('strong');
    ad.textContent = t('davetGrubu', { grup });
    ad.hidden = false;
  }
  davetAdiYaz(davetGrubu);

  function ciz() {
    for (const d of dilimler.children) d.setAttribute('aria-selected', String(d.dataset.mod === mod));
    kurAlan.hidden = mod !== 'kur';
    const tur = kodTuru(kodGiris.value);
    googleDugme.hidden = googleIpucu.hidden = !google;
    kodlaDugme.hidden = !google || kodla;
    ya.hidden = !google || !kodla;
    formGovde.hidden = google && !kodla;
    if (davetBilgi) davetBilgi.querySelector('.davet-nasil').textContent = t(google ? 'davetGeldiGoogle' : 'davetGeldi');
    kodAlan.hidden = kodIpucu.hidden = mod !== 'kod' || davetli;
    adAlan.hidden = google || mod === 'kod' && !davetli && tur !== 'davet'; // kişisel kodda ad sorulmaz
    dilimler.hidden = davetli || google;
    digerDugme.hidden = !davet || google;
    if (davetBilgi) davetBilgi.hidden = !davetli;
    kodIpucu.textContent = t(tur === 'bos' && cikilmis ? 'tekrarHosgeldin' : tur === 'davet' && google ? 'davetGeldiGoogle' : `kodIpucu.${tur}`);
    digerDugme.textContent = t(davetli ? 'baskaKod' : 'davetleDevam');
    gonder.textContent = mod === 'kur' ? t('basla') : tur === 'davet' ? t(google ? 'googleDevam' : 'istekGonder') : t('devamEt');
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

  async function dogrudanGoogle(kod) {
    if (mesgul) return;
    mesgul = true;
    googleDugme.disabled = true;
    hataEl.textContent = '';
    try {
      await veri.googleBasla({ davet: kod });
      return; // sayfa Google'a gidiyor
    } catch (hata) {
      hataEl.textContent = hataMetni(hata);
    }
    mesgul = googleDugme.disabled = false;
  }
  // Google'dan geri tuşuyla dönüldü
  window.addEventListener('pageshow', (e) => { if (e.persisted) mesgul = googleDugme.disabled = false; });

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
        if (davetli && hata?.kod !== 'baglanti-yok') { davetli = false; ciz(); } // kod düzeltilebilsin
        hataEl.textContent = hataMetni(hata);
      }
    } catch (hata) {
      hataEl.textContent = hataMetni(hata);
    } finally {
      mesgul = false;
      gonder.disabled = false;
    }
  }

  const formGovde = h('div', null, dilimler, kodAlan, kodIpucu, adAlan, kurAlan, gonder, digerDugme);
  const form = h('form', {
    class: 'karsilama-kart', novalidate: true,
    onSubmit: (e) => {
      e.preventDefault();
      const tur = kodTuru(kodGiris.value);
      if (mod === 'kod' && (tur === 'bos' || tur === 'eksik')) {
        hataEl.textContent = t(tur === 'bos' ? 'kodGerekli' : 'kodEksik');
        kodGiris.focus();
        return;
      }
      if (mod === 'kod' && tur === 'kisisel') {
        dogrudan(async () => {
          const ben = await veri.kurtar(kodGiris.value);
          return { ben, grup: (await veri.gruplarim())[0] };
        });
        return;
      }
      if (google) { dogrudanGoogle(kodGiris.value); return; }
      if (mod === 'kur') {
        if (adGiris.value.trim() && !grupGiris.value.trim()) {
          hataEl.textContent = t('grupAdiGerekli');
          grupGiris.focus();
          return;
        }
        calistir(() => veri.grupOlustur(grupGiris.value));
      } else {
        calistir(() => veri.kodlaKatil(kodGiris.value));
      }
    },
  },
    davetBilgi,
    googleDugme, googleIpucu, kodlaDugme, ya, hataEl, formGovde,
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
  if (veri.uzak) {
    // Cevap gelene kadar form bekletilir ki ekran göz önünde değişmesin; cevap gecikirse form olduğu gibi açılır.
    const goster = () => { form.hidden = false; };
    form.hidden = true;
    setTimeout(goster, 1500);
    Promise.all([veri.googleSor(), davet && veri.davetAdi(davet)]).then(([acik, grup]) => {
      davetAdiYaz(grup);
      google = acik;
      if (google) { if (kodGiris.value && !davetli) kodla = true; if (kodla) mod = 'kod'; }
      ciz();
      if (ilkHata && ilkHata !== 'google-vazgecildi') hataEl.textContent = hataMetni({ kod: ilkHata });
      goster();
    });
  }
}
