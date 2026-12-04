// TERMINAL PRESENTATION: plain UTF-8, 72 columns, no ANSI.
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
const pad = (s, n) => (String(s).length > n ? String(s).slice(0, n - 1) + '…' : String(s) + ' '.repeat(n - String(s).length));
const row = (s) => '║ ' + pad(s, IN) + ' ║';
const rule = (l, r) => l + '═'.repeat(W - 2) + r;
const block = (v, max, n = 10) => {
  const k = Math.max(0, Math.min(n, Math.round((v / max) * n)));
  return '█'.repeat(k) + '░'.repeat(n - k);
};

// Lines that already fit keep their spacing (tables, meters); only long prose is wrapped.
export function box(sections) {
  const out = [rule('╔', '╗')];
  sections.forEach((sec, i) => {
    if (i) out.push(rule('╠', '╣'));
    for (const l of sec) {
      if (l.length <= IN) out.push(row(l));
      else for (const w of wrap(l)) out.push(row(w));
    }
  });
  out.push(rule('╚', '╝'));
  return out.join('\n');
}
const plain = (lines) => lines.flatMap((l) => wrap(l, W)).join('\n');
const demo = 'DEMO DATA - illustrative values, not measurements';
const when = (iso) => (iso || '').slice(0, 16).replace('T', ' ') + ' UTC';
const spotName = (spots, id) => spots?.find((s) => s.id === id)?.name || id;

export function renderRoot(base, stats = null) {
  const live = stats
    ? [
        'LIVE COUNTERS (read from the shared database just now)',
        pad(`  Sessions recorded : ${stats.sessions.n}`, 27) + `Hours in water : ${Math.round((stats.sessions.minutes / 60) * 10) / 10}`,
        pad(`  Observations      : ${stats.reports.n}`, 27) + `Items counted  : ${stats.reports.items}`,
      ]
    : [];
  return box([
    ['            .  ~  .  ~  .  ~  .  ~  .  ~  .  ~  .',
      '        S U R F R I D E R   2 0 4 6',
      '            .  ~  .  ~  .  ~  .  ~  .  ~  .  ~  .',
      '',
      'SURFRIDER 2046 - THE OCEAN IS YOUR INTERFACE.',
      "Nuit de l'Info 2026 · 20th edition · north-atlantic station"],
    ['YOU ARE HERE',
      'This is the whole station in plain text.',
      'The browser page at this URL is the same station with pictures.',
      'Both share one SQLite database.',
      '',
      'Nothing is mocked. Every GET reads the database; every POST writes',
      'to it. Conditions are demo values and are labelled as such.',
      'Sessions and observations are real rows that you create.'],
    ['FIRST TIME? THREE COMMANDS',
      '  1. curl -sL ' + base + '/surf',
      '  2. curl -d "spot=monastir&minutes=60&rating=4&nickname=you" \\',
      '       ' + base + '/sessions',
      '  3. curl -sL ' + base + '/impact'],
    ['READ THE STATION',
      pad('GET  /', 20) + 'this screen',
      pad('GET  /help', 20) + 'full reference, fields and examples',
      pad('GET  /surf', 20) + 'today\'s demo conditions for every spot',
      pad('GET  /spots', 20) + 'spot ids and names you can POST',
      pad('GET  /sessions', 20) + 'latest surf sessions',
      pad('GET  /report', 20) + 'latest observations',
      pad('GET  /impact', 20) + 'totals computed from the database',
      pad('GET  /challenges', 20) + 'partner missions (vault and reef)'],
    ['WRITE TO THE STATION (this changes the shared database)',
      'POST /sessions   log a surf session',
      '  curl -d "spot=hossegor&minutes=90&rating=4&nickname=Sam" \\',
      '    ' + base + '/sessions',
      '',
      'POST /report     log an environmental observation',
      '  curl -d "spot=biarritz&kind=plastic&severity=3&items=12" \\',
      '    ' + base + '/report'],
    ...(live.length ? [live] : []),
    ['WHERE AM I?',
      '  Browser : ' + base,
      '  Terminal: ' + base + '/help',
      '  Format  : add ?format=text to force this screen from a browser',
      '  Width   : 72 columns · UTF-8 box drawing · no ANSI colours.',
      '  Health  : curl -sL ' + base + '/healthz'],
  ]) + '\n';
}

