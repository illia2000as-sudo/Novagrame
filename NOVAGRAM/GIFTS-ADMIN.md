# NOVAGRAM Gifts Administration — integration status

The isolated first-stage server and web admin surface live in `NOVAGRAM/gifts-server/`.

## Implemented in this module

- Server-verified Telegram Login Widget authentication.
- ADMIN allowlist based on numeric Telegram IDs stored in server environment.
- Private-user directory populated only from verified Telegram bot webhook updates.
- Live Telegram Bot API gift catalogue and Telegram-hosted sticker images.
- Real `sendGift` calls with explicit confirmation in the UI.
- SQLite audit log with recipient, gift, administrator, timestamps, result, and Telegram message ID.
- Duplicate request ID protection and bounded quantity.

## Not yet integrated / not claimed as done

- Native Qt entry in the NOVAGRAM desktop sidebar.
- Desktop account-to-admin identity handoff.
- Personal-account MTProto sending on behalf of an admin's own account.
- Arbitrary collectible serial/attribute selection or inventory manipulation.
- Deployment, domain verification, bot setup, and live Telegram send test.

These items require a configured bot/domain and a separate Qt-side change. Existing Telegram Desktop login and account sessions are deliberately untouched.
