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

const R = { 0: '3E4141413E', 1: '00427F4000', 2: '4261514946', 3: '2141454B31', 4: '1814127F10', 5: '2745454539', 6: '3C4A494930', 7: '0171090503', 8: '3649494936', 9: '064949291E' };
/** Kalkış panosunun bir satırı: solda numara, ortada yön, sağda saat */
export function ledSatir(kanvas, no, yazi, saat, en, S = 108) {
  const N = noktalar(no, yazi), n = N.n, G = saat.length === 5 ? 26 : 0; let x = S - G;
  if (G) for (const h of saat) {
    if (h === '.') { for (const i of [0, 1]) for (const r of [9, 10]) n.add((x + i) + ',' + r); x += 3; continue; }
    for (let i = 0; i < 5; i++) { const v = parseInt(R[h].slice(i * 2, i * 2 + 2), 16); for (let r = 0; r < 7; r++) if (v >> r & 1) n.add((x + i) + ',' + (4 + r)); } x += 6;
  }
  const a = en / S, yuk = a * 14, o = Math.min(3, window.devicePixelRatio || 1), c = kanvas.getContext('2d'), y0 = a * 0.41;
  kanvas.width = Math.round(en * o); kanvas.height = Math.round(yuk * o); kanvas.style.width = en + 'px'; kanvas.style.height = yuk + 'px'; c.scale(o, o);
  for (const yan of [0, 1]) {
    c.fillStyle = yan ? '#ffa726' : 'rgba(255,167,38,.09)'; c.beginPath();
    for (let x = 0; x < S; x++) for (let y = 0; y < 14; y++) if (n.has(x + ',' + y) === !!yan) { c.moveTo((x + .5) * a + y0, (y + .5) * a); c.arc((x + .5) * a, (y + .5) * a, y0, 0, 7); }
    c.fill();
  }
}
