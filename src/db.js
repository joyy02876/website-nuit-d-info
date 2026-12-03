// DATA ACCESS: the only file that talks to SQLite.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export const SPOTS = [
  { id: 'monastir', name: 'Monastir', region: 'Tunisia', kind: 'beach break', level: 'all levels', note: 'Mediterranean coast, best on north-easterly swell.' },
  { id: 'bizerte', name: 'Bizerte', region: 'Tunisia', kind: 'beach break', level: 'intermediate', note: 'Exposed northern coast, picks up Mediterranean swell.' },
  { id: 'hossegor', name: 'Hossegor', region: 'Landes', kind: 'beach break', level: 'all levels', note: 'Famous beach breaks, strong shorebreak at high tide.' },
  { id: 'biarritz', name: 'Biarritz Grande Plage', region: 'Pays Basque', kind: 'beach break', level: 'beginner-friendly', note: 'City beach, busy in summer.' },
  { id: 'lacanau', name: 'Lacanau Ocean', region: 'Gironde', kind: 'beach break', level: 'all levels', note: 'Long sandy coast with several peaks.' },
  { id: 'hendaye', name: 'Hendaye', region: 'Pays Basque', kind: 'beach break', level: 'beginner-friendly', note: 'Wide beach near the Spanish border.' },
  { id: 'la-torche', name: 'La Torche', region: 'Bretagne', kind: 'beach break', level: 'intermediate', note: 'Exposed Atlantic spot, cold water.' },
  { id: 'sables', name: "Les Sables-d'Olonne", region: 'Vendee', kind: 'beach break', level: 'all levels', note: 'Large urban beach, often used for training.' },
];

// Demo conditions. NOT measurements. Replace with a real provider later
// (same shape, source = "provider:<name>").
const DEMO = {
  monastir: [0.7, 6, 11, 19], bizerte: [1.0, 7, 15, 18],
  hossegor: [1.6, 11, 12, 15], biarritz: [1.1, 9, 10, 16], lacanau: [1.4, 10, 14, 15],
  hendaye: [0.9, 9, 9, 16], 'la-torche': [1.8, 12, 18, 13], sables: [1.0, 8, 13, 14],
};
export function conditionsFor(spotId) {
  const d = DEMO[spotId];
  if (!d) return null;
  return { spot_id: spotId, wave_height_m: d[0], period_s: d[1], wind_kmh: d[2], water_temp_c: d[3], source: 'demo' };
}

export function openDb(path = process.env.DB_PATH || './data/surfrider.db') {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      spot_id TEXT NOT NULL,
      minutes INTEGER NOT NULL,
      rating INTEGER NOT NULL,
      nickname TEXT NOT NULL DEFAULT 'anonymous',
      note TEXT NOT NULL DEFAULT '',
      via TEXT NOT NULL DEFAULT 'web',
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
    );
    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      spot_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      severity INTEGER NOT NULL,
      items INTEGER NOT NULL DEFAULT 0,
      note TEXT NOT NULL DEFAULT '',
      via TEXT NOT NULL DEFAULT 'web',
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
    );
  `);
  return {
    spots: () => SPOTS,
    listSessions: (limit = 20) => db.prepare('SELECT * FROM sessions ORDER BY id DESC LIMIT ?').all(limit),
    addSession: (s) => {
      const r = db.prepare('INSERT INTO sessions (spot_id, minutes, rating, nickname, note, via) VALUES (?,?,?,?,?,?)')
        .run(s.spot_id, s.minutes, s.rating, s.nickname, s.note, s.via);
      return db.prepare('SELECT * FROM sessions WHERE id = ?').get(r.lastInsertRowid);
    },
    listReports: (limit = 20) => db.prepare('SELECT * FROM reports ORDER BY id DESC LIMIT ?').all(limit),
    addReport: (s) => {
      const r = db.prepare('INSERT INTO reports (spot_id, kind, severity, items, note, via) VALUES (?,?,?,?,?,?)')
        .run(s.spot_id, s.kind, s.severity, s.items, s.note, s.via);
      return db.prepare('SELECT * FROM reports WHERE id = ?').get(r.lastInsertRowid);
    },
    stats: () => ({
      sessions: db.prepare('SELECT COUNT(*) n, COALESCE(SUM(minutes),0) minutes, COALESCE(AVG(rating),0) avg_rating FROM sessions').get(),
      reports: db.prepare('SELECT COUNT(*) n, COALESCE(SUM(items),0) items FROM reports').get(),
      reportsByKind: db.prepare('SELECT kind, COUNT(*) n FROM reports GROUP BY kind ORDER BY n DESC').all(),
      topSpots: db.prepare('SELECT spot_id, COUNT(*) n FROM sessions GROUP BY spot_id ORDER BY n DESC LIMIT 3').all(),
    }),
  };
}
