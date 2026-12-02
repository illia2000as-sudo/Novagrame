import http from "node:http";
import { createHash, createHmac, timingSafeEqual, randomBytes } from "node:crypto";
import { readFile, stat, mkdir } from "node:fs/promises";
import { dirname, extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const ROOT = dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = resolve(ROOT, "public");
const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || "127.0.0.1";
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || "";
const BOT_USERNAME = (process.env.TELEGRAM_BOT_USERNAME || "").replace(/^@/, "");
const WEBHOOK_SECRET = process.env.TELEGRAM_WEBHOOK_SECRET || "";
const SESSION_SECRET = process.env.SESSION_SECRET || "";
const DEMO_PASSWORD = process.env.ADMIN_DEMO_PASSWORD || "";
const PUBLIC_ORIGIN = process.env.PUBLIC_ORIGIN || "";
const ADMIN_IDS = new Set((process.env.ADMIN_TELEGRAM_IDS || "")
  .split(",").map(x => x.trim()).filter(Boolean));
const DB_PATH = resolve(ROOT, process.env.DATABASE_PATH || "./data/gifts.sqlite");
const SESSION_TTL_SECONDS = 8 * 60 * 60;
const MAX_BODY_BYTES = 32 * 1024;
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp" };

if (!SESSION_SECRET || SESSION_SECRET.length < 32 || ADMIN_IDS.size === 0 || !DEMO_PASSWORD || DEMO_PASSWORD.length < 12) {
  console.error("Configuration incomplete. Set SESSION_SECRET (32+ chars), ADMIN_TELEGRAM_IDS, and ADMIN_DEMO_PASSWORD (12+ chars).");
  process.exit(1);
}

await mkdir(dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS known_users (
    telegram_id TEXT PRIMARY KEY,
    username TEXT,
    first_name TEXT NOT NULL DEFAULT '',
    chat_id TEXT NOT NULL,
    first_seen_at TEXT NOT NULL,
    last_seen_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS known_users_username_idx ON known_users(username);
  CREATE TABLE IF NOT EXISTS gift_operations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    request_id TEXT NOT NULL,
    item_index INTEGER NOT NULL,
    recipient_id TEXT NOT NULL,
    recipient_username TEXT,
    gift_id TEXT NOT NULL,
    gift_name TEXT NOT NULL,
    admin_id TEXT NOT NULL,
    admin_name TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('pending','sent','failed')),
    telegram_message_id TEXT,
    error_code TEXT,
    created_at TEXT NOT NULL,
    completed_at TEXT,
    UNIQUE(request_id, item_index)
  );
  CREATE INDEX IF NOT EXISTS gift_ops_recipient_idx ON gift_operations(recipient_id);
  CREATE INDEX IF NOT EXISTS gift_ops_gift_idx ON gift_operations(gift_id);
`);

const insertUser = db.prepare(`
  INSERT INTO known_users (telegram_id, username, first_name, chat_id, first_seen_at, last_seen_at)
  VALUES (?, ?, ?, ?, ?, ?)
  ON CONFLICT(telegram_id) DO UPDATE SET
    username=excluded.username, first_name=excluded.first_name,
    chat_id=excluded.chat_id, last_seen_at=excluded.last_seen_at
`);
const selectUser = db.prepare("SELECT telegram_id, username, first_name, chat_id FROM known_users WHERE telegram_id = ?");
const insertOperation = db.prepare(`
  INSERT INTO gift_operations
  (request_id,item_index,recipient_id,recipient_username,gift_id,gift_name,admin_id,admin_name,status,created_at)
  VALUES (?,?,?,?,?,?,?,?, 'pending',?)
`);
const updateOperation = db.prepare(`
  UPDATE gift_operations SET status=?, telegram_message_id=?, error_code=?, completed_at=?
  WHERE request_id=? AND item_index=?
`);

function json(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self' https://telegram.org; frame-src https://oauth.telegram.org; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'"
  });
  res.end(body);
}
function safeEqual(a, b) {
  const aa = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return aa.length === bb.length && timingSafeEqual(aa, bb);
}
function parseCookies(header = "") {
  return Object.fromEntries(header.split(";").map(v => v.trim()).filter(Boolean).map(v => {
    const i = v.indexOf("=");
    return i < 0 ? [v, ""] : [v.slice(0, i), decodeURIComponent(v.slice(i + 1))];
  }));
}
function sign(value) {
  return createHmac("sha256", SESSION_SECRET).update(value).digest("base64url");
}
function createSession(user) {
  const payload = Buffer.from(JSON.stringify({
    id: String(user.id), username: user.username || "", first_name: user.first_name || "",
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
    nonce: randomBytes(12).toString("hex")
  })).toString("base64url");
  return payload + "." + sign(payload);
}
function readSession(req) {
  const token = parseCookies(req.headers.cookie).ng_admin;
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature || !safeEqual(sign(payload), signature)) return null;
  try {
    const user = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!user.exp || user.exp < Date.now() / 1000 || !ADMIN_IDS.has(String(user.id))) return null;
    return user;
  } catch { return null; }
}
function isTrustedOrigin(req) {
  const origin = req.headers.origin;
  return !origin || !PUBLIC_ORIGIN || origin === PUBLIC_ORIGIN;
}
async function readJson(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new Error("BODY_TOO_LARGE");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}
function validateLogin(data) {
  if (!data || typeof data !== "object" || typeof data.hash !== "string" || !/^\d+$/.test(String(data.id || ""))) return false;
  const authDate = Number(data.auth_date);
  if (!Number.isFinite(authDate) || Math.abs(Date.now() / 1000 - authDate) > 600) return false;
  const entries = Object.entries(data).filter(([key]) => key !== "hash").sort(([a], [b]) => a.localeCompare(b));
  const checkString = entries.map(([key, value]) => key + "=" + String(value)).join("\n");
  const secretKey = createHash("sha256").update(BOT_TOKEN).digest();
  const expected = createHmac("sha256", secretKey).update(checkString).digest("hex");
  return safeEqual(expected, data.hash);
}
async function telegram(method, params = {}) {
  const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
    signal: AbortSignal.timeout(20000)
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.ok !== true) {
    const error = new Error(payload.description || `Telegram API HTTP ${response.status}`);
    error.telegramCode = payload.error_code || response.status;
    throw error;
  }
  return payload.result;
}
function requireAdmin(req, res) {
  if (!isTrustedOrigin(req)) { json(res, 403, { error: "ORIGIN_NOT_ALLOWED" }); return null; }
  const user = readSession(req);
  if (!user) { json(res, 401, { error: "ADMIN_AUTH_REQUIRED" }); return null; }
  return user;
}
function cleanGift(gift) {
  const stickerId = gift.sticker?.file_id || "";
  const limited = Object.hasOwn(gift, "total_count");
  return {
    id: String(gift.id),
    name: gift.sticker?.emoji ? `Telegram Gift ${gift.sticker.emoji}` : "Telegram Gift",
    emoji: gift.sticker?.emoji || "🎁",
    imageUrl: stickerId ? `/api/gift-image/${encodeURIComponent(stickerId)}` : null,
    stars: Number(gift.star_count || 0),
    upgradeStars: gift.upgrade_star_count == null ? null : Number(gift.upgrade_star_count),
    limited,
    totalCount: gift.total_count ?? null,
    remainingCount: gift.remaining_count ?? null,
    premiumOnly: gift.is_premium === true,
    uniqueVariants: gift.unique_gift_variant_count ?? null
  };
}

async function handle(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const path = url.pathname;

  if (req.method === "GET" && path === "/api/config") {
    return json(res, 200, { mode: "demo" });
  }

  if (req.method === "POST" && path === "/api/auth/demo") {
    if (!isTrustedOrigin(req)) return json(res, 403, { error: "ORIGIN_NOT_ALLOWED" });
    let data;
    try { data = await readJson(req); } catch { return json(res, 400, { error: "INVALID_BODY" }); }
    const id = [...ADMIN_IDS][0];
    if (!id || !safeEqual(data.password || "", DEMO_PASSWORD)) return json(res, 401, { error: "INVALID_ADMIN_PASSWORD" });
    const admin = { id, username: "admin", first_name: "NOVAGRAM Admin" };
    const token = createSession(admin);
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Set-Cookie": `ng_admin=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${SESSION_TTL_SECONDS}`, "Cache-Control": "no-store" });
    return res.end(JSON.stringify({ ok: true, admin }));
  }

  if (req.method === "POST" && path === "/api/auth/telegram") {
    if (!isTrustedOrigin(req)) return json(res, 403, { error: "ORIGIN_NOT_ALLOWED" });
    let data;
    try { data = await readJson(req); } catch { return json(res, 400, { error: "INVALID_BODY" }); }
    if (!validateLogin(data)) return json(res, 401, { error: "TELEGRAM_LOGIN_INVALID_OR_EXPIRED" });
    if (!ADMIN_IDS.has(String(data.id))) return json(res, 403, { error: "ADMIN_ACCESS_DENIED" });
    const token = createSession(data);
    res.writeHead(200, {
      "Content-Type": "application/json; charset=utf-8",
      "Set-Cookie": `ng_admin=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${SESSION_TTL_SECONDS}`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    });
    return res.end(JSON.stringify({ ok: true, admin: { id: String(data.id), username: data.username || "", first_name: data.first_name || "" } }));
  }

  if (req.method === "POST" && path === "/api/webhook/telegram") {
    if (!WEBHOOK_SECRET || !safeEqual(req.headers["x-telegram-bot-api-secret-token"] || "", WEBHOOK_SECRET)) {
      return json(res, 403, { error: "WEBHOOK_AUTH_FAILED" });
    }
    let update;
    try { update = await readJson(req); } catch { return json(res, 400, { error: "INVALID_BODY" }); }
    const message = update.message;
    const from = message?.from;
    const chat = message?.chat;
    if (from?.id && chat?.id && chat.type === "private" && !from.is_bot) {
      const now = new Date().toISOString();
      insertUser.run(String(from.id), from.username || null, from.first_name || "", String(chat.id), now, now);
    }
    return json(res, 200, { ok: true });
  }

  if (req.method === "POST" && path === "/api/auth/logout") {
    if (!isTrustedOrigin(req)) return json(res, 403, { error: "ORIGIN_NOT_ALLOWED" });
    res.writeHead(200, { "Content-Type": "application/json", "Set-Cookie": "ng_admin=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0", "Cache-Control": "no-store" });
    return res.end(JSON.stringify({ ok: true }));
  }

  if (path.startsWith("/api/")) {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    if (req.method === "GET" && path === "/api/me") {
      return json(res, 200, { admin: { id: admin.id, username: admin.username, first_name: admin.first_name } });
    }
    if (req.method === "GET" && path === "/api/catalog") {
      if (!BOT_TOKEN) {
        const gifts = [
          {id:"demo-star",name:"Star Gift",emoji:"⭐",stars:15,limited:false,premiumOnly:false,imageUrl:null},
          {id:"demo-heart",name:"Heart Gift",emoji:"💝",stars:25,limited:false,premiumOnly:false,imageUrl:null},
          {id:"demo-rose",name:"Rose Gift",emoji:"🌹",stars:50,limited:true,remainingCount:120,premiumOnly:false,imageUrl:null},
          {id:"demo-trophy",name:"Golden Trophy",emoji:"🏆",stars:100,limited:true,remainingCount:25,premiumOnly:true,imageUrl:null},
          {id:"demo-crystal",name:"Crystal Gift",emoji:"💎",stars:250,limited:false,premiumOnly:true,imageUrl:null}
        ];
        return json(res, 200, { gifts, source: "demo", fetchedAt: new Date().toISOString() });
      }
      try {
        const result = await telegram("getAvailableGifts");
        return json(res, 200, { gifts: (result.gifts || []).map(cleanGift), source: "telegram-bot-api", fetchedAt: new Date().toISOString() });
      } catch (error) {
        return json(res, 502, { error: "TELEGRAM_CATALOG_UNAVAILABLE", message: error.message });
      }
    }
    if (req.method === "GET" && path === "/api/users") {
      const q = (url.searchParams.get("q") || "").trim().replace(/^@/, "");
      if (q.length < 2) return json(res, 200, { users: [] });
      if (!BOT_TOKEN && /^\\d{1,20}$/.test(q)) return json(res, 200, { users: [{ id: q, username: null, firstName: "Demo recipient", lastSeenAt: null }] });
      const rows = db.prepare(`
        SELECT telegram_id, username, first_name, last_seen_at FROM known_users
        WHERE telegram_id = ? OR lower(username) LIKE lower(?)
        ORDER BY last_seen_at DESC LIMIT 25
      `).all(q, q + "%");
      return json(res, 200, { users: rows.map(row => ({ id: row.telegram_id, username: row.username, firstName: row.first_name, lastSeenAt: row.last_seen_at })) });
    }
    if (req.method === "GET" && path === "/api/history") {
      const q = (url.searchParams.get("q") || "").trim().replace(/^@/, "");
      const rows = q
        ? db.prepare(`SELECT * FROM gift_operations WHERE recipient_id=? OR lower(coalesce(recipient_username,'')) LIKE lower(?) OR lower(gift_name) LIKE lower(?) ORDER BY id DESC LIMIT 200`).all(q, q + "%", "%" + q + "%")
        : db.prepare("SELECT * FROM gift_operations ORDER BY id DESC LIMIT 200").all();
      return json(res, 200, { operations: rows });
    }
    const imageMatch = path.match(/^\/api\/gift-image\/(.+)$/);
    if (req.method === "GET" && imageMatch) {
      try {
        const fileId = decodeURIComponent(imageMatch[1]);
        if (!fileId || fileId.length > 512) return json(res, 400, { error: "INVALID_FILE_ID" });
        const file = await telegram("getFile", { file_id: fileId });
        const response = await fetch(`https://api.telegram.org/file/bot${BOT_TOKEN}/${file.file_path}`, { signal: AbortSignal.timeout(20000) });
        if (!response.ok) return json(res, 502, { error: "GIFT_IMAGE_UNAVAILABLE" });
        const bytes = Buffer.from(await response.arrayBuffer());
        res.writeHead(200, { "Content-Type": response.headers.get("content-type") || "image/webp", "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" });
        return res.end(bytes);
      } catch { return json(res, 502, { error: "GIFT_IMAGE_UNAVAILABLE" }); }
    }
    if (req.method === "POST" && path === "/api/give") {
      let data;
      try { data = await readJson(req); } catch { return json(res, 400, { error: "INVALID_BODY" }); }
      const recipientId = String(data.recipientId || "");
      const giftId = String(data.giftId || "");
      const requestId = String(data.requestId || "");
      const quantity = Number(data.quantity);
      if (!/^\d{1,20}$/.test(recipientId) || !/^[-_\w]{1,128}$/.test(giftId) || !/^[a-f0-9-]{20,64}$/i.test(requestId) || !Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
        return json(res, 400, { error: "INVALID_GIFT_REQUEST" });
      }
      const recipient = selectUser.get(recipientId);
      if (!recipient && !BOT_TOKEN) {
        const giftName = ({ "demo-star":"Star Gift", "demo-heart":"Heart Gift", "demo-rose":"Rose Gift", "demo-trophy":"Golden Trophy", "demo-crystal":"Crystal Gift" })[giftId];
        if (!giftName) return json(res, 409, { error: "DEMO_GIFT_NOT_AVAILABLE" });
        const now = new Date().toISOString();
        for (let index = 0; index < quantity; index++) {
          try { insertOperation.run(requestId, index, recipientId, null, giftId, giftName + " (DEMO)", admin.id, admin.username || admin.first_name || admin.id, "pending", now); }
          catch { return json(res, 409, { error: "DUPLICATE_REQUEST" }); }
          updateOperation.run("sent", null, "DEMO_ONLY_NOT_SENT_TO_TELEGRAM", now, requestId, index);
        }
        return json(res, 200, { ok: true, demo: true, sent: quantity, requested: quantity, message: "Recorded in demo mode only. Nothing was sent to Telegram." });
      }
      if (!recipient) return json(res, 404, { error: "USER_NOT_IN_BOT_DIRECTORY", message: "The user must open the NOVAGRAM gifts bot first." });
      const catalog = await telegram("getAvailableGifts").catch(() => null);
      const gift = catalog?.gifts?.find(item => String(item.id) === giftId);
      if (!gift) return json(res, 409, { error: "GIFT_NOT_AVAILABLE" });
      if (Object.hasOwn(gift, "remaining_count") && Number(gift.remaining_count) <= 0) return json(res, 409, { error: "GIFT_SOLD_OUT" });
      if (quantity > 1 && Object.hasOwn(gift, "remaining_count") && Number(gift.remaining_count) < quantity) return json(res, 409, { error: "INSUFFICIENT_GIFT_STOCK" });
      try {
        insertOperation.run(requestId, 0, recipientId, recipient.username, giftId, gift.sticker?.emoji ? `Gift ${gift.sticker.emoji}` : "Telegram Gift", admin.id, admin.username || admin.first_name || admin.id, "pending", new Date().toISOString());
      } catch {
        return json(res, 409, { error: "DUPLICATE_REQUEST" });
      }
      let sent = 0;
      const failures = [];
      for (let index = 0; index < quantity; index++) {
        if (index > 0) {
          try {
            insertOperation.run(requestId, index, recipientId, recipient.username, giftId, gift.sticker?.emoji ? `Gift ${gift.sticker.emoji}` : "Telegram Gift", admin.id, admin.username || admin.first_name || admin.id, "pending", new Date().toISOString());
          } catch { failures.push({ index, error: "DUPLICATE_REQUEST" }); break; }
        }
        try {
          const result = await telegram("sendGift", { user_id: Number(recipientId), gift_id: giftId });
          updateOperation.run("sent", result?.message_id == null ? null : String(result.message_id), null, new Date().toISOString(), requestId, index);
          sent++;
        } catch (error) {
          updateOperation.run("failed", null, String(error.telegramCode || error.message).slice(0, 200), new Date().toISOString(), requestId, index);
          failures.push({ index, error: error.message });
          break;
        }
      }
      return json(res, sent === quantity ? 200 : sent > 0 ? 207 : 502, { ok: sent === quantity, sent, requested: quantity, failures });
    }
    return json(res, 404, { error: "NOT_FOUND" });
  }

  if (req.method === "GET") {
    const requested = path === "/" ? "index.html" : normalize(decodeURIComponent(path).replace(/^\/+/, ""));
    const filePath = resolve(PUBLIC_DIR, requested);
    if (!filePath.startsWith(PUBLIC_DIR + "/") && filePath !== join(PUBLIC_DIR, "index.html")) return json(res, 403, { error: "FORBIDDEN" });
    try {
      const info = await stat(filePath);
      if (!info.isFile()) return json(res, 404, { error: "NOT_FOUND" });
      const body = await readFile(filePath);
      res.writeHead(200, { "Content-Type": MIME[extname(filePath)] || "application/octet-stream", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "Content-Security-Policy": "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self' https://telegram.org; frame-src https://oauth.telegram.org; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'" });
      return res.end(body);
    } catch { return json(res, 404, { error: "NOT_FOUND" }); }
  }
  return json(res, 405, { error: "METHOD_NOT_ALLOWED" });
}

const server = http.createServer((req, res) => {
  handle(req, res).catch(error => {
    console.error("Request failed:", error?.message || error);
    if (!res.headersSent) json(res, 500, { error: "INTERNAL_ERROR" });
    else res.destroy();
  });
});
server.listen(PORT, HOST, () => console.log(`NOVAGRAM Gifts Server listening on http://${HOST}:${PORT}`));
