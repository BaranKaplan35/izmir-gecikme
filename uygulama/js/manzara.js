// Körfez: ekranların gökyüzü. Yetişme ihtimalini hava, günün saatini ışık anlatır: sakin deniz rahat, rüzgâr ucu ucuna, fırtına kaçırırsın.
// Her çizim bir kez kurulur, durum değişmedikçe yeniden çizilmez; hareket açılışta birkaç saniye sürer, sonra durur.
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
function gull(x,y,z=1,angle=0,c='#103d47'){
 return `<path transform="translate(${x} ${y}) rotate(${angle}) scale(${z})" fill="${c}" d="M-17-4C-11-6-3-3 0 .1 3-5 9-8 16-7 9-5 4-2 .5 4-3.5.2-8-2.9-17-4Z"/>`
}
function palm(x,y,s,flip=1,c='#094550'){
 return `<g transform="translate(${x} ${y}) scale(${flip*s} ${s})" fill="${c}">
 <path d="M-3 0Q-2-42 8-68L10-68Q2-37 3 0Z"/>
 <g transform="translate(9 -68)">${[-54,-23,10,45,78].map((a,i)=>`<path transform="rotate(${a}) scale(${1-i*.069})" d="M0 0Q17-12 29 6L22 2 21 0 21 2 17 1 15-1 15 1Q7-1 0 0"/> <path transform="rotate(${-a+12}) scale(-${.85+i*.02} .95)" d="M0 0Q17-12 29 6L22 2 21 0 21 2 17 1 15-1 15 1Q7-1 0 0"/>`).join('')}</g></g>`
}
function tower(x,y,s){
 return `<g transform="translate(${x} ${y}) scale(${s})">
 <g fill="#0e4952"><path d="M-16 0l3-82 2-1 2-31H9l2 31 2 1 3 82Z"/><path d="M-11-118q5-2 10-14v-6h2v6q4 12 10 14v2h-22z"/><circle cy="-137" r="1.7"/></g>
 <g fill="#ffdfaa"><path d="M-10-117h16v28h-16z"/><path d="M-13-85H8l3 57h-26Z"/><path d="M-17-28h29v28h-29Z"/></g>
 <path d="M6-117h4v28H6ZM8-85h5l2 57h-4zm3 57h8v28h-8Z" fill="#c57445"/>
 <path d="M-10-119H5l-5-11Z" fill="#31828a"/>
 <g fill="#205563">${repeat(3,i=>`<path transform="translate(${-9+i*5} -104)" d="M0 0v-7q0-4 3-3v10Z"/>`)}
 <path d="M-11-117h22v2h-22zM-12-103h24v2h-24zM-15-91h30l-2 5h-26ZM-17-61h34l-3 5h-28zM-19-32h38l-2 6h-34z"/>
 <path d="M-14-50q6-8 10 0v15h-10zm12 0q6-8 10 0v15h-10zm-1 50h-11v-16q5-12 11 0zm2 0v-16q6-12 11 0v16Z"/></g>
 <g fill="none" stroke="#974a36" stroke-width="1.6"><path d="M-12-83H7v19h-19Z"/><path d="M-15-56H8v20h-23Z"/></g>
 <circle cx="-2.5" cy="-73.5" r="8" fill="#fff8df" stroke="#164251" stroke-width="1.8"/><path d="M-6-76l3.5 3 4-5" stroke="#164251" stroke-width="1.5" fill="none"/>
 <g fill="#fff0cf">${repeat(8,i=>`<path d="M${-14+i*4}-60h2v2h-2zM${-14+i*4}-31h2v2h-2z"/>`)}</g>
 ${[-22,20].map(k=>`<g transform="translate(${k} 0)"><path fill="#114a55" d="M-9-18Q-8-24-1-27v-4h2v4q6 3 7 9zM-11-18h22v3h-22z"/><path fill="#ecad6f" d="M-8-15H7V0H-8z"/><path d="M-6 0v-9q4-8 8 0v9z" fill="#104852"/><path d="M-9-14v14m13-14v14" stroke="#fff1c9" stroke-width="2.2"/></g>`).join('')}
 <path d="M-36-3H34v5H-36Z" fill="#204a4f"/>
 </g>`
}
function ferry(x,y,s){
 return `<g transform="translate(${x} ${y}) scale(${s})">
 <path d="M-116 3Q-61-3-8-2L163-1 93 5 19 4-48 8-28 4Z" fill="#d2f6e8"/>
 <g class="rock">
 <path d="M3-18h150L140 0H21Z" fill="#0a3443"/>
 <path d="M23-18h84l34 13-3 5H20L6-14Z" fill="#145162"/>
 <path d="M16-5h123l-3 5H21Z" fill="#ed6037"/>
 <path fill="#fff8df" d="M11-21v-9h5v-7h10v-15h16v-8h50v-5h18l9 12 8 1v15h6v13h7v7H11Z"/>
 <path d="M11-31h115v-4h-8v-12H26v10H12Z" fill="#f5b360"/>
 <path d="M24-51h108v3H24ZM10-37h124v2H10ZM39-62h71v2H39Z" fill="#123c4d"/>
 <path fill="#0c3e53" d="M92-62h18l5 10H92Zm-57 14h69v10H35ZM14-32h113v10H14Z"/>
 <path stroke="#fff8df" stroke-width="2.1" d="${repeat(12,k=>`M${17+k*9.2}-33v12M${25+k*9.2}-48v10`)}M101-62v11"/>
 <path fill="#45828c" d="M108-48h6v10h-6zm9 0h6v10h-6zM58-32h6v10h-6zm40-29h2l-4 8h-2Z"/>
 <path fill="#123c4d" d="M33-60h13v-11H30ZM68-58h2v-24h-2ZM52-58h2v-10h-2Z"/>
 <path d="M32-66h14" stroke="#e65f37" stroke-width="4"/>
 <path stroke="#164552" d="M56-71h23m-10-7L9-29M69-79l23 14M4-20v-9l13 1m116 1 19-7v12m-5-9v10m-7-8v10" fill="none"/>
 <path fill="#ec5136" d="M68-81c-9-5-12 2-22-2l4 4-3 4c9 3 12-4 21 1ZM17-22H3v3l54 3 96-4v-4l-41 3Z"/>
 <path fill="#fff4da" d="M3-20c62 4 110-1 155-7l-6 10-53 4H11Z"/>
 <path fill="#092f3d" d="M8-16q72 4 148-6l-14 18H19Z"/>
 <g fill="#8cbac1">${repeat(11,i=>`<circle cx="${29+i*10}" cy="${-9-(i>6?i-6:0)}" r="1.35"/>`)}</g>
 <path stroke="#faf1d7" stroke-width="1.2" d="M30-8h23m65-4 19-2"/>
 ${[30,83,124].map((a,i)=>`<circle cx="${a}" cy="${-22-i*.5}" r="4" stroke="#fff8ea" stroke-width="3.3" fill="#123e4e"/><circle cx="${a}" cy="${-22-i*.5}" r="4" stroke="#ee5333" stroke-width="2.65" stroke-dasharray="4.4 1.88" fill="none"/>`).join('')}
 </g>
 <path d="M119 3q15-5 24-4l9-4-2 3 22 1-25 4zm-162-5L-3-3 10-7l-4 3 44 5-30 1Z" fill="#ecf8de"/>
 <path d="M20 7h101L48 10h56l-62 3 41 2" fill="#125166" opacity=".52"/></g>`
}
function houses(y,day,rand){
 let h='';
 for(let x=-3;x<392;){
 const w=6+Math.floor(rand()*11),ht=5+Math.floor(rand()*14),color=['#ef9362','#ffe1ad','#fff3c7','#ed6c4b','#39858a','#468395'][Math.floor(rand()*6)];
 h+=`<g transform="translate(${x} ${y-ht})"><path fill="${color}" d="M0 0h${w}v${ht}H0Z"/><path fill="#195c6b" opacity=".5" d="M0 0h3v${ht}H0Z"/>${rand()>.5?`<path fill="#b75340" d="M-1 0l${w/2+1}-4L${w+1} 0Z"/>`:''}<path stroke="#205766" stroke-width="1.4" stroke-dasharray="2 2" d="${repeat(Math.floor(ht/5),i=>`M4 ${3+i*5}H${w-1}`)}"/></g>`;x+=w;
 }
 return h
}
export const logo = `<svg viewBox="0 0 42 33" width="39" height="31" aria-hidden="true"><circle cx="26" cy="10" r="8" fill="#ffa02f"/><path d="M2 9Q12 9 17 18Q22 7 39 5" fill="none" stroke="#0d3945" stroke-width="4.5" stroke-linecap="round"/><path d="M3 26q5-4 10-.7t10 0 10-.7" fill="none" stroke="#008285" stroke-width="4" stroke-linecap="round"/></svg>`;
export const saatResmi = `<svg class="clockArt" viewBox="0 0 70 74" width="66" height="74" aria-hidden="true"><g transform="rotate(-13 37 41)" stroke="#113e46" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M31 12V8q5-6 10 0v4m-3 4V9m-4 0v7m-4-6h12M53 17l4-4m-6 0 7 6" fill="none"/><circle cx="37" cy="42" r="25" fill="#f58d2b"/><circle cx="35" cy="40" r="25" fill="#ffb948"/><circle cx="35" cy="40" r="20.6" stroke-width="1.8" fill="#fff9ed"/><path d="M35 24v2m0 28v2M19 40h2m28 0h2M35 30v10l9 5" fill="none"/><path d="M35 40l10-9" stroke="#ec6538" stroke-width="1.75"/><circle cx="35" cy="40" r="2.4" stroke="none" fill="#113e46"/><path d="M7 26l-5-3m9-2-3-5M6 32l-4-1" stroke-width="2"/></g></svg>`;