export function renderHelp(base) {
  return box([
    ['SURFRIDER 2046 - HELP',
      'THE OCEAN IS YOUR INTERFACE.',
      'Every screen is plain UTF-8 text, 72 columns, no ANSI.'],
    ['HOW THE INTERFACE DECIDES',
      'Browsers (Mozilla user agent + text/html) receive the HTML page.',
      'Everything else - curl, wget, scripts - receives this plain text.',
      'Force it either way with ?format=text or ?format=html.',
      '',
      'curl flags used below: -s quiet, -L follow redirects, -d form body.'],
    ['READ (safe, changes nothing)',
      pad('GET  /', 20) + 'welcome + live counters',
      pad('GET  /help', 20) + 'this screen',
      pad('GET  /surf', 20) + 'demo conditions, all spots',
      pad('GET  /spots', 20) + 'spot ids used by POST',
      pad('GET  /sessions', 20) + 'latest sessions',
      pad('GET  /report', 20) + 'latest observations',
      pad('GET  /impact', 20) + 'totals and charts',
      pad('GET  /challenges', 20) + 'vault and reef mission links',
      pad('GET  /healthz', 20) + 'ok (for uptime checks)'],
    ['WRITE 1 - SESSION',
      'Fields: spot (id or name), minutes 5-600, rating 1-5,',
      '        nickname 1-24 chars (optional), note 140 chars (optional).',
      '',
      '  curl -d "spot=hossegor&minutes=90&rating=4&nickname=Sam" \\',
      '    ' + base + '/sessions',
      '',
      'The reply is a SESSION SAVED receipt. It is immediately visible at',
      base + '/sessions and on the browser page.'],
    ['WRITE 2 - OBSERVATION',
      'Fields: spot, kind, severity 1-5, items 0-999, note (optional).',
      'kind is one of: plastic  water_quality  wildlife  erosion  other',
      '',
      '  curl -d "spot=biarritz&kind=plastic&severity=3&items=12" \\',
      '    ' + base + '/report',
      '',
      'The reply is an OBSERVATION SAVED receipt. Read it back at',
      base + '/report or ' + base + '/impact.'],
    ['IF SOMETHING GOES WRONG',
      '400  the reply lists every invalid field; nothing is saved',
      '404  no such screen - GET / prints the directory',
      '413  request body larger than 4096 bytes',
      '429  more than 15 writes per minute from one address',
      '',
      'Single quotes protect $ and & in shells.',
      'curl -d sends a POST with application/x-www-form-urlencoded,',
      'exactly like the website forms.'],
    ['NEXT',
      '  curl -sL ' + base + '/',
      '  curl -sL ' + base + '/surf',
      '  curl -sL ' + base + '/impact',
      'Browser interface: ' + base],
  ]) + '\n';
}

export function renderSpots(spots) {
  const lines = [
    'SPOT DIRECTORY',
    'Use the id (or the name) as "spot" in both POST commands.',
    '',
    pad('ID', 13) + pad('NAME', 23) + pad('REGION', 12) + 'LEVEL',
  ];
  for (const s of spots) {
    lines.push(pad(s.id, 13) + pad(s.name, 23) + pad(s.region, 12) + s.level);
    lines.push('  ' + s.kind + ' · ' + s.note);
  }
  lines.push('', `${spots.length} spots. Conditions for each: GET /surf`);
  return box([lines]) + '\n';
}

export function renderSurf(spots, conds, base) {
  const lines = [
    'SURF CONDITIONS',
    demo,
    '',
    pad('SPOT', 13) + pad('WAVES', 8) + pad('PERIOD', 8) + pad('WIND', 9) + pad('WATER', 7) + 'ENERGY',
  ];
  for (const s of spots) {
    const c = conds[s.id];
    lines.push(pad(s.id, 13) + pad(c.wave_height_m + ' m', 8) + pad(c.period_s + ' s', 8) + pad(c.wind_kmh + ' km/h', 9) + pad(c.water_temp_c + ' C', 7) + block(c.wave_height_m, 2));
  }
  lines.push('', 'ENERGY: wave height in 10 blocks; 2 m or more fills the bar.');
  if (base) {
    lines.push('Record a session:',
      '  curl -d "spot=monastir&minutes=60&rating=4" \\',
      '    ' + base + '/sessions',
      'Browser link: ' + base + '/surf?format=text');
  }
  return box([lines]) + '\n';
}

export function renderSessions(sessions, spots, base) {
  const lines = ['LATEST SESSIONS', sessions.length ? (sessions.length === 1 ? '1 most recent session.' : `${sessions.length} most recent sessions, newest first.`) : 'Nothing recorded yet.', ''];
  if (!sessions.length) {
    lines.push('Record the first one:',
      '  curl -d "spot=monastir&minutes=60&rating=4&nickname=you" \\',
      '    ' + (base || '') + '/sessions');
  }
  for (const s of sessions) {
    lines.push(pad('#' + s.id, 6) + pad(when(s.created_at), 22) + spotName(spots, s.spot_id));
    lines.push(`      ${s.minutes} min · rating ${s.rating}/5 · by ${s.nickname} [${s.via}]`);
    if (s.note) lines.push('      note: ' + s.note);
  }
  if (sessions.length) lines.push('', 'Newest session saved through the website: look for [web];', 'through curl: [terminal]. Both write the same table.');
  return box([lines]) + '\n';
}

