// Alttan açılan levha: saat seçimi, menü, kaydetme. Arkaya dokununca, kapatınca, Esc ya da telefonun geri tuşuyla kapanır.
import { $, el, ikon } from './ortak.js';

let acik = null;      // {once: önceki odak, sonra: kapanınca yapılacak iş, bitti}
export const levhaVar = () => !!acik;
const altlar = v => { for (const e of document.querySelectorAll('body>.ekran,#alt')) e.inert = v; document.body.classList.toggle('levhali', v); };
/** Levhayı açar; açık bir levha varsa içi değişir. bitti: nasıl kapanırsa kapansın çağrılır */
export function levhaAc(baslik, ic, { sinif = '', bitti = null, etiket = baslik } = {}) {
  const k = $('#katman'), yeni = !acik; if (yeni) { acik = { once: document.activeElement, sonra: null, bitti }; history.pushState({ levha: 1 }, '', location.href); } else acik.bitti = bitti;
  k.replaceChildren(el('div', { class: 'dim', onclick: () => levhaKapat() }), el('div', { class: `sheet ${sinif}${yeni ? '' : ' degisti'}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': etiket }, el('div', { class: 'handle' }), el('div', { class: 'between sheetHead' }, el('h2', {}, baslik), el('button', { type: 'button', class: 'round', 'aria-label': 'Kapat', onclick: () => levhaKapat() }, ikon('close'))), ...[ic].flat().filter(Boolean)));
  k.hidden = false; altlar(true); k.querySelector('.round').focus({ preventScroll: true });
}
function kapandi() { if (!acik) return; const a = acik; acik = null; const k = $('#katman'); k.hidden = true; k.replaceChildren(); altlar(false); if (a.once?.isConnected) a.once.focus({ preventScroll: true }); a.bitti?.(); a.sonra?.(); }
/** Kapatır; geçmişe eklenen kayıt geri alınınca f çalışır */
export function levhaKapat(f = null) { if (!acik) { f?.(); return; } acik.sonra = f; if (history.state?.levha) history.back(); else kapandi(); }
/** Geri tuşu: levha açıksa yalnız onu kapatır */
export function geriGeldi() { if (!acik) return false; kapandi(); return true; }
globalThis.addEventListener?.('keydown', e => { if (e.key === 'Escape' && acik) levhaKapat(); });
