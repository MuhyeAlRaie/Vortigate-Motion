/** Game details: banner, description, how to play, requirements, compatibility, access state. */
import { el, icon } from '../core/ui.js';
import { bi, t } from '../core/i18n.js';
import { assetUrl, getLibrary } from '../core/game-manager.js';
import { checkDevice, gameCompatibility } from '../core/device-check.js';
import { back } from '../core/app-router.js';
import { ctx, getGame, accessOf, categoryById, contactUrl, visibleGames, isDemo, isPublic, clientLink } from './context.js';
import { accessBadge, button, trackingLabel, trackingIcon, emptyState, carousel, gameCard, sectionHeader } from './components.js';

export function renderDetails(view, { params }) {
  const g = getGame(params.id);
  if (!g || !ctx.access.has(g.id)) {
    view.appendChild(emptyState('search', t('game.notFoundTitle'), t('game.notFoundText'), button(t('nav.store'), { href: '#/store' })));
    return;
  }
  const a = accessOf(g.id);
  const cat = categoryById(g.category);
  const compat = gameCompatibility(g, checkDevice());
  const lib = getLibrary(ctx.client.id)[g.id];

  view.appendChild(el('section', { class: 'detail-hero', style: { '--accent': g.accent || 'var(--accent)' } },
    el('div', { class: 'hero-bg', style: { backgroundImage: `url("${assetUrl(g, g.banner || g.thumbnail)}")` } }),
    el('div', { class: 'hero-shade' }),
    el('div', { class: 'detail-hero-content' },
      button(t('common.back'), { iconName: 'back', kind: 'ghost', size: 'sm', onClick: back, attrs: { class: 'btn btn-ghost btn-sm back-btn' } }),
      el('div', { class: 'hero-badges' }, accessBadge(g), cat ? el('span', { class: 'meta-chip' }, bi(cat.label)) : null, g.badge ? el('span', { class: 'badge badge-promo' }, bi(g.badge)) : null),
      el('h1', { class: 'hero-title' }, bi(g.title)),
      el('p', { class: 'hero-text' }, bi(g.shortDescription)),
      el('div', { class: 'hero-actions' }, ...primaryActions(g, a, compat)))));

  const how = bi(g.howToPlay);
  const req = g.requirements || {};
  view.appendChild(el('div', { class: 'detail-body' },
    el('div', { class: 'detail-main' },
      lockNotice(g, a),
      el('section', { class: 'panel' }, el('h2', {}, t('game.about')), el('p', { class: 'lead' }, bi(g.description || g.shortDescription))),
      Array.isArray(how) && how.length ? el('section', { class: 'panel' }, el('h2', {}, t('game.howToPlay')),
        el('ol', { class: 'steps' }, ...how.map((s) => el('li', {}, s)))) : null,
      compatPanel(g, compat)),
    el('aside', { class: 'detail-side' },
      el('section', { class: 'panel facts' },
        fact('target', t('game.tracking'), el('span', {}, icon(trackingIcon(g), 15), ' ', trackingLabel(g))),
        fact('users', t('game.players'), g.players.max > 1 ? `${g.players.min}–${g.players.max}` : t('game.singlePlayer')),
        fact('layers', t('game.category'), cat ? bi(cat.label) : g.category),
        req.distanceMeters ? fact('body', t('game.distance'), t('game.meters', { n: req.distanceMeters })) : null,
        req.space ? fact('maximize', t('game.space'), bi(req.space)) : null,
        g.durationMinutes ? fact('clock', t('game.duration'), t('game.minutes', { n: g.durationMinutes })) : null,
        fact('info', t('game.version'), g.version),
        lib ? fact('trophy', t('library.best'), lib.best ?? '—') : null))));

  const more = visibleGames().filter((x) => x.id !== g.id && (x.category === g.category || x.tracking === g.tracking));
  if (more.length) view.appendChild(el('section', { class: 'section' }, sectionHeader(t('game.more')), carousel(more.map((x) => gameCard(x)))));
}

function fact(iconName, label, value) {
  return el('div', { class: 'fact' }, icon(iconName, 18), el('span', { class: 'fact-label' }, label), el('span', { class: 'fact-value' }, value));
}

function primaryActions(g, a, compat) {
  if (g.status === 'coming-soon') return [button(t('game.comingSoon'), { iconName: 'clock', size: 'lg', kind: 'secondary', attrs: { disabled: true } })];
  if (a.playable) {
    return [
      button(t('game.playNow'), { iconName: 'play', size: 'lg', href: `#/play/${g.id}` }),
      compat.ok ? null : el('span', { class: 'warn-inline' }, icon('alert', 16), t('compat.mayNotRun')),
    ];
  }
  if (isPublic() || isDemo()) {
    return [button(t('game.unlock'), { iconName: 'crown', size: 'lg', href: '#/subscription' }),
      isPublic() ? button(t('home.tryDemo'), { iconName: 'zap', kind: 'secondary', size: 'lg', href: clientLink('demo') }) : null];
  }
  return [button(t('subscription.contact'), { iconName: 'mail', size: 'lg', href: contactUrl(), attrs: { target: '_blank', rel: 'noopener' } })];
}

function lockNotice(g, a) {
  if (a.playable || g.status === 'coming-soon') return null;
  const key = { premium: 'premium', 'not-in-plan': 'notInPlan', feature: 'feature', license: 'license', login: 'login' }[a.reason] || 'premium';
  return el('section', { class: 'panel panel-lock' }, icon('lock', 28),
    el('div', {}, el('h3', {}, t(`lock.${key}Title`)), el('p', {}, t(`lock.${key}Text`)),
      el('div', { class: 'btn-row' },
        button(t('subscription.viewPlans'), { kind: 'primary', href: '#/subscription' }),
        button(t('subscription.contact'), { kind: 'secondary', href: contactUrl(), attrs: { target: '_blank', rel: 'noopener' } }))));
}

function compatPanel(g, compat) {
  const items = [
    ...compat.issues.map((k) => el('li', { class: 'bad' }, icon('x', 16), t(`compat.${k}`))),
    ...compat.warnings.map((k) => el('li', { class: 'warn' }, icon('alert', 16), t(`compat.${k}`, { n: g.requirements?.distanceMeters || 2 }))),
  ];
  if (!items.length) items.push(el('li', { class: 'good' }, icon('check', 16), t('compat.allGood')));
  if (g.tracking === 'full-body') items.push(el('li', { class: 'warn' }, icon('camera', 16), t('compat.externalWebcam')));
  return el('section', { class: 'panel' }, el('h2', {}, t('compat.title')), el('ul', { class: 'check-list' }, ...items));
}
