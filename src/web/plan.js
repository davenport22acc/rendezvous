import { api, $, $$, h, copyButtons, tokens, colorFor, fmtDay, wireShare } from './common.js';

const id = location.pathname.split('/')[2];
const frag = new URLSearchParams(location.hash.slice(1));
const isJoin = /\/join\/?$/.test(location.pathname);
let token = frag.get('t') || tokens.get(id);
let view = null;
let answersDirty = false;
const decisions = {}; // proposalId -> { decision, reason }
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function show(section) {
  for (const s of ['join', 'plan', 'lost']) $('#' + s).hidden = s !== section;
}

function lost(msg) {
  $('#lostMsg').textContent = msg;
  show('lost');
}

async function boot() {
  if (frag.get('t')) {
    tokens.set(id, frag.get('t'));
    history.replaceState(null, '', `/c/${id}`); // keep the key out of the address bar and history
  }
  if (isJoin && frag.get('code')) {
    if (token) { location.replace(`/c/${id}`); return; } // already joined in this browser
    return showJoin(frag.get('code'));
  }
  if (!token) return lost('This browser has no key for this plan. Open your personal link, or the invite link to join.');
  await refresh();
  setInterval(() => { if (!document.hidden) refresh().catch(() => {}); }, 8000);
}

async function showJoin(code) {
  try {
    const inv = await api('POST', `/api/c/${id}/invite`, { body: { code } });
    $('#joinFrom').textContent = `${inv.organizer} invited you`;
    $('#joinTitle').textContent = inv.title;
    const len = inv.duration.unit === 'days' ? `${inv.duration.value} day${inv.duration.value > 1 ? 's' : ''}` : `${inv.duration.value} hours`;
    $('#joinMeta').textContent = `${len}, sometime between ${fmtDay(inv.window.from)} and ${fmtDay(inv.window.to)}. Already in: ${inv.names.join(', ')}.`;
    show('join');
    $('#joinForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      $('#joinErr').textContent = '';
      try {
        const r = await api('POST', `/api/c/${id}/join`, { body: { code, name: $('#joinName').value.trim(), agent: 'Web' } });
        token = r.token;
        tokens.set(id, token);
        history.replaceState(null, '', `/c/${id}`);
        view = r.view;
        render();
        show('plan');
      } catch (err) { $('#joinErr').textContent = err.message; }
    });
  } catch (err) {
    lost(err.status === 401 ? 'This invite link is not valid. Ask the organizer for a fresh one.' : err.message);
  }
}

async function refresh() {
  try {
    const v = await api('GET', `/api/c/${id}`, { token });
    if (view && v.version === view.version) return;
    view = v;
    render();
    show('plan');
  } catch (err) {
    if (!view) lost(err.status === 401 ? 'Your key for this plan is not valid anymore.' : err.message);
  }
}

function render() {
  const v = view;
  const len = v.duration.unit === 'days' ? `${v.duration.value}-day ${v.kind}` : `${v.duration.value}h meetup`;
  $('#planMeta').textContent = `${len} · between ${fmtDay(v.window.from)} and ${fmtDay(v.window.to)} · ${v.timezone}`;
  $('#planTitle').textContent = v.title;
  const st = $('#planStatus');
  st.textContent = { collecting: 'Collecting answers', voting: `Voting, round ${v.round?.n}`, agreed: 'Agreed', stalled: 'Needs a decision', cancelled: 'Cancelled' }[v.status];
  st.className = `status ${v.status}`;
  $('#nextStep').textContent = v.nextStep;
  $('#personal').value = `${location.origin}/c/${v.id}#t=${token}`;

  renderPeople(v);
  const isOrg = v.me.role === 'organizer';
  $('#organizer').hidden = !isOrg || ['agreed', 'cancelled'].includes(v.status);
  if (isOrg) {
    $('#invite').value = `${location.origin}/c/${v.id}/join#code=${v.inviteCode}`;
    wireShare($('#invite').value, v.title, v.me.name);
    $('#btnPropose').hidden = !['collecting', 'stalled'].includes(v.status);
    $('#btnPropose').disabled = v.participants.length < 2;
    $('#btnPropose').title = v.participants.length < 2 ? 'Invite at least one more person first' : '';
    $('#btnReopen').hidden = !['voting', 'stalled'].includes(v.status);
  }
  $('#answers').hidden = v.status !== 'collecting';
  if (v.status === 'collecting' && !answersDirty) renderAnswers(v);
  $('#voting').hidden = !(v.status === 'voting' || (v.status === 'stalled' && v.round?.proposals.length));
  if (!$('#voting').hidden) renderVoting(v);
  $('#stalled').hidden = v.status !== 'stalled';
  if (v.status === 'stalled') renderStalled(v);
  $('#agreed').hidden = v.status !== 'agreed';
  if (v.status === 'agreed') renderAgreed(v);
}

