# Project Zero V2.0.1 — deployment and launch

## Current repository state
The application source, Node configuration, share center, captions and integration test are committed to main. The verified V2 media archive is now checked in under public/ and unpacked by prepare-media.mjs. Do not overwrite the new application source with the older V2 ZIP. Before upload the server can render a limited preview; it deliberately disables nominations and public sharing until the binary assets exist. The private preview is not a public campaign destination.

## Upload only these files into public/
- barber.webp
- bakery.webp
- mechanic.webp
- campaign-film.mp4
- campaign-soundtrack.mp3
- film-poster.jpg
- social-launch.jpg
- launch-poster.png
- sbc-logo-wide.webp
- sbc-logo-square.webp

The separate vertical reel is for social posts; it is not required in the website repository. Do not upload credentials, .env files, SQLite databases or runtime data.

## Isolated GoDaddy application
Repository: romeo013us/Project-Zero, main. Node >=22.13; start command: npm start; build command: npm run build. PORT comes from GoDaddy. Set ZERO_DB to a persistent writable SQLite path outside public/. Keep test/preview data separate from live data and verify persistence/backups. Do not replace Command Center, Office Box or other SBC websites or purchase additional services without owner approval.

## Launch order
1. Upload the ten assets and update the GoDaddy preview from main.
2. Run npm run build and npm test. Open the preview; verify trailer/audio, image assets, seek, nomination moderation, responsiveness and card export.
3. Confirm HTTPS at the isolated public domain; proposed root is https://projectzero.sbcmia.com/ (not verified). Configure ZERO_PUBLIC_URL only after confirming the exact public root is assigned, then redeploy. The Share Center and canonical social preview metadata become available only when media is complete and the public URL is configured.
4. Validate the public page, social previews and privacy/access controls before distribution. Verify that production SQLite storage is persistent and moderation works.
5. Use CAMPAIGN-LAUNCH-KIT.md and the site Share Center. Do not share private preview links. UTM tags and aggregate campaign activity collection are implemented in V2.1.
6. Integrate the verified link in the SBC Command Center Marketing Hub through its normal sealed-release process. Do not bypass SBC release checksum or writer safeguards.

## Moderation
npm run moderate -- list
npm run moderate -- approved ID
npm run moderate -- rejected ID
npm run moderate -- delete ID

No public launch, social posting or traffic results are confirmed by this document. The goal of one million approved business spotlights is not an existing result or validated system capacity.

## V2.1 launch additions
The pinned media ZIP is now unpacked and verified by npm start/build/test. Do not expose the ZIP or database. Set ZERO_PUBLIC_URL to the actual verified HTTPS origin; the proposed branded host is projectzero.sbcmia.com, not yet provisioned. Set ZERO_ADMIN_TOKEN to a strong unique random secret of at least 32 characters in the hosting environment (never commit it). Owner moderation at /admin uses a bearer token held only in page memory; use HTTPS. Verify durable ZERO_DB storage and backups across restart/redeploy. API moderation supports pending, approved, rejected, and delete. Public counts exclude pending/rejected entries. Video links are optional and host-validated. The wall supports exact city/country filters and paging. Activity is aggregate page requests and share intentions, not verified visitors or completed shares. Seed only real permission-confirmed nominations, never fake records. Command Center integration must use the verified public URL and the normal separate release process. No DNS change, owner secret, real nominations, production storage or live integration is implied by this source release.

## V2.2 Pass the Spotlight
Same origin, original links and database; automatic additive referrer-column migration. Back up the live SQLite database before deployment. Approved-only spotlight pages and referral counts; unknown or pending referrers are ignored. Individual story-card PNG and WhatsApp invitation; voluntary three-person challenge. Top 20 cities/countries grouped by submitted labels, not geocoded or independently verified. Existing ZERO_ADMIN_TOKEN and ZERO_DB requirements remain. No auto-approval, external social scraping, QR code or private data collection. Test the full nomination-review-referral flow in preview before publishing.

