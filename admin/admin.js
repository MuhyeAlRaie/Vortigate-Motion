/** Vortigate Motion admin dashboard (runs locally with npm run admin). */
const $ = (s, r = document) => r.querySelector(s);
const h = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k === 'class') n.className = v; else if (v === true) n.setAttribute(k, ''); else n.setAttribute(k, v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) n.append(k instanceof Node ? k : String(k));
  return n;
};
const api = async (method, url, data) => {
  const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: data ? JSON.stringify(data) : undefined });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
};
const bi = (o) => (typeof o === 'string' ? o : o?.ar || o?.en || '');
const STATUS = { ok: 'فعّال', public: 'عام', demo: 'تجريبي', expired: 'منتهي', suspended: 'موقوف', 'not-started': 'لم يبدأ', invalid: 'خطأ' };
let S = null; let selected = null;

async function load() { S = await api('GET', '/api/state'); render(); }

function render() {
  const cs = S.clients;
  const soon = cs.filter((c) => c.status === 'ok' && c.daysLeft != null && c.daysLeft <= 14);
  $('#stats').replaceChildren(
    ...[['العملاء', cs.length], ['فعّال', cs.filter((c) => c.status === 'ok').length], ['ينتهي خلال 14 يوماً', soon.length], ['منتهي', cs.filter((c) => c.status === 'expired').length], ['موقوف', cs.filter((c) => c.status === 'suspended').length], ['الألعاب المتاحة', S.games.filter((g) => g.status === 'available' && g.enabled).length]]
      .map(([k, v]) => h('div', { class: 'stat' }, h('b', {}, v), h('span', {}, k))));
  const q = $('#filter').value.trim().toLowerCase();
  const rows = cs.filter((c) => !q || JSON.stringify(c.raw).toLowerCase().includes(q));
  $('#clients').replaceChildren(
    h('tr', {}, ...['العميل', 'الخطة', 'الحالة', 'الاشتراك', 'متبقٍ', 'الألعاب', 'المحطات', ''].map((x) => h('th', {}, x))),
    ...rows.map((c) => {
      const r = c.raw; const plan = S.plans[r.plan];
      const st = c.status === 'ok' && c.daysLeft <= 14 ? 'soon' : c.status;
      const nGames = r.plan === 'demo' ? (r.demo?.games || []).length : (r.games?.enabled?.length || 'كل ألعاب الخطة');
      return h('tr', { class: selected === r.id ? 'sel' : '' },
        h('td', {}, h('b', {}, bi(r.displayName) || r.id), h('div', { class: 'muted' }, r.id)),
        h('td', {}, plan ? bi(plan.label) : r.plan),
        h('td', {}, h('span', { class: `st st-${st}` }, STATUS[c.status] || c.status), c.error ? h('div', { class: 'err' }, c.error) : null),
        h('td', {}, r.subscription ? `${r.subscription.start} → ${r.subscription.end}` : '—'),
        h('td', {}, c.daysLeft ?? '—'),
        h('td', {}, nGames),
        h('td', {}, r.maxStations ?? '—'),
        h('td', {}, h('button', { class: 'btn sm', onclick: () => edit(r.id) }, 'تعديل'), ' ',
          h('a', { class: 'btn sm', href: `${S.appUrl}?client=${r.id}`, target: '_blank' }, 'فتح')));
    }));
  if (selected) edit(selected, true);
}

