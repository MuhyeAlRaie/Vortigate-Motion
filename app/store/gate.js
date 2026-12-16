/** Full-screen gates: client login, subscription blocked, unknown client. */
import { el, icon } from '../core/ui.js';
import { t, bi, languages, lang, setLang } from '../core/i18n.js';
import { config } from '../core/config.js';
import { virtualKeyboard } from './keyboard.js';
import { clientLink } from './context.js';

function shell(...children) {
  return el('div', { class: 'gate-screen' },
    el('div', { class: 'gate-card' },
      el('div', { class: 'gate-brand' }, el('img', { src: brandLogo(), alt: config().product.productName, class: 'gate-logo', onerror: (e) => { e.target.src = 'assets/branding/vortigate-motion-logo.svg'; } })),
      ...children,
      languages().length > 1 ? el('div', { class: 'gate-langs' }, ...languages().map((l) => el('button', {
        class: `chip${lang() === l ? ' active' : ''}`, type: 'button', onclick: () => { setLang(l); location.reload(); },
      }, l === 'ar' ? 'العربية' : 'English'))) : null));
}

let logo = 'assets/branding/vortigate-motion-logo.svg';
export function setGateLogo(src) { if (src) logo = src; }
const brandLogo = () => logo;

/** Username + password (Doodle World login). onSubmit(user, pass) → Promise<boolean> */
export function renderLogin(app, { client, onSubmit }) {
  const user = el('input', { class: 'input', type: 'text', autocomplete: 'username', id: 'gate-user', 'data-kb': 'latin' });
  const pass = el('input', { class: 'input', type: 'password', autocomplete: 'current-password', id: 'gate-pass', 'data-kb': 'latin' });
  const msg = el('p', { class: 'gate-error', role: 'alert' });
  const btn = el('button', { class: 'btn btn-primary btn-lg btn-block', type: 'submit' }, icon('shield', 18), t('login.button'));
  let active = user;
  const kbHost = el('div', { class: 'gate-kb' });
  const showKb = (input) => { active = input; kbHost.replaceChildren(virtualKeyboard(input, { onEnter: () => form.requestSubmit() })); };
  user.addEventListener('focus', () => kbHost.firstChild && showKb(user));
  pass.addEventListener('focus', () => kbHost.firstChild && showKb(pass));
  const form = el('form', { class: 'gate-form' },
    el('h2', {}, t('login.title', { name: bi(client.displayName) || client.id })),
    el('p', { class: 'muted' }, t('login.hint')),
    el('label', { for: 'gate-user' }, t('login.username')), user,
    el('label', { for: 'gate-pass' }, t('login.password')), pass,
    msg, btn,
    el('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => (kbHost.firstChild ? kbHost.replaceChildren() : showKb(active)) }, t('search.keyboard')),
    kbHost);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    btn.disabled = true; msg.textContent = '';
    let ok = false;
    try { ok = await onSubmit(user.value, pass.value); } catch (err) { msg.textContent = String(err?.message || err); }
    btn.disabled = false;
    if (!ok && !msg.textContent) { msg.textContent = t('login.failed'); pass.value = ''; }
  });
  app.replaceChildren(shell(form, el('a', { class: 'gate-alt', href: clientLink(config().product.defaultClient || 'public') }, t('gate.openPublic'))));
  setTimeout(() => user.focus(), 50);
}

/** status: expired | suspended | not-started | not-found | invalid | offline | error */
export function renderBlocked(app, { status, client = null, detail = '', contactUrl }) {
  const sub = client?.subscription || {};
  app.replaceChildren(shell(
    el('div', { class: 'gate-block' },
      el('div', { class: `gate-icon gate-${status}` }, icon(status === 'offline' ? 'globe' : 'alert', 40)),
      el('h2', {}, t(`gate.${status}Title`)),
      el('p', {}, t(`gate.${status}Text`, { start: sub.start || '', end: sub.end || '', id: client?.id || '' })),
      detail ? el('pre', { class: 'gate-detail' }, detail) : null,
      el('div', { class: 'btn-row' },
        status === 'offline' ? el('button', { class: 'btn btn-primary btn-lg', type: 'button', onclick: () => location.reload() }, icon('refresh', 18), t('common.retry')) : null,
        el('a', { class: 'btn btn-primary btn-lg', href: contactUrl, target: '_blank', rel: 'noopener', 'data-g': '' }, icon('mail', 18), t('subscription.contact')),
        el('a', { class: 'btn btn-secondary btn-lg', href: clientLink(config().product.defaultClient || 'public'), 'data-g': '' }, icon('home', 18), t('gate.openPublic'))))));
}
