# NOVAGRAM

NOVAGRAM is an independent desktop messaging client project based on the Telegram Desktop source code.

It is not an official Telegram application and is not endorsed by Telegram. The project must keep required upstream copyright notices, license texts, and attribution.

## Project goals

- Keep core Telegram Desktop capabilities working: sign-in, chats, messages, media, contacts, and calls.
- Build a recognizable NOVAGRAM identity: name, icon, colors, settings sections, and release information.
- Add original features in isolated modules so upstream functionality remains maintainable.
- Prefer privacy-respecting, user-controlled tools and clear settings.
- Build and test Windows x64 first; consider other platforms only after the Windows version is stable.

## Development rules

1. Work on the `novagram-dev` branch. Keep upstream-derived code changes small and reviewable.
2. Do not replace or remove Telegram's protocol, authentication, or core message handling just to add cosmetic features.
3. Do not store API credentials, tokens, session data, or private user data in Git.
4. Never automate bulk messaging or attempt to bypass Telegram restrictions, rate limits, or anti-spam systems.
5. Any optional reply assistance must be user-controlled and must respect Telegram's account permissions and platform rules.
6. Mark modified builds clearly as NOVAGRAM and make no claim that they are official Telegram releases.
7. Preserve GPLv3 and all applicable third-party license obligations when distributing modified builds.

## Current status

This repository contains the Telegram Desktop-derived source tree. The first isolated NOVAGRAM Gifts administration module has now been committed under `gifts-server/` with a web panel, server-side Telegram Login Widget verification, a Telegram Bot API catalogue/send adapter, SQLite audit logging, and CI checks. It is source-complete as an initial module, but it is not yet deployed, configured with bot credentials, live-tested against Telegram, or embedded into the native Windows desktop UI. Do not treat live delivery or native desktop integration as verified until those checks pass.

See [the roadmap](ROADMAP.md) for planned work.
