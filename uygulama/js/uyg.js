import { Yol, zaman, saatYaz, trenler, metroAralik, varis, sonHiz, ihtimal, hal, ucret } from './hesap.js';
import { Canli } from './canli.js';
import { ledCiz, ledSatir } from './led.js';
import { Harita } from './harita.js';

const $ = s => document.querySelector(s), el = (e, o = {}, ...c) => { const d = document.createElement(e); for (const k in o) k === 'class' ? (d.className = o[k]) : k.startsWith('on') ? (d[k] = o[k]) : o[k] === false || o[k] == null ? 0 : d.setAttribute(k, o[k]); d.append(...c.filter(x => x != null)); return d; };
const TEL = window.Telefon || null;      // Android uygulamasının içindeyken telefonun kendi işleri (titreşim, takip, paylaşma)
const SITE = 'https://barankaplan35.github.io/izmir-gecikme/';
const HAM = 'https://raw.githubusercontent.com/BaranKaplan35/izmir-gecikme/main/';
const EK = { Menemen: 'Menemen’e', Ulukent: 'Ulukent’e', Otogar: 'Otogar’a', Bornova: 'Bornova’ya' };
const TA = { Menemen: 'MENEMEN', Ulukent: 'ULUKENT', Otogar: 'OTOGAR', Bornova: 'BORNOVA' };
const KALKIS = { '602-1': 'Menemen', '602-2': 'Otogar', '748-1': 'Ulukent', '748-2': 'Menemen', '749-1': 'Ulukent', '749-2': 'Menemen', '800-1': 'Menemen', '800-2': 'Bornova' };
const UNDE = ['', '1’inde', '2’sinde', '3’ünde', '4’ünde', '5’inde', '6’sında', '7’sinde', '8’inde', '9’unda', '10’unda'];

const bellek = { oku: () => { try { return JSON.parse(localStorage.getItem('yetisir') || '{}'); } catch { return {}; } }, yaz: o => { try { localStorage.setItem('yetisir', JSON.stringify(o)); } catch { /* gizli sekme */ } } };
const D = { hat: null, yon: null, hedef: {}, taraf: 'k', yuru: {}, kart: 0, bin: {}, cik: {}, ...bellek.oku(), oto: null, tren: null };
const sakla = () => bellek.yaz({ hat: D.hat, yon: D.yon, hedef: D.hedef, taraf: D.taraf, yuru: D.yuru, kart: D.kart, bin: D.bin, cik: D.cik });

let V, M, Y = {}, C, H, zemin;
const yol = () => Y[`${D.hat}-${D.yon}`];

/* ---------- Hedef istasyon ---------- */
/** Bu yönde inilebilecek istasyonlar. Biniş yerine çok yakın olanlar alınmaz. */
function hedefler(y) {
  return y.aktarma.map((a, i) => ({ ...a, i, s: y.durak[a.durak][2], d: y.durak[a.durak][1], ad: (a.tur === 'izban' ? V.izban : V.metro).ist.find(x => x[0] === a.ist)[1] })).filter(a => a.s > 3600 && !(a.d === 'Son Direk'));
}
function hedef() {
  const L = hedefler(yol()), k = `${D.hat}-${D.yon}`, kayitli = L.find(a => `${a.tur}${a.ist}-${a.durak}` === D.hedef[k]);
  if (kayitli) return kayitli;
  const son = L.filter(a => a.ad === yol().son);       // varılan ilçenin istasyonu; iki durağı varsa önce varılan
  return son[0] || L.at(-1);
}
/** Durak adı; istasyonun adı içinde geçmiyorsa parantezde yazılır */
const durakAd = a => { const d = a.d.replace('Aktarma Merkezi', 'Aktarma'), m = a.tur === 'metro' && !/metro/i.test(d) ? ' metro' : ''; return d.includes(a.ad) ? d + m : `${d} (${a.ad}${m || ' İZBAN'})`; };
const yuruDk = h => D.yuru[`${h.tur}${h.ist}-${h.durak}`] ?? Math.max(2, Math.round(1.5 + h.m * 1.35 / 75));
/** O istasyondaki tren yönleri: adları son istasyonlardan değil, yolcunun bildiği yerlerden */
const tarafAd = (h, t) => h.tur === 'metro' ? '' : t === 'k' ? (h.ad === 'Menemen' ? 'Aliağa yönü' : 'Menemen, Aliağa yönü') : 'İzmir yönü';