function renderPeople(v) {
  const box = $('#people');
  box.replaceChildren(...v.participants.map((p) => {
    const av = h('span', { class: 'avatar', 'aria-hidden': 'true' }, p.name.slice(0, 1).toUpperCase());
    av.style.background = colorFor(p.name);
    let state = p.answered ? 'answered' : 'not answered yet';
    if (v.status === 'voting') state = p.voted ? 'voted' : 'still voting';
    const via = p.agent && p.agent !== 'Web' ? ` · via ${p.agent}` : '';
    return h('div', { class: 'person' }, av, h('div', {},
      h('div', { class: 'name' }, p.name, p.role === 'organizer' ? ' (organizer)' : '', p.id === v.me.id ? ' · you' : ''),
      h('div', { class: 'meta' }, (v.status === 'voting' ? p.voted : p.answered) ? h('span', { class: 'tick' }, '✓ ') : '', state, via)),
      v.me.role === 'organizer' && p.id !== v.me.id && !['agreed', 'cancelled'].includes(v.status)
        ? h('button', { type: 'button', class: 'x', 'aria-label': `Remove ${p.name}`, onclick: () => removePerson(p) }, '×') : null);
  }));
}

function windowDays(v) {
  const out = [];
  for (let d = new Date(v.window.from + 'T12:00:00Z'); d.toISOString().slice(0, 10) <= v.window.to; d = new Date(d.getTime() + 864e5)) out.push(d.toISOString().slice(0, 10));
  return out;
}

function renderAnswers(v) {
  const k = v.me.constraints || {};
  const blocked = new Set(k.busyDates || []);
  const days = windowDays(v);
  const grid = $('#days');
  const items = WD.slice(1).concat(WD[0]).map((d) => h('div', { class: 'dow' }, d));
  const firstDow = (new Date(days[0] + 'T12:00:00Z').getUTCDay() + 6) % 7; // Monday-first
  for (let i = 0; i < firstDow; i++) items.push(h('div', { class: 'day pad', 'aria-hidden': 'true' }));
  for (const d of days) {
    const dt = new Date(d + 'T12:00:00Z');
    const label = fmtDay(d, { weekday: 'long', day: 'numeric', month: 'long' });
    const b = h('button', { type: 'button', class: 'day', 'data-date': d, 'aria-pressed': String(blocked.has(d)), 'aria-label': `${label}, ${blocked.has(d) ? 'blocked' : 'free'}` },
      dt.getUTCDate() === 1 || d === days[0] ? h('small', {}, dt.toLocaleDateString(undefined, { month: 'short', timeZone: 'UTC' })) : null,
      String(dt.getUTCDate()));
    b.addEventListener('click', () => {
      const on = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', String(on));
      b.setAttribute('aria-label', `${label}, ${on ? 'blocked' : 'free'}`);
      answersDirty = true;
    });
    items.push(b);
  }
  grid.replaceChildren(...items);

  $('#budget').value = k.budgetMaxPerPerson ?? '';
  $('#origin').value = k.origin || '';
  $('#cur').textContent = `(${v.currency})`;
  $('#origin').parentElement.hidden = v.kind !== 'trip';
  const tags = [...new Set(v.options.flatMap((o) => o.tags || []))].sort();
  $('#tagBlock').hidden = !tags.length;
  const chipSet = (box, cls, selected) => $(box).replaceChildren(...tags.map((t) => h('button', { type: 'button', class: `chip ${cls}`, 'data-tag': t, 'aria-pressed': String(selected.includes(t)), onclick: (e) => { const b = e.currentTarget; b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); answersDirty = true; } }, t)));
  chipSet('#must', 'must', k.mustHaves || []);
  chipSet('#veto', 'veto', k.dealbreakers || []);
  $('#wd').replaceChildren(...[1, 2, 3, 4, 5, 6, 0].map((i) => h('button', { type: 'button', class: 'chip wd', 'data-wd': i, 'aria-pressed': String((k.preferredWeekdays || []).includes(i)), onclick: (e) => { const b = e.currentTarget; b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); answersDirty = true; } }, WD[i])));
  $('#saveBtn').textContent = v.me.constraints ? 'Update my answers' : 'Save my answers';
  const busyFromAgent = (k.busy || []).length;
  $('#ics').placeholder = busyFromAgent ? `${busyFromAgent} busy block(s) already imported; paste a link to replace` : 'webcal://... or https://.../basic.ics';
}

