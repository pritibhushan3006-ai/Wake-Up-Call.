/** Pure rules shared by the browser and the tests. */
export const OFFLINE_AFTER = 3 * 60_000;
export const ALARM_LIMIT = 15 * 60_000;

const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();

/** Returns the warnings a guardian should see, most urgent first. */
export function alerts(state, now = Date.now()) {
  const out = [];
  if (state.alarmAt && now - state.alarmAt >= ALARM_LIMIT) out.push('noAnswer');
  if (!state.lastSeen || now - state.lastSeen > OFFLINE_AFTER) out.push('offline');
  const [h, m] = state.profile.wakeTime.split(':').map(Number);
  const deadline = new Date(now).setHours(h + 1, m, 0, 0);
  const awake = state.events.some((e) => e.type === 'awake' && sameDay(e.at, now));
  if (now >= deadline && !awake) out.push('notAwake');
  return out;
}
