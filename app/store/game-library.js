/** Store (all games, with filters) and Games (playable now). */
import { el, icon } from '../core/ui.js';
import { bi, t } from '../core/i18n.js';
import { config } from '../core/config.js';
import { navigate } from '../core/app-router.js';
import { gameInCategory } from '../core/game-schema.js';
import { visibleGames, playableGames } from './context.js';
import { gameCard, emptyState, posterCard } from './components.js';

const FILTERS = ['all', 'free', 'premium', 'hand', 'body', 'soon'];

/**
 * Games: console-store style catalogue — big category tabs, image-led poster cards, players filter.
 */
export function renderCatalog(view, { query = {} } = {}) {
  const all = visibleGames();
  const cat = query.cat || 'all';
  const players = query.players || 'any';
  const go = (patch) => {
    const q = new URLSearchParams({ cat, players, ...patch });
    if (q.get('cat') === 'all') q.delete('cat');
    if (q.get('players') === 'any') q.delete('players');
    navigate(`/games${q.toString() ? `?${q}` : ''}`, { replace: true });
  };
  const count = (id) => (id === 'all' ? all.length : all.filter((g) => gameInCategory(g, id)).length);
  const tabs = [{ id: 'all', icon: 'grid', label: { en: 'All games', ar: 'كل الألعاب' }, color: 'var(--accent)' }, ...config().categories];
  let games = cat === 'all' ? all : all.filter((g) => gameInCategory(g, cat));
  if (players === '2') games = games.filter((g) => g.players.max >= 2);
  games = [...games].sort((a, b) => (a.status === 'coming-soon') - (b.status === 'coming-soon') || b.popularity - a.popularity);

  view.appendChild(el('header', { class: 'catalog-head' },
    el('div', {}, el('h1', {}, t('nav.games')), el('p', { class: 'muted' }, t('store.catalogIntro', { n: all.filter((g) => g.status !== 'coming-soon').length })))));
  view.appendChild(el('div', { class: 'cat-tabs', role: 'tablist' }, ...tabs.filter((c) => c.id === 'all' || count(c.id) > 0).map((c) =>
    el('button', { class: `cat-tab${cat === c.id ? ' active' : ''}`, type: 'button', role: 'tab', style: { '--cat': c.color }, onclick: () => go({ cat: c.id }) },
      icon(c.icon, 22), el('span', {}, bi(c.label)), el('b', {}, String(count(c.id)))))));
  view.appendChild(el('div', { class: 'chip-row catalog-sub' },
    ...[['any', t('store.anyPlayers'), 'user'], ['2', t('store.twoPlayers'), 'users']].map(([v, l, ic]) =>
      el('button', { class: `chip${players === v ? ' active' : ''}`, type: 'button', onclick: () => go({ players: v }) }, icon(ic, 15), l))));
  view.appendChild(games.length ? el('div', { class: 'poster-grid' }, ...games.map((g) => posterCard(g)))
    : emptyState('grid', t('store.emptyTitle'), t('store.emptyText')));
}

export function renderStore(view, { query = {} } = {}, mode = 'store') {
  const filter = FILTERS.includes(query.filter) ? query.filter : 'all';
  const sort = ['popular', 'new', 'az'].includes(query.sort) ? query.sort : 'popular';
  const cat = query.cat || '';
  let games = mode === 'games' ? playableGames() : visibleGames();

  if (filter === 'free') games = games.filter((g) => g.access === 'free' && g.status !== 'coming-soon');
  if (filter === 'premium') games = games.filter((g) => g.access === 'premium' && g.status !== 'coming-soon');
  if (filter === 'hand') games = games.filter((g) => g.tracking === 'hand');
  if (filter === 'body') games = games.filter((g) => g.tracking !== 'hand');
  if (filter === 'soon') games = games.filter((g) => g.status === 'coming-soon');
  if (cat) games = games.filter((g) => gameInCategory(g, cat));
  games = [...games].sort((a, b) => (sort === 'new' ? b.addedAt.localeCompare(a.addedAt) : sort === 'az' ? bi(a.title).localeCompare(bi(b.title)) : b.popularity - a.popularity));

  const base = mode === 'games' ? '/games' : '/store';
  const go = (patch) => {
    const q = new URLSearchParams({ filter, sort, ...(cat ? { cat } : {}), ...patch });
    for (const [k, v] of [...q.entries()]) if (!v || v === 'all') q.delete(k);
    navigate(`${base}${q.toString() ? `?${q}` : ''}`, { replace: true });
  };
  const chip = (label, active, onclick, iconName) => el('button', { class: `chip${active ? ' active' : ''}`, type: 'button', onclick }, iconName ? icon(iconName, 15) : null, label);

  view.appendChild(el('header', { class: 'page-head' },
    el('h1', {}, mode === 'games' ? t('nav.games') : t('nav.store')),
    el('p', { class: 'muted' }, mode === 'games' ? t('store.gamesIntro') : t('store.storeIntro'))));

  view.appendChild(el('div', { class: 'filters' },
    el('div', { class: 'chip-row' }, ...(mode === 'games' ? FILTERS.filter((f) => f !== 'soon' && f !== 'premium') : FILTERS).map((f) => chip(t(`store.filter.${f}`), filter === f, () => go({ filter: f })))),
    el('div', { class: 'chip-row' },
      chip(t('store.allCategories'), !cat, () => go({ cat: '' }), 'layers'),
      ...config().categories.map((c) => chip(bi(c.label), cat === c.id, () => go({ cat: c.id })))),
    el('div', { class: 'chip-row' },
      el('span', { class: 'muted small' }, t('store.sortBy')),
      ...['popular', 'new', 'az'].map((s) => chip(t(`store.sort.${s}`), sort === s, () => go({ sort: s }))))));

  view.appendChild(games.length
    ? el('div', { class: 'grid' }, ...games.map((g) => gameCard(g)))
    : emptyState('search', t('store.emptyTitle'), t('store.emptyText')));
}