$('#answers').addEventListener('input', () => { answersDirty = true; });
$('#answers').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('#ansErr').textContent = '';
  const k = view.me.constraints || {};
  const pressed = (sel, attr) => $$(`${sel} [aria-pressed="true"]`).map((b) => b.dataset[attr]);
  const ics = $('#ics').value.trim();
  const body = {
    busyDates: pressed('#days', 'date'),
    busy: ics ? [] : (k.busy || []), // keep agent/calendar busy blocks unless a new feed replaces them
    budgetMaxPerPerson: $('#budget').value === '' ? null : Number($('#budget').value),
    origin: $('#origin').value.trim() || undefined,
    mustHaves: pressed('#must', 'tag'),
    dealbreakers: pressed('#veto', 'tag'),
    preferredWeekdays: pressed('#wd', 'wd').map(Number),
  };
  if (ics) body.icsUrl = ics;
  const btn = $('#saveBtn');
  btn.disabled = true;
  try {
    const r = await api('PUT', `/api/c/${id}/constraints`, { token, body });
    answersDirty = false;
    $('#ics').value = '';
    view = r.view;
    render();
    if (r.result.busyBlocksFromCalendar) $('#nextStep').textContent = `Imported ${r.result.busyBlocksFromCalendar} busy block(s) from your calendar. ${view.nextStep}`;
  } catch (err) { $('#ansErr').textContent = err.message; } finally { btn.disabled = false; }
});

function dateBox(p, v) {
  const s = new Date(p.startDate + 'T12:00:00Z');
  const range = p.startTime
    ? `${p.startTime}, ${v.duration.value}h`
    : (p.startDate === p.endDate ? fmtDay(p.startDate, { weekday: 'short' }) : `${fmtDay(p.startDate, { weekday: 'short' })} to ${fmtDay(p.endDate, { weekday: 'short', day: 'numeric', month: 'short' })}`);
  return h('div', { class: 'datebox' },
    h('div', { class: 'd' }, String(s.getUTCDate())),
    h('div', { class: 'm' }, s.toLocaleDateString(undefined, { month: 'short', year: 'numeric', timeZone: 'UTC' })),
    h('div', { class: 'r' }, range));
}

function optionLine(o, v) {
  if (!o) return h('h3', {}, 'Date only');
  return h('div', {}, h('h3', {}, o.title, o.location && o.location !== o.title ? h('span', { class: 'muted small' }, ` · ${o.location}`) : ''),
    o.estCostPerPerson != null ? h('div', { class: 'small muted' }, `~${o.estCostPerPerson} ${v.currency} per person`) : '',
    (o.tags || []).length ? h('div', { class: 'chips' }, o.tags.map((t) => h('span', { class: 'chip' }, t))) : '');
}

