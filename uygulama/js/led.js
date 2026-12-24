// Otobüsün önündeki ışıklı tabela: numara 8x14, yazı 5x7 nokta.
const B = {
  0: '.######.########' + '##....##'.repeat(10) + '########.######.', 1: '...##.....###....####...' + '...##...'.repeat(9) + '.######..######.',
  2: '.######.##########....##......##......##.....###....###....###....###....###....###.....##......################',
  3: '.######.##########....##......##......##......##..#####...#####.......##......##......####....##########.######.',
  4: '.....##.....###....####...##.##..##..##.##...##.##...##.################.....##......##......##......##......##.',
  5: '##################......##......##......#######.########......##......##......##......####....##########.######.',
  6: '.######.##########....####......##......##.####.###########...####....####....####....####....##########.######.',
  7: '################......##......##.....##......##.....##......##.....##......##.....##......##......##......##....',
  8: '.######.##########....####....####....##########.######.##########....####....####....####....##########.######.',
  9: '.######.##########....####....####....####....####...###########.####.##......##......####....##########.######.',
};
const K = { A: '7E1111117E', B: '7F49494936', C: '3E41414122', D: '7F4141413E', E: '7F49494941', F: '7F09090901', G: '3E41495A7A', H: '7F0808087F', I: '00417F4100', K: '7F08142241', L: '7F40404040', M: '7F020C027F', N: '7F0408107F', O: '3E4141413E', P: '7F09090906', R: '7F09192946', S: '4649494931', T: '01017F0101', U: '3F4040403F', V: '1F2040201F', Y: '0708700807', Z: '6151494543' };
const TR = { 'İ': ['I', '00000100'], 'Ü': ['U', '1'], 'Ö': ['O', '1'], 'Ç': ['C'], 'Ş': ['S'], 'Ğ': ['G'] };

/** Tabeladaki yanan noktalar: {g: sütun, y: satır, n: Set} */
function noktalar(no, yazi) {
  const n = new Set(); let x = 0;
  for (const c of String(no)) { const b = B[c]; if (b) { for (let i = 0; i < 112; i++) if (b[i] === '#') n.add(x + (i % 8) + ',' + (i >> 3)); x += 10; } }
  x -= 2;
  if (yazi) {
    x += 5; const ust = 4;
    for (const h of yazi) {
      if (h === ' ') { x += 3; continue; }
      const t = TR[h], g = K[t ? t[0] : h]; if (!g) continue;
      const k = h === 'İ' || h === 'I' ? [1, 2, 3] : [0, 1, 2, 3, 4];
      k.forEach((s, i) => { const v = parseInt(g.slice(s * 2, s * 2 + 2), 16); for (let r = 0; r < 7; r++) if (v >> r & 1) n.add((x + i) + ',' + (ust + r)); });
      if (h === 'İ') n.add((x + 1) + ',' + (ust - 2));
      if (h === 'Ü' || h === 'Ö') { n.add((x + 1) + ',' + (ust - 2)); n.add((x + 3) + ',' + (ust - 2)); }
      x += k.length + 1;
    }
    x -= 1;
  }
  return { g: x, y: 14, n };
}
/** Tabelayı çizer. en: css piksel genişliği; sutun verilirse yazı o kadar sütunluk alanda ortalanır */
export function ledCiz(kanvas, no, yazi = '', en = 60, sutun = 0) {
  const N = noktalar(no, yazi), S = Math.max(sutun, N.g), a = en / S, yuk = a * N.y, o = Math.min(3, window.devicePixelRatio || 1), c = kanvas.getContext('2d');
  kanvas.width = Math.round(en * o); kanvas.height = Math.round(yuk * o); kanvas.style.width = en + 'px'; kanvas.style.height = yuk + 'px';
  c.scale(o, o); const kay = Math.floor((S - N.g) / 2), r = a * 0.41;
  for (const yan of [0, 1]) {
    c.fillStyle = yan ? '#ffa726' : 'rgba(255,167,38,.11)'; c.beginPath();
    for (let x = 0; x < S; x++) for (let y = 0; y < N.y; y++) if (N.n.has((x - kay) + ',' + y) === !!yan) { c.moveTo((x + 0.5) * a + r, (y + 0.5) * a); c.arc((x + 0.5) * a, (y + 0.5) * a, r, 0, 7); }
    c.fill();
  }
}
