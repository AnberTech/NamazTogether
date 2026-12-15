// Beş boncuklu yay: uygulamanın imzası. Güneşin gün içindeki yolu, üstünde beş vakit.
import { s } from '../dom.js';
import { VAKITLER } from '../hesap.js';
import { SAGDAN, t } from '../metin.js';

const G = 300;
const Y = 78;
const P0 = [22, 62];
const P1 = [150, -22];
const P2 = [278, 62];
const T = [0, 0.25, 0.5, 0.75, 1];

function nokta(u) {
  const a = (1 - u) ** 2;
  const b = 2 * u * (1 - u);
  const c = u ** 2;
  return [a * P0[0] + b * P1[0] + c * P2[0], a * P0[1] + b * P1[1] + c * P2[1]];
}

/** { svg, ayarla(kayit) } döner. Süs amaçlıdır; anlamı yanındaki metin taşır. */
export function yayCiz() {
  const svg = s('svg', { class: 'yay', viewBox: `0 0 ${G} ${Y}`, 'aria-hidden': 'true', focusable: 'false' });
  svg.append(s('path', { class: 'yay-cizgi', d: `M${P0[0]} ${P0[1]} Q${P1[0]} ${P1[1]} ${P2[0]} ${P2[1]}`, fill: 'none' }));
  const boncuklar = VAKITLER.map((vakit, i) => {
    const [x, y] = nokta(SAGDAN ? 1 - T[i] : T[i]); // sağdan sola dillerde ilk vakit sağda
    const g = s('g', { class: 'yay-boncuk', 'data-durum': 'bos', transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})`, style: { '--sira': String(i) } },
      s('circle', { class: 'yay-daire', r: 12 }),
      s('path', { class: 'yay-tik', d: 'M-5 0.5l3.5 3.5L5.5 -3.5', fill: 'none' }),
      s('text', { class: 'yay-k', 'text-anchor': 'middle', y: 4.5 }, t('kazaHarf')),
    );
    svg.append(g);
    return g;
  });
  return {
    svg,
    ayarla(kayit) {
      VAKITLER.forEach((v, i) => {
        boncuklar[i].dataset.durum = kayit?.[v] || 'bos';
      });
    },
  };
}
