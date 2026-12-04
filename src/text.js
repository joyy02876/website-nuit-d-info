// TERMINAL PRESENTATION: plain UTF-8, max 72 columns, no ANSI.
const W = 72;           // total box width
const IN = W - 4;       // content width inside "║ " ... " ║"

export function wrap(text, width = IN) {
  const out = [];
  for (const para of String(text).split('\n')) {
    const indent = para.match(/^ */)[0];
    const room = Math.max(10, width - indent.length);
    let line = '';
    for (const word of para.trim().split(' ')) {
      let w = word;
      while (w.length > room) { if (line) { out.push(indent + line); line = ''; } out.push(indent + w.slice(0, room)); w = w.slice(room); }
      if (!line) line = w;
      else if ((line + ' ' + w).length <= room) line += ' ' + w;
      else { out.push(indent + line); line = w; }
    }
    out.push(line ? indent + line : '');
  }
  return out;
}
const pad = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s + ' '.repeat(n - s.length));
const row = (s) => '║ ' + pad(s, IN) + ' ║';
const rule = (l, r) => l + '═'.repeat(W - 2) + r;

export function box(sections) {
  const out = [rule('╔', '╗')];
  sections.forEach((sec, i) => {
    if (i) out.push(rule('╠', '╣'));
    for (const l of sec) for (const w of wrap(l)) out.push(row(w));
  });
  out.push(rule('╚', '╝'));
  return out.join('\n');
}
const plain = (lines) => lines.flatMap((l) => wrap(l, W)).join('\n');
const demo = '[DEMO DATA: not a real measurement]';

export function renderRoot(base) {
  return box([
    ['SURFRIDER 2046 - OCEAN RESEARCH SYSTEM', 'THE OCEAN IS YOUR INTERFACE.', "NUIT DE L'INFO 2026 · 20TH EDITION"],
    ['WELCOME, EXPLORER.', 'Track surf sessions, read demo ocean conditions and report what you see. The browser and this terminal share one database.'],
    ['AVAILABLE COMMANDS',
      'GET  /help        this help screen',
      'GET  /surf        demo ocean conditions',
      'GET  /spots       surf spots and their ids',
      'GET  /sessions    latest recorded sessions',
      'GET  /report      latest observations',
      'GET  /impact      ocean impact statistics',
      'GET  /challenges  other expedition missions',
      '',
      'POST /sessions    record a surf session',
      'POST /report      submit an observation'],
    base ? [`BROWSER INTERFACE  ${base}`, 'TERMINAL INTERFACE text/plain · 72 columns · no ANSI'] : ['TERMINAL INTERFACE text/plain · 72 columns · no ANSI'],
  ]) + '\n';
}

export function renderHelp(base) {
  return box([
    ['SURFRIDER 2046 - HELP', 'THE OCEAN IS YOUR INTERFACE.'],
    ['GET  /            station welcome screen',
      'GET  /help        this help screen',
      'GET  /surf        demo ocean conditions',
      'GET  /spots       surf spots and their ids',
      'GET  /sessions    latest recorded sessions',
      'GET  /report      latest observations',
      'GET  /impact      ocean impact statistics',
      'GET  /challenges  other expedition missions'],
    ['POST /sessions    record a surf session',
      `  curl -d "spot=hossegor&minutes=90&rating=4&nickname=Sam" ${base}/sessions`,
      'POST /report      submit an observation (plastic, water_quality, wildlife, erosion, other)',
      `  curl -d "spot=biarritz&kind=plastic&severity=3&items=12" ${base}/report`],
    ['Every screen also answers as HTML for browsers. Add ?format=text or ?format=html to force a format.'],
  ]) + '\n';
}

export function renderSpots(spots) {
  const lines = ['SURF SPOTS', ''];
  for (const s of spots) lines.push(`${s.id}`, `  ${s.name} (${s.region}) - ${s.kind}, ${s.level}`);
  return box([lines]) + '\n';
}

export function renderSurf(spots, conds) {
  const lines = ['SURF CONDITIONS', demo, ''];
  lines.push(pad('SPOT', 12) + pad('WAVES', 9) + pad('PERIOD', 9) + pad('WIND', 10) + 'WATER');
  for (const s of spots) {
    const c = conds[s.id];
    lines.push(pad(s.id, 12) + pad(c.wave_height_m + ' m', 9) + pad(c.period_s + ' s', 9) + pad(c.wind_kmh + ' km/h', 10) + c.water_temp_c + ' C');
  }
  return box([lines]) + '\n';
}

const name = (spots, id) => spots.find((s) => s.id === id)?.name || id;

export function renderSessions(sessions, spots) {
  const lines = ['LATEST SESSIONS', ''];
  if (!sessions.length) lines.push('No sessions yet. Record the first one with POST /sessions.');
  for (const s of sessions) lines.push(`#${s.id} ${s.created_at.slice(0, 16).replace('T', ' ')} ${name(spots, s.spot_id)}`, `  ${s.minutes} min, rating ${s.rating}/5 by ${s.nickname} [${s.via}]` + (s.note ? ` - ${s.note}` : ''));
  return box([lines]) + '\n';
}

export function renderReports(reports, spots) {
  const lines = ['LATEST OBSERVATIONS', ''];
  if (!reports.length) lines.push('No observations yet. Submit one with POST /report.');
  for (const r of reports) lines.push(`#${r.id} ${r.created_at.slice(0, 16).replace('T', ' ')} ${name(spots, r.spot_id)}`, `  ${r.kind}, severity ${r.severity}/5, items ${r.items} [${r.via}]` + (r.note ? ` - ${r.note}` : ''));
  return box([lines]) + '\n';
}

export function renderImpact(i, spots) {
  const lines = ['OCEAN IMPACT', '',
    `Sessions recorded : ${i.sessions}`, `Hours in water    : ${i.hours_in_water}`, `Average rating    : ${i.avg_rating}/5`,
    `Observations      : ${i.reports}`, `Items counted     : ${i.items_counted}`, ''];
  if (i.reports_by_kind.length) lines.push('Observations by kind:', ...i.reports_by_kind.map((k) => `  ${k.kind}: ${k.n}`), '');
  if (i.top_spots.length) lines.push('Most visited spots:', ...i.top_spots.map((t) => `  ${name(spots, t.spot_id)}: ${t.n}`), '');
  lines.push(i.note);
  return box([lines]) + '\n';
}

export function renderChallenges(list) {
  const lines = ['OTHER EXPEDITIONS', ''];
  for (const c of list) lines.push(`${c.name} (${c.kind})`, `  ${c.mission}`, `  ${c.status === 'live' ? c.url : 'Status: coming soon'}`, '');
  lines.pop();
  return box([lines]) + '\n';
}

export function renderSaved(kind, row) {
  return box([[`${kind} SAVED (#${row.id})`], ['Visible now on the website and in the terminal.']]) + '\n';
}
export function renderError(status, errors) {
  return plain([`ERROR ${status}`, ...errors, '', 'Try /help for valid commands.']) + '\n';
}
