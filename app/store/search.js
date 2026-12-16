/** Search with live results + on-screen keyboard. */
import { el, icon } from '../core/ui.js';
import { t } from '../core/i18n.js';
import { searchGames } from '../core/game-schema.js';
import { visibleGames } from './context.js';
import { gameCard, emptyState } from './components.js';
import { virtualKeyboard } from './keyboard.js';

export function renderSearch(view, { query }) {
  const input = el('input', { class: 'input input-xl', type: 'search', placeholder: t('search.placeholder'), value: query.q || '', 'aria-label': t('nav.search'), autocomplete: 'off' });
  const results = el('div', { class: 'search-results' });
  const update = () => {
    const q = input.value;
    const found = searchGames(visibleGames(), q, (v) => (typeof v === 'string' ? v : `${v?.en || ''} ${v?.ar || ''}`));
    results.replaceChildren(found.length ? el('div', { class: 'grid' }, ...found.map((g) => gameCard(g)))
      : emptyState('search', t('search.noResults', { q }), t('search.noResultsText')));
    const target = `/search${q ? `?q=${encodeURIComponent(q)}` : ''}`;
    if (location.hash !== `#${target}`) history.replaceState(null, '', `#${target}`);
  };
  input.addEventListener('input', update);
  view.appendChild(el('header', { class: 'page-head' }, el('h1', {}, t('nav.search'))));
  view.appendChild(el('div', { class: 'search-bar' }, icon('search', 24), input,
    el('button', { class: 'btn btn-ghost', type: 'button', onclick: () => { input.value = ''; update(); } }, icon('x', 18))));
  view.appendChild(el('details', { class: 'vkb-wrap', open: document.body.classList.contains('gesture-on') },
    el('summary', { class: 'btn btn-secondary btn-sm' }, t('search.keyboard')), virtualKeyboard(input)));
  view.appendChild(results);
  update();
  setTimeout(() => { if (!document.body.classList.contains('gesture-on')) input.focus(); }, 50);
}