function edit(id, keep = false) {
  selected = id;
  const c = S.clients.find((x) => x.raw.id === id); if (!c) return;
  const r = structuredClone(c.raw);
  const plan = S.plans[r.plan];
  const ed = $('#editor'); ed.classList.remove('hidden');
  const val = {};
  const input = (key, v, attrs = {}) => { const i = h('input', { class: 'input', value: v ?? '', ...attrs }); val[key] = i; return i; };
  const field = (label, el) => h('label', { class: 'f' }, label, el);
  const planSel = h('select', {}, ...Object.entries(S.plans).filter(([k]) => (r.plan === 'demo' || r.plan === 'public') ? k === r.plan : S.plans[k].login).map(([k, p]) => h('option', { value: k, selected: k === r.plan }, bi(p.label))));
  const active = h('input', { type: 'checkbox', checked: r.active !== false });
  const enabled = new Set(r.plan === 'demo' ? (r.demo?.games || []) : (r.games?.enabled || []));
  const disabled = new Set(r.games?.disabled || []);
  const gameChecks = (set, onlyAvail = true) => h('div', { class: 'checks' }, ...S.games.filter((g) => !onlyAvail || g.status === 'available').map((g) => {
    const cb = h('input', { type: 'checkbox', checked: set.has(g.id), onchange: (e) => (e.target.checked ? set.add(g.id) : set.delete(g.id)) });
    return h('label', {}, cb, h('img', { src: `/app/games/${g.id}/assets/thumb.svg`, alt: '' }), h('span', {}, bi(g.title)), h('span', { class: 'pill' }, g.access === 'free' ? 'مجانية' : 'مميزة'), g.players.max > 1 ? h('span', { class: 'pill' }, '2P') : null);
  }));
  const cats = new Set(r.categories || []);
  const catChecks = h('div', { class: 'checks' }, ...S.categories.map((k) => h('label', {}, h('input', { type: 'checkbox', checked: cats.has(k.id), onchange: (e) => (e.target.checked ? cats.add(k.id) : cats.delete(k.id)) }), bi(k.label))));
  const feat = { ...(plan?.features || {}), ...(r.features || {}) };
  const featChecks = h('div', { class: 'checks' }, ...[['fullBodyTracking', 'تتبع الجسم الكامل'], ['gestureNavigation', 'التنقل بالإيماءات'], ['saveResults', 'حفظ النتائج'], ['replay', 'إعادة اللعب'], ['fullscreen', 'ملء الشاشة']].map(([k, l]) =>
    h('label', {}, h('input', { type: 'checkbox', checked: feat[k] !== false, onchange: (e) => { feat[k] = e.target.checked; } }), l)));
  const logoFile = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/svg+xml' });
  const msg = h('p', { class: 'err' });
  const addMonths = (n) => {
    const base = val.end.value && val.end.value > (S.today) ? val.end.value : S.today;
    const [y, m, d] = base.split('-').map(Number); const dt = new Date(y, m - 1 + n, d);
    val.end.value = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  };
  const isDemo = r.plan === 'demo'; const isPublic = r.plan === 'public';

  ed.replaceChildren(
    h('div', { class: 'row' }, h('h2', {}, `تعديل: ${bi(r.displayName) || r.id}`), h('span', { class: 'grow' }), h('button', { class: 'btn', onclick: () => { selected = null; ed.classList.add('hidden'); render(); } }, 'إغلاق')),
    h('h3', {}, 'عام'),
    h('div', { class: 'grid2' },
      field('الاسم (عربي)', input('nameAr', r.displayName?.ar)), field('الاسم (English)', input('nameEn', r.displayName?.en)),
      field('الخطة', planSel), field('رابط التواصل', input('contactUrl', r.contactUrl)),
      !isDemo && !isPublic ? h('label', { class: 'f' }, 'الحالة', h('span', {}, active, ' الحساب فعّال (أزل العلامة للإيقاف)')) : null),
    !isDemo && !isPublic ? [
      h('h3', {}, 'الاشتراك والدخول'),
      h('div', { class: 'grid2' },
        field('تاريخ البداية', input('start', r.subscription?.start, { type: 'date' })),
        field('تاريخ النهاية', input('end', r.subscription?.end, { type: 'date' })),
        h('div', { class: 'row' }, ...[1, 3, 6, 12].map((n) => h('button', { class: 'btn sm', type: 'button', onclick: () => addMonths(n) }, `+${n} شهر`))),
        field('اسم المستخدم', input('username', r.auth?.username)),
        field('عدد المحطات / الأجهزة (معلومة)', input('maxStations', r.maxStations, { type: 'number', min: 1 })),
        h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', onclick: resetPw }, 'كلمة مرور جديدة'))),
    ] : null,
    isDemo ? [
      h('h3', {}, 'قيود الديمو'),
      h('div', { class: 'grid2' },
        field('مدة الجلسة (دقائق)', input('sessionMinutes', r.demo?.sessionMinutes, { type: 'number', min: 1, max: 120 })),
        field('عدد الجلسات لكل جهاز في اليوم', input('maxSessionsPerDay', r.demo?.maxSessionsPerDay, { type: 'number', min: 1 })),
        h('label', { class: 'f' }, 'إعادة اللعب', (val.replay = h('input', { type: 'checkbox', checked: r.demo?.replay !== false }))),
        h('label', { class: 'f' }, 'حفظ النتائج', (val.saveResults = h('input', { type: 'checkbox', checked: !!r.demo?.saveResults })))),
      h('h3', {}, 'ألعاب الديمو'), gameChecks(enabled),
    ] : null,
    !isDemo && !isPublic ? [
      h('h3', {}, 'الألعاب المفعّلة'), h('p', { class: 'muted' }, 'لا تختر شيئاً = كل ألعاب الخطة. اختر ألعاباً لتقييد العميل بها فقط.'), gameChecks(enabled),
      h('h3', {}, 'ألعاب معطّلة لهذا العميل'), gameChecks(disabled),
      h('h3', {}, 'التصنيفات'), h('p', { class: 'muted' }, 'لا تختر شيئاً = كل التصنيفات.'), catChecks,
      h('h3', {}, 'الميزات'), featChecks,
      h('h3', {}, 'الهوية (حسب الخطة: ' + (plan?.branding === 'none' ? 'بدون' : plan?.branding === 'logo' ? 'شعار فقط' : 'هوية كاملة') + ')'),
      h('div', { class: 'grid2' },
        h('label', { class: 'f' }, 'الشعار', r.branding?.logo ? h('img', { class: 'logo-prev', src: `/app/${r.branding.logo}?t=${Date.now()}` }) : h('span', { class: 'muted' }, 'لا يوجد'), logoFile),
        field('اللون الرئيسي', input('primary', r.branding?.colors?.primary || '#17A49C', { type: 'color' })),
        field('اللعبة المميزة في الرئيسية', (val.featured = h('select', {}, h('option', { value: '' }, '— تلقائي —'), ...S.games.filter((g) => g.status === 'available').map((g) => h('option', { value: g.id, selected: r.home?.featuredGame === g.id }, bi(g.title)))))),
        field('عنوان الترحيب (عربي)', input('heroAr', r.home?.heroTitle?.ar)), field('Welcome title (EN)', input('heroEn', r.home?.heroTitle?.en)),
        field('إعلان (عربي)', input('annAr', r.home?.announcement?.ar)), field('Announcement (EN)', input('annEn', r.home?.announcement?.en))),
    ] : null,
    msg,
    h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: save }, 'حفظ'),
      !isDemo && !isPublic ? h('button', { class: 'btn danger', onclick: archive }, 'أرشفة العميل') : null));
  if (!keep) ed.scrollIntoView({ behavior: 'smooth' });

  async function save() {
    msg.textContent = '';
    const v = (k) => val[k]?.value?.trim();
    const patch = { displayName: { en: v('nameEn') || r.id, ar: v('nameAr') || v('nameEn') || r.id }, contactUrl: v('contactUrl') || undefined, plan: planSel.value };
    if (!isDemo && !isPublic) {
      Object.assign(patch, {
        active: active.checked,
        subscription: { start: v('start'), end: v('end') },
        auth: { username: v('username') },
        maxStations: Number(v('maxStations')) || 1,
        games: { enabled: [...enabled], disabled: [...disabled] },
        categories: [...cats],
        features: feat,
        branding: { ...(r.branding || {}), name: patch.displayName, colors: { ...(r.branding?.colors || {}), primary: v('primary') } },
        home: { ...(r.home || {}), featuredGame: val.featured.value || null,
          heroTitle: v('heroAr') || v('heroEn') ? { ar: v('heroAr'), en: v('heroEn') || v('heroAr') } : null,
          announcement: v('annAr') || v('annEn') ? { ar: v('annAr'), en: v('annEn') || v('annAr') } : null },
      });
    }
    if (isDemo) patch.demo = { ...(r.demo || {}), games: [...enabled], sessionMinutes: Number(v('sessionMinutes')) || 3, maxSessionsPerDay: Number(v('maxSessionsPerDay')) || 10, replay: val.replay.checked, saveResults: val.saveResults.checked };
    try {
      await api('PUT', `/api/clients/${r.id}`, patch);
      if (logoFile.files[0]) {
        const dataUrl = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(logoFile.files[0]); });
        await api('POST', `/api/clients/${r.id}/logo`, { dataUrl });
      }
      msg.style.color = '#4ADE80'; msg.textContent = '✓ تم الحفظ. اضغط «نشر التغييرات» ليصل التعديل للعميل.';
      await load();
    } catch (err) { msg.style.color = ''; msg.textContent = err.message; }
  }
  async function resetPw() {
    const pw = prompt('كلمة المرور الجديدة (اتركها فارغة لتوليد كلمة قوية):', '');
    if (pw === null) return;
    const j = await api('POST', `/api/clients/${r.id}/password`, { password: pw || undefined });
    showInfo('كلمة المرور الجديدة', `${S.appUrl}?client=${r.id}\nUsername: ${v2(val.username)}\nPassword: ${j.password}`, 'احفظها الآن، فهي لا تُحفظ بشكل مقروء. الأجهزة المسجلة ستطلب الدخول من جديد.');
  }
  async function archive() {
    if (!confirm(`أرشفة ${r.id}؟ لن يستطيع العميل الدخول (يمكن استرجاعه بإعادة تسمية المجلد).`)) return;
    await api('DELETE', `/api/clients/${r.id}`); selected = null; ed.classList.add('hidden'); await load();
  }
}
const v2 = (i) => i?.value || '';