/* ---------- Otobüslerin varışı ---------- */
/** Konum yaklaşık dakikada bir yenileniyor; arada otobüsün tablodaki hızla yürüdüğünü varsay (en çok 80 saniye) */
function tahminiYer(o, t = Date.now()) {
  const y = Y[`${o.hat}-${o.yon}`]; if (o.s < 150 || !M) return o.s; const p = M.tablo[`${o.hat}-${o.yon}`], g = Math.min(o.yok ? 360 : 80, (t - o.t) / 1000);
  return Math.min(y.uz, o.s + g / p[Math.min(p.length - 1, Math.floor(o.s / M.parca))]);
}
function gelisler(h, t = Date.now()) {
  const y = yol(), z = zaman(t), O = [], K = V.hat[D.hat].kalkis[z.tarife][D.yon].filter(k => k >= z.dk - 2);
  let sira = 0;
  for (const o of C.hattaki(D.hat, D.yon).sort((a, b) => b.s - a.s)) {
    if (o.s > h.s + 60) continue;
    if (o.s < 150) {                                     // ilk durakta bekliyor: sıradaki kalkışa ata
      const k = K[sira++]; if (k === undefined) continue; const v = varis(M, y, t, 0, h.s);
      O.push({ id: o.id, o, bekliyor: k, en: k - z.dk + v.en / 60, orta: k - z.dk + v.orta / 60, gec: k - z.dk + 2 + v.gec / 60 }); continue;
    }
    const v = varis(M, y, o.t, o.s, h.s, sonHiz(M, y, o.iz)), g = Math.min(o.yok ? 360 : 90, (t - o.t) / 1000), d = s => Math.max(0, s - g) / 60;
    if (o.yok && v.orta < g - 60) continue;              // görünmeyen otobüs çoktan geçmiş olmalı
    O.push({ id: o.id, o, en: d(v.en), orta: d(v.orta), gec: Math.max(0.4, d(v.gec)) });
  }
  if (!O.length) for (const k of K.slice(0, 3)) { const v = varis(M, y, t, 0, h.s); O.push({ id: 'k' + k, kalkis: k, en: k - z.dk + v.en / 60, orta: k - z.dk + v.orta / 60, gec: k - z.dk + 2 + v.gec / 60 }); }
  return O.sort((a, b) => a.orta - b.orta);
}
const nerede = g => {
  if (g.kalkis) return `${KALKIS[`${D.hat}-${D.yon}`]} kalkışı ${saatYaz(g.kalkis)}`;
  if (g.bekliyor) return 'İlk durakta bekliyor';
  const n = yol().neresi(tahminiYer(g.o)); return g.o.yok ? `Tahminen ${n.ad} yakınında` : n.var ? `${n.ad} durağında` : `${n.ad} yakınında`;
};

