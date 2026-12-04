# SURFRIDER 2046
One app, two interfaces: browser (HTML) and terminal (curl, plain text) on the same SQLite data.
Requires Node >= 22.5. Zero npm dependencies.

    npm start            # http://localhost:8080
    npm test

## Layers
- src/db.js      data access (SQLite) + demo spots/conditions
- src/domain.js  validation, sanitising, impact, challenge config
- src/server.js  HTTP routing, negotiation, limits, rate limit
- src/text.js    terminal renderer (72 cols, no ANSI)
- public/        browser app (calls /api/*)

## Negotiation
Browser (UA has Mozilla + Accept has text/html) -> HTML. Everything else -> text/plain.
Override with ?format=text or ?format=html.

## Demo script
    curl -sL --max-time 10 https://YOUR-DOMAIN
    curl -d "spot=hossegor&minutes=90&rating=4&nickname=Sam" https://YOUR-DOMAIN/sessions
    curl -d "spot=biarritz&kind=plastic&severity=3&items=12" https://YOUR-DOMAIN/report

## Config (env)
PORT, DB_PATH, CHALLENGE_VAULT_URL, CHALLENGE_REEF_URL

## Deploy (Fly.io)
    fly launch --no-deploy        # keep Dockerfile, edit app name in fly.toml
    fly volumes create surfdata --size 1 --region cdg
    fly secrets set CHALLENGE_VAULT_URL=https://... CHALLENGE_REEF_URL=https://...
    fly deploy

## Check box alignment (use a UTF-8 locale; awk in C locale counts bytes)
    curl -s URL/impact | LC_ALL=C.UTF-8 awk '{print length}' | sort -n | uniq -c

## Config update
Challenge links: SUNKEN_VAULT_URL, BREAKER_REEF_URL (old CHALLENGE_*_URL names still work).
Hero photo: put a file at public/img/hero.jpg (optional; the SVG ocean shows without it).
Team names: edit the TEAM list near the top of the script in public/index.html.
Terminal drawer: the `›_` header button (or the backtick key, or #terminal) lists copyable curl commands for the real routes.
