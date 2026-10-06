// Turns an agreed proposal into an execution plan: concrete tasks with owners and booking links.
// v0.1 uses deep links (no payment handling, no package-travel liability). Live booking adapters
// (e.g. flights via an NDC/aggregator API) plug in through the same task shape later.
import { addDays } from '../domain/time.js';

const enc = encodeURIComponent;

export const links = {
  flights: (from, to, out, back) => `https://www.google.com/travel/flights?q=${enc(`Flights from ${from} to ${to} on ${out} through ${back}`)}`,
  stays: (where, checkin, checkout, adults) => `https://www.booking.com/searchresults.html?ss=${enc(where)}&checkin=${checkin}&checkout=${checkout}&group_adults=${adults}&no_rooms=1`,
  activities: (where) => `https://www.getyourguide.com/s/?q=${enc(where)}`,
  cars: (where, from, to) => `https://www.google.com/search?q=${enc(`car rental ${where} ${from} to ${to}`)}`,
  maps: (q) => `https://www.google.com/maps/search/?api=1&query=${enc(q)}`,
};

export function buildExecutionPlan(c) {
  const a = c.agreed;
  const opt = c.options.find((o) => o.id === a.optionId) || null;
  const attendees = c.participants.filter((p) => a.attendeeIds.includes(p.id));
  const organizer = c.participants.find((p) => p.role === 'organizer');
  const lead = attendees.find((p) => p.id === organizer?.id) || attendees[0];
  const where = opt?.location || opt?.title || null;
  const tasks = [];
  let i = 0;
  const add = (t) => tasks.push({ id: `t${++i}`, status: 'open', note: '', doneAt: null, ownerId: null, ...t });

  if (c.kind === 'trip') {
    const checkout = addDays(a.endDate, 1);
    if (where) {
      for (const p of attendees) {
        const origin = p.constraints?.origin;
        if (origin && origin.toLowerCase() === where.toLowerCase()) continue;
        add({
          type: 'travel', ownerId: p.id, private: true, publicTitle: `Travel for ${p.name}`,
          title: origin ? `Book travel ${origin} to ${where}` : `Book your travel to ${where}`,
          link: links.flights(origin || 'my airport', where, a.startDate, a.endDate),
        });
      }
      add({ type: 'stay', ownerId: lead?.id || null, title: `Book accommodation for ${attendees.length} in ${where}`, link: links.stays(where, a.startDate, checkout, attendees.length) });
      add({ type: 'activity', title: opt?.url ? `Reserve: ${opt.title}` : `Pick activities in ${where}`, link: opt?.url || links.activities(where) });
      add({ type: 'ground', title: 'Car rental or local transport (optional)', link: links.cars(where, a.startDate, a.endDate) });
    } else {
      add({ type: 'plan', ownerId: lead?.id || null, title: 'Decide destination details and share in the group' });
    }
  } else {
    const q = opt ? `${opt.title} ${opt.location || ''}`.trim() : null;
    add({ type: 'reservation', ownerId: lead?.id || null, title: q ? `Reserve ${opt.title} for ${attendees.length}` : 'Choose and reserve a place', link: opt?.url || (q ? links.maps(q) : null) });
  }
  const cost = opt?.estCostPerPerson != null ? {
    perPerson: opt.estCostPerPerson, total: opt.estCostPerPerson * attendees.length, currency: c.currency, basis: 'Organizer estimate per person; actual prices come from the booking links.',
  } : null;
  return { createdAt: new Date().toISOString(), mode: 'deep-links', calendarPath: `/api/c/${c.id}/calendar.ics`, tasks, cost };
}