/* ---------- Ana ekran ---------- */
const susmaDk = o => Math.max(1, Math.round((Date.now() - o.son) / 6e4));
const dkYaz = d => { const m = Math.round(d); return m >= 60 ? `${Math.floor(m / 60)} sa ${m % 60} dk` : `${m} dk`; };
let eskiHal = '';
function ciz() {
  if (!V || document.body.dataset.ekran !== 'ana' && !genis()) return;
  if (!D.hat || !yol()) return;
  const t = Date.now(), z = zaman(t), h = hedef(), y = yol(), yu = yuruDk(h), G = gelisler(h, t);
  $('#yon').textContent = `${y.son} yönü`;
  // Seçili otobüs: kullanıcının seçtiği, yoksa ilk varacak olan
  let sec = G.find(g => g.id === D.oto) || G[0];
  const varis50 = sec ? sec.orta + yu : null;
  // Trenler
  const izban = h.tur === 'izban', T = izban ? trenler(V.izban, h.ist, D.taraf).filter(x => x.dk >= z.dk - 0.2) : [];
  const P = T.map(x => ({ ...x, kal: x.dk - z.dk, p: sec ? ihtimal(sec, x.dk - z.dk - yu) : null }));
  let hed = P.find(x => x.dk === D.tren) || (sec ? P.find(x => x.p >= 0.07) : P[0]); if (D.tren && hed?.dk !== D.tren) D.tren = null;
  yaz(sec, h, hed, P, yu, varis50, z);
  makas(sec, hed, yu, h);
  // Tren listesi
  const bas = P.indexOf(hed), L = P.slice(Math.max(0, bas - 1), Math.max(0, bas - 1) + 4);
  liste('#trenler', izban ? L.map(x => {
    const s = x.p === null ? 'bos' : hal(x.p), pay = sec ? x.kal - varis50 : 0;
    return el('li', { class: x === hed ? 'secili' : '' }, el('button', { type: 'button', 'aria-pressed': x === hed, onclick: () => { D.tren = x.dk; ciz(); } },
      el('span', { class: 'lamba', 'data-hal': s }), el('span', { class: 'saat' }, saatYaz(x.dk)), el('span', { class: 'ad' }, x.son),
      el('span', { class: 'sag' }, el('b', {}, x.p === null ? '' : { yesil: 'Yetişirsin', sari: 'Ucu ucuna', kirmizi: 'Kaçar' }[s]), x.p === null ? '' : Math.abs(pay) < 0.5 ? 'pay yok' : pay > 0 ? `${dkYaz(pay)} pay` : `${dkYaz(-pay)} geç`)));
  }) : [el('li', { class: 'bosluk' }, metroYazi(z))], izban ? `Bu yöne bugün başka tren yok. İlk tren ${saatYaz(trenler(V.izban, h.ist, D.taraf)[0].dk)}.` : '');
  // Otobüs listesi
  liste('#otobusler', G.slice(0, 5).map(g => el('li', { class: g === sec ? 'secili' : '' }, el('button', { type: 'button', 'aria-pressed': g === sec, onclick: () => { D.oto = g.id; D.tren = null; ciz(); } },
    el('span', { class: 'nokta' }), el('span', { class: 'ad' }, nerede(g), g.bekliyor ? el('small', {}, `${saatYaz(g.bekliyor)} seferi`) : g.kalkis ? el('small', {}, 'Tarifeye göre, canlı değil') : g.o.yok ? el('small', {}, `Yeri ${susmaDk(g.o)} dakikadır gelmiyor`) : null),
    el('span', { class: 'sag' }, el('b', {}, dkYaz(g.orta)), `${saatYaz(z.dk + g.orta)} ${h.d === y.durak.at(-1)[1] ? 'varış' : 'durakta'}`)))), 'Şu an bu yöne giden otobüs görünmüyor.');
  takipYaz(sec, h, yu); kartYaz(h, z);
  $('#yuru').textContent = `${yu} dk`; $('#yuru-ac').textContent = `${h.d} durağından`;
  $('#dipnot').textContent = `Otobüsün yeri canlı, dakikada bir yenileniyor. Tren saatleri tarifeden; tren gecikirse bunu göremiyoruz.${M.bilgi?.sefer < 400 ? ` Varış tahmini şimdilik ${M.bilgi.sefer} seferlik kayıttan öğrendi, her gün biraz daha düzelecek.` : ''} Veri: İzmir Büyükşehir Belediyesi Açık Veri Portalı.`;
}
const metroYazi = z => { const a = metroAralik(V.metro, z.tarife, z.dk); return a ? `Metro şu an ${String(a).replace('.', ',')} dakikada bir geliyor.` : 'Metro şu an çalışmıyor. İlk sefer 06.00.'; };
function yaz(sec, h, hed, P, yu, v50, z) {
  let k, c, s = 'bos'; const saat = d => saatYaz(d), sonraki = hed && P[P.indexOf(hed) + 1];
  const kes = C.hata >= 1 && !(C.okundu[D.hat] > Date.now() - 120e3);
  if (!C.okundu[D.hat] && !C.hata) { k = 'Bakıyorum'; c = 'Otobüslerin yeri geliyor.'; }
  else if (!sec) { k = 'Sefer yok'; c = `${D.hat} bugün bu yöne artık kalkmıyor.`; }
  else if (h.tur === 'metro') { const a = metroAralik(V.metro, z.tarife, z.dk + v50); if (a) { s = 'yesil'; k = 'Bekletmez'; c = `${saat(z.dk + v50)} gibi perondasın. Metro ${String(a).replace('.', ',')} dakikada bir geliyor.`; } else { s = 'kirmizi'; k = 'Metro yok'; c = `${saat(z.dk + v50)} gibi varırsın, metro o saatte çalışmıyor.`; } }
  else if (!hed) { s = 'kirmizi'; k = 'Tren kalmadı'; c = `${saat(z.dk + v50)} gibi perondasın, bu yöne giden son tren o zamana kadar kalkmış olur.`; }
  else {
    const pay = hed.kal - v50, ad = `${saat(hed.dk)} ${hed.son}`; s = hal(hed.p);
    const m = Math.max(1, Math.round(Math.abs(pay)));
    if (s === 'yesil') { k = 'Yetişirsin'; c = `${saat(z.dk + v50)} gibi perondasın, ${ad} trenine ${m} dakika var.`; }
    else if (s === 'sari') { k = 'Ucu ucuna'; c = `${ad} treni için ${pay >= 0.5 ? `payın ${m} dakika` : pay > -0.5 ? 'hiç payın yok' : `${m} dakika geride kalıyorsun`}. Böyle 10 seferin ${UNDE[Math.max(1, Math.min(9, Math.round(hed.p * 10)))]} yetişilir.${sonraki ? ` Kaçırırsan ${saat(sonraki.dk)} var.` : ''}`; }
    else { k = 'Yetişemezsin'; c = `${ad} treninden ${m} dakika sonra perondasın.${sonraki ? ` Sonraki ${saat(sonraki.dk)}, ${dkYaz(Math.max(0, sonraki.kal - v50))} beklersin.` : ' Bu yöne başka tren yok.'}`; }
  }
  if (sec?.kalkis && s !== 'bos') c = `${kes ? 'Canlı konum gelmiyor, tarifeye bakıyorum. ' : 'Yolda otobüs yok. '}${saat(sec.kalkis)} seferine binersen: ` + c[0].toLocaleLowerCase('tr') + c.slice(1);
  else if (sec?.bekliyor && s !== 'bos') c = `${saat(sec.bekliyor)} seferi kalkmak üzere. ` + c;
  else if (sec?.o?.yok && susmaDk(sec.o) >= 2) c = `Otobüsün yeri ${susmaDk(sec.o)} dakikadır gelmiyor, tahmin ediyorum. ` + c;
  const S = $('.sinyal'); if (S.dataset.hal !== s) S.dataset.hal = s;
  if ($('#karar').textContent !== k) { $('#karar').textContent = k; oturt(); } if ($('#cumle').textContent !== c) $('#cumle').textContent = c;
  if (eskiHal !== s) { eskiHal = s; cubuk(); }
}
/** Karar sözcüğünü satıra tam oturt */
function oturt() { const k = $('#karar'); k.style.fontSize = '100px'; const g = document.createRange(); g.selectNodeContents(k); const w = g.getBoundingClientRect().width, en = k.parentNode.clientWidth; if (w) k.style.fontSize = Math.min(136, Math.floor(100 * en / w * 0.985)) + 'px'; }

