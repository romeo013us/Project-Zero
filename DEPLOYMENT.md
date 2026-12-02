# Project Zero V2 deployment

## Release status
Repository preparation only. The multimedia V2 application archive must be extracted and uploaded at the repository root before deployment. Do not deploy a documentation-only commit.

## Import the release
Upload the extracted contents of SBC-PROJECT-ZERO-v2.zip to main, keeping public/ and test/ intact. package.json and server.mjs must be at the repository root. The two MP4s are each under 25 MB; upload them as individual extracted files, not the complete ZIP. Never upload data/, SQLite databases, credentials or .env files. Confirm the official logo and all media files are present.

## Isolated GoDaddy Node app
Use a separate Project Zero Node.js application if included in the existing hosting entitlement. Do not overwrite SBC Command Center, Office Box or the public SBC websites. Node >=22.13 is required for node:sqlite. Start command: npm start. PORT is supplied by the host. Set ZERO_DB to an isolated persistent writable path outside the public directory. Verify persistent storage and backups before accepting nominations. Proposed domain: zero.sbcmia.com (not yet verified or configured). Do not purchase hosting without owner approval.

## Verify before public launch
Run npm test on the complete release. Verify mobile layout, website video and sound controls, byte-range seeking, approved-only nomination count, moderation, spotlight card export, HTTPS and share previews on the staging URL. Set absolute Open Graph URL/image metadata. Test rate limiting, backups and capacity before driving substantial traffic. The target of one million businesses is a campaign goal, not verified capacity or existing participation.

Do not publish the launch post until the live campaign URL and public participation flow have been verified. No live launch or social publication is represented by this document.