export function renderReports(reports, spots, base) {
  const lines = ['LATEST OBSERVATIONS', reports.length ? (reports.length === 1 ? '1 most recent observation.' : `${reports.length} most recent observations, newest first.`) : 'Nothing reported yet.', ''];
  if (!reports.length) {
    lines.push('Send the first one:',
      '  curl -d "spot=biarritz&kind=plastic&severity=3&items=12" \\',
      '    ' + (base || '') + '/report');
  }
  for (const r of reports) {
    lines.push(pad('#' + r.id, 6) + pad(when(r.created_at), 22) + spotName(spots, r.spot_id));
    lines.push(`      ${r.kind}, severity ${r.severity}/5, items ${r.items} [${r.via}]`);
    if (r.note) lines.push('      note: ' + r.note);
  }
  if (reports.length) lines.push('', 'Kinds: plastic · water_quality · wildlife · erosion · other.', 'Totals: GET /impact');
  return box([lines]) + '\n';
}

export function renderImpact(i, spots, base) {
  const lines = [
    'OCEAN IMPACT',
    'Computed live from the sessions and observations in this database.',
    '',
    `Sessions recorded : ${i.sessions}`,
    `Hours in water    : ${i.hours_in_water}`,
    `Average rating    : ${i.avg_rating}/5  ${block(i.avg_rating, 5)}`,
    `Observations      : ${i.reports}`,
    `Items counted     : ${i.items_counted}`,
  ];
  if (i.reports_by_kind.length) {
    const max = Math.max(...i.reports_by_kind.map((k) => k.n));
    lines.push('', 'OBSERVATIONS BY KIND', ...i.reports_by_kind.map((k) => pad('  ' + k.kind, 18) + pad(String(k.n), 4) + block(k.n, max)));
  }
  if (i.top_spots.length) {
    const max = Math.max(...i.top_spots.map((t) => t.n));
    lines.push('', 'MOST VISITED SPOTS', ...i.top_spots.map((t) => pad('  ' + spotName(spots, t.spot_id), 24) + pad(String(t.n), 4) + block(t.n, max)));
  }
  if (!i.sessions && !i.reports) {
    lines.push('', 'The water is calm. Record a session:',
      '  curl -d "spot=monastir&minutes=60&rating=4" \\',
      '    ' + (base || '') + '/sessions');
  }
  lines.push('', 'The numbers above are the only "impact" claimed - nothing is estimated.');
  return box([lines]) + '\n';
}

export function renderChallenges(list, base) {
  const lines = ['OTHER EXPEDITIONS', 'Two partner missions run beside this station.', ''];
  for (const c of list) {
    lines.push(`[${c.status === 'live' ? 'LIVE' : 'SOON'}] ${c.name}`);
    lines.push('  kind   ' + c.kind);
    lines.push('  brief  ' + c.mission);
    lines.push('  link   ' + (c.url || 'not configured yet - the station shows COMING SOON'));
    lines.push('');
  }
  lines.pop();
  lines.push('', 'Each mission is its own app; this station is the map.');
  return box([lines]) + '\n';
}

export function renderSaved(kind, row, base, spots) {
  const fields = kind === 'SESSION'
    ? [['spot', spotName(spots, row.spot_id)], ['minutes', `${row.minutes} min`], ['rating', `${row.rating}/5`], ['nickname', row.nickname], ['via', row.via], ['saved', when(row.created_at)]]
    : [['spot', spotName(spots, row.spot_id)], ['kind', row.kind], ['severity', `${row.severity}/5`], ['items', row.items], ['via', row.via], ['saved', when(row.created_at)]];
  if (row.note) fields.push(['note', row.note]);
  const lines = [
    `${kind} SAVED (#${row.id})`,
    'Written to the shared database. The website sees it immediately.',
    '',
    ...fields.map(([k, v]) => '  ' + pad(k, 10) + v),
  ];
  if (base) {
    lines.push('', 'Read it back:',
      '  curl -sL ' + base + (kind === 'SESSION' ? '/sessions' : '/report'),
      '  curl -sL ' + base + '/impact');
  }
  return box([lines]) + '\n';
}

export function renderError(status, errors, base) {
  const hint = status === 404 ? 'GET / lists every screen.' : status === 400 ? 'Nothing was saved. GET /help lists the fields.' : 'GET /help lists every screen.';
  return plain([`ERROR ${status}`, ...errors.map((e) => '  • ' + e), '', hint, base ? `  curl -sL ${base}/help` : '']) + '\n';
}
