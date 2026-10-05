import { api, $, $$, h, copyButtons, tokens, wireShare } from './common.js';

let kind = 'trip';
const today = new Date();
const iso = (d) => d.toISOString().slice(0, 10);
$('#from').value = iso(new Date(today.getTime() + 14 * 864e5));
$('#to').value = iso(new Date(today.getTime() + 45 * 864e5));
try { $('#tz').value = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Vienna'; } catch { /* keep default */ }

for (const b of $$('.seg button')) {
  b.addEventListener('click', () => {
    kind = b.dataset.kind;
    $$('.seg button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    $('#lenLabel').textContent = kind === 'trip' ? 'Days' : 'Hours';
    $('#len').value = kind === 'trip' ? 3 : 2;
    $('#len').max = kind === 'trip' ? 21 : 12;
    $('#len').step = kind === 'trip' ? 1 : 0.5;
    $('#hoursRow').hidden = kind === 'trip';
  });
}

function addOption(v = {}) {
  const row = h('div', { class: 'opt' },
    h('input', { placeholder: kind === 'trip' ? 'Destination, e.g. Lisbon' : 'Place, e.g. Trattoria Sole', 'aria-label': 'Option title', value: v.title || '' }),
    h('input', { placeholder: 'Location (for booking links)', 'aria-label': 'Location', value: v.location || '' }),
    h('input', { type: 'number', min: 0, placeholder: 'EUR p.p.', 'aria-label': 'Estimated cost per person' }),
    h('input', { placeholder: 'Tags: beach, food', 'aria-label': 'Tags, comma separated' }),
    h('button', { type: 'button', class: 'x', 'aria-label': 'Remove option', onclick: () => row.remove() }, '×'));
  $('#opts').append(row);
}
$('#addOpt').addEventListener('click', () => addOption());
addOption();

$('#create').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('#err').textContent = '';
  const options = $$('#opts .opt').map((r) => {
    const [t, l, c, tg] = $$('input', r).map((i) => i.value.trim());
    if (!t) return null;
    return { title: t, location: l || undefined, estCostPerPerson: c ? Number(c) : undefined, tags: tg ? tg.split(',').map((s) => s.trim()).filter(Boolean) : [] };
  }).filter(Boolean);
  const body = {
    title: $('#title').value.trim(), kind,
    timezone: $('#tz').value.trim() || 'Europe/Vienna',
    window: { from: $('#from').value, to: $('#to').value },
    duration: { unit: kind === 'trip' ? 'days' : 'hours', value: Number($('#len').value) },
    options,
    organizer: { name: $('#name').value.trim(), agent: 'Web' },
  };
  if (kind === 'meetup') body.dailyHours = { from: $('#hFrom').value, to: $('#hTo').value };
  if ($('#expected').value) body.expectedParticipants = Number($('#expected').value);
  if (!body.title || !body.organizer.name) { $('#err').textContent = 'Please add a title and your name.'; return; }
  try {
    const r = await api('POST', '/api/c', { body });
    tokens.set(r.links.coordinationId, r.token);
    $('#inviteUrl').value = r.links.inviteUrl;
    $('#personalUrl').value = r.links.personalUrl;
    $('#openPlan').href = r.links.personalUrl;
    wireShare(r.links.inviteUrl, body.title, body.organizer.name);
    $('#create').hidden = true;
    $('#done').hidden = false;
    $('#done').scrollIntoView({ behavior: 'smooth' });
  } catch (err) {
    $('#err').textContent = err.message;
  }
});
copyButtons();
