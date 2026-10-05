export const base = (over = {}) => ({
  title: 'Autumn weekend',
  kind: 'trip',
  timezone: 'Europe/Vienna',
  window: { from: '2026-11-06', to: '2026-11-22' },
  duration: { unit: 'days', value: 3 },
  options: [
    { title: 'Lisbon', location: 'Lisbon', estCostPerPerson: 600, tags: ['city', 'beach', 'food'] },
    { title: 'Dolomites', location: 'Bolzano', estCostPerPerson: 450, tags: ['hiking', 'mountains', 'food'] },
    { title: 'Copenhagen', location: 'Copenhagen', estCostPerPerson: 750, tags: ['city', 'design'] },
  ],
  organizer: { name: 'David', agent: 'Claude' },
  ...over,
});
export const day = (d) => [{ start: `${d}T07:00:00Z`, end: `${d}T16:00:00Z` }];
