# NOVAGRAM Gifts Server — bot-free demo mode

This version runs without a Telegram bot. It provides a password-protected admin panel, a sample gift catalogue, numeric-ID demo recipients, and a persistent operation history.

## Configure

1. Copy `.env.example` to `.env`.
2. Set `ADMIN_TELEGRAM_IDS` to your numeric Telegram ID (the first configured ID is displayed as the admin ID).
3. Set a private `ADMIN_DEMO_PASSWORD` with at least 12 characters.
4. Set a random `SESSION_SECRET` with at least 32 characters.
5. Set `PUBLIC_ORIGIN` to the exact HTTPS origin where this service will be hosted.
6. Install Node.js 22.13+ and run:

```sh
npm start
```

## Demo mode limitations

- No Telegram bot, bot token, webhook, or Telegram Login Widget is required.
- The gift catalogue is sample data, not the live Telegram catalogue.
- Enter a numeric Telegram ID to create a demo recipient.
- Pressing GIVE GIFT records a simulated operation in the local SQLite history.
- **Nothing is sent to Telegram. No Stars are spent.** The history records the demo status and explicitly marks the operation as not delivered.
- This mode does not verify that the entered recipient ID belongs to a real Telegram user.

## Security

- Keep `.env`, database files, backups, and logs private.
- Use HTTPS. The admin session cookie is Secure, HttpOnly, and SameSite=Strict.
- Do not expose the service publicly without HTTPS and access controls.
- Never commit real passwords or session secrets.

## Tests

```sh
npm test
```

A future real-send mode requires a configured Telegram bot or another supported Telegram integration. Do not represent demo records as delivered Telegram gifts.