/* ---------- Hava ve ışık ---------- */
const kar = (a, b, o) => a + (b - a) * o, sikis = v => Math.max(0, Math.min(255, Math.round(v)));
const HAVA = {
  ruzgar: c => { const l = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]; return [kar(c[0], l * 0.9 + 14, 0.3), kar(c[1], l * 0.95 + 16, 0.3), kar(c[2], l + 16, 0.3)]; },
  firtina: c => { const l = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]; return [kar(c[0], l * 0.62 + 12, 0.66) * 0.84, kar(c[1], l * 0.74 + 20, 0.66) * 0.86, kar(c[2], l * 0.8 + 28, 0.66) * 0.88]; },
};
const ISIK = { gece: c => [c[0] * 0.27 + 3, c[1] * 0.37 + 11, c[2] * 0.45 + 20], aksam: c => [c[0] * 0.5 + 10, c[1] * 0.5 + 14, c[2] * 0.52 + 24] };
/** Çizimdeki bütün renkleri havaya ve ışığa göre kaydırır. rgb(...) diye yazılanlar (yanan pencereler, ay, yağmur) olduğu gibi kalır */
function boya(s, hava, isik) {
  const f = HAVA[hava], g = ISIK[isik]; if (!f && !g) return s; const M = new Map();
  return s.replace(/#(?:[0-9a-f]{6}|[0-9a-f]{3})\b/gi, m => { let r = M.get(m); if (r) return r; let c = m.length === 4 ? [1, 2, 3].map(i => parseInt(m[i] + m[i], 16)) : [1, 3, 5].map(i => parseInt(m.slice(i, i + 2), 16)); if (f) c = f(c); if (g) c = g(c); r = `rgb(${c.map(sikis).join()})`; M.set(m, r); return r; });
}
const zar = t => () => { t = (t * 16807) % 2147483647; return t / 2147483647; };
/** Gece yanan ışıklar: evlerin pencereleri, kulenin ve vapurun camları */
function yak(s) {
  let n = 0; return s.replace(/stroke="#205766"/g, () => (++n % 5 === 1 || n % 5 === 3 ? 'stroke="#205766"' : 'stroke="rgb(255,211,130)"')).replace(/fill="#fff3ce" opacity/g, 'fill="rgb(250,214,140)" opacity')
    .replace(/fill="#0c3e53"/g, 'fill="rgb(255,204,112)"').replace(/fill="#ffdfaa"/g, 'fill="rgb(247,199,122)"').replace(/fill="#c57445"/g, 'fill="rgb(173,100,58)"').replace(/<circle cx="-2.5" cy="-73.5" r="8" fill="#fff8df"/g, '<circle cx="-2.5" cy="-73.5" r="8" fill="rgb(255,243,206)"');
}
const egik = (s, x, y, a) => `<g transform="translate(${x} ${y}) skewX(${a}) translate(${-x} ${-y})">${s}</g>`;
const ay = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r * 1.75}" fill="rgb(255,236,190)" opacity=".07"/><circle cx="${x}" cy="${y}" r="${r * 1.3}" fill="rgb(255,236,190)" opacity=".09"/><circle cx="${x}" cy="${y}" r="${r}" fill="rgb(255,236,194)"/><g fill="rgb(232,205,154)"><circle cx="${x - r * 0.35}" cy="${y - r * 0.25}" r="${r * 0.2}"/><circle cx="${x + r * 0.28}" cy="${y + r * 0.18}" r="${r * 0.28}"/><circle cx="${x - r * 0.2}" cy="${y + r * 0.48}" r="${r * 0.13}"/></g>`;
/** Rüzgârın gökyüzündeki izi: uzun bir çizgi, ucunda kıvrım */
const esinti = (x, y, u, z = 1, r = '#ffffff') => `<path transform="translate(${x} ${y}) scale(${z})" d="M0 0H${u}c13 0 17-5.500 17-11s-4.500-9.500-9.500-9.500-8 3-8 6.500M${u * 0.28} 8.500h${u * 0.52}" fill="none" stroke="${r}" stroke-width="2.700" stroke-linecap="round" opacity=".82"/>`;
/** Köpüklü dalga sırası: tepesi x ekseninde eşit aralıkla */
function dalgalar(y, h, r, sira) {
  let s = ''; const R = [['#2a9aa2', 5, 52], ['#1c8490', 6.5, 60], ['#136f7f', 8, 70], ['#0d5c6e', 9.5, 82]].slice(0, sira);
  R.forEach(([renk, a, w], j) => {
    const yj = y + 12 + j * 17, k = -30 - r() * w; s += `<path d="M${k} ${yj}q${w / 4} ${-2 * a} ${w / 2} 0${repeat(Math.ceil(480 / w) * 2, () => `t${w / 2} 0`)}V${h + 20}H${k}Z" fill="${renk}"/>`;
    for (let x = k + w / 4; x < 400; x += w) s += `<path d="M${x - w * 0.18} ${yj - a * 0.6}q${w * 0.18} ${-a * 0.95} ${w * 0.38} 0q${-w * 0.19} ${-a * 0.28} ${-w * 0.38} 0Z" fill="#f2fbef" opacity=".92"/>`;
  });
  return s;
}
/** Boş kalan iskele: vapur kalkmış, halatı çözülmüş */
const iskele = (y, z = 1) => `<g transform="translate(0 ${y}) scale(${z})"><g fill="#123c46"><path d="M14 4h8v34h-8zM62 4h8v36h-8zM108 4h8v34h-8z"/></g><path d="M-10-4H130l-7 11H-10Z" fill="#8a6743"/><path d="M-10-4H130v4H-10Z" fill="#c79a63"/><path d="M8-4v10m20-10v10m20-10v10m20-10v10m20-10v10m20-10v10" stroke="#6c4e31" stroke-width="1.400"/><path d="M99-4v-9h-4q0-5 8.500-5t8.500 5h-4v9Z" fill="#103541"/><path d="M103-11q-16 1-22 5-9 5-3 8 9 3 13-2 2-5-8-5-22 1-30 8" stroke="#f0cf97" stroke-width="2" fill="none" stroke-linecap="round"/></g>`;
/** Uzaklaşan vapur: küçük, arkasında izi */
const giden = (x, y, z) => `<path d="M${x - 78} ${y + 3}q34-3 68-2l-12 3q-28 1-56-1Z" fill="#dff5ea" opacity=".75"/>${ferry(x, y, z)}`;

