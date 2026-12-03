// BUSINESS LOGIC: validation, sanitising, impact numbers. No HTTP, no SQL.
import { SPOTS } from './db.js';

export const REPORT_KINDS = ['plastic', 'water_quality', 'wildlife', 'erosion', 'other'];
const spotIds = new Set(SPOTS.map((s) => s.id));
// Accept id or name, any case: "Monastir", "monastir", "Biarritz Grande Plage"
export function resolveSpot(v) {
  const q = cleanText(v, 60).toLowerCase();
  const hit = SPOTS.find((s) => s.id === q || s.name.toLowerCase() === q || s.name.toLowerCase().split(' ')[0] === q);
  return hit ? hit.id : q;
}

export function cleanText(v, max) {
  if (v === undefined || v === null) return '';
  return String(v)
    .replace(/[\u0000-\u001F\u007F-\u009F\u2028\u2029\u202A-\u202E\u2066-\u2069]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}
const int = (v) => (/^-?\d{1,6}$/.test(String(v ?? '').trim()) ? Number(v) : NaN);
const inRange = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;

export function validateSession(b, via) {
  const errors = [];
  const spot_id = resolveSpot(b.spot ?? b.spot_id);
  const minutes = int(b.minutes ?? b.duration);
  const rating = b.rating === undefined || b.rating === '' ? 3 : int(b.rating);
  if (!spotIds.has(spot_id)) errors.push(`spot must be one of: ${[...spotIds].join(', ')}`);
  if (!inRange(minutes, 5, 600)) errors.push('minutes must be an integer from 5 to 600');
  if (!inRange(rating, 1, 5)) errors.push('rating must be an integer from 1 to 5');
  if (errors.length) return { ok: false, errors };
  return { ok: true, value: { spot_id, minutes, rating, nickname: cleanText(b.nickname, 24) || 'anonymous', note: cleanText(b.note, 140), via } };
}

export function validateReport(b, via) {
  const errors = [];
  const spot_id = resolveSpot(b.spot ?? b.spot_id);
  const kind = cleanText(b.kind, 20);
  const severity = int(b.severity);
  const items = b.items === undefined || b.items === '' ? 0 : int(b.items);
  if (!spotIds.has(spot_id)) errors.push(`spot must be one of: ${[...spotIds].join(', ')}`);
  if (!REPORT_KINDS.includes(kind)) errors.push(`kind must be one of: ${REPORT_KINDS.join(', ')}`);
  if (!inRange(severity, 1, 5)) errors.push('severity must be an integer from 1 to 5');
  if (!inRange(items, 0, 999)) errors.push('items must be an integer from 0 to 999');
  if (errors.length) return { ok: false, errors };
  return { ok: true, value: { spot_id, kind, severity, items, note: cleanText(b.note, 140), via } };
}

export function impact(stats) {
  return {
    sessions: stats.sessions.n,
    hours_in_water: Math.round((stats.sessions.minutes / 60) * 10) / 10,
    avg_rating: Math.round(stats.sessions.avg_rating * 10) / 10,
    reports: stats.reports.n,
    items_counted: stats.reports.items,
    reports_by_kind: stats.reportsByKind,
    top_spots: stats.topSpots,
    note: 'Computed only from sessions and reports recorded in this app.',
  };
}

export function challenges(env = process.env) {
  const url = (v) => { try { const u = new URL(v); return /^https?:$/.test(u.protocol) ? u.href : null; } catch { return null; } };
  const mk = (id, name, kind, mission, key, alt) => {
    const u = (env[key] || env[alt]) ? url(env[key] || env[alt]) : null;
    return { id, name, kind, mission, url: u, status: u ? 'live' : 'coming-soon' };
  };
  return [
    mk('vault', 'The Sunken Vault', 'Cyber escape', 'An alarm echoes from a flooded vault. Crack it before the tide does.', 'SUNKEN_VAULT_URL', 'CHALLENGE_VAULT_URL'),
    mk('reef', 'The Breaker Reef', 'Breakout', 'Bounce the tide against the coral and clear the reef.', 'BREAKER_REEF_URL', 'CHALLENGE_REEF_URL'),
  ];
}
