import { DateTime } from 'luxon';
import { describe, expect, it } from 'vitest';

import { computeZmanim } from './calculator';

const PLACES = {
  Jerusalem: { lat: 31.7683, lng: 35.2137, timeZoneId: 'Asia/Jerusalem' },
  'New York': { lat: 40.7128, lng: -74.006, timeZoneId: 'America/New_York' },
  Auckland: { lat: -36.8485, lng: 174.7633, timeZoneId: 'Pacific/Auckland' },
  // Beside the 180° meridian, where noon falls around 0:00 UTC.
  Suva: { lat: -18.1416, lng: 178.4419, timeZoneId: 'Pacific/Fiji' },
  Gisborne: { lat: -38.6623, lng: 178.0176, timeZoneId: 'Pacific/Auckland' },
  Chatham: { lat: -43.95, lng: -176.55, timeZoneId: 'Pacific/Chatham' },
  Midway: { lat: 28.2072, lng: -177.3735, timeZoneId: 'Pacific/Midway' },
  Adak: { lat: 51.88, lng: -176.6581, timeZoneId: 'America/Adak' },
};

/**
 * When the sun crosses the meridian (chatzos) and the opposite one (chatzos
 * laila), local time, from astronomy-engine 2.1.19 (SearchHourAngle, 0 and 12).
 * Not Hebcal: its chatzot is the midpoint of sunrise and sunset.
 *
 * The dates follow the equation of time round the year: it changes fastest in
 * late December (+30 s a day) and mid-September (−21 s), and stands still in
 * mid-February and early November, so a wrong moment shows on the former and a
 * wrong constant on the latter. Beside the date line there are days when noon
 * falls on either side of 0:00 UTC, down to a few seconds from it.
 */
const TRANSITS: [keyof typeof PLACES, string, string, string][] = [
  ['Jerusalem', '2026-01-15', '2026-01-15T11:48:30', '2026-01-15T23:48:41'],
  ['Jerusalem', '2026-02-11', '2026-02-11T11:53:19', '2026-02-11T23:53:19'],
  ['Jerusalem', '2026-03-20', '2026-03-20T11:46:37', '2026-03-20T23:46:28'],
  ['Jerusalem', '2026-06-20', '2026-06-20T12:40:43', '2026-06-21T00:40:50'],
  ['Jerusalem', '2026-09-16', '2026-09-16T12:34:02', '2026-09-17T00:33:52'],
  ['Jerusalem', '2026-11-03', '2026-11-03T11:22:42', '2026-11-03T23:22:42'],
  ['Jerusalem', '2026-12-26', '2026-12-26T11:39:38', '2026-12-26T23:39:53'],
  ['New York', '2026-01-15', '2026-01-15T12:05:29', '2026-01-16T00:05:40'],
  ['New York', '2026-02-11', '2026-02-11T12:10:12', '2026-02-12T00:10:12'],
  ['New York', '2026-03-20', '2026-03-20T13:03:24', '2026-03-21T01:03:15'],
  ['New York', '2026-06-20', '2026-06-20T12:57:40', '2026-06-21T00:57:47'],
  ['New York', '2026-09-16', '2026-09-16T12:50:49', '2026-09-17T00:50:38'],
  ['New York', '2026-11-03', '2026-11-03T11:39:35', '2026-11-03T23:39:35'],
  ['New York', '2026-12-26', '2026-12-26T11:56:40', '2026-12-26T23:56:55'],
  ['Auckland', '2026-01-15', '2026-01-15T13:30:10', '2026-01-16T01:30:21'],
  ['Auckland', '2026-02-11', '2026-02-11T13:35:07', '2026-02-12T01:35:07'],
  ['Auckland', '2026-03-20', '2026-03-20T13:28:32', '2026-03-21T01:28:23'],
  ['Auckland', '2026-06-20', '2026-06-20T12:22:26', '2026-06-21T00:22:33'],
  ['Auckland', '2026-09-16', '2026-09-16T12:15:59', '2026-09-17T00:15:48'],
  ['Auckland', '2026-11-03', '2026-11-03T13:04:30', '2026-11-04T01:04:30'],
  ['Auckland', '2026-12-26', '2026-12-26T13:21:15', '2026-12-27T01:21:30'],
  ['Suva', '2026-09-20', '2026-09-20T11:59:51', '2026-09-20T23:59:40'],
  ['Suva', '2026-11-04', '2026-11-04T11:49:47', '2026-11-04T23:49:48'],
  ['Gisborne', '2026-09-25', '2026-09-25T11:59:47', '2026-09-25T23:59:36'],
  ['Gisborne', '2026-11-04', '2026-11-04T12:51:29', '2026-11-05T00:51:29'],
  ['Chatham', '2026-02-11', '2026-02-11T13:45:22', '2026-02-12T01:45:23'],
  ['Chatham', '2026-11-04', '2026-11-04T13:14:45', '2026-11-05T01:14:46'],
  ['Midway', '2026-02-04', '2026-02-04T13:03:25', '2026-02-05T01:03:27'],
  ['Midway', '2026-11-04', '2026-11-04T12:33:04', '2026-11-05T00:33:05'],
  ['Adak', '2026-01-31', '2026-01-31T14:00:07', '2026-02-01T02:00:11'],
  ['Adak', '2026-02-11', '2026-02-11T14:00:48', '2026-02-12T02:00:48'],
];

