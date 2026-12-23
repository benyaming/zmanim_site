import { DateTime } from 'luxon';
import { describe, expect, it } from 'vitest';

import { computeZmanim } from './calculator';

const PLACES = {
  Jerusalem: { lat: 31.7683, lng: 35.2137, timeZoneId: 'Asia/Jerusalem' },
  'New York': { lat: 40.7128, lng: -74.006, timeZoneId: 'America/New_York' },
};
type Place = keyof typeof PLACES;

/**
 * Sunrise and sunset from the Hebcal zmanim API (sec=1), fetched 2026-12-23.
 * kosher-zmanim's Julian day is one too many before March 2000 and again from
 * March 2100 (see julianDayInput); these dates sit inside that window, beyond
 * it, and on both sides of each of its edges.
 */
const HEBCAL: [Place, string, string, string][] = [
  ['Jerusalem', '1899-12-31', '06:59:45', '17:06:14'],
  ['Jerusalem', '1985-06-15', '05:33:10', '19:45:58'],
  ['Jerusalem', '1993-10-02', '05:33:28', '17:23:05'],
  ['Jerusalem', '1999-12-31', '06:38:44', '16:45:11'],
  ['Jerusalem', '2000-01-15', '06:39:38', '16:57:14'],
  ['Jerusalem', '2000-02-29', '06:07:20', '17:36:24'],
  ['Jerusalem', '2000-03-01', '06:06:11', '17:37:10'],
  ['Jerusalem', '2026-06-29', '05:36:30', '19:48:40'],
  ['Jerusalem', '2100-02-28', '06:07:27', '17:36:04'],
  ['Jerusalem', '2100-03-01', '06:06:19', '17:36:50'],
  ['Jerusalem', '2150-09-10', '06:20:10', '18:51:58'],
  ['New York', '1899-12-31', '07:20:12', '16:38:32'],
  ['New York', '1985-06-15', '05:24:10', '20:28:53'],
  ['New York', '1993-10-02', '06:53:37', '18:36:19'],
  ['New York', '1999-12-31', '07:19:52', '16:38:08'],
  ['New York', '2000-01-15', '07:18:11', '16:52:44'],
  ['New York', '2000-02-29', '06:30:55', '17:46:37'],
  ['New York', '2000-03-01', '06:29:23', '17:47:45'],
  ['New York', '2026-06-29', '05:27:43', '20:31:15'],
  ['New York', '2100-02-28', '06:31:08', '17:46:12'],
  ['New York', '2100-03-01', '06:29:37', '17:47:20'],
  ['New York', '2150-09-10', '06:32:03', '19:13:25'],
];

describe('computeZmanim in every century', () => {
  it.each(HEBCAL)('matches Hebcal: %s %s', (place, iso, sunrise, sunset) => {
    const zmanim = computeZmanim({ ...PLACES[place], date: DateTime.fromISO(iso), keys: ['sunrise', 'sunset'] });
    for (const [key, expected] of Object.entries({ sunrise, sunset })) {
      const time = zmanim.find((z) => z.key === key)!.time!;
      expect(time.toISODate(), key).toBe(iso);
      const off = time.diff(DateTime.fromISO(`${iso}T${expected}`, { zone: time.zone }), 'seconds').seconds;
      // The two implementations sit up to 2 s apart in any century.
      expect(Math.abs(off), `${key} ${time.toFormat('HH:mm:ss')}, Hebcal ${expected}`).toBeLessThan(3);
    }
  });

  /**
   * The library's error starts or ends on 1 March of a century year (1600 and
   * 2000 end it, 1700 and 2100 start it), so a missing or misplaced correction
   * repeats or skips a day's sun there. This is also what pins noon and
   * midnight, whose definition differs from Hebcal's: near 1 March each drifts
   * 11–13 s a day, so a repeated or skipped day is plain to see.
   */
  it.each([1600, 1700, 1800, 1900, 2000, 2100, 2200, 2300, 2400])('moves one day at a time through 1 March %i', (year) => {
    const keys = ['sunrise', 'sunset', 'chatzos', 'chatzosLaila'];
    // A fixed offset: in 1600–1883 the zone database only knows local mean time.
    const place = { ...PLACES['New York'], timeZoneId: 'Etc/GMT+5' };
    const seconds = (key: string, offset: number) => {
      const date = DateTime.fromObject({ year, month: 3, day: 1 }, { zone: place.timeZoneId }).plus({ days: offset });
      const time = computeZmanim({ ...place, date, keys }).find((z) => z.key === key)!.time!;
      return time.diff(date, 'seconds').seconds;
    };
    for (const key of keys) {
      const steps = [-3, -2, -1, 0, 1].map((offset) => seconds(key, offset + 1) - seconds(key, offset));
      const label = `${key} steps ${steps.map((s) => s.toFixed(1)).join(', ')}`;
      // The daily step itself changes by under a second a day; a repeated or
      // skipped day changes it by a whole step.
      const jumps = steps.slice(1).map((step, i) => Math.abs(step - steps[i]));
      expect(Math.max(...jumps), label).toBeLessThan(2);
      expect(Math.min(...steps.map(Math.abs)), label).toBeGreaterThan(5);
    }
  });
});