/* ---------- Makas ---------- */
let mk = null;
function makas(sec, hed, yu, h) {
  const K = $('#makas'), W = K.clientWidth; if (!W) return;
  if (!mk) { K.innerHTML = '<svg></svg><div class="isaret oto"><canvas></canvas></div><div class="isaret tren"></div>'; mk = { s: K.firstChild, o: K.children[1], t: K.children[2], no: 0 }; }
  mk.o.hidden = !sec; mk.t.hidden = !hed; if (!sec) { mk.s.innerHTML = ''; return; }
  if (mk.no !== D.hat) { mk.no = D.hat; ledCiz(mk.o.firstChild, D.hat, '', 38); }
  const xi = W - 20, yO = 36, yT = 128, yI = 82, xJ = xi - 70, b = sec.orta + yu, ge = sec.gec + yu, en = Math.max(yu, sec.en + yu), tr = hed ? hed.kal : null;
  let mx = Math.max(ge, tr ?? 0) + 1.5; mx = [10, 15, 20, 30, 40, 60, 90, 120, 240].find(a => a >= mx) || mx;
  const X = d => xi - Math.max(0, d) * (xi - 26) / mx, yy = (x, y0) => { if (x <= xJ) return y0; const u = Math.min(1, (x - xJ) / (xi - xJ)); return y0 + (yI - y0) * u * u * (3 - 2 * u); };
  const iz = (a, z, y0) => { z = Math.min(z, xi - 9); if (z <= a) return ''; let p = `M${a.toFixed(1)} ${yy(a, y0).toFixed(1)}`; if (a < xJ) p += `H${Math.min(xJ, z).toFixed(1)}`; for (let x = Math.max(a, xJ) + 2; x < z; x += 2) p += `L${x.toFixed(1)} ${yy(x, y0).toFixed(1)}`; return p + `L${z.toFixed(1)} ${yy(z, y0).toFixed(1)}`; };
  const xb = X(b), xt = tr === null ? null : X(tr), ad = mx <= 15 ? 5 : mx <= 40 ? 10 : 20; let tik = ''; for (let d = ad; d < mx; d += ad) tik += `<path d="M${X(d)} 156v5" stroke="currentColor" stroke-width="1.5" opacity=".6"/><text x="${X(d)}" y="174" text-anchor="middle" opacity=".85">${d}${d + ad >= mx ? ' dk' : ''}</text>`;
  let pay = ''; if (xt !== null) { const a = Math.min(xb, xt), z = Math.max(xb, xt), f = tr - b, m = Math.round(Math.abs(f)), y = m < 1 ? 'aynı anda' : f >= 0 ? `${m} dk pay` : `${m} dk geç`, dar = z - a < 92, son = z > xi - 34 ? xi - 34 : z; pay = `<path d="M${a} 60v44M${z} 60v44M${a} 82H${z}" stroke="currentColor" stroke-width="2" fill="none" opacity=".9" /><text class="pay" x="${dar ? a - 10 : (a + Math.min(z, son)) / 2}" y="${dar ? 87 : 75}" text-anchor="${dar ? 'end' : 'middle'}" style="font-weight:700;font-size:17px">${y}</text>`; }
  mk.s.innerHTML = `<g fill="none" stroke="currentColor" stroke-linecap="round"><path d="${iz(0, X(yu), yO)}" stroke-width="3" opacity=".62"/><path d="${iz(X(yu), xi, yO)}" stroke-width="3.500" stroke-dasharray="0.1 7" opacity=".95"/><path d="${iz(0, xi, yT)}" stroke-width="3" opacity=".62"/><path d="${iz(X(ge), X(en), yO)}" stroke-width="28" opacity=".2" stroke-linecap="butt"/></g>${pay}<circle cx="${xi}" cy="${yI}" r="8" fill="none" stroke="currentColor" stroke-width="4"/>${tik}`;
  const xo = Math.min(xb, X(yu)); mk.o.style.transform = `translate(${xo}px,${yy(xo, yO)}px)`; if (xt !== null) { mk.t.textContent = saatYaz(hed.dk); mk.t.style.transform = `translate(${xt}px,${yy(xt, yT)}px)`; }
}
function liste(k, L, bos) { const u = $(k), a = document.activeElement, i = u.contains(a) ? [...u.children].findIndex(c => c.contains(a)) : -1; u.replaceChildren(...(L.length ? L : [el('li', { class: 'bosluk' }, bos)])); if (i >= 0) u.children[i]?.querySelector('button')?.focus({ preventScroll: true }); }

