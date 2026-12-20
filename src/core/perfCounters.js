// Tiny counters for the performance criteria (aircraft source rebuilds vs. polls). Read via the
// ?debug hook (window.__aegis.perfCounters()) and logged once a minute to the LOG panel in debug mode.
const counters = { airPolls: 0, airNewReports: 0, airSameReports: 0, airRebuilds: 0, airPositionTicks: 0, statusWrites: 0 };

export const bump = (key) => {
  counters[key] = (counters[key] || 0) + 1;
};
export const perfCounters = () => ({ ...counters });
