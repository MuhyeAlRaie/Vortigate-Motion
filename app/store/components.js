/** Store UI building blocks: game cards, carousels, badges, section headers. */
import { el, icon } from '../core/ui.js';
import { bi, t } from '../core/i18n.js';
import { assetUrl } from '../core/game-manager.js';
import { navigate } from '../core/app-router.js';
import { accessOf, categoryById } from './context.js';

export const trackingLabel = (g) => t(`tracking.${g.tracking}`);
export const trackingIcon = (g) => (g.tracking === 'hand' ? 'hand' : 'body');

export function accessBadge(g) {
  const a = accessOf(g.id);
  if (g.status === 'coming-soon') return el('span', { class: 'badge badge-soon' }, t('game.comingSoon'));
  if (g.access === 'free') return el('span', { class: 'badge badge-free' }, t('game.free'));
  return el('span', { class: `badge badge-premium${a.playable ? '' : ' locked'}` }, a.playable ? null : icon('lock', 12), t('game.premium'));
}

export function art(g, kind = 'thumbnail', cls = '') {
  const src = assetUrl(g, g[kind] || g.thumbnail);
  const box = el('div', { class: `art ${cls}`, style: { '--accent': g.accent || 'var(--accent)' } });
  if (src) box.appendChild(el('img', { src, alt: '', loading: 'lazy', draggable: 'false', onerror: (e) => e.target.remove() }));
  return box;
}

export function gameCard(g, { size = 'md' } = {}) {
  const a = accessOf(g.id);
  const cat = categoryById(g.category);

  return el('a', { class: `game-card size-${size}${a.playable ? '' : ' is-locked'}`, href: `#/game/${g.id}`, 'data-g': '', 'aria-label': bi(g.title) },
    el('div', { class: 'game-card-media' },
      art(g, 'thumbnail'),
      el('div', { class: 'game-card-badges' }, accessBadge(g), g.badge ? el('span', { class: 'badge badge-promo' }, bi(g.badge)) : null),
      a.playable ? el('span', { class: 'game-card-play' }, icon('play', 22)) : (g.status === 'coming-soon' ? null : el('span', { class: 'game-card-lock' }, icon('lock', 20)))
    ),
    el('div', { class: 'game-card-body' },
      el('h3', { class: 'game-card-title' }, bi(g.title)),
      el('p', { class: 'game-card-desc' }, bi(g.shortDescription)),
      el('div', { class: 'game-card-meta' },
        el('span', { class: 'meta-chip' }, cat ? bi(cat.label) : g.category),
        el('span', { class: 'meta-chip' }, icon(trackingIcon(g), 13), trackingLabel(g)),
        el('span', { class: 'meta-chip' }, icon(g.players.max > 1 ? 'users' : 'user', 13), g.players.max > 1 ? t('game.players2') : t('game.singlePlayer'))
      )
    )
  );
}

/** Big image-led tile (console store style) used by the Games catalogue. */
export function posterCard(g) {
  const a = accessOf(g.id);
  const cat = categoryById(g.category);
  return el('a', { class: `poster${a.playable ? '' : ' is-locked'}${g.status === 'coming-soon' ? ' is-soon' : ''}`, href: `#/game/${g.id}`, 'data-g': '', style: { '--accent': g.accent || 'var(--accent)' }, 'aria-label': bi(g.title) },
    art(g, 'thumbnail'),
    el('div', { class: 'poster-top' }, accessBadge(g), g.badge ? el('span', { class: 'badge badge-promo' }, bi(g.badge)) : null,
      g.players.max > 1 ? el('span', { class: 'badge badge-2p' }, icon('users', 12), t('game.players2')) : null),
    a.playable ? el('span', { class: 'poster-play' }, icon('play', 26)) : (g.status === 'coming-soon' ? null : el('span', { class: 'poster-lock' }, icon('lock', 22))),
    el('div', { class: 'poster-info' },
      el('span', { class: 'poster-cat' }, cat ? bi(cat.label) : g.category, ' · ', trackingLabel(g)),
      el('h3', {}, bi(g.title)),
      el('p', {}, bi(g.shortDescription))));
}

export function sectionHeader(title, { action = null, href = null, iconName = null } = {}) {
  return el('div', { class: 'section-head' },
    el('h2', {}, iconName ? icon(iconName, 22) : null, title),
    href ? el('a', { class: 'section-link', href, 'data-g': '' }, action || t('common.seeAll'), icon('chevronRight', 16, 'flip-rtl')) : null
  );
}

/**
 * Horizontal carousel. Swipe gestures call node._step(±1); arrows + pinch-drag also scroll it.
 */
export function carousel(items, { label = '' } = {}) {
  const track = el('div', { class: 'carousel-track', tabindex: '0', 'aria-label': label }, ...items);
  const rtl = () => document.documentElement.dir === 'rtl';
  const step = (dir) => {
    const card = track.firstElementChild;
    const w = card ? card.getBoundingClientRect().width + 18 : 300;
    track.scrollBy({ left: dir * w * (rtl() ? -1 : 1), behavior: 'smooth' });
  };
  const node = el('div', { class: 'carousel', 'data-carousel': '' },
    el('button', { class: 'carousel-btn prev', type: 'button', 'aria-label': t('gesture.previous'), onclick: () => step(-1) }, icon('chevronLeft', 26, 'flip-rtl')),
    track,
    el('button', { class: 'carousel-btn next', type: 'button', 'aria-label': t('gesture.next'), onclick: () => step(1) }, icon('chevronRight', 26, 'flip-rtl'))
  );
  node._step = step;
  track.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); step(rtl() ? -1 : 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); step(rtl() ? 1 : -1); }
  });
  return node;
}

export function emptyState(iconName, title, text, action = null) {
  return el('div', { class: 'empty-state' }, icon(iconName, 44), el('h3', {}, title), text ? el('p', {}, text) : null, action);
}

export function button(label, { iconName = null, kind = 'primary', href = null, onClick = null, size = '', attrs = {} } = {}) {
  const cls = `btn btn-${kind}${size ? ` btn-${size}` : ''}`;
  const kids = [iconName ? icon(iconName, size === 'lg' ? 22 : 18) : null, el('span', {}, label)];
  if (href) return el('a', { class: cls, href, 'data-g': '', ...attrs }, ...kids);
  return el('button', { class: cls, type: 'button', onclick: onClick, ...attrs }, ...kids);
}

export function goGame(id) { navigate(`/game/${id}`); }
