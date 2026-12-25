export const REMIND_BEFORE_MIN = 10;
const MINUTES_PER_DAY = 1440;
/** A departure that looks further off than this is a "leave now" trip that has already started. */
const MAX_AHEAD_MIN = 720;

/**
 * When to remind the rider to leave, or null if it's too late to be useful.
 * Both minutes are Cairo clock times; `now` is the real instant they are measured from.
 */
export function reminderTime(departMinute: number, nowMinute: number, now: Date): Date | null {
  const ahead = (((departMinute - nowMinute) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  if (ahead <= REMIND_BEFORE_MIN || ahead > MAX_AHEAD_MIN) return null;
  return new Date(now.getTime() + (ahead - REMIND_BEFORE_MIN) * 60_000);
}
