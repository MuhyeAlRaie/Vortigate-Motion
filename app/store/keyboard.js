/** On-screen keyboard so search and login work with hand gestures only (pinch or dwell on keys). */
import { el, icon } from '../core/ui.js';
import { lang } from '../core/i18n.js';

const LAYOUTS = {
  en: ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm-_.@'],
  ar: ['١٢٣٤٥٦٧٨٩٠', 'ضصثقفغعهخحج', 'شسيبلاتنمكط', 'ئءؤرىةوزظد'],
};

export function virtualKeyboard(input, { onEnter = null } = {}) {
  let layout = lang() === 'ar' && input.dataset.kb !== 'latin' ? 'ar' : 'en';
  let caps = false;
  const box = el('div', { class: 'vkb', 'aria-label': 'keyboard' });
  const type = (ch) => {
    const s = input.selectionStart ?? input.value.length; const e = input.selectionEnd ?? input.value.length;
    input.value = input.value.slice(0, s) + ch + input.value.slice(e);
    const p = s + ch.length;
    try { input.setSelectionRange(p, p); } catch { /* type=password etc. */ }
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const render = () => {
    box.replaceChildren(
      ...LAYOUTS[layout].map((row) => el('div', { class: 'vkb-row' }, ...[...row].map((ch) => {
        const c = caps ? ch.toUpperCase() : ch;
        return el('button', { class: 'vkb-key', type: 'button', 'data-g-nodwell': '', onclick: () => type(c) }, c);
      }))),
      el('div', { class: 'vkb-row' },
        input.dataset.kb === 'latin' ? null : el('button', { class: 'vkb-key wide', type: 'button', onclick: () => { layout = layout === 'ar' ? 'en' : 'ar'; render(); } }, layout === 'ar' ? 'ABC' : 'عربي'),
        layout === 'en' ? el('button', { class: `vkb-key wide${caps ? ' on' : ''}`, type: 'button', onclick: () => { caps = !caps; render(); } }, '⇧') : null,
        el('button', { class: 'vkb-key space', type: 'button', 'data-g-nodwell': '', onclick: () => type(' ') }, '␣'),
        el('button', { class: 'vkb-key wide', type: 'button', 'data-g-nodwell': '', onclick: () => {
          const s = input.selectionStart ?? input.value.length;
          if (s > 0) { input.value = input.value.slice(0, s - 1) + input.value.slice(s); try { input.setSelectionRange(s - 1, s - 1); } catch { /* ignore */ } input.dispatchEvent(new Event('input', { bubbles: true })); }
        } }, icon('backspace', 20)),
        onEnter ? el('button', { class: 'vkb-key wide enter', type: 'button', onclick: onEnter }, '↵') : null));
  };
  render();
  return box;
}
