/** Home: cinematic featured banner, categories, popular, recently added, free games, plans. */
import { el, icon } from '../core/ui.js';
import { bi, t } from '../core/i18n.js';
import { config } from '../core/config.js';
import { assetUrl } from '../core/game-manager.js';
import { gameInCategory } from '../core/game-schema.js';
import { ctx, visibleGames, accessOf, isDemo, isPublic, clientLink, brandingAllowed } from './context.js';
import { gameCard, carousel, sectionHeader, accessBadge, button, trackingLabel, trackingIcon, emptyState } from './components.js';
import { plansSection } from './subscription.js';

export function renderHome(view) {
  const games = visibleGames();
  const available = games.filter((g) => g.status !== 'coming-soon');
  view.appendChild(statusStrip());

  if (!games.length) {
    view.appendChild(emptyState('grid', t('home.noGamesTitle'), t('home.noGamesText')));
    return;
  }

  view.appendChild(hero(available.length ? available : games));

  // Categories
  const cats = config().categories;
  view.appendChild(el('section', { class: 'section' },
    sectionHeader(t('home.categories'), { href: '#/categories', iconName: 'layers' }),
    carousel(cats.map((c) => {
      const n = games.filter((g) => gameInCategory(g, c.id)).length;
      return el('a', { class: 'cat-tile', href: `#/category/${c.id}`, 'data-g': '', style: { '--cat': c.color } },
        el('span', { class: 'cat-icon' }, icon(c.icon, 30)),
        el('span', { class: 'cat-name' }, bi(c.label)),
        el('span', { class: 'cat-count' }, n ? t('home.gamesCount', { n }) : t('game.comingSoon')));
    }), { label: t('home.categories') })));

  const popular = [...games].sort((a, b) => b.popularity - a.popularity);
  view.appendChild(el('section', { class: 'section' },
    sectionHeader(t('home.popular'), { href: '#/store?sort=popular', iconName: 'trophy' }),
    carousel(popular.map((g) => gameCard(g)), { label: t('home.popular') })));

  const recent = [...games].sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  view.appendChild(el('section', { class: 'section' },
    sectionHeader(t('home.recent'), { href: '#/store?sort=new', iconName: 'clock' }),
    carousel(recent.map((g) => gameCard(g, { size: 'wide' })), { label: t('home.recent') })));

  const free = games.filter((g) => g.access === 'free' && g.status !== 'coming-soon');
  if (free.length && (isPublic() || isDemo())) {
    view.appendChild(el('section', { class: 'section' },
      sectionHeader(t('home.free'), { href: '#/store?filter=free', iconName: 'zap' }),
      el('div', { class: 'grid' }, ...free.map((g) => gameCard(g)))));
  }

  if (isPublic() || isDemo()) view.appendChild(plansSection({ compact: true }));
}

function statusStrip() {
  const c = ctx.client;
  const lic = ctx.license;
  if (isDemo()) {
    return el('div', { class: 'strip strip-demo' }, icon('zap', 18),
      el('span', {}, t('home.demoStrip', { minutes: c.demo.sessionMinutes })),
      button(t('common.getFullVersion'), { kind: 'ghost', size: 'sm', href: '#/subscription' }));
  }
  if (isPublic()) {
    return el('div', { class: 'strip' }, icon('star', 18),
      el('span', {}, t('home.publicStrip')),
      button(t('home.tryDemo'), { kind: 'ghost', size: 'sm', href: clientLink('demo') }));
  }
  if (lic?.daysLeft != null && lic.daysLeft <= 14) {
    return el('div', { class: 'strip strip-warn' }, icon('clock', 18), el('span', {}, t('subscription.endingSoon', { n: lic.daysLeft })),
      button(t('subscription.renew'), { kind: 'ghost', size: 'sm', href: '#/subscription' }));
  }
  const home = brandingAllowed() ? c.home : null;
  if (home?.announcement) return el('div', { class: 'strip' }, icon('info', 18), el('span', {}, bi(home.announcement)));
  return el('div');
}

function hero(games) {
  const home = ctx.client.home || {};
  const pinned = home.featuredGame && games.find((g) => g.id === home.featuredGame);
  const featured = [...(pinned ? [pinned] : []), ...games.filter((g) => g.featured && g !== pinned)];
  const list = (featured.length ? featured : games).slice(0, 5);
  let i = 0;
  const slot = el('div', { class: 'hero-slot' });
  const dots = el('div', { class: 'hero-dots' });
  const custom = brandingAllowed() && (home.heroTitle || home.heroText);

  const show = (idx) => {
    i = (idx + list.length) % list.length;
    const g = list[i];
    const a = accessOf(g.id);
    slot.replaceChildren(el('div', { class: 'hero-bg', style: { backgroundImage: `url("${assetUrl(g, g.banner || g.thumbnail)}")`, '--accent': g.accent || 'var(--accent)' } }),
      el('div', { class: 'hero-shade' }),
      el('div', { class: 'hero-content' },
        el('div', { class: 'hero-badges' },
          el('span', { class: 'badge badge-promo' }, g.badge ? bi(g.badge) : t('home.featured')),
          accessBadge(g),
          el('span', { class: 'meta-chip' }, icon(trackingIcon(g), 14), trackingLabel(g))),
        custom && i === 0 ? el('p', { class: 'hero-kicker' }, bi(home.heroTitle)) : null,
        el('h1', { class: 'hero-title' }, bi(g.title)),
        el('p', { class: 'hero-text' }, custom && i === 0 && home.heroText ? bi(home.heroText) : bi(g.shortDescription)),
        el('div', { class: 'hero-actions' },
          a.playable
            ? button(t('game.playNow'), { iconName: 'play', size: 'lg', href: `#/play/${g.id}` })
            : button(g.status === 'coming-soon' ? t('game.comingSoon') : t('game.unlock'), { iconName: 'lock', size: 'lg', href: `#/game/${g.id}` }),
          button(t('game.viewDetails'), { iconName: 'info', kind: 'secondary', size: 'lg', href: `#/game/${g.id}` }))));
    dots.replaceChildren(...list.map((_, k) => el('button', { class: `hero-dot${k === i ? ' active' : ''}`, type: 'button', 'aria-label': `${k + 1}`, onclick: () => { show(k); restart(); } })));
  };
  let timer = null;
  const restart = () => { clearInterval(timer); if (list.length > 1) timer = setInterval(() => { if (!document.body.contains(slot)) { clearInterval(timer); return; } show(i + 1); }, 9000); };
  const node = el('section', { class: 'hero', 'data-carousel': '' }, slot, list.length > 1 ? dots : null);
  node._step = (dir) => { show(i + dir); restart(); };
  show(0); restart();
  return node;
}
