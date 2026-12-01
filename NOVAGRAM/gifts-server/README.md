# NOVAGRAM Gifts Server

A separate, fail-closed administration service. It does not modify Telegram Desktop authentication, sessions, or message handling.

## What this first integration can do

- Verify Telegram Login Widget data on the server and allow only IDs in `ADMIN_TELEGRAM_IDS`.
- Receive private-chat updates from the gifts bot and build a directory of users who have started that bot.
- Fetch the live, bot-sendable catalogue with Telegram Bot API `getAvailableGifts`.
- Proxy Telegram sticker images without exposing the bot token to the browser.
- Send real gifts with Telegram Bot API `sendGift`.
- Record every send attempt, admin ID, recipient, gift, time, status, and Telegram message ID where returned.
- Show history and filter it by recipient or gift.

## Important API limits

This is the Bot API path, not an impersonation of a user's personal Telegram account. Gifts are sent by the configured bot, spend the bot's Stars balance, and appear as Telegram gift service messages. The bot API catalogue is the source of truth for what that bot can send.

The Bot API does not let this panel arbitrarily choose a specific collectible serial number or invent collectible attributes. A unique upgrade is only requested through the supported `pay_for_upgrade` option where Telegram makes it available; this initial panel deliberately does not enable that option. A bot gift cannot be converted back into Stars by its recipient. Personal-account MTProto gift transfers and a user's private gift inventory are not implemented here.

The directory contains only users who have opened the bot and whose private update has reached the webhook. Username lookup is limited to that directory; the service does not scrape Telegram or guess IDs.

## Requirements

- Node.js 22.13 or newer (uses the built-in `node:sqlite` module).
- A Telegram bot created for NOVAGRAM Gifts.
- A public HTTPS domain for the Telegram Login Widget and webhook.
- A reverse proxy that terminates TLS. Keep this service bound to localhost unless it is behind a trusted HTTPS proxy.

## Configure

1. Copy `.env.example` to `.env` on the server.
2. Set `TELEGRAM_BOT_TOKEN` and `TELEGRAM_BOT_USERNAME`.
3. Configure the Telegram Login Widget for the exact domain in `PUBLIC_ORIGIN`.
4. Put trusted numeric Telegram IDs in `ADMIN_TELEGRAM_IDS`. Do not accept role changes from the desktop client or a database field writable by users.
5. Generate a random webhook secret (1–256 chars) and a separate random `SESSION_SECRET` of at least 32 characters.
6. Set `DATABASE_PATH` to a persistent directory outside `public/`.
7. Install and run:

```sh
npm start
```

Set the bot webhook to `https://YOUR-DOMAIN/api/webhook/telegram` with Telegram's `secret_token` set to the exact `TELEGRAM_WEBHOOK_SECRET` value. The webhook must be HTTPS. Use the Bot API `setWebhook` method from a trusted deployment process; never put the token in the repository.

Example webhook configuration body (replace values on the server):

```json
{
  "url": "https://YOUR-DOMAIN/api/webhook/telegram",
  "secret_token": "YOUR_WEBHOOK_SECRET",
  "allowed_updates": ["message"]
}
```

## Safety / operational notes

- Keep `.env`, the SQLite database, backups, and logs private.
- Use HTTPS. The session cookie is Secure, HttpOnly, and SameSite=Strict.
- Restrict network access to the service and configure rate limiting at the reverse proxy.
- Back up the SQLite database before upgrades.
- A request ID is stored before sending. Do not retry an uncertain pending operation with a new ID until the Telegram-side result is reconciled; this avoids accidental duplicate sends after a network timeout.
- The service caps a single request at 10 gifts.
- Never expose the bot token or session secret to the client.

## NOVAGRAM desktop integration

This service is intentionally isolated from Telegram Desktop's sign-in and MTProto session code. The panel is currently a secure web administration surface served by this service. Embedding it as a native NOVAGRAM settings section requires a separate, reviewed Qt integration and an authenticated account-to-admin handoff. Do not inject Telegram session files or ask users to upload session data.

## Tests

```sh
npm test
```