/** Ekranın üst şeridi ve telefonun saat, pil, gezinme yazıları ekranın rengine uyar */
function cubuk() {
  const koyu = matchMedia('(prefers-color-scheme:dark)').matches, S = $('.sinyal'), ana = document.body.dataset.ekran === 'ana', h = ana ? S.dataset.hal : 'bos';
  const renk = h === 'bos' ? 'var(--peron)' : getComputedStyle(S).getPropertyValue('--z').trim();
  document.documentElement.style.setProperty('--serit', renk); document.querySelector('meta[name=theme-color]').content = h === 'bos' ? getComputedStyle(document.body).backgroundColor : renk;
  TEL?.cubuk(h === 'bos' ? koyu : h !== 'sari', koyu);
}

/* ---------- Kart: ne kadar bakiye gerekir ---------- */
const tl = x => x.toFixed(2).replace('.', ',');
const tlYaz = (k, x) => { const t = tl(x); if (k.dataset.t !== t) { k.dataset.t = t; k.replaceChildren(t, el('small', {}, 'TL')); } };
function kartKur() {
  const U = V.ucret, h = hedef(), k = `${D.hat}-${D.yon}`, K = U.km[k], y = yol(), sec = (id, L, v, f) => { const s = $(id); s.replaceChildren(...L.map(([d, a]) => el('option', { value: d, selected: String(d) === String(v) }, a))); s.onchange = e => { f(e.target.value); sakla(); ciz(); }; };
  sec('#kart-tur', U.kart.map((a, i) => [i, a]), D.kart, v => { D.kart = +v; });
  $('#u-bin-satir').hidden = !K; if (K) { const L = y.durak.map((d, i) => [i, d[1]]).filter(([i]) => i < h.durak); if (!(D.bin[k] < h.durak)) D.bin[k] = 0; sec('#u-bin', L, D.bin[k], v => { D.bin[k] = +v; }); }
  const tren = h.tur === 'izban'; $('#u-cik-satir').hidden = !tren;
  if (tren) { const i = U.izban.findIndex(x => x[0] === h.ist), L = D.taraf === 'k' ? U.izban.slice(0, i).reverse() : U.izban.slice(i + 1); sec('#u-cik', [['', 'Seç'], ...L.map(x => [x[0], x[1]])], L.some(x => x[0] === D.cik[D.taraf]) ? D.cik[D.taraf] : '', v => { D.cik[D.taraf] = +v || null; }); }
}
function kartYaz(h, z) {
  const U = V.ucret, k = `${D.hat}-${D.yon}`, tren = h.tur === 'izban', u = ucret(U, D.hat, D.yon, D.kart, D.bin[k] ?? 0, h.durak, h.tur, h.ist, tren ? D.cik[D.taraf] : null, z.dk);
  tlYaz($('#u-oto'), u.bloke); tlYaz($('#u-tren'), u.kartta); $('#u-tren-yazi').textContent = tren ? 'Trene de geçeceksen' : 'Metroya da geçeceksen';
  const n = [];
  if (u.yari) n.push(`Halk Taşıt saatindesin, otobüs${tren ? '' : ' ve metro'} yarı fiyat.`);
  if (u.mesafeli) n.push(`${D.hat} binişte son durağa kadar olan ücreti bloke eder. İnerken kartını iade cihazına okut, fazlası geri gelir.`);
  if (tren) n.push(u.mesafeli ? 'İZBAN turnikesi de aynı şekilde çalışır.' : 'İZBAN turnikesi en uzak istasyonun ücretini bloke eder. Trenden inince kartını iade cihazına okut, fazlası geri gelir.');
  n.push(u.aktarma ? 'Otobüse bindikten sonra 90 dakika içinde geçersen aktarma sayılır.' : 'Bu hatta aktarma indirimi yok.');
  const yaz = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };
  yaz('#u-not', n.join(' ')); $('#u-toplam').hidden = u.toplam === null; if (u.toplam !== null) yaz('#u-toplam', u.trenTutar ? `Yolculuğun tutarı ${tl(u.toplam)} TL. Otobüs ${tl(u.oto)}, ${tren ? 'tren' : 'metro'} ${tl(u.trenTutar)}.` : `Yolculuğun tutarı ${tl(u.toplam)} TL, ${tren ? 'tren' : 'metro'} aktarmaya dahil.`);
  const g = t => { const [y, a, d] = t.split('-').map(Number); return `${d} ${['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'][a - 1]} ${y}`; };
  yaz('#u-tarih', `İzmirim Kart tarifesi, ${g(U.gecerli)}. Son bakılan gün ${g(U.bakildi)}.`);
}