function renderVoting(v) {
  const r = v.round;
  $('#roundTitle').textContent = `Proposals, round ${r.n} of ${r.maxRounds}`;
  $('#roundHint').textContent = 'A plan is agreed as soon as everyone who can attend it says yes. Saying no with a reason shapes the next round.';
  const canVote = v.status === 'voting';
  $('#voteActions').hidden = !canVote;
  $('#proposals').replaceChildren(...r.proposals.map((p) => {
    const d = decisions[p.id] || { decision: p.myVote, reason: 'dates' };
    decisions[p.id] = d;
    const total = p.tally.yes + p.tally.no + p.tally.pending;
    const y = h('span', { class: 'y' }); y.style.width = `${(100 * p.tally.yes) / total}%`;
    const n = h('span', { class: 'n' }); n.style.width = `${(100 * p.tally.no) / total}%`;
    const reason = h('select', { 'aria-label': 'Reason', hidden: d.decision !== 'no', onchange: (e) => { d.reason = e.target.value; } },
      ...[['dates', 'Dates don\'t work'], ['option', 'Not this option'], ['budget', 'Too expensive'], ['other', 'Other']].map(([val, txt]) => h('option', { value: val, selected: d.reason === val }, txt)));
    const yes = h('button', { type: 'button', class: 'yes', 'aria-pressed': String(d.decision === 'yes'), disabled: !canVote || !p.iAttend }, 'Works for me');
    const no = h('button', { type: 'button', class: 'no', 'aria-pressed': String(d.decision === 'no'), disabled: !canVote }, 'Doesn\'t work');
    yes.addEventListener('click', () => { d.decision = 'yes'; yes.setAttribute('aria-pressed', 'true'); no.setAttribute('aria-pressed', 'false'); reason.hidden = true; });
    no.addEventListener('click', () => { d.decision = 'no'; no.setAttribute('aria-pressed', 'true'); yes.setAttribute('aria-pressed', 'false'); reason.hidden = false; });
    const isOrg = v.me.role === 'organizer';
    return h('article', { class: 'proposal' }, dateBox(p, v), h('div', {},
      optionLine(p.option, v),
      h('ul', { class: 'reasons' }, p.reasons.map((x) => h('li', {}, x))),
      h('div', { class: 'small muted' }, `Attending: ${p.attendees.join(', ')}`),
      h('div', { class: 'bar', role: 'img', 'aria-label': `${p.tally.yes} yes, ${p.tally.no} no, ${p.tally.pending} pending` }, y, n),
      h('div', { class: 'small muted' }, `${p.tally.yes} yes · ${p.tally.no} no · ${p.tally.pending} pending`),
      canVote ? h('div', { class: 'vote' }, yes, no, reason, !p.iAttend ? h('span', { class: 'small muted' }, 'You are not free on these dates') : '') : '',
      v.status === 'stalled' && isOrg ? h('div', { class: 'vote' }, h('button', { type: 'button', onclick: () => finalize(p.id) }, 'Finalize this one')) : ''));
  }));
}

