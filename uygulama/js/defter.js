// Ölçüm defteri: sahada elle tutulan geliş saatleri. Yalnızca bu telefonda saklanır, dosya olarak dışarı verilir.
import { ledCiz } from './led.js';
const el = (e, o = {}, ...c) => { const d = document.createElement(e); for (const k in o) k === 'class' ? (d.className = o[k]) : k.startsWith('on') ? (d[k] = o[k]) : o[k] === false || o[k] == null ? 0 : d.setAttribute(k, o[k]); d.append(...c.filter(x => x != null)); return d; };
const oku = () => { try { return JSON.parse(localStorage.getItem('defter') || '[]'); } catch { return []; } }, yaz = L => { try { localStorage.setItem('defter', JSON.stringify(L)); return true; } catch { return false; } };
const AD = { 'tren Aliağa': 'Tren, Aliağa yönü', 'tren İzmir': 'Tren, İzmir yönü', 'yürüyüş': 'Yürüyüş' }, ad = n => AD[n] || n;
const YER = ['Menemen Aktarma Merkezi', 'Menemen İzban durağı', 'Menemen İZBAN peronu', 'Ulukent Aktarma', 'Ulukent İZBAN peronu', 'Bornova Metro'];
const iki = n => String(n).padStart(2, '0'), saat = t => { const d = new Date(t + 3 * 3600e3); return `${iki(d.getUTCHours())}.${iki(d.getUTCMinutes())}.${iki(d.getUTCSeconds())}`; }, gun = t => new Date(t + 3 * 3600e3).toISOString().slice(0, 10);
let fark = null, sayac = null, tik = null;

/** Telefonun saati sunucununkinden ne kadar farklı? Kayıtlar buna göre düzeltilir. */
async function saatFarki() {
  let en = null; for (let i = 0; i < 4; i++) { try { const a = Date.now(), r = await fetch('manifest.webmanifest?' + a, { method: 'HEAD', cache: 'no-store' }), b = Date.now(), d = Date.parse(r.headers.get('date')); if (d && (!en || b - a < en.g)) en = { g: b - a, f: d + 500 - (a + b) / 2 }; } catch { break; } }
  if (en) fark = Math.round(en.f);
}
export async function defterKur(kok) {
  clearInterval(tik); if (fark === null) saatFarki().then(() => bas());
  const simdi = () => Date.now() + (fark || 0), yerS = el('select', { 'aria-label': 'Neredesin?' }, ...YER.map(y => el('option', {}, y)));
  try { yerS.value = localStorage.getItem('defter-yer') || YER[0]; } catch { /* yok */ } yerS.onchange = () => { try { localStorage.setItem('defter-yer', yerS.value); } catch { /* yok */ } };
  const canliSaat = el('p', { class: 'sayac' }), bilgi = el('p', { class: 'soluk' }), L = el('ul', { class: 'kayitlar' }), durum = el('p', { class: 'soluk', role: 'status', style: 'margin-top:10px' });
  const ekle = (ne, ek = '') => { const K = oku(); K.push({ t: simdi(), ne, yer: yerS.value, ek, f: fark }); durum.textContent = yaz(K) ? `${ad(ne)} yazıldı: ${ek || saat(K.at(-1).t)}.` : 'Yazılamadı. Tarayıcının gizli modunda olabilirsin.'; navigator.vibrate?.(35); bas(); };
  const hat = h => { const c = el('canvas'), b = el('button', { type: 'button', 'aria-label': `${h} geldi`, onclick: () => ekle(String(h)) }, c); ledCiz(c, h, '', 96); return b; };
  const yuru = el('button', { type: 'button', class: 'dugme ikinci', onclick: () => { if (!sayac) sayac = simdi(); else { const s = Math.round((simdi() - sayac) / 1000); sayac = null; ekle('yürüyüş', `${s} sn`); } bas(); } });
  function bas() {
    const K = oku(); bilgi.textContent = fark === null ? 'Saat denetleniyor.' : Math.abs(fark) < 1500 ? 'Telefonunun saati doğru.' : `Telefonunun saati ${Math.abs(Math.round(fark / 1000))} saniye ${fark > 0 ? 'geri' : 'ileri'}, kayıtlar düzeltilerek yazılıyor.`;
    yuru.textContent = sayac ? 'Perona vardım, durdur' : 'Duraktan perona yürüyüşü ölç';
    L.replaceChildren(...(K.length ? [...K].reverse().slice(0, 60).map(k => el('li', {}, el('b', {}, saat(k.t)), el('span', {}, `${ad(k.ne)}${k.ek ? `, ${k.ek}` : ''}`, el('small', { style: 'display:block', class: 'soluk' }, `${k.yer}, ${gun(k.t).split('-').reverse().join('.')}`)), el('button', { type: 'button', onclick: () => { yaz(oku().filter(x => x.t !== k.t)); durum.textContent = 'Kayıt silindi.'; bas(); } }, 'Sil'))) : [el('li', { class: 'bosluk' }, 'Henüz kayıt yok. Otobüsün kapısı açıldığı an numarasına dokun.')]));
    dis.hidden = !K.length;
  }
  const csv = () => 'tarih,saat,ne,ek,yer,saat_farki_ms\n' + oku().map(k => [gun(k.t), saat(k.t).replaceAll('.', ':'), k.ne, k.ek, k.yer, k.f ?? ''].join()).join('\n') + '\n';
  const dis = el('div', { class: 'ikili' },
    el('button', { type: 'button', class: 'dugme', onclick: async () => { if (window.Telefon) { window.Telefon.paylas(`olcum-${gun(simdi())}.csv`, csv()); return; } const d = new File([csv()], `olcum-${gun(simdi())}.csv`, { type: 'text/csv' }); if (navigator.canShare?.({ files: [d] })) { try { await navigator.share({ files: [d] }); return; } catch (e) { if (e.name === 'AbortError') return; } } const a = el('a', { href: URL.createObjectURL(d), download: d.name }); a.click(); durum.textContent = 'Dosya indirildi.'; } }, 'Paylaş'),
    el('button', { type: 'button', class: 'dugme ikinci', onclick: async () => { try { await navigator.clipboard.writeText(csv()); durum.textContent = 'Kopyalandı.'; } catch { durum.textContent = 'Kopyalanamadı, Paylaş’ı dene.'; } } }, 'Kopyala'));
  kok.replaceChildren(el('h1', { class: 'buyuk' }, 'Ölçüm defteri'), el('p', { class: 'giris' }, 'Otobüsün ya da trenin kapısı açıldığı an dokun.'), canliSaat, bilgi, el('h2', {}, 'Neredesin?'), yerS, el('h2', {}, 'Ne geldi?'),
    el('div', { class: 'saha' }, ...[748, 749, 602, 800].map(hat), el('button', { type: 'button', class: 'trn', onclick: () => ekle('tren Aliağa') }, 'Tren, Aliağa yönü'), el('button', { type: 'button', class: 'trn', onclick: () => ekle('tren İzmir') }, 'Tren, İzmir yönü')), durum, el('div', { style: 'margin-top:12px' }, yuru), el('h2', {}, 'Kayıtlar'), L, dis);
  tik = setInterval(() => { if (kok.hidden) return clearInterval(tik); canliSaat.textContent = saat(simdi()); }, 250); canliSaat.textContent = saat(simdi()); bas();
}
