// The places Theo can go. `at` is the position on the home pitch in % (wide screen, tall screen).
export const AREAS = {
  math: { name: 'Math', ko: '수학', glyph: '×÷', color: '#2448D8', href: '#/math', at: [[30, 27], [27, 24]] },
  times: { name: 'Theo Times', ko: '신문', glyph: 'Aa', color: '#C2401C', href: '#/times', at: [[70, 27], [73, 24]] },
  explore: { name: 'Explorer', ko: '탐험', glyph: '?', color: '#0C7C7C', href: '#/explore', at: [[86, 62], [83, 52]] },
  write: { name: 'Essay Lab', ko: '글쓰기', glyph: '✎', color: '#7A3FC0', href: '#/write', at: [[14, 62], [17, 52]] },
  sports: { name: 'Score Hub', ko: '축구', glyph: '2:1', color: '#F2B705', ink: '#14213D', href: '#/sports', at: [[67, 80], [73, 81]] },
  words: { name: 'Word Vault', ko: '단어', glyph: '가', color: '#C42560', href: '#/words', at: [[33, 80], [27, 81]] }
};
export function jersey(area, size = 96) {
  const a = AREAS[area], ink = a.ink || '#fff';
  return `<svg class="jersey" viewBox="0 0 100 92" width="${size}" height="${Math.round(size * 0.92)}" aria-hidden="true">
    <path d="M33 5 8 18 1 42l17 5 3-7v46q0 3 3 3h52q3 0 3-3V40l3 7 17-5-7-24L67 5q-17 11-34 0z" fill="${a.color}" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>
    <path d="M33 5q17 11 34 0" fill="none" stroke="${ink}" stroke-opacity=".55" stroke-width="4"/>
    <text x="50" y="66" text-anchor="middle" font-family="Jua, sans-serif" font-size="${a.glyph.length > 2 ? 26 : 34}" fill="${ink}">${a.glyph}</text></svg>`;
}