function showInfo(title, text, note = '') {
  const d = $('#dlg');
  d.replaceChildren(h('h2', {}, title), h('div', { class: 'copy' }, ...text.split('\n').flatMap((l) => [l, h('br')])), note ? h('p', { class: 'muted' }, note) : null,
    h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => navigator.clipboard.writeText(text) }, 'نسخ'), h('button', { class: 'btn primary', onclick: () => d.close() }, 'تم')));
  d.showModal();
}

$('#btn-new').addEventListener('click', () => {
  const d = $('#dlg');
  const f = {};
  const inp = (k, ph, attrs = {}) => (f[k] = h('input', { class: 'input', placeholder: ph, ...attrs }));
  const plan = h('select', {}, ...Object.entries(S.plans).filter(([, p]) => p.login).map(([k, p]) => h('option', { value: k, selected: k === 'play-center' }, bi(p.label))));
  const err = h('p', { class: 'err' });
  d.replaceChildren(h('h2', {}, 'عميل جديد'),
    h('div', { class: 'grid2' },
      h('label', { class: 'f' }, 'المعرّف (يظهر في الرابط)', inp('id', 'uno-amman')),
      h('label', { class: 'f' }, 'الخطة', plan),
      h('label', { class: 'f' }, 'الاسم (عربي)', inp('nameAr', 'مركز أونو')),
      h('label', { class: 'f' }, 'Name (EN)', inp('nameEn', 'UNO Center')),
      h('label', { class: 'f' }, 'اسم المستخدم', inp('username', 'uno')),
      h('label', { class: 'f' }, 'كلمة المرور (فارغة = تلقائية)', inp('password', '')),
      h('label', { class: 'f' }, 'البداية', inp('start', '', { type: 'date', value: S.today })),
      h('label', { class: 'f' }, 'المدة (أشهر)', inp('months', '12', { type: 'number', value: 12, min: 1 }))),
    err,
    h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: async () => {
      try {
        const j = await api('POST', '/api/clients', { id: f.id.value.trim(), plan: plan.value, nameAr: f.nameAr.value, nameEn: f.nameEn.value, username: f.username.value.trim(), password: f.password.value || undefined, start: f.start.value, months: f.months.value });
        d.close(); await load(); edit(j.id);
        showInfo('تم إنشاء العميل', `${j.link}\nUsername: ${f.username.value.trim() || j.id}\nPassword: ${j.password}`, 'أرسل هذه البيانات للعميل واحفظ كلمة المرور الآن. ثم اضغط «نشر التغييرات».');
      } catch (e) { err.textContent = e.message; }
    } }, 'إنشاء'), h('button', { class: 'btn', onclick: () => d.close() }, 'إلغاء')));
  d.showModal();
});