## V2.2.1 owner session
Existing ZERO_ADMIN_TOKEN remains the sign-in code. Select Remember this private device for 30 days on a trusted device; otherwise the session cookie is browser-session-only, with a 12-hour server expiry. Login uses HTTPS JSON; raw access code is not retained by the app in browser storage. The host-only Secure, HttpOnly, SameSite=Strict cookie contains a random session ID, stored only as a secret-keyed hash in SQLite. Explicit sign-out revokes the session. Rotating ZERO_ADMIN_TOKEN invalidates sessions. Existing bearer API remains supported. Remembered sessions survive restart only with persistent ZERO_DB; different origins/devices have separate cookies. No additional secret or dependency is required. Verify live sign-in, reload, browser reopen, logout, and unauthorized access before acceptance.

## V2.2.2 initial render
Homepage now renders approved-only counts, first wall page, country/city leaderboard and canonical share links from SQLite before JavaScript runs. JS still updates the live dashboard. Failed refreshes explicitly retain last retrieved data rather than presenting it as current. Nominations continue to require JS and consent, and pending records stay private. No fake seed records, new secrets, dependencies or domain changes.

## V2.2.3 moderation login UI
Versioned moderation script URL prevents old cached scripts from reading removed form fields. Explicit field IDs and POST form fallback protect against default credential-bearing query strings. Existing secrets, owner sessions and campaign data unchanged. Test with a private browser window, sign in with the existing code, refresh and sign out; verify remembered-device behavior separately. The UI regression test runs the real shipped JS against a minimal DOM fixture; API tests use isolated SQLite.


## Automatic publication and private owner back office
New routine nominations with consent, valid fields and basic safety checks publish immediately when owner moderation is configured. Inline URLs, email addresses and common active HTML tags in text are held for review; this is a heuristic, not independent verification or comprehensive abuse detection. Existing pending/rejected entries are not bulk approved. The authenticated owner API and /admin retain hide, restore, delete and pending review controls. Verify with disposable preview data, not live nominations. Keep ZERO_ADMIN_TOKEN configured, protect the persistent database and monitor the published queue. Existing rate limits, deduplication, media gate and safe output rendering remain in place.


## Simplified nominations and optional listing search
Street address and state/region are additive optional public fields; previous entries and video/website values are preserved. JPEG photos are resized client-side, bounded to 200 KB on the server, stored in SQLite, and served only for published entries or authenticated owner review. Basic format checks are not image-content moderation. Google Maps external search works without a key. In-page selection remains disabled unless ZERO_PLACES_ENABLED=1, ZERO_PLACES_API_KEY and an explicit ZERO_PLACES_DAILY_LIMIT (1–2000) are configured. Review Google Maps terms, billing, API restrictions and quotas before enabling. Provider results are transient; only the optional place ID is saved, while nomination details must be independently supplied by the participant. No key, paid requests, billing changes or production data changes are included. Back up persistent SQLite before deployment; test uploads, hide/delete and lookup with preview data.


## Live database durability acceptance (2026-12-03)
Before another production deployment, confirm the existing live ZERO_DB value resolves to a GoDaddy persistent writable volume outside the replaceable application directory and public/. Do not change it to an empty path: that creates a separate database and can make existing nominations disappear. Identify and back up the active database first, using SQLite's online backup facility (or a stopped-server consistent backup), not a raw copy of the main file while WAL writes may be active. Keep backups private and separate from the release, verify integrity and test restoration in isolation. Preview must never share the live writable database. Verify a known live spotlight UUID, public count and optional photo before and after a planned restart/redeploy; compare the same URLs, allowing genuine new submissions. The persistence regression test uses a disposable SQLite database and proves close/reopen behavior, not the hosting volume configuration. Do not restart or deploy solely to run this test while a campaign is active. A public API read confirms current storage but does not certify redeploy durability. No synthetic records should be submitted to the public campaign.

## Community recognition leaders
The public recognition endpoint and homepage derive live rankings from the existing SQLite support rows. No new database migration, paid services or artificial votes. Only approved entries with positive support are ranked. Global ranking displays up to 10, current UTC week leaders up to 10, city leaders up to 20; ties share rank, and result limits may omit tied rows. City scope uses the submitted city, region and country labels, case-insensitively, not geocoded boundaries. Current week recognition is provisional, not a permanent award. Browser support IDs are not verified individuals. The one-million nomination counter is unchanged. Test on preview with disposable data; verify persistence and preserve live database path before publishing. Large-scale ranking load testing remains outstanding.