/* ---------- İnerken haber ver (yalnızca Android uygulamasında) ---------- */
function takipYaz(sec, h, yu) {
  if (!TEL) return; const b = $('#takip-dugme'), p = $('#takip-yazi'), d = JSON.parse(TEL.takip() || 'null'), hazir = sec && !sec.kalkis; $('#takip').hidden = false;
  const ad = d ? 'Takibi bitir' : 'İnerken haber ver', yazi = d ? `${d.hat} izleniyor. Ekranı kapatabilirsin, ${d.durak} durağına yaklaşınca titreyeceğim.${d.bildirim ? '' : ' Bildirim izni kapalı, yalnızca titreşimle haber verebilirim.'}` : hazir ? 'Ekranı kapatsan da otobüsünü izlerim. Durağa yaklaşınca titrerim, trenin kaçacaksa haber veririm.' : 'Otobüs yola çıkınca açılır.';
  if (b.textContent !== ad) { b.textContent = ad; b.className = d ? 'dugme ikinci' : 'dugme'; } b.disabled = !d && !hazir; if (p.textContent !== yazi) p.textContent = yazi;
  b.onclick = () => { d ? TEL.takipBitir() : TEL.takipBaslat(JSON.stringify({ hat: D.hat, yon: D.yon, oto: sec.id, s: h.s, durak: h.d, tur: h.tur, ist: h.ist, taraf: D.taraf, yuru: yu, tren: D.tren })); setTimeout(ciz, 300); };
}

/* ---------- Seçim ekranı ve ayarlar ---------- */
const panoEn = () => (genis() ? Math.max(380, Math.min(440, innerWidth * 0.46)) - (innerHeight < document.querySelector('#sec').scrollHeight ? 8 : 0) : document.documentElement.clientWidth) - 40 - 28;
/** Bugün o yöne sıradaki kalkış; bugünlük bittiyse yarının ilk seferi */
function sirada(h, y) { const z = zaman(), K = V.hat[h].kalkis[z.tarife][y], k = K.find(k => k >= z.dk); return saatYaz(k ?? V.hat[h].kalkis[zaman(Date.now() + 864e5).tarife][y][0]); }
let panoSaat = '';
function secimKur() {
  const en = panoEn(); panoSaat = saatYaz(zaman().dk);
  for (const [grup, L] of Object.entries({ gelen: ['748-1', '749-1', '602-2', '800-2'], giden: ['748-2', '749-2', '602-1', '800-1'] })) {
    const k = document.querySelector(`[data-grup=${grup}]`); k.replaceChildren();
    for (const a of L) { const [h, y] = a.split('-'), c = el('canvas'), son = Y[a].son, s = sirada(h, y); k.append(el('button', { type: 'button', 'aria-label': `${h}, ${EK[son]}, sıradaki kalkış ${s}`, onclick: () => sec(+h, +y) }, c)); ledSatir(c, h, TA[son], s, en); }
  }
}
function sec(h, y) { D.hat = h; D.yon = y; D.oto = D.tren = null; sakla(); kur(); git('ana'); C.bir = true; }
function kur() {
  if (!yol()) return; const L = hedefler(yol()), h = hedef(), k = `${D.hat}-${D.yon}`;
  ledCiz($('#degistir canvas'), D.hat, '', 62);
  $('#istasyon').replaceChildren(...L.map(a => el('option', { value: `${a.tur}${a.ist}-${a.durak}`, selected: a.i === h.i }, durakAd(a))));
  $('#istasyon').onchange = e => { D.hedef[k] = e.target.value; D.tren = D.oto = null; sakla(); kur(); ciz(); };
  const T = $('#taraf'); T.hidden = h.tur === 'metro'; T.replaceChildren(...['k', 'g'].map(t => el('button', { type: 'button', 'aria-pressed': D.taraf === t, onclick: () => { D.taraf = t; D.tren = null; sakla(); kur(); ciz(); } }, tarafAd(h, t))));
  kartKur();
}
/** Telefonun konumunu otobüslerin yeriyle karşılaştırır; konum telefondan çıkmaz */
async function bul() {
  const d = $('#bul-durum'), k = $('#bul-aday'), b = $('#bul'); k.replaceChildren(); b.disabled = true; d.textContent = 'Konumun alınıyor.';
  const p = await new Promise(r => (navigator.geolocation ? navigator.geolocation.getCurrentPosition(r, () => r(null), { enableHighAccuracy: true, timeout: 15000, maximumAge: 8000 }) : r(null)));
  if (!p) { d.textContent = 'Konum alınamadı. Konum iznini aç ya da yukarıdan otobüsünü seç.'; b.disabled = false; return; }
  d.textContent = 'Yakınındaki otobüslere bakıyorum.';
  for (const h of [748, 749, 602, 800]) if (!(C.okundu[h] > Date.now() - 20e3)) { await C.oku(h); await new Promise(r => setTimeout(r, 1250)); }
  const { latitude: e, longitude: l, heading: ac, speed: hiz } = p.coords, A = [];
  for (const o of C.oto.values()) {
    const y = Y[`${o.hat}-${o.yon}`], s = tahminiYer(o), m = y.yer(e, l, s); if (m === null) continue;
    if (ac != null && !Number.isNaN(ac) && hiz > 2.5) { const f = Math.abs((((90 - y.nokta(m)[2] * 180 / Math.PI) - ac) % 360 + 540) % 360 - 180); if (f > 75) continue; }
    const u = Math.abs(m - s); if (u < 1100) A.push({ o, u });
  }
  A.sort((a, c) => a.u - c.u); b.disabled = false;
  d.textContent = A.length ? 'Bunlardan biri olmalı. Seninkine dokun.' : 'Yakınında bu dört hattan otobüs görünmüyor.';
  const en = panoEn(); k.replaceChildren(...A.slice(0, 4).map(({ o }) => { const c = el('canvas'), son = Y[`${o.hat}-${o.yon}`].son; ledSatir(c, o.hat, TA[son], '', en); return el('button', { type: 'button', 'aria-label': `${o.hat}, ${EK[son]}`, onclick: () => { sec(o.hat, o.yon); D.oto = o.id; ciz(); } }, c); }));
}
const adim = f => { const h = hedef(), k = `${h.tur}${h.ist}-${h.durak}`; D.yuru[k] = Math.max(1, Math.min(20, yuruDk(h) + f)); sakla(); ciz(); };

