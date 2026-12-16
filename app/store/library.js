/** My Library: games played on this device, with best scores. */
import { el } from '../core/ui.js';
import { t } from '../core/i18n.js';
import { getLibrary } from '../core/game-manager.js';
import { ctx, getGame } from './context.js';
import { gameCard, emptyState, button } from './components.js';

export function renderLibrary(view) {
  const lib = getLibrary(ctx.client.id);
  const entries = Object.entries(lib).map(([id, e]) => ({ g: getGame(id), e })).filter((x) => x.g && ctx.access.has(x.g.id))
    .sort((a, b) => (b.e.last || 0) - (a.e.last || 0));
  view.appendChild(el('header', { class: 'page-head' }, el('h1', {}, t('nav.library')), el('p', { class: 'muted' }, t('library.intro'))));
  if (!ctx.client.features.saveResults) view.appendChild(el('p', { class: 'notice' }, t('library.notSaved')));
  if (!entries.length) {
    view.appendChild(emptyState('library', t('library.emptyTitle'), t('library.emptyText'), button(t('nav.store'), { href: '#/store', iconName: 'store' })));
    return;
  }
  view.appendChild(el('div', { class: 'grid' }, ...entries.map(({ g, e }) => {
    const card = gameCard(g);
    card.querySelector('.game-card-body').appendChild(el('div', { class: 'lib-stats' },
      el('span', {}, t('library.plays', { n: e.plays })),
      el('span', {}, t('library.best'), ': ', e.best ?? '—'),
      e.last ? el('span', {}, new Date(e.last).toLocaleDateString()) : null));
    return card;
  })));
}
