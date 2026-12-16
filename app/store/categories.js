/** Categories grid + one category page. */
import { el, icon } from '../core/ui.js';
import { bi, t } from '../core/i18n.js';
import { config } from '../core/config.js';
import { gameInCategory } from '../core/game-schema.js';
import { visibleGames, categoryById } from './context.js';
import { gameCard, emptyState, button } from './components.js';

export function renderCategories(view) {
  const games = visibleGames();
  view.appendChild(el('header', { class: 'page-head' }, el('h1', {}, t('nav.categories')), el('p', { class: 'muted' }, t('categories.intro'))));
  view.appendChild(el('div', { class: 'cat-grid' }, ...config().categories.map((c) => {
    const n = games.filter((g) => gameInCategory(g, c.id)).length;
    return el('a', { class: 'cat-tile large', href: `#/category/${c.id}`, 'data-g': '', style: { '--cat': c.color } },
      el('span', { class: 'cat-icon' }, icon(c.icon, 40)),
      el('span', { class: 'cat-name' }, bi(c.label)),
      el('span', { class: 'cat-count' }, n ? t('home.gamesCount', { n }) : t('game.comingSoon')));
  })));
}

export function renderCategory(view, { params }) {
  const c = categoryById(params.id);
  if (!c) { view.appendChild(emptyState('layers', t('categories.notFound'), '', button(t('nav.categories'), { href: '#/categories' }))); return; }
  const games = visibleGames().filter((g) => gameInCategory(g, c.id));
  view.appendChild(el('header', { class: 'page-head cat-head', style: { '--cat': c.color } },
    el('span', { class: 'cat-icon' }, icon(c.icon, 34)), el('div', {}, el('h1', {}, bi(c.label)), el('p', { class: 'muted' }, t('home.gamesCount', { n: games.length })))));
  view.appendChild(games.length ? el('div', { class: 'grid' }, ...games.map((g) => gameCard(g)))
    : emptyState('layers', t('categories.emptyTitle'), t('categories.emptyText'), button(t('nav.store'), { href: '#/store' })));
}