/* ---------- Harita ---------- */
const genis = () => innerWidth >= 760;
let haritaSec = null;
async function haritaKur() {
  if (H || !V) return; if (!zemin) zemin = await (await fetch('zemin.json')).json(); if (H) return;
  H = new Harita($('#harita-kutu'), zemin, V, Y, id => { haritaSec = id; haritaYaz(); });
  document.querySelectorAll('[data-y]').forEach(b => (b.onclick = () => H.yakinlas(+b.dataset.y)));
  haritaOdak(); haritaYaz();
}
function haritaOdak() { if (!H) return; const y = yol(); H.sigdir(y ? y.P : [...Y['748-1'].P, ...Y['800-1'].P], genis() ? [60, 60, 60] : [30, 44, 130]); }
function haritaYaz() {
  if (!H || (!genis() && document.body.dataset.ekran !== 'harita')) return;
  const O = [...C.oto.values()].map(o => ({ id: o.id, hat: o.hat, yon: o.yon, s: tahminiYer(o), sec: o.id === haritaSec || (haritaSec === null && o.id === D.oto) }));
  H.guncelle(O, zaman().dk, yol() ? `${D.hat}-${D.yon}` : null);
  const o = O.find(x => x.id === haritaSec), k = $('#harita-bilgi'); if (haritaSec && !o) haritaSec = null;
  if (o) { const y = Y[`${o.hat}-${o.yon}`], n = y.neresi(o.s), im = `${o.id}|${n.ad}|${n.var}`; if (k.dataset.im !== im) { k.dataset.im = im; k.replaceChildren(el('strong', {}, `${o.hat}, ${EK[y.son]} gidiyor`), `${n.ad} ${n.var ? 'durağında' : 'yakınında'}. `, el('button', { type: 'button', class: 'yazi-dugme', onclick: () => { sec(o.hat, o.yon); D.oto = o.id; ciz(); } }, 'Bu otobüsteyim')); } }
  else {
    const son = Math.max(0, ...Object.values(C.okundu)), hal = C.hata && son < Date.now() - 120e3 ? 'kesik' : C.oto.size ? 'var' : Object.keys(C.okundu).length > 3 ? 'yok' : 'bekle';
    if (k.dataset.im !== hal) { k.dataset.im = hal; k.replaceChildren(hal === 'var' ? el('div', { class: 'aciklama' }, el('span', {}, el('i', { class: 'o' }), 'Otobüs, canlı'), el('span', {}, el('i', { class: 't' }), 'Tren, tarifeye göre'), el('span', {}, 'Bir otobüse dokun.')) : { kesik: 'Canlı konum gelmiyor. Trenler tarifeye göre çiziliyor.', yok: 'Şu an yolda otobüs yok.', bekle: 'Otobüsler yükleniyor.' }[hal]); }
  }
}

