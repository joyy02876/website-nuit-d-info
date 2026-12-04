// TERMINAL PRESENTATION: UTF-8, 72 columns, truecolor ANSI (disable with ?color=0).
const W = 72;           // total box width
const IN = W - 4;       // content width inside "║ " ... " ║"

const ANSI = /\u001b\[[0-9;]*m/g;
const isWide = (cp) => (cp >= 0x1F300 && cp <= 0x1FAFF) || cp === 0x2705 || cp === 0x274C || cp === 0x2B50 || cp === 0x26A1 || cp === 0x26F5 || cp === 0x26BD;

export function visibleWidth(s) {
  let w = 0;
  for (const ch of String(s).replace(ANSI, '')) w += isWide(ch.codePointAt(0)) ? 2 : 1;
  return w;
}

let COLOR = true;
export function setColor(on) { COLOR = !!on; }

const PAL = {
  frame: '38;2;62;122;142',
  wave: '38;2;43;179;163',
  head: '1;38;2;94;214;255',
  label: '1;38;2;79;227;193',
  cyan: '38;2;94;214;255',
  sand: '38;2;255;209;102',
  green: '1;38;2;126;231;135',
  coral: '1;38;2;255;123;114',
  coralRule: '38;2;255;123;114',
  white: '38;2;232;242;255',
  muted: '38;2;125;147;165',
  dim: '2;38;2;106;128;146',
};
const paint = (code, s) => (COLOR ? `\u001b[${code}m${s}\u001b[0m` : String(s));
const P = (name, s) => paint(PAL[name], s);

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

const truncate = (s, n) => {
  if (visibleWidth(s) <= n) return s;
  let out = '', w = 0;
  for (const ch of String(s).replace(ANSI, '')) {
    const cw = isWide(ch.codePointAt(0)) ? 2 : 1;
    if (w + cw > n - 1) break;
    out += ch; w += cw;
  }
  return out + '…';
};
const pad = (s, n) => { const t = truncate(String(s), n); return t + ' '.repeat(Math.max(0, n - visibleWidth(t))); };
const padR = (s, n) => { const t = truncate(String(s), n); return ' '.repeat(Math.max(0, n - visibleWidth(t))) + t; };
const frame = (s) => paint(PAL.frame, s);
const row = (s) => frame('║') + ' ' + pad(s, IN) + ' ' + frame('║');
const rule = (l, r) => frame(l + '═'.repeat(W - 2) + r);
const thin = () => paint(PAL.dim, '─'.repeat(IN));
const label = (s) => paint(PAL.label, '── ' + s + ' ' + '─'.repeat(Math.max(2, IN - visibleWidth('── ' + s + ' '))));
const right = (l, r) => l + ' '.repeat(Math.max(1, IN - visibleWidth(l) - visibleWidth(r))) + r;
const center = (s) => ' '.repeat(Math.max(0, Math.floor((IN - visibleWidth(s)) / 2))) + s;
const mast = (emoji, s) => [right(P('cyan', '🌊 SURFRIDER 2046'), P('label', s + ' ' + emoji)), thin()];
const bar = (v, max, n = 10) => {
  const k = Math.max(0, Math.min(n, Math.round((v / max) * n)));
  return P('green', '█'.repeat(k)) + P('dim', '░'.repeat(n - k));
};

// One continuous frame: lines that already fit keep their spacing (tables, meters);
// only long prose is wrapped. All padding is display-width aware (emoji are 2 cells).
export function box(sections) {
  const out = [rule('╔', '╗')];
  sections.forEach((sec, i) => {
    if (i) out.push(rule('╠', '╣'));
    for (const l of sec) {
      if (visibleWidth(l) <= IN) out.push(row(l));
      else {
        // Never split an ANSI sequence across rows: wrap the plain text instead.
        const plain = l.includes('\u001b') ? l.replace(ANSI, '') : l;
        for (const w of wrap(plain)) out.push(row(w));
      }
    }
  });
  out.push(rule('╚', '╝'));
  return out.join('\n');
}
const demo = 'DEMO DATA - illustrative values, not measurements';
const when = (iso) => (iso || '').slice(0, 16).replace('T', ' ') + ' UTC';
const spotName = (spots, id) => spots?.find((s) => s.id === id)?.name || id;

export function renderRoot(base, stats = null) {
  const live = stats
    ? [
        label('📈 LIVE COUNTERS'),
        P('muted', 'Read from the shared database just now.'),
        '',
        P('muted', '  Sessions recorded : ') + P('sand', String(stats.sessions.n).padEnd(9)) + P('muted', 'Hours in water : ') + P('sand', String(Math.round((stats.sessions.minutes / 60) * 10) / 10)),
        P('muted', '  Observations      : ') + P('sand', String(stats.reports.n).padEnd(9)) + P('muted', 'Items counted  : ') + P('sand', String(stats.reports.items)),
        '',
      ]
    : [];
  return box([[
    center(P('wave', '.  ~  .  ~  .  ~  .  ~  .  ~  .  ~  .')),
    center(P('head', '🌊  S U R F R I D E R   2 0 4 6  🌊')),
    center(P('wave', '.  ~  .  ~  .  ~  .  ~  .  ~  .  ~  .')),
    '',
    P('white', 'SURFRIDER 2046 - THE OCEAN IS YOUR INTERFACE. 🏄'),
    P('muted', "Nuit de l'Info 2026 · 20th edition · north-atlantic station"),
    '',
    label('🧭 YOU ARE HERE'),
    'This is the whole station in plain text.',
    'The browser page at this URL is the same station with pictures.',
    'Both share one SQLite database.',
    '',
    'Nothing is mocked. Every GET reads the database; every POST writes',
    'to it. Conditions are demo values and are labelled as such.',
    'Sessions and observations are real rows that you create.',
    '',
    label('🏄 FIRST TIME? THREE COMMANDS'),
    '  1. ' + P('sand', 'curl -sL ' + base + '/surf'),
    '  2. ' + P('sand', 'curl -d "spot=monastir&minutes=60&rating=4&nickname=you" \\'),
    P('sand', '       ' + base + '/sessions'),
    '  3. ' + P('sand', 'curl -sL ' + base + '/impact'),
    '',
    label('📚 READ THE STATION'),
    P('sand', pad('GET  /', 20)) + 'this screen',
    P('sand', pad('GET  /help', 20)) + 'full reference, fields and examples',
    P('sand', pad('GET  /surf', 20)) + "today's demo conditions for every spot",
    P('sand', pad('GET  /spots', 20)) + 'spot ids and names you can POST',
    P('sand', pad('GET  /sessions', 20)) + 'latest surf sessions',
    P('sand', pad('GET  /report', 20)) + 'latest observations',
    P('sand', pad('GET  /impact', 20)) + 'totals computed from the database',
    P('sand', pad('GET  /challenges', 20)) + 'partner missions (vault and reef)',
    '',
    label('📝 WRITE TO THE STATION'),
    'These change the shared database.',
    '',
    P('cyan', 'POST /sessions   ') + 'log a surf session',
    P('sand', '  curl -d "spot=hossegor&minutes=90&rating=4&nickname=Sam" \\'),
    P('sand', '    ' + base + '/sessions'),
    '',
    P('cyan', 'POST /report     ') + 'log an environmental observation',
    P('sand', '  curl -d "spot=biarritz&kind=plastic&severity=3&items=12" \\'),
    P('sand', '    ' + base + '/report'),
    '',
    ...live,
    label('📍 WHERE AM I?'),
    P('muted', '  Browser : ') + P('cyan', base),
    P('muted', '  Terminal: ') + P('cyan', base + '/help'),
    P('muted', '  Format  : ') + 'add ?format=text to force this screen from a browser',
    P('muted', '  Colour  : ') + 'add ?color=0 to disable ANSI (honours NO_COLOR)',
    P('muted', '  Width   : ') + '72 columns · UTF-8 box drawing · emoji 2 cells',
    P('muted', '  Health  : ') + P('sand', 'curl -sL ' + base + '/healthz'),
  ]]) + '\n';
}

export function renderHelp(base) {
  return box([[
    ...mast('🧭', 'HELP'),
    P('head', 'THE OCEAN IS YOUR INTERFACE.'),
    'Every screen is plain UTF-8 text, 72 columns.',
    P('muted', 'Colour is ANSI truecolor; add ?color=0'),
    P('muted', '(or set NO_COLOR) for plain output.'),
    '',
    label('🔎 HOW THE INTERFACE DECIDES'),
    'Browsers (Mozilla user agent + text/html) receive the HTML page.',
    'Everything else - curl, wget, scripts - receives this plain text.',
    'Force it either way with ?format=text or ?format=html.',
    '',
    '  ' + P('cyan', 'curl') + '    ──► ' + P('white', 'text/plain') + '  ─┐',
    ' '.repeat(27) + '├─► ' + P('sand', 'one SQLite database'),
    '  ' + P('cyan', 'browser') + ' ──► ' + P('white', 'HTML') + ' ' + '─'.repeat(8) + '┘',
    '',
    P('muted', 'curl flags used below: -s quiet, -L follow redirects, -d form body.'),
    '',
    label('📚 READ (safe, changes nothing)'),
    P('sand', pad('GET  /', 20)) + 'welcome + live counters',
    P('sand', pad('GET  /help', 20)) + 'this screen',
    P('sand', pad('GET  /surf', 20)) + 'demo conditions, all spots',
    P('sand', pad('GET  /spots', 20)) + 'spot ids used by POST',
    P('sand', pad('GET  /sessions', 20)) + 'latest sessions',
    P('sand', pad('GET  /report', 20)) + 'latest observations',
    P('sand', pad('GET  /impact', 20)) + 'totals and charts',
    P('sand', pad('GET  /challenges', 20)) + 'vault and reef mission links',
    P('sand', pad('GET  /healthz', 20)) + 'ok (for uptime checks)',
    '',
    label('🏄 WRITE 1 - SESSION'),
    P('muted', 'Fields: ') + 'spot (id or name), minutes 5-600, rating 1-5,',
    '        nickname 1-24 chars (optional), note 140 chars (optional).',
    '',
    P('sand', '  curl -d "spot=hossegor&minutes=90&rating=4&nickname=Sam" \\'),
    P('sand', '    ' + base + '/sessions'),
    '',
    'The reply is a ' + P('green', 'SESSION SAVED') + ' receipt. It is immediately visible at',
    P('cyan', base + '/sessions') + ' and on the browser page.',
    '',
    label('📝 WRITE 2 - OBSERVATION'),
    P('muted', 'Fields: ') + 'spot, kind, severity 1-5, items 0-999, note (optional).',
    P('muted', 'kind is one of: ') + P('sand', 'plastic  water_quality  wildlife  erosion  other'),
    '',
    P('sand', '  curl -d "spot=biarritz&kind=plastic&severity=3&items=12" \\'),
    P('sand', '    ' + base + '/report'),
    '',
    'The reply is an ' + P('green', 'OBSERVATION SAVED') + ' receipt. Read it back at',
    P('cyan', base + '/report') + ' or ' + P('cyan', base + '/impact') + '.',
    '',
    label('🚨 IF SOMETHING GOES WRONG'),
    P('coral', '400') + '  the reply lists every invalid field; nothing is saved',
    P('coral', '404') + '  no such screen - GET / prints the directory',
    P('coral', '413') + '  request body larger than 4096 bytes',
    P('coral', '429') + '  more than 15 writes per minute from one address',
    '',
    P('muted', "Single quotes protect $ and & in shells."),
    'curl -d sends a POST with application/x-www-form-urlencoded,',
    'exactly like the website forms.',
    '',
    label('🏁 NEXT'),
    P('sand', '  curl -sL ' + base + '/'),
    P('sand', '  curl -sL ' + base + '/surf'),
    P('sand', '  curl -sL ' + base + '/impact'),
    P('muted', 'Browser interface: ') + P('cyan', base),
  ]]) + '\n';
}

export function renderSpots(spots) {
  const lines = [
    ...mast('📍', 'SPOT DIRECTORY'),
    'Use the id (or the name) as "spot" in both POST commands.',
    '',
    P('head', pad('ID', 13) + pad('NAME', 23) + pad('REGION', 12) + 'LEVEL'),
    thin(),
  ];
  spots.forEach((s, i) => {
    lines.push(P('cyan', pad(s.id, 13)) + P('white', pad(s.name, 23)) + pad(s.region, 12) + P('green', s.level));
    for (const n of wrap('  ' + s.kind + ' · ' + s.note, IN)) lines.push(P('dim', n));
    if (i < spots.length - 1) lines.push('');
  });
  lines.push('', `${spots.length} spots. Conditions for each: ` + P('sand', 'GET /surf'));
  return box([lines]) + '\n';
}

export function renderSurf(spots, conds, base) {
  const lines = [
    ...mast('🏄', 'SURF CONDITIONS'),
    P('dim', demo),
    '',
    P('head', pad('SPOT', 14) + padR('WAVES', 7) + padR('PERIOD', 8) + padR('WIND', 9) + padR('WATER', 7) + '  ENERGY'),
    thin(),
  ];
  for (const s of spots) {
    const c = conds[s.id];
    lines.push(P('cyan', pad(s.id, 14)) + P('sand', padR(c.wave_height_m.toFixed(1) + ' m', 7)) + padR(c.period_s + ' s', 8) + padR(c.wind_kmh + ' km/h', 9) + padR(c.water_temp_c + ' °C', 7) + '  ' + bar(c.wave_height_m, 2));
  }
  const big = spots.reduce((a, s) => (conds[s.id].wave_height_m > conds[a.id].wave_height_m ? s : a), spots[0]);
  const warm = spots.reduce((a, s) => (conds[s.id].water_temp_c > conds[a.id].water_temp_c ? s : a), spots[0]);
  lines.push('', P('muted', 'ENERGY: wave height in 10 blocks; 2 m or more fills the bar.'),
    P('white', `Demo summary: biggest ${conds[big.id].wave_height_m.toFixed(1)} m at ${big.name};`),
    P('white', `warmest water ${conds[warm.id].water_temp_c} °C at ${warm.name}.`));
  if (base) {
    lines.push('', P('muted', 'Record a session:'),
      P('sand', '  curl -d "spot=monastir&minutes=60&rating=4" \\'),
      P('sand', '    ' + base + '/sessions'),
      P('muted', 'Browser link: ') + P('cyan', base + '/surf?format=text'));
  }
  return box([lines]) + '\n';
}

export function renderSessions(sessions, spots, base) {
  const lines = [
    ...mast('🕒', 'LATEST SESSIONS'),
    sessions.length ? (sessions.length === 1 ? '1 most recent session.' : `${sessions.length} most recent sessions, newest first.`) : 'Nothing recorded yet.',
    '',
  ];
  if (!sessions.length) {
    lines.push('Record the first one:',
      P('sand', '  curl -d "spot=monastir&minutes=60&rating=4&nickname=you" \\'),
      P('sand', '    ' + (base || '') + '/sessions'),
      '',
      'More: /help · /surf · /impact');
  }
  sessions.forEach((s, i) => {
    if (i) lines.push(thin());
    lines.push(right(P('cyan', pad('#' + s.id, 6)) + P('muted', pad(when(s.created_at), 22)) + P('white', spotName(spots, s.spot_id)), P(s.via === 'web' ? 'cyan' : 'green', '[' + s.via + ']')));
    lines.push(P('muted', `      ${s.minutes} min · rating `) + P('sand', `${s.rating}/5`) + P('muted', ' · by ') + s.nickname);
    if (s.note) lines.push(P('dim', '      note: ' + s.note));
  });
  if (sessions.length) lines.push('', P('muted', 'Saved through the website: [web] · through curl: [terminal].'), P('muted', 'Both write the same table. Totals: ') + P('sand', '/impact'));
  return box([lines]) + '\n';
}

export function renderReports(reports, spots, base) {
  const lines = [
    ...mast('📝', 'LATEST OBSERVATIONS'),
    reports.length ? (reports.length === 1 ? '1 most recent observation.' : `${reports.length} most recent observations, newest first.`) : 'Nothing reported yet.',
    '',
  ];
  if (!reports.length) {
    lines.push('Send the first one:',
      P('sand', '  curl -d "spot=biarritz&kind=plastic&severity=3&items=12" \\'),
      P('sand', '    ' + (base || '') + '/report'),
      '',
      'More: /help · /surf · /impact');
  }
  reports.forEach((r, i) => {
    if (i) lines.push(thin());
    lines.push(P('cyan', pad('#' + r.id, 6)) + P('muted', pad(when(r.created_at), 22)) + P('white', spotName(spots, r.spot_id)));
    lines.push(P('muted', `      ${r.kind}, severity `) + P('coralRule', `${r.severity}/5`) + P('muted', ', items ') + P('sand', String(r.items)) + P('green', ` [${r.via}]`));
    if (r.note) lines.push(P('dim', '      note: ' + r.note));
  });
  if (reports.length) lines.push('', P('muted', 'Kinds: ') + 'plastic · water_quality · wildlife · erosion · other.', P('muted', 'Totals: ') + P('sand', '/impact'));
  return box([lines]) + '\n';
}

export function renderImpact(i, spots, base) {
  const lines = [
    ...mast('📊', 'OCEAN IMPACT'),
    'Computed live from the sessions and observations in this database.',
    '',
    P('muted', pad('  Sessions recorded', 20)) + P('sand', ': ' + i.sessions),
    P('muted', pad('  Hours in water', 20)) + P('sand', ': ' + i.hours_in_water),
    P('muted', pad('  Average rating', 20)) + P('sand', ': ' + i.avg_rating + '/5  ') + bar(i.avg_rating, 5),
    P('muted', pad('  Observations', 20)) + P('sand', ': ' + i.reports),
    P('muted', pad('  Items counted', 20)) + P('sand', ': ' + i.items_counted),
  ];
  if (i.reports_by_kind.length) {
    const max = Math.max(...i.reports_by_kind.map((k) => k.n));
    lines.push('', label('📊 OBSERVATIONS BY KIND'), ...i.reports_by_kind.map((k) => '  ' + P('white', pad(k.kind, 16)) + P('sand', padR(String(k.n), 4)) + '  ' + bar(k.n, max)));
  }
  if (i.top_spots.length) {
    const max = Math.max(...i.top_spots.map((t) => t.n));
    lines.push('', label('📍 MOST VISITED SPOTS'), ...i.top_spots.map((t) => '  ' + P('white', pad(spotName(spots, t.spot_id), 24)) + P('sand', padR(String(t.n), 4)) + '  ' + bar(t.n, max)));
  }
  if (!i.sessions && !i.reports) {
    lines.push('', 'The water is calm. Record a session:',
      P('sand', '  curl -d "spot=monastir&minutes=60&rating=4" \\'),
      P('sand', '    ' + (base || '') + '/sessions'));
  }
  lines.push('', P('muted', 'The only impact claimed is counted above - nothing is estimated.'));
  return box([lines]) + '\n';
}

export function renderChallenges(list, base) {
  const lines = [...mast('🏁', 'PARTNER MISSIONS'), 'Two partner missions run beside this station.', ''];
  for (const c of list) {
    lines.push(P(c.status === 'live' ? 'green' : 'muted', c.status === 'live' ? '● LIVE' : '○ SOON') + '  ' + P('white', c.name));
    lines.push(P('muted', '  kind   ') + c.kind);
    const brief = wrap(c.mission, IN - 9);
    lines.push(P('muted', '  brief  ') + brief[0]);
    for (const b of brief.slice(1)) lines.push(' '.repeat(9) + b);
    lines.push(P('muted', '  link   ') + (c.url ? P('cyan', c.url) : P('dim', 'not configured yet - the station shows COMING SOON')));
    lines.push('');
  }
  lines.pop();
  lines.push('', P('muted', 'Each mission is its own app; this station is the map.'));
  return box([lines]) + '\n';
}

export function renderSaved(kind, row, base, spots) {
  const title = kind === 'SESSION' ? 'SESSION' : 'OBSERVATION';
  const fields = kind === 'SESSION'
    ? [['spot', spotName(spots, row.spot_id)], ['minutes', `${row.minutes} min`], ['rating', `${row.rating}/5`], ['nickname', row.nickname], ['via', row.via], ['saved', when(row.created_at)]]
    : [['spot', spotName(spots, row.spot_id)], ['kind', row.kind], ['severity', `${row.severity}/5`], ['items', row.items], ['via', row.via], ['saved', when(row.created_at)]];
  if (row.note) fields.push(['note', row.note]);
  const lines = [
    ...mast('🧾', 'RECEIPT'),
    P('green', `✅ ${title} SAVED · #${row.id}`),
    P('muted', 'Written to the shared database. The website sees it immediately.'),
    '',
    thin(),
    '',
    ...fields.map(([k, v]) => '  ' + P('muted', pad(k, 10)) + P('white', v)),
    '',
    thin(),
  ];
  if (base) {
    lines.push('',
      P('muted', 'Read it back:'),
      P('sand', '  curl -sL ' + base + (kind === 'SESSION' ? '/sessions' : '/report')),
      P('sand', '  curl -sL ' + base + '/impact'));
  }
  return box([lines]) + '\n';
}

export function renderError(status, errors, base) {
  const icon = status === 404 ? '🧭' : status === 400 ? '📝' : '🚨';
  const hint = status === 404 ? 'GET / lists every screen.' : status === 400 ? 'Nothing was saved. GET /help lists the fields.' : 'GET /help lists every screen.';
  const bullets = errors.flatMap((e) => wrap('  • ' + e, W));
  const lines = [
    paint(PAL.coral, `❌ ERROR ${status} ${icon}`),
    paint(PAL.coralRule, '─'.repeat(W)),
    ...bullets.map((l) => P('coralRule', '  • ') + l.slice(4)),
    '',
    P('muted', hint),
    base ? P('sand', `  curl -sL ${base}/help`) : '',
  ];
  return lines.join('\n') + '\n';
}
