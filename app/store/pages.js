/** Footer pages: about, privacy, terms, contact. */
import { el, icon } from '../core/ui.js';
import { t } from '../core/i18n.js';
import { config } from '../core/config.js';
import { button, emptyState } from './components.js';

const PAGES = ['about', 'privacy', 'terms', 'contact'];

export function renderPage(view, { params }) {
  if (!PAGES.includes(params.id)) { view.appendChild(emptyState('info', t('common.notFound'), '')); return; }
  const id = params.id;
  const paras = t(`pages.${id}.body`).split('\n').filter(Boolean);
  view.appendChild(el('article', { class: 'panel prose' },
    el('h1', {}, t(`pages.${id}.title`)),
    ...paras.map((p) => el('p', {}, p)),
    id === 'contact' ? el('div', { class: 'btn-row' },
      button(config().product.contactEmail, { iconName: 'mail', href: `mailto:${config().product.contactEmail}` })) : null,
    el('p', { class: 'muted small' }, icon('shield', 14), ' ', `${config().product.productName} ${config().product.appVersion} · © ${new Date().getFullYear()} ${config().product.company}`)));
}

export function footer() {
  return el('footer', { class: 'site-footer' },
    el('div', { class: 'footer-brand' },
      el('img', { src: 'assets/branding/vortigate-motion-logo.svg', alt: '', class: 'footer-logo' }),
      el('p', { class: 'muted' }, t('footer.tagline'))),
    el('nav', { class: 'footer-links' }, ...PAGES.map((p) => el('a', { href: `#/page/${p}`, 'data-g': '' }, t(`pages.${p}.title`)))),
    el('p', { class: 'muted small' }, `© ${new Date().getFullYear()} Vortigate · ${t('footer.privacyNote')}`));
}