/* ---------- Sayfalar ---------- */
async function git(ek, it = true) {
  if (ek === 'ana' && !yol()) ek = 'sec';
  for (const e of document.querySelectorAll('.ekran')) e.hidden = e.id !== ek; document.body.dataset.ekran = ek;
  for (const a of document.querySelectorAll('#alt a')) { const s = a.dataset.git === (ek === 'sec' ? 'ana' : ek === 'defter' ? 'kayit' : ek); s ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); }
  const kok = { ana: '', sec: '#sec', harita: '#harita', kayit: '#kayit', defter: '#defter' }[ek]; if (location.hash !== kok) history[it ? 'pushState' : 'replaceState'](null, '', kok || location.pathname + location.search);
  if (ek !== 'harita') scrollTo(0, 0);
  if (ek === 'ana') { kur(); ciz(); oturt(); } if (ek === 'harita' || genis()) { await haritaKur(); H?.boyut(); if (ek === 'harita' || ek === 'ana') haritaOdak(); haritaYaz(); }
  if (ek === 'kayit') (await import('./kayit.js')).kayitKur($('#kayit'), { HAM, M }); if (ek === 'defter') (await import('./defter.js')).defterKur($('#defter'));
  if (C) C.bir = true; cubuk();
}
const adres = () => ({ '#harita': 'harita', '#kayit': 'kayit', '#defter': 'defter', '#sec': 'sec' }[location.hash] || 'ana');

async function basla() {
  const [v, m] = await Promise.all([fetch('veri.json').then(r => r.json()), fetch('model.json').then(r => r.json())]); V = v; M = m;
  for (const h in V.hat) for (const y in V.hat[h].yon) Y[`${h}-${y}`] = new Yol(h, y, V.hat[h].yon[y]);
  if (D.hat && !yol()) D.hat = null;
  C = new Canli(Y, () => { ciz(); haritaYaz(); }); window.__uyg = { C, D, get V() { return V; }, get M() { return M; }, Y, ciz };
  await document.fonts?.ready; secimKur();
  document.querySelectorAll('#alt a').forEach(a => (a.onclick = e => { e.preventDefault(); git(a.dataset.git); }));
  $('#degistir').onclick = $('#degistir2').onclick = () => git('sec'); $('#bul').onclick = bul; $('#yuru-az').onclick = () => adim(-1); $('#yuru-cok').onclick = () => adim(1);
  addEventListener('popstate', () => git(adres(), false)); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', cubuk); let bt; addEventListener('resize', () => { clearTimeout(bt); bt = setTimeout(() => { secimKur(); oturt(); ciz(); H?.boyut(); }, 120); });
  const bak = () => document.body.dataset.ekran;
  C.baslat(() => (bak() === 'harita' || genis() ? [748, 749, 602, 800].sort((a, b) => (b === D.hat) - (a === D.hat)) : bak() === 'ana' && D.hat ? [D.hat] : []), () => (bak() === 'harita' || genis() ? 14000 : 13000));
  setInterval(() => { if (document.hidden) return; ciz(); if (document.body.dataset.ekran === 'sec' && panoSaat !== saatYaz(zaman().dk)) secimKur(); }, 1000); setInterval(() => { if (!document.hidden) haritaYaz(); }, 500);
  if (TEL) { const b = () => { const [u, a] = TEL.bosluk().split(','), s = document.documentElement.style; s.setProperty('--ust', u + 'px'); s.setProperty('--altb', a + 'px'); }; b(); window.telefonOlay = n => ({ bosluk: b, takip: ciz })[n]?.(); }
  await git(adres(), false); TEL?.hazir();
  // Modelin gece eğitilen son hâli
  fetch(HAM + 'uygulama/model.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).then(j => { if (j?.tablo) M = j; }).catch(() => {});
  if (!TEL) { if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {}); if (/Android/.test(navigator.userAgent)) fetch('surum.json').then(r => { $('#indir').hidden = !r.ok; }).catch(() => {}); return; }
  // Uygulamanın yeni sürümü çıktıysa ilk ekranda söyle
  fetch(SITE + 'surum.json', { cache: 'no-cache' }).then(r => r.json()).then(j => { if (j.kod > TEL.surum()) { const a = $('#yeni'); a.href = SITE + j.apk; a.replaceChildren(el('strong', {}, `Yeni sürüm hazır: ${j.surum}`), el('span', {}, `${j.yenilik} Dokun, indir ve üstüne kur.`)); a.hidden = false; } }).catch(() => {});
}
basla();
