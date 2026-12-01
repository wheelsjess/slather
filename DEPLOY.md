# Deploying Sun Fighter on Netlify

The game is one static page (`index.html`). The shared leaderboard and the prize entries run on Netlify Functions (`netlify/functions/`) and are stored in Netlify Blobs, so there's no separate database to set up. Once the repo is connected, every push to the production branch goes live automatically in about a minute.

## One-time setup

1. **Create the site.** In Netlify, choose **Add new project → Import an existing project → GitHub**, and pick this repo. The build settings come from `netlify.toml`, so leave them as they are.
2. **Pick the branch that goes live.** Under **Project configuration → Build & deploy → Branches and deploy contexts**, set the production branch to the branch the game is developed on (currently `claude/evil-sun-boss-game-z8k6ga`), or merge that branch into `main`.
3. **Add environment variables** under **Project configuration → Environment variables**:

   | Variable | What it's for |
   |---|---|
   | `RUN_SECRET` | Signs the run tokens that stop fake times. Any long random string (at least 16 characters); keep it private. |
   | `ADMIN_KEY` | Password for downloading the prize entries. Another long random string. |
   | `COMP_OPEN` / `COMP_CLOSE` | Optional. The Competition Period as ISO dates. Default `2026-11-30T00:00:00+11:00` to `2026-12-20T23:59:59+11:00` (terms clause 2.1). Prize entries are refused outside it, and the game shows an "opens on" or "closed on" message instead of the form. To test the prize flow before launch, set `COMP_OPEN` to a past date, then delete it (and clear the test entries) before go-live. |
   | `MIN_RUN_SECONDS` | Optional. The fastest time the server accepts (default 50; perfect play is about a minute). Set it just under the best time a good player can really manage. |

   Redeploy after adding them (**Deploys → Trigger deploy**).
4. **Add the domain.** Under **Domain management → Add a domain**, enter `sunfighter.slather.com.au`. Netlify shows a CNAME record. Add it wherever slather.com.au's DNS is managed (often the registrar, or Shopify if the domain was bought through Shopify). It doesn't touch the Shopify store. Netlify then issues the HTTPS certificate on its own.
5. **Competition terms** live in `terms.html`, published at `/terms` (the claim form links there via `CLAIM_TERMS` in `index.html`). Replace the block between `TERMS START` and `TERMS END` with the final terms.
6. **Link to it from the store**, for example with a homepage banner or a menu item pointing at `https://sunfighter.slather.com.au`.

## Deploy credits

Every production deploy uses Netlify credits. `netlify.toml` has an `ignore` rule, so a push only builds when it changes something the live site uses: the pages, the functions, the config or the app icons. Pushes that only touch `marketing/`, the docs or other files are skipped. Batch game changes where you can.

## How it works

| Endpoint | What it does |
|---|---|
| `POST /api/run/start` | Called when a fight begins. Returns a token signed with the server's clock. |
| `POST /api/run/finish` | Called on a win with the token, initials and time. Rejects tampered or reused tokens, times under `MIN_RUN_SECONDS`, and any time longer than has really passed since the token was issued. Saves the run and returns a claim token for that exact run. |
| `GET /api/leaderboard` | The 50 fastest verified times, one line per player (their best), initials and time only, plus the Competition Period dates. |
| `POST /api/claim` | A prize entry. Needs the claim token, an email, a full name and Australian postal address, the terms tick and the Australia answer. Keeps one entry per email (their best time, latest address) and records the marketing opt-in separately. |
| `GET /api/admin/entries.csv` / `.json` | Every entry, fastest first (the `.json` feeds the `/admin` page). Needs `ADMIN_KEY`. Cells starting with `=`, `+`, `-` or `@` get an apostrophe so spreadsheets don't run them as formulas. |

All endpoints are rate-limited per IP. The leaderboard never exposes emails.

When the page isn't on slather.com.au, a `*.netlify.app` address or localhost (for example in the Claude preview), the game falls back to the old behaviour: times stay on the player's device and prize entries aren't sent anywhere.

## Viewing and downloading entries

Open **https://sunfighter.slather.com.au/admin** and enter the `ADMIN_KEY`. It shows every entry fastest first (a red line marks the top 20), with a **Download CSV** button. The key is remembered only until the browser tab is closed. Search engines are told not to index the page.

From a terminal instead:

```sh
curl -H "Authorization: Bearer YOUR_ADMIN_KEY" https://sunfighter.slather.com.au/api/admin/entries.csv -o entries.csv
```

The CSV has rank, time, initials, email, name, postal address (street, unit, suburb, state, postcode), marketing opt-in, country (from the visitor's IP), IP and timestamps. Only add people who ticked the marketing box to the mailing list.

## Player stats

The top of **/admin** shows games played, unique players (by device), wins and prize entries, today and in total, with a day-by-day table (Melbourne dates), from `GET /api/admin/stats`. Each game start (`/api/run/start`) and each win writes a tiny marker blob under `stats/`, and the stats are counted from those. Counting began when this was deployed (30 November 2026); earlier games aren't included.

Under **What winners did with the prize offer**, `/api/stats/choice` records, anonymously and once per winning run, whether the winner saw the prize question (`offered`), said NO (`no`), said YES then skipped the form (`skip`), or entered (`entered`). "Left without answering" is offered minus the other three. These counts started on the evening of 30 November 2026.

## Leaderboard check (run evidence)

Each winning run now sends its shots fired, hits landed and damage dealt. The server stores them with the time (`judge()` in `netlify/lib/common.mjs`) and flags runs that don't add up: damage short of the Sun's 3300 health, under 600 hits, more hits than shots, or more than 90 damage per second. **/admin → Leaderboard check** lists every time with its evidence and flags, and has a **Remove** button (`/api/admin/runs`). Prize entries and the CSV carry the same flags in a "Check" column. Flags are prompts for a human check, not automatic disqualification. Times set before 1 December 2026 have no evidence.

## Clearing test data before launch

On **/admin**, **Clear all test data** deletes every leaderboard time and prize entry (`POST /api/admin/reset`). The server only allows it before the Competition Period opens. If `COMP_OPEN` is set to a past date for testing, delete it and redeploy first, or the button is refused.

## Before picking winners

The server checks make cheating harder, but a determined player can still submit a believable fake time. Before sending prizes:

- review the top 20 for duplicate people (same IP or similar emails) and non-Australian countries;
- treat times far ahead of the pack with suspicion;
- reserve the right to verify winners in the terms.