$('#btn-publish').addEventListener('click', async () => {
  if (!S.git) { showInfo('النشر', 'هذا المجلد ليس مستودع git بعد.', 'راجع docs/DEPLOYMENT.md لربطه بـ GitHub.'); return; }
  const message = prompt('وصف التغيير:', 'Update clients');
  if (message === null) return;
  const j = await api('POST', '/api/publish', { message });
  const d = $('#dlg'); d.replaceChildren(h('h2', {}, j.ok ? '✓ تم النشر' : 'تعذّر النشر'), h('pre', {}, j.log), h('p', { class: 'muted' }, j.ok ? 'سيظهر التغيير عند العملاء خلال دقائق (بعد انتهاء GitHub Actions).' : ''), h('button', { class: 'btn primary', onclick: () => d.close() }, 'إغلاق'));
  d.showModal();
});

$('#filter').addEventListener('input', render);

$('#usage-files').addEventListener('change', async (e) => {
  const per = new Map(); let devices = 0; const clients = new Set();
  for (const file of e.target.files) {
    try {
      const r = JSON.parse(await file.text());
      if (r.type !== 'vortigate-motion-usage') continue;
      devices += 1; clients.add(r.client);
      for (const [g, v] of Object.entries(r.games || {})) {
        const k = `${r.client}|${g}`; const a = per.get(k) || { client: r.client, game: g, plays: 0, best: null, last: 0 };
        a.plays += v.plays || 0; a.best = Math.max(a.best ?? 0, v.best ?? 0); a.last = Math.max(a.last, v.last || 0); per.set(k, a);
      }
    } catch { /* skip */ }
  }
  const rows = [...per.values()].sort((a, b) => b.plays - a.plays);
  const title = (id) => bi(S.games.find((g) => g.id === id)?.title) || id;
  $('#usage').replaceChildren(h('p', {}, `${devices} جهاز · ${clients.size} عميل`), h('table', {}, h('tr', {}, ...['العميل', 'اللعبة', 'مرات اللعب', 'أفضل نتيجة', 'آخر لعب'].map((x) => h('th', {}, x))),
    ...rows.map((r) => h('tr', {}, h('td', {}, r.client), h('td', {}, title(r.game)), h('td', {}, r.plays), h('td', {}, r.best ?? '—'), h('td', {}, r.last ? new Date(r.last).toLocaleDateString() : '—')))));
});

load().catch((e) => { document.body.prepend(h('p', { class: 'err' }, e.message)); });
