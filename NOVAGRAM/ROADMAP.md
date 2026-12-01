# NOVAGRAM development roadmap

This roadmap separates planned work from verified implementation. A task moves to **Done** only after code is committed and the relevant checks pass.

## Stage 0 — Safe project foundation

- [x] Create a dedicated `novagram-dev` development branch from the current `dev` source branch.
- [x] Document project identity, scope, and contribution rules.
- [x] Keep the original Telegram Desktop source and license notices intact.
- [ ] Record the exact upstream base commit and establish a repeatable update process.
- [ ] Confirm a clean Windows x64 build before making product-level changes.

## Stage 1 — NOVAGRAM identity

- [ ] Set the application display name to NOVAGRAM without removing Telegram attribution from legal/about information.
- [ ] Add original NOVAGRAM application icons and installer branding.
- [ ] Add a NOVAGRAM version/build label and a clear modified-client notice.
- [ ] Verify that login, updates, notifications, and file associations still work.

## Stage 2 — Product settings and interface

- [ ] Add a dedicated NOVAGRAM settings section.
- [ ] Add a restrained dark/light theme palette and accent-color controls.
- [ ] Add an about page with version, source, license, and diagnostics links.
- [ ] Keep existing Telegram settings available and functional.

## Stage 3 — Original user features

Candidate features (not implemented yet):

- [ ] Chat organization and optional custom folders.
- [ ] Local-only notes and pinned personal reminders.
- [ ] Draft and quick-reply templates controlled by the user.
- [ ] Optional away-message assistance only where the account and Telegram platform explicitly permit it.
- [ ] Privacy and session overview with clear, non-destructive controls.

## Stage 4 — NOVAGRAM Gifts administration\n\n- [x] Add an isolated server module and web administration UI under `NOVAGRAM/gifts-server/`.\n- [x] Verify Telegram Login Widget signatures server-side and restrict access using a server-side Telegram ID allowlist.\n- [x] Read the live Bot API gift catalogue and expose only real catalogue entries.\n- [x] Send gifts through the Bot API and record server-side audit entries.\n- [x] Add focused GitHub Actions syntax and unit-test checks.\n- [ ] Configure a dedicated bot, HTTPS domain, login domain, webhook, secrets, and persistent server hosting.\n- [ ] Run live Telegram catalogue and delivery tests with a controlled test account.\n- [ ] Add a reviewed native Windows NOVAGRAM entry point without changing Telegram sign-in/session code.\n- [ ] Evaluate personal-account MTProto gift operations separately; do not imply they are supported by the Bot API panel.\n\n## Stage 5 — Quality and release

- [ ] Add NOVAGRAM-specific tests for each new module.
- [ ] Set up a Windows x64 build workflow using protected GitHub Actions secrets where credentials are required.
- [ ] Verify artifact integrity and publish reproducible release notes.
- [ ] Test upgrade, rollback, and existing Telegram profile compatibility.

## Current verified status

- Source base: Telegram Desktop-derived code is present on the source branch.
- NOVAGRAM-specific code: Gifts administration module committed; deployment, live Telegram verification, and native desktop integration remain pending.
- Windows NOVAGRAM executable: not built or verified yet.
- CI for a NOVAGRAM release: not configured or verified yet.