let sayac = 0;
/** Körfez manzarası. gun: her günkü ekran (alçak) ya da ilk açılış (Saat Kuleli) */
function korfez(gun, hava, isik) {
  const day = gun, id = 'k' + ++sayac, rand = zar(day ? 21 : 370), h = day ? 210 : 258, y = h - (day ? 77 : 89), sun = day ? 295 : 286, gr = day ? 39 : 51, gy = y - (day ? 52 : 67), gece = isik === 'gece', karanlik = isik !== 'gunduz', yel = hava === 'ruzgar', bora = hava === 'firtina', e = yel ? -13 : bora ? -22 : 0, r2 = zar(91);
  const pal = (x, yy, s, f) => (e ? egik(palm(x, yy, s, f), x, yy, e) : palm(x, yy, s, f));
  const gok = bora ? '' : gece ? ay(sun, gy, gr * 0.56) : `<circle cx="${sun}" cy="${gy}" r="${gr}" fill="url(#sun${id})"/>`;
  const marti = gece || bora ? '' : yel ? gull(352, day ? 30 : 8, 0.72, 24) + gull(226, day ? 50 : 66, 0.46, -20) : day ? gull(354, 26, 0.72, 13) + gull(322, 6, 0.53, 2) + gull(246, 52, 0.43, -12) : gull(341, 4, 0.93, 10) + gull(370, 22, 0.54, 3) + gull(222, 69, 0.43, -8) + gull(191, 85, 0.58, -13);
  const bulut = `<g fill="#fffaea" opacity="${gece ? 0.5 : 0.94}">
 <path d="M-10 ${y - 50}h131q-12-7-29-6c-11-8-19-3-23-5q-14-21-35-7c-9-1-14 1-18 6H-10Z"/>
 <path d="M390 ${y - 79}h-135l44-4q8-6 23-4 8-9 22-6 11-18 33-11l13-5Z"/>
 <path d="M98 ${y - 38}q20-6 35-4 9-10 24-9 19-20 47 5 10-3 18 3l35 5Z"/></g>`;
  const ekBulut = yel ? `<g fill="#f4f6ee"><path d="M${sun - 62} ${gy + 25}h128q-5-12-22-11-5-17-25-14-12-15-31-4-15-3-20 9-19 0-30 20Z"/><path opacity=".8" d="M-10 ${y - 66}h92q-6-11-21-9-9-15-26-7-12-9-25-2-12-3-20 6Z"/></g>${esinti(16, y - 86, 74, 0.92)}${esinti(132, y - 60, 58, 0.78)}${day ? '' : esinti(176, y - 96, 46, 0.66)}`
    : bora ? `<path d="M-10 ${y - 58}h420v-50q-22-24-52-12-16-24-46-12-24-20-50 2-26-16-46 6-28-14-46 8-26-14-48 8-30-14-52 8-26-8-40 14-22-2-40 12Z" fill="#5d7681" opacity=".55"/><path d="M-10 ${y - 30}q30-9 60-6 14-15 36-10 20-16 46-2 26-10 42 6 22-11 44 2 24-16 48-2 26-10 46 6 26-6 46 2l40 4v18H-10Z" fill="#8fa3a6" opacity=".5"/>` : '';
  const on = day ? `${pal(17, y + 3, 0.64, 1)}${pal(371, y + 4, 0.78, -1)}${pal(348, y + 4, 0.44, 1)}
 <path d="M0 ${y + 6}l37 1 28-4-2-3-63-1ZM390 ${y + 3}h-52l-21-4 73-2Z" fill="#104354"/>` : `${tower(314, y + 4, 1.03)}${pal(254, y + 4, 0.71, -1)}${pal(374, y + 5, 1.12, -1)}${pal(275, y + 4, 0.48, 1)}${pal(345, y + 5, 0.55, 1)}
 <path d="M220 ${y + 3}H390v8H224Z" fill="#164755"/><path d="M217 ${y + 3}H390" stroke="#ffdea0" stroke-width="3"/>
 <path fill="#237588" d="M235 ${y + 13}H390v3h-41l14 3h-62l34 2-18 3h-18l-12-3h-21l26-3-38-1h-28Z"/>`;
  const samandira = day ? `<path d="M-10 ${y + 41}c80-66 164 41 248-9q33-20 78-13" fill="none" stroke="#ffffdf" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="3 7"/>
 <g transform="translate(315 ${y + 19})${yel ? ' rotate(-9)' : ''}"><ellipse cy="1" rx="13" ry="3" fill="#154c60" opacity=".5"/><path d="M0 1v-41" stroke="#103548" stroke-width="3.2" stroke-linecap="round"/><path fill="#f55e36" d="M-1-39q-8-4-17-1t-15 1l5 8-4 9q5 1 14-1t17 1Z"/><circle r="5.5" fill="#ffbb45" stroke="#113f4a" stroke-width="2.5"/></g>` : '';
  const gx = day ? 87 : 41, gyy = day ? y + 39 : y + 42, gz = day ? 0.89 : 1.16;
  const isiklar = karanlik && !bora ? `<g transform="translate(${gx} ${gyy}) scale(${gz})"><path d="M2 4h132l-16 26H24Z" fill="url(#yan${id})"/><g stroke="rgb(255,210,130)" stroke-width="2.600" stroke-linecap="round" opacity=".62"><path d="M22 10h9m13 4h11m-20 5h12m22-9h10m8 5h12m-22 6h9m26-9h8m-16 7h9"/></g><circle cx="69" cy="-83" r="2.300" fill="rgb(255,241,208)"/><circle cx="145" cy="-18" r="2.300" fill="rgb(120,236,170)"/><circle cx="9" cy="-26" r="2.300" fill="rgb(255,104,84)"/></g>` : '';
  const gemi = bora ? `${giden(day ? 196 : 92, y + (day ? 13 : 12), day ? 0.3 : 0.34)}` : yel ? `<g transform="rotate(-2.300 ${gx + 60} ${gyy})">${ferry(gx, gyy, gz)}</g><path transform="translate(${gx} ${gyy}) scale(${gz})" d="M132 2q15-16 33-13-9 3-9 7 12-4 22 1-16 2-22 8Z" fill="#f4fbef"/>` : ferry(gx, gyy, gz);
  const isil = gece ? ['rgb(190,186,160)', 'rgb(255,236,194)', 0.5] : ['#ffce87', '#fff6cb', 0.87];
  let s = `<defs><linearGradient id="water${id}" x2="0" y2="1"><stop stop-color="#4bc6c4"/><stop offset=".5" stop-color="#189eaa"/><stop offset="1" stop-color="#056d80"/></linearGradient><linearGradient id="sun${id}" x2="0" y2="1"><stop stop-color="#ffba4b"/><stop offset=".96" stop-color="#ff8563"/></linearGradient>${karanlik ? `<linearGradient id="yan${id}" x2="0" y2="1"><stop stop-color="rgb(255,200,110)" stop-opacity=".34"/><stop offset="1" stop-color="rgb(255,200,110)" stop-opacity="0"/></linearGradient>` : ''}</defs>
 ${gok}${bulut}${ekBulut}${marti}
 <g transform="translate(0 ${y})">
 <path d="M0-38l46 3 20 6 29-11 17 3 47-9 36 9 33 5 41-12 30 4 41-19 19-5 14 4 17-1V2H0Z" fill="#8dc8c5"/>
 <path d="M0-28l43-9 55 17 24-4 22 1 47-6 45 6 36-12 19 3 40-9 27-12 32-4V0H0Z" fill="#529ba5"/>
 <path fill="#317c89" d="M0-24l62-2 51 18 58-8 34 4 46-7 32-2 64-13 43-1v36H0Z"/>
 ${repeat(64, i => `<rect x="${Math.floor(rand() * 389)}" y="${-8 - Math.floor(rand() * 14)}" width="${2 + Math.floor(rand() * 5)}" height="12" fill="${['#fff3ce', '#b9d9c3', '#fab686'][i % 3]}" opacity=".82"/>`)}
 ${houses(0, day, rand)}
 <path d="M0-2H390V5H0Z" fill="#185668"/>
 </g>
 <rect y="${y}" width="390" height="100" fill="url(#water${id})"/>
 <g class="ripples">${repeat(100, i => `<path d="M${Math.floor(rand() * 420) - 20} ${y + Math.floor(rand() * 74)}h${4 + Math.floor(rand() * 40)}l-9 1.5Z" opacity="${(0.2 + rand() * 0.6).toFixed(1)}" fill="${['#c4f4e8', '#eaffec', '#086779', '#7ae1d2'][i % 4]}"/>`)}
 ${bora ? '' : repeat(22, i => `<path d="M${sun - 8 - Math.floor(rand() * 27)} ${y + 3 * i}h${12 + Math.floor(rand() * 40)}l-8 2Z" opacity="${isil[2]}" fill="${i % 2 ? isil[0] : isil[1]}"/>`)}</g>
 ${yel ? repeat(30, () => { const x = Math.floor(r2() * 400) - 12, yy = y + 8 + Math.floor(r2() * 62), u = 7 + Math.floor(r2() * 11); return `<path d="M${x} ${yy}q${u * 0.5}-5 ${u} 0-${u * 0.45}-1.500-${u} 0Z" stroke="#f6fdf2" stroke-width="1.300" stroke-linejoin="round" fill="#f6fdf2" opacity=".94"/>`; }) : ''}
 ${on}${bora ? gemi + dalgalar(y, h, r2, 4) + iskele(h - (day ? 42 : 44), day ? 0.98 : 1.1) : samandira + gemi}
 ${bora ? '' : `<path d="M-10 ${h - 25}q24 5 72 0t94 4 120-2 114 0l26-4v30H0Z" fill="#0f7686" opacity=".45"/>`}${isiklar}`;
  if (karanlik) s = yak(s); s = boya(s, hava, isik);
  return `<svg viewBox="0 0 390 ${h}" aria-hidden="true" class="bay${yel ? ' yelli' : ''}">${s}</svg>`;
}
/** Yıldızlar yazının arkasına düşmez: harfin üstünde nokta gibi durmasın */
const yildiz = (n, en, boy, t) => { const r = zar(t); return `<g fill="rgb(255,245,216)">${repeat(n, () => { const x = r() * en, y = r() * boy, c = 0.6 + r() * 1.05, o = 0.35 + r() * 0.6; return x > 12 && x < 322 && y > 40 && y < 232 ? '' : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${c.toFixed(2)}" opacity="${o.toFixed(2)}"/>`; })}</g>`; };
const yagmur = (n, en, boy, t) => { const r = zar(t); return `<path d="${repeat(n, () => { const u = 9 + r() * 11; return `M${(r() * (en + 20)).toFixed(0)} ${(r() * boy).toFixed(0)}l${(-u * 0.34).toFixed(1)} ${u.toFixed(1)}`; })}" stroke="rgb(214,231,234)" stroke-width="1.500" stroke-linecap="round" opacity=".38" fill="none"/>`; };
/** Bütün gökyüzünü kaplayan kat: gece yıldız, fırtınada kara bulut ve yağmur */
function kat(hava, isik) {
  const gece = isik === 'gece', bora = hava === 'firtina'; if (!gece && !bora) return '';
  const k = bora ? `<path d="M-10-10H410V96q-26 16-54 5-22 24-62 11-30 26-72 8-32 20-70 1-38 18-72-2-28 16-56 2-22 8-34-3Z" fill="#37505d"/><path d="M-10-10H410V48q-30 18-62 4-26 20-64 6-32 20-74 4-34 18-72-2-36 16-70 0-30 14-54 2-16 6-24 0Z" fill="#2a414e"/>` : '';
  return `<svg class="kat" viewBox="0 0 390 430" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${boya(k, null, isik)}${gece && !bora ? yildiz(120, 390, 262, 77) : ''}${bora ? yagmur(70, 390, 430, 58) : ''}</svg>`;
}
/** Sonuç ekranının koyu başlığı: günbatımı, rüzgâr, fırtına, mehtap */
function batim(hava, isik, sade = false) {
  const gece = isik === 'gece', yel = hava === 'ruzgar', bora = hava === 'firtina', r = zar(41), m = '#fff2cf';
  const tepe = '<path d="M0 105q38-18 102 1t123 4l28-9 16-9 20-1 33 9 20-1 30-17 19-4v77H0Z" fill="#17616b"/><path d="M0 116q49-21 127-1t130-7l39-7 30 7 18-8 12 1 34-10v65H0Z" fill="#26858d"/><path d="M0 112q60 12 118 5t78-1 69 2 83-2 42-3v44H0Z" fill="#45aca8"/>';
  const s = bora ? `${tepe}${repeat(3, j => { const y = 124 + j * 11, a = 4 + j, w = 44 + j * 9, k = -20 - r() * w; let q = `<path d="M${k} ${y}q${w / 4} ${-2 * a} ${w / 2} 0${repeat(Math.ceil(460 / w) * 2, () => `t${w / 2} 0`)}V170H${k}Z" fill="${['#35959a', '#267f88', '#1b6a76'][j]}"/>`; for (let x = k + w / 4; x < 400; x += w) q += `<path d="M${x - w * 0.15} ${y - a * 0.6}q${w * 0.16} ${-a * 0.9} ${w * 0.34} 0q${-w * 0.17} ${-a * 0.25} ${-w * 0.34} 0Z" fill="#eefaf0" opacity=".9"/>`; return q; })}`
    : `${gece ? ay(329, 74, 21) : '<circle cx="329" cy="97" r="43" fill="#ffbb54"/>'}${yel ? '<g fill="#4f9198"><path d="M262 104h142q-6-13-24-11-7-17-28-13-13-14-33-3-15-3-21 9-22 0-36 18Z" opacity=".96"/><path d="M196 60h96q-6-10-21-8-9-13-25-6-11-8-23-1-16 0-27 15Z" opacity=".6"/></g>' + (sade ? '' : esinti(206, 34, 62, 0.8, m)) + esinti(sade ? 214 : 296, sade ? 96 : 58, 48, 0.7, m) : ''}${tepe}<path d="M273 115h98l-39 3 21 3-72 1 19-3Z" fill="${gece ? 'rgb(255,236,194)' : '#ffdf9c'}"${gece ? ' opacity=".75"' : ''}/>${yel ? repeat(13, () => { const x = Math.floor(r() * 390), y = 122 + Math.floor(r() * 24); return `<path d="M${x} ${y}q5-4.500 11 0-5.500-1.500-11 0Z" stroke="#f3fbef" stroke-width="1.200" fill="#f3fbef"/>`; }) : ''}${gece || sade ? '' : yel ? gull(352, 20, 0.6, 24, m) : gull(314, 39, 0.73, 10, m) + gull(348, 22, 0.48, -10, m) + gull(287, 57, 0.43, 24, m)}`;
  return `<svg class="sundown" aria-hidden="true" viewBox="0 0 390 154">${boya(s, bora ? 'ruzgar' : null, gece ? 'gece' : null)}</svg>${gece || bora ? `<svg class="kat" viewBox="0 0 390 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${gece && !bora ? yildiz(96, 390, 215, 19) : ''}${bora ? boya('<path d="M-10-10H410V112q-22 14-46 2-20 17-50 3-26 15-52-2-30 12-52-6-34 9-48-14-34 4-46-20-40 2-44-26-34-2-38-26-44 2-54-23Z" fill="#1f4c58"/><path d="M90-10H410V74q-24 13-48 0-24 15-52 1-28 11-50-5-30 7-44-13-36 4-46-18-42 1-48-26Z" fill="#153c48"/>', 'ruzgar', gece ? 'gece' : null) + yagmur(46, 390, 300, 23) : ''}</svg>` : ''}`;
}

/** Ekranın hâli (yesil, sari, kirmizi, bos) havaya çevrilir */
const HAL = { yesil: 'sakin', sari: 'ruzgar', kirmizi: 'firtina', bos: 'sakin' };
export const hava = hal => HAL[hal] || 'sakin';
/** Manzarayı kutuya çizer. tur: 'ilk' (Saat Kuleli), 'gun' (her gün), 'bas' (koyu başlık), 'sade' (uzun cümleli koyu başlık). Değişen bir şey yoksa dokunmaz */
export function manzara(k, tur, hal, isik) {
  const h = hava(hal), im = `${tur}|${h}|${isik}`; if (!k || k.dataset.im === im) return false; k.dataset.im = im;
  k.innerHTML = tur === 'bas' || tur === 'sade' ? batim(h, isik, tur === 'sade') : kat(h, isik) + korfez(tur === 'gun', h, isik); return true;
}
