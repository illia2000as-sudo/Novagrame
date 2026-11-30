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

## Stage 4 — Quality and release

- [ ] Add NOVAGRAM-specific tests for each new module.
- [ ] Set up a Windows x64 build workflow using protected GitHub Actions secrets where credentials are required.
- [ ] Verify artifact integrity and publish reproducible release notes.
- [ ] Test upgrade, rollback, and existing Telegram profile compatibility.

## Current verified status

- Source base: Telegram Desktop-derived code is present on the source branch.
- NOVAGRAM-specific code features: none verified yet.
- Windows NOVAGRAM executable: not built or verified yet.
- CI for a NOVAGRAM release: not configured or verified yet.
