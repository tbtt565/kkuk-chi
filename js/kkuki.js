// Kkuki (the Kkuk mascot) and the stamp, ported from Kkuk (꾹) itinerary pages.
import { t } from './i18n.js';
// "꾹" (kkuk) is the Korean sound of pressing something firmly: pressing a stamp.


const EYES = {
  basic:
    '<ellipse cx="47" cy="78" rx="6.5" ry="7.5" fill="#FFFFFF"/><ellipse cx="73" cy="78" rx="6.5" ry="7.5" fill="#FFFFFF"/><circle cx="48.5" cy="79.5" r="3.4" fill="#0E1A5C"/><circle cx="74.5" cy="79.5" r="3.4" fill="#0E1A5C"/><circle cx="49.6" cy="77.8" r="1.1" fill="#FFFFFF"/><circle cx="75.6" cy="77.8" r="1.1" fill="#FFFFFF"/>',
  press: '<g fill="none" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M42 73 l8 5 l-8 5"/><path d="M78 73 l-8 5 l8 5"/></g>',
  happy: '<g fill="none" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round"><path d="M41 80 q6 -9 12 0"/><path d="M67 80 q6 -9 12 0"/></g>',
  sleepy: '<g fill="none" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round"><path d="M41 79 q6 4 12 0"/><path d="M67 79 q6 4 12 0"/></g>',
};

const HAT = {
  cap: '<path d="M42 24 q18 -24 36 0 z" fill="#FFFFFF" stroke="#0E1A5C" stroke-width="1.5"/><path d="M74 22 h16 q3 0 1 4 h-17 z" fill="#FFFFFF" stroke="#0E1A5C" stroke-width="1.5" stroke-linejoin="round"/><path d="M60 4 v20" stroke="#2443F0" stroke-width="2"/><circle cx="60" cy="4" r="2.5" fill="#2443F0"/>',
  beanie: '<path d="M42 26 q18 -30 36 0 z" fill="#FF8A65" stroke="#0E1A5C" stroke-width="1.5"/><rect x="41" y="22" width="38" height="8" rx="3" fill="#FFFFFF" stroke="#0E1A5C" stroke-width="1.5"/><circle cx="60" cy="2" r="4.5" fill="#FFFFFF" stroke="#0E1A5C" stroke-width="1.5"/>',
  fedora: '<ellipse cx="60" cy="22" rx="27" ry="5" fill="#0E1A5C"/><path d="M46 21 v-11 q0 -6 7 -6 h14 q7 0 7 6 v11 z" fill="#0E1A5C"/><rect x="46" y="15" width="28" height="4" fill="#D4FF3F"/>',
};

/** 꾹이 SVG. size = 가로 픽셀 */
export function kkukiSvg(face = 'basic', outfit = 'none', size = 96) {
  const h = Math.round((size * 146) / 120);
  const mouth =
    face === 'press' || face === 'happy'
      ? '<path d="M53 89 q7 12 14 0 z" fill="#0E1A5C" stroke="#FFFFFF" stroke-width="2" stroke-linejoin="round"/>'
      : '<path d="M54 91 q6 6 12 0" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round"/>';
  const tie =
    outfit === 'tie'
      ? '<path d="M41 52 h9 l-2 6 l4 19 l-6 7 l-6 -7 l4 -19 z" fill="#D4FF3F" stroke="#0E1A5C" stroke-width="1.5" stroke-linejoin="round" transform="rotate(-22 46 60)"/>'
      : '';
  return `<svg class="kkuki" width="${size}" height="${h}" viewBox="0 -6 120 146" role="img" aria-label="${t('Kkuki, the Kkuk mascot')}" style="display:block;overflow:visible">
<g fill="none" stroke="#FFFFFF" stroke-linecap="round"><path d="M30 84 q-12 3 -11 15" stroke-width="13"/><path d="M90 84 q12 3 11 15" stroke-width="13"/></g>
<g fill="#FFFFFF"><rect x="46" y="27" width="28" height="32" rx="10"/><rect x="23" y="45" width="74" height="76" rx="29"/><rect x="19" y="107" width="82" height="22" rx="9"/><circle cx="60" cy="24" r="20"/></g>
<path d="M30 84 q-12 3 -11 15" fill="none" stroke="#2443F0" stroke-width="8" stroke-linecap="round"/>
<path d="M90 84 q12 3 11 15" fill="none" stroke="#2443F0" stroke-width="8" stroke-linecap="round"/>
<rect x="49" y="30" width="22" height="26" rx="8" fill="#2443F0"/>
<rect x="26" y="48" width="68" height="70" rx="26" fill="#2443F0"/>
<rect x="22" y="110" width="76" height="16" rx="7" fill="#0E1A5C"/>
<rect x="30" y="114" width="60" height="4" rx="2" fill="#D4FF3F" opacity="0.8"/>
<circle cx="60" cy="24" r="17" fill="#D4FF3F"/><circle cx="53" cy="17" r="4" fill="#FFFFFF" opacity="0.75"/>
${tie}${EYES[face]}
<ellipse cx="38" cy="90" rx="5" ry="3" fill="#D4FF3F" opacity="0.85"/><ellipse cx="82" cy="90" rx="5" ry="3" fill="#D4FF3F" opacity="0.85"/>
${mouth}${HAT[outfit] ?? ''}</svg>`;
}

let ringSeq = 0;

/** 히어로 뒤에 깔리는 큰 도장 테두리 (글자가 원을 따라 도는 장식) */
export function ringSvg(text = 'KKUK · YOUR AI · YOUR CHI · ', className = 'ring') {
  const id = `ring${++ringSeq}`;
  return `<svg class="${className}" viewBox="0 0 300 300" aria-hidden="true"><defs><path id="${id}" d="M150,150 m-120,0 a120,120 0 1,1 240,0 a120,120 0 1,1 -240,0"/></defs><circle cx="150" cy="150" r="146" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="150" cy="150" r="100" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="4 7"/><text font-size="17" font-weight="700" fill="currentColor" letter-spacing="3" font-family="Space Grotesk, sans-serif"><textPath href="#${id}">${text}${text}</textPath></text></svg>`;
}

/** 찍힌 도장 (카드 오른쪽 위). 날짜를 테두리에 새긴다 */
export function stampSvg(label = '꾹', ringText = 'KKUK · I WAS HERE · ') {
  const id = `st${++ringSeq}`;
  return `<svg viewBox="0 0 72 72" aria-hidden="true"><defs><path id="${id}" d="M36,36 m-27,0 a27,27 0 1,1 54,0 a27,27 0 1,1 -54,0"/></defs><circle cx="36" cy="36" r="34" fill="#FFFFFF"/><circle cx="36" cy="36" r="32.5" fill="none" stroke="#2443F0" stroke-width="3"/><circle cx="36" cy="36" r="21" fill="#2443F0"/><text font-size="6.2" font-weight="700" fill="#2443F0" letter-spacing="1.4" font-family="Space Grotesk, sans-serif"><textPath href="#${id}">${ringText}${ringText}</textPath></text><text x="36" y="42" text-anchor="middle" font-size="17" font-weight="900" fill="#D4FF3F">${label}</text></svg>`;
}
