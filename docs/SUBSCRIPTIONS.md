# Subscriptions & access rules

Decided by `app/core/license.js` (pure, unit-tested) and used only through `app/core/access-provider.js`.

## Licence status

`evaluateLicense(client, trustedNow)` → `public` · `demo` · `ok` (+ days left) · `not-started` · `expired` · `suspended`.
Trusted clock = max(server `Date` header, this device's clock, newest time ever seen). Re-checked every 5 minutes
(`product.config.json → licenseRecheckMinutes`); a running game is closed when the subscription stops.

## Which games a client sees / can play — `computeAccess()`

1. `enabled:false` games and `coming-soon` games are not playable; private games only for their Enterprise owners.
2. `games.disabled` → hidden.
3. Plan rule: `free` (public) → only `access:"free"` · `list` (demo) → only `demo.games` · `all` → every game, or only
   `games.enabled` if the client lists some.
4. `categories` (if set) restrict further. `features.fullBodyTracking:false` locks full-body games.
5. Not signed in / licence not ok → nothing playable.
6. Public and demo show locked games with a subscription message; paid plans show only their own games.

## UI states

Public visitor · demo visitor · active client · expired · suspended · not started · unknown client · invalid client file
· premium game without access · client with no enabled games · demo time over · demo daily limit.

## Security limits of a static site (honest)

| Topic | Status |
|---|---|
| Normal use after expiry / suspension | blocked |
| Casual visitors on a client link | need the password |
| Passwords | only salted SHA-256 in `client.json` (use strong passwords: the file is public) |
| Premium game files | public on GitHub Pages — a technical person can open them directly |
| Max devices / stations | stored and shown, **not enforced** (needs a server) |
| Demo sessions per day | per browser, resettable by clearing browser data |
| Central usage statistics | not available; devices export usage reports that the admin dashboard aggregates |

### Upgrade path (later, optional)

Write a second provider with the same methods as `StaticAccessProvider` (e.g. Cloudflare Worker / Supabase Edge
Function that validates a session token, counts stations and serves premium game files from a private bucket),
and select it in `app.js`. Store, launcher and games do not change.
