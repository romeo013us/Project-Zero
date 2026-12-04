# Project Zero global bulk import
Use /admin with the existing owner account. No new credentials or third-party automation are needed. Preview accepts a JSON array of 1–100 independently researched business records. Each record must have name, city, country, category and a verified public business website; address and region are optional. Use commercial addresses only. Do not copy restricted directory content, private personal details, reviews, images or video. Do not represent a listing as an owner submission or verified customer experience.

Preview performs validation and exact normalized name/city/country duplicate checks without writing records. Publish uses the same validation and a database transaction. Duplicate records are skipped, not overwritten or restored. Results show per-row status and created IDs. Retry is idempotent for an identical batch. Similar spellings or multiple locations still need editorial checking; no fuzzy merging or automated Google lookup is included.

Example data shape (fictional example only, never publish):
[{"name":"Example Barber","city":"Example City","country":"Example Country","category":"Barbershop","website":"https://example.com"}]

The public wall displays a concise factual category/location description. Internal editorial provenance is retained, and the campaign explains its sources once at the site level. Legacy boilerplate is removed from public rendering without changing saved records. The total represents published spotlights, not verified owner participation. The importer does not create votes or referrals. Existing pending and rejected records are not changed.

Release gate: automated build, SQLite and isolated MySQL tests; preserve the production database backup and deploy via GoDaddy. Preview and published environments share managed MySQL: do not publish fictional test records in either. Only import genuine researched businesses after the production release is confirmed. No source-list research, production import, or Google Places API enablement is performed by deploying this feature.