describe('chatzos and chatzos laila', () => {
  it.each(TRANSITS)('are the true solar transits: %s %s', (place, iso, noon, midnight) => {
    const keys = ['chatzos', 'chatzosLaila', 'minchaGedola30'];
    const zmanim = computeZmanim({ ...PLACES[place], date: DateTime.fromISO(iso), keys });
    const time = (key: string) => zmanim.find((z) => z.key === key)!.time!;
    for (const [key, expected] of Object.entries({ chatzos: noon, chatzosLaila: midnight })) {
      const off = time(key).diff(DateTime.fromISO(expected, { zone: time(key).zone }), 'seconds').seconds;
      // NOAA's equation of time is itself up to 3.5 s off, any day of 2024–2027.
      expect(Math.abs(off), `${key} ${time(key).toISO()}, true ${expected}`).toBeLessThan(4.5);
    }
    expect(time('minchaGedola30').diff(time('chatzos'), 'minutes').minutes).toBe(30);
  });

  /** Longitudes up to the meridian itself, with zones on both sides of the date line. */
  it.each([
    ['Jerusalem', 35.2137, 'Asia/Jerusalem'],
    ['Greenwich', 0, 'Europe/London'],
    ['Suva', 178.4419, 'Pacific/Fiji'],
    ['Gisborne', 178.0176, 'Pacific/Auckland'],
    ['Taveuni', -179.97, 'Pacific/Fiji'],
    ['the 180° meridian, zone to the west', 180, 'Etc/GMT-12'],
    ['the 180° meridian, zone to the east', -180, 'Etc/GMT+12'],
    ['Chatham', -176.55, 'Pacific/Chatham'],
    ['Apia', -171.7667, 'Pacific/Apia'],
    ['Kiritimati', -157.4278, 'Pacific/Kiritimati'],
    ['Midway', -177.3735, 'Pacific/Midway'],
    ['Adak', -176.6581, 'America/Adak'],
  ])('fall on the requested day and the night after it, all year: %s', (_, lng, timeZoneId) => {
    const keys = ['sunrise', 'chatzos', 'sunset', 'chatzosLaila'];
    for (let day = DateTime.fromISO('2026-01-01'); day.year === 2026; day = day.plus({ days: 1 })) {
      const zmanim = computeZmanim({ lat: 0, lng, timeZoneId, date: day, keys });
      const time = (key: string) => zmanim.find((z) => z.key === key)!.time!;
      const label = `${day.toISODate()}: ${zmanim.map((z) => `${z.key} ${z.time?.toISO()}`).join(', ')}`;
      expect(time('chatzos').toISODate(), label).toBe(day.toISODate());
      expect(+time('sunrise') < +time('chatzos') && +time('chatzos') < +time('sunset'), label).toBe(true);
      expect(Math.abs(time('chatzosLaila').diff(time('chatzos'), 'hours').hours - 12), label).toBeLessThan(0.01);
    }
  });
});
