# ArtMika 4.3.0 Anonymous-first redesign
User has approved: only Pixiv/Xiaohongshu/Mihuashi optional manual login and browsing, all automatic acquisition anonymous and official provider endpoints, historical favorites retained.
- [x] Implement host deny-by-default bridge policy: no automated WebView open/collect/login-check; three visible manual login sites only; anonymous fixed API and thumbnails, external links manual. Never read/copy existing cookies; rate limiting and Retry-After stop.
- [x] Install public API source adapters: Bluesky existing, Safebooru opt-in personal/noncommercial, Openverse reference with source/author/license. Strict safety, source link, no AI, no unsupported hosts, metadata+image limited.
- [x] UI migration: provider switches, optional Safebooru acknowledgement, old source links/favorites retained; no hidden login, no probes, no automatic old-site refresh. Separate clearance of old site preferences from old data.
- [x] Red/green fixtures, native build, isolated actual WebView2 API metadata/image test (few requests); existing test suites, explicit safety audit. Sync source to Git only after verifying.
