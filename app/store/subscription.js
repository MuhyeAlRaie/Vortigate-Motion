/** Subscription page: current client status + plans + contact. */
import { el, icon } from '../core/ui.js';
import { bi, t, lang } from '../core/i18n.js';
import { config } from '../core/config.js';
import { accessProvider } from '../core/access-provider.js';
import { ctx, playableGames, contactUrl, clientName, isDemo, isPublic, clientLink } from './context.js';
import { button } from './components.js';

export function renderSubscription(view) {
  view.appendChild(el('header', { class: 'page-head' }, el('h1', {}, t('nav.subscription')), el('p', { class: 'muted' }, t('subscription.intro'))));
  view.appendChild(statusCard());
  view.appendChild(plansSection({ compact: false }));
}

function statusCard() {
  const c = ctx.client; const lic = ctx.license; const plan = c.planConfig;
  const rows = [
    [t('subscription.account'), clientName()],
    [t('subscription.plan'), bi(plan.label)],
    [t('subscription.status'), el('span', { class: `status status-${lic.status}` }, t(`status.${lic.status}`))],
  ];
  if (c.subscription) {
    rows.push([t('subscription.period'), `${c.subscription.start} → ${c.subscription.end}`]);
    rows.push([t('subscription.daysLeft'), lic.daysLeft != null ? String(lic.daysLeft) : '—']);
  }
  if (c.maxStations) rows.push([t('subscription.stations'), String(c.maxStations)]);
  rows.push([t('subscription.games'), String(playableGames().length)]);
  if (c.demo) {
    rows.push([t('subscription.demoSession'), t('game.minutes', { n: c.demo.sessionMinutes })]);
    const st = accessProvider.demoState();
    if (st.max) rows.push([t('subscription.demoToday'), `${st.count} / ${st.max}`]);
  }
  const actions = [];
  if (c.auth) actions.push(button(t('subscription.logout'), { kind: 'secondary', iconName: 'logout', onClick: () => { accessProvider.logout(); accessProvider.forgetClient(); location.href = clientLink(config().product.defaultClient || 'public'); } }));
  if (isPublic()) actions.push(button(t('home.tryDemo'), { iconName: 'zap', href: clientLink('demo') }));
  if (isDemo()) actions.push(button(t('subscription.leaveDemo'), { kind: 'secondary', href: clientLink(config().product.defaultClient || 'public') }));
  actions.push(button(t('subscription.contact'), { kind: isPublic() || isDemo() ? 'secondary' : 'primary', iconName: 'mail', href: contactUrl(), attrs: { target: '_blank', rel: 'noopener' } }));

  return el('section', { class: 'panel status-card' },
    el('div', { class: 'status-icon' }, icon(lic.ok ? 'shield' : 'alert', 34)),
    el('dl', { class: 'kv' }, ...rows.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)])),
    el('div', { class: 'btn-row' }, ...actions));
}

export function plansSection({ compact = false } = {}) {
  const plans = Object.entries(config().plans).filter(([, p]) => p.listed);
  const current = ctx.client?.plan;
  return el('section', { class: `section plans${compact ? ' compact' : ''}` },
    el('div', { class: 'section-head' }, el('h2', {}, icon('crown', 22), t('subscription.plansTitle'))),
    el('p', { class: 'muted' }, t('subscription.plansIntro')),
    el('div', { class: 'plan-grid' }, ...plans.map(([id, p]) => el('article', { class: `plan-card${id === current ? ' current' : ''}${id === 'play-center' ? ' highlight' : ''}` },
      el('h3', {}, bi(p.label)),
      id === current ? el('span', { class: 'badge badge-free' }, t('subscription.yourPlan')) : null,
      el('ul', {}, ...((p.benefits?.[lang()] || p.benefits?.en || [])).map((b) => el('li', {}, icon('check', 16), b))),
      id === 'demo'
        ? button(t('home.tryDemo'), { kind: 'secondary', href: clientLink('demo') })
        : button(t('subscription.contact'), { kind: id === 'play-center' ? 'primary' : 'secondary', href: contactUrl(), attrs: { target: '_blank', rel: 'noopener' } })))));
}
