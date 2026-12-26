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
const K = { A: '7E1111117E', B: '7F49494936', C: '3E41414122', D: '7F4141413E', E: '7F49494941', F: '7F09090901', G: '3E41495A7A', H: '7F0808087F', I: '00417F4100', J: '2040413F01', K: '7F08142241', L: '7F40404040', M: '7F020C027F', N: '7F0408107F', O: '3E4141413E', P: '7F09090906', R: '7F09192946', S: '4649494931', T: '01017F0101', U: '3F4040403F', V: '1F2040201F', Y: '0708700807', Z: '6151494543' };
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

const LAMBA = { yesil: '#3ddc84', sari: '#ffd23f', kirmizi: '#ff5a43', bos: '#6b5a3c' };
/** Kapından kalkışlar: solda çıkış saati, ortada bineceklerin, sağda varış. hal: güven lambası */
export function ledKapi(kanvas, { cik, yol, var: varis, hal = 'bos' }, en, S = 128) {
  const n = new Set(), lam = [], buyuk = (t, x) => { for (const c of t) { if (c === '.') { for (const i of [0, 1]) for (const r of [11, 12]) n.add(`${x + i},${r}`); x += 4; continue; } const b = B[c]; for (let i = 0; i < 112; i++) if (b[i] === '#') n.add(`${x + (i % 8)},${i >> 3}`); x += 9; } return x; };
  for (const [x, y] of [[1, 5], [2, 5], [0, 6], [1, 6], [2, 6], [3, 6], [0, 7], [1, 7], [2, 7], [3, 7], [1, 8], [2, 8]]) lam.push([x, y]);
  let x = buyuk(cik, 7) + 3; const sag = S - 26;
  for (const h of yol) { if (h === ' ') { x += 4; continue; } if (R[h]) { for (let i = 0; i < 5; i++) { const v = parseInt(R[h].slice(i * 2, i * 2 + 2), 16); for (let r = 0; r < 7; r++) if (v >> r & 1) n.add(`${x + i},${4 + r}`); } x += 6; continue; } if (h === '+') { for (let i = 0; i < 5; i++) n.add(`${x + i},7`); for (let r = 5; r < 10; r++) n.add(`${x + 2},${r}`); x += 6; continue; } const N = noktalar('', h).n, b = h === 'İ' || h === 'I' ? 3 : 5; for (const q of N) { const [a, r] = q.split(',').map(Number); n.add(`${x + a - 3},${r}`); } x += b + 1; }
  x = sag; for (const h of varis) { if (h === '.') { for (const i of [0, 1]) for (const r of [9, 10]) n.add(`${x + i},${r}`); x += 3; continue; } for (let i = 0; i < 5; i++) { const v = parseInt(R[h].slice(i * 2, i * 2 + 2), 16); for (let r = 0; r < 7; r++) if (v >> r & 1) n.add(`${x + i},${4 + r}`); } x += 6; }
  const a = en / S, yuk = a * 14, o = Math.min(3, window.devicePixelRatio || 1), c = kanvas.getContext('2d'), y0 = a * 0.42, daire = (X, Y) => { c.moveTo((X + .5) * a + y0, (Y + .5) * a); c.arc((X + .5) * a, (Y + .5) * a, y0, 0, 7); }, L = new Set(lam.map(String));
  kanvas.width = Math.round(en * o); kanvas.height = Math.round(yuk * o); kanvas.style.width = en + 'px'; kanvas.style.height = yuk + 'px'; c.scale(o, o);
  c.fillStyle = 'rgba(255,167,38,.09)'; c.beginPath(); for (let i = 0; i < S; i++) for (let j = 0; j < 14; j++) if (!n.has(`${i},${j}`) && !L.has(`${i},${j}`)) daire(i, j); c.fill();
  c.fillStyle = '#ffa726'; c.beginPath(); for (const q of n) { const [i, j] = q.split(',').map(Number); if (i < S) daire(i, j); } c.fill();
  c.fillStyle = LAMBA[hal]; c.beginPath(); for (const [i, j] of lam) daire(i, j); c.fill();
}
/** Tabelaya sığan büyük harfli yazı */
export const ledYazi = s => s.toLocaleUpperCase('tr').replace(/Â/g, 'A').replace(/Î/g, 'İ').replace(/[^A-ZÇĞİÖŞÜ0-9+ ]/g, ' ').replace(/[QWX]/g, c => ({ Q: 'K', W: 'V', X: 'KS' }[c])).replace(/\s+/g, ' ').trim();
Object.assign(K, R);      // küçük yazıda rakam da olsun
const enOlc = s => [...s].reduce((t, h) => t + (h === ' ' ? 3 : h === 'İ' || h === 'I' ? 4 : 6), 0);
const KIS = [[/ MERKEZİ\b/, ''], [/ MAHALLESİ\b/, ' MAH'], [/ İLKOKULU\b/, ' İO'], [/ HASTANESİ\b/, ' HAST'], [/ ÜNİVERSİTESİ\b/, ' ÜNİ'], [/ ORGANİZE SANAYİ( BÖLGESİ)?\b/, ' OSB'], [/ AKTARMA\b/, ' AKT'], [/ TOPLU KONUTLARI\b/, ' KONUT'], [/ PLASTİK İHTİSAS\b/, ' PLASTİK'], [/^FAHRETTİN\b/, 'F']];
/** Yazıyı verilen sütun sayısına sığdırır: önce bilinen kısaltmalar, sonra sondan sözcük, en son harf atılır */
export function ledKisa(yazi, sutun) {
  let s = ledYazi(yazi); for (const [a, b] of KIS) { if (enOlc(s) <= sutun) return s; s = s.replace(a, b).trim(); }
  while (enOlc(s) > sutun && s.includes(' ')) s = s.slice(0, s.lastIndexOf(' ')); while (enOlc(s) > sutun) s = s.slice(0, -1); return s;
}
/** Işıklı tabelada vapur: baca, kamara, gövde */
const GEMI = ['......##.....', '......##.....', '...#######...', '...#.#.#.#...', '#############', '.###########.', '..#########..'];
/** Durak panosunun satırı: numara, yön, sağda "4 DK" ya da saat. canli: solunda yeşil lamba; hal: yetişme lambası (yesil, sari, kirmizi) */
export function ledDurak(kanvas, { no, yazi, sag, canli, hal }, en, S = 122) {
  const lamba = hal || (canli ? 'yesil' : '');
  const n = new Set(), koy = (N, dx) => { for (const q of N) { const [a, r] = q.split(',').map(Number); n.add(`${a + dx},${r}`); } }, sayi = /^\d+$/.test(String(no)); let x = 6;
  if (sayi) { koy(noktalar(no, '').n, x); x += String(no).length * 10 + 2; } else if (no === 'VAPUR') { GEMI.forEach((q, r) => [...q].forEach((b, i) => { if (b === '#') n.add(`${x + i},${r + 4}`); })); x += 19; } else { koy(noktalar('', no).n, x - 3); x += enOlc(no) + 5; }
  const sagEn = enOlc(sag.replace('.', '')) + (sag.includes('.') ? 3 : 0); let sx = S - sagEn + 1; const yer = sx - x - 5; koy(noktalar('', ledKisa(yazi, yer)).n, x - 3);
  for (const h of sag) { if (h === ' ') { sx += 3; continue; } if (h === '.') { for (const i of [0, 1]) for (const r of [9, 10]) n.add(`${sx + i},${r}`); sx += 3; continue; } koy(noktalar('', h).n, sx - 3); sx += h === 'İ' || h === 'I' ? 4 : 6; }
  const a = en / S, o = Math.min(3, window.devicePixelRatio || 1), c = kanvas.getContext('2d'), y0 = a * 0.42, daire = (X, Y) => { c.moveTo((X + .5) * a + y0, (Y + .5) * a); c.arc((X + .5) * a, (Y + .5) * a, y0, 0, 7); }, L = new Set(['0,6', '1,6', '2,6', '0,7', '1,7', '2,7', '1,5', '1,8']);
  kanvas.width = Math.round(en * o); kanvas.height = Math.round(a * 14 * o); kanvas.style.width = en + 'px'; kanvas.style.height = a * 14 + 'px'; c.scale(o, o);
  c.fillStyle = 'rgba(255,167,38,.09)'; c.beginPath(); for (let i = 0; i < S; i++) for (let j = 0; j < 14; j++) if (!n.has(`${i},${j}`) && !(lamba && L.has(`${i},${j}`))) daire(i, j); c.fill();
  c.fillStyle = '#ffa726'; c.beginPath(); for (const q of n) { const [i, j] = q.split(',').map(Number); if (i < S) daire(i, j); } c.fill(); if (lamba) { c.fillStyle = LAMBA[lamba]; c.beginPath(); for (const q of L) { const [i, j] = q.split(',').map(Number); daire(i, j); } c.fill(); }
}