$('#btnVote').addEventListener('click', async () => {
  $('#voteErr').textContent = '';
  const votes = Object.entries(decisions).filter(([pid, d]) => d.decision && view.round.proposals.some((p) => p.id === pid))
    .map(([proposalId, d]) => ({ proposalId, decision: d.decision, reason: d.decision === 'no' ? d.reason : undefined }));
  const missing = view.round.proposals.filter((p) => p.iAttend && !decisions[p.id]?.decision).length;
  if (missing) { $('#voteErr').textContent = `Please answer all proposals you can attend (${missing} open).`; return; }
  try {
    const r = await api('POST', `/api/c/${id}/vote`, { token, body: { votes, humanConfirmed: true } });
    view = r.view;
    for (const k of Object.keys(decisions)) delete decisions[k];
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (err) { $('#voteErr').textContent = err.message; }
});

function renderStalled(v) {
  const s = v.round?.diagnostics?.suggestions || [];
  const lines = s.length ? s : ['Every round was rejected. The organizer can reopen answers or finalize a proposal most people accepted.'];
  $('#diag').replaceChildren(...lines.map((x) => h('li', {}, x)));
}

async function finalize(pid) {
  try { view = (await api('POST', `/api/c/${id}/finalize`, { token, body: { proposalId: pid } })).view; render(); } catch (err) { alert(err.message); }
}

function renderAgreed(v) {
  const a = v.agreed;
  $('#agreedCard').replaceChildren(dateBox(a, v), h('div', {}, optionLine(a.option, v),
    h('p', { class: 'small muted' }, `With ${a.attendees.join(', ')}${a.byOrganizer ? ' · finalized by the organizer' : ' · everyone said yes'}`)));
  $('#icsLink').href = `/api/c/${id}/calendar.ics?t=${encodeURIComponent(token)}`;
  const ex = v.execution;
  $('#cost').textContent = ex.cost ? `Estimated ${ex.cost.perPerson} ${ex.cost.currency} per person, ${ex.cost.total} ${ex.cost.currency} in total. ${ex.cost.basis}` : 'Book through the links below and tick tasks off so everyone sees progress.';
  $('#tasks').replaceChildren(...ex.tasks.map((t) => {
    // Only your own (or unowned) tasks get a checkbox; others' tasks show their status as text.
    let box;
    if (t.mine || !t.owner) {
      box = h('input', { type: 'checkbox', checked: t.status === 'done', 'aria-label': `Mark "${t.title}" done` });
      box.addEventListener('change', () => updateTask(t.id, { status: box.checked ? 'done' : 'open' }));
    } else {
      box = h('span', { class: t.status === 'done' ? 'tick' : 'muted', 'aria-label': t.status === 'done' ? 'done' : 'open' }, t.status === 'done' ? '✓' : '○');
    }
    const claim = !t.owner ? h('button', { type: 'button', class: 'btn small ghost', onclick: () => updateTask(t.id, { claim: true }) }, 'I\'ll do it') : null;
    return h('li', { class: t.status === 'done' ? 'done' : '' }, box,
      h('div', {}, h('div', { class: 't' }, t.title), h('div', { class: 'small muted' }, t.owner ? (t.mine ? 'You' : t.owner) : 'Nobody yet', t.note ? ` · ${t.note}` : '')),
      h('div', {}, t.link ? h('a', { class: 'btn small', href: t.link, target: '_blank', rel: 'noopener noreferrer' }, 'Open') : '', claim));
  }));
}

async function updateTask(taskId, patch) {
  try { view = (await api('PATCH', `/api/c/${id}/tasks/${taskId}`, { token, body: patch })).view; render(); } catch (err) { alert(err.message); }
}

$('#btnPropose').addEventListener('click', async () => {
  try { view = (await api('POST', `/api/c/${id}/propose`, { token })).view; render(); } catch (err) { alert(err.message); }
});
$('#btnReopen').addEventListener('click', async () => {
  if (!confirm('Reopen answers? The current proposals and votes are discarded.')) return;
  try { view = (await api('POST', `/api/c/${id}/reopen`, { token })).view; answersDirty = false; render(); } catch (err) { alert(err.message); }
});
$('#btnCancel').addEventListener('click', async () => {
  if (!confirm('Cancel this plan for everyone?')) return;
  try { view = (await api('POST', `/api/c/${id}/cancel`, { token })).view; render(); } catch (err) { alert(err.message); }
});

async function removePerson(p) {
  if (!confirm(`Remove ${p.name} from this plan?`)) return;
  try { view = (await api('DELETE', `/api/c/${id}/participants/${p.id}`, { token })).view; render(); } catch (err) { alert(err.message); }
}

copyButtons();
boot();
