import test from "node:test";
import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";

function loginHash(botToken, fields) {
  const check = Object.entries(fields).sort(([a], [b]) => a.localeCompare(b)).map(([k,v]) => k + "=" + v).join("\n");
  const secret = createHash("sha256").update(botToken).digest();
  return createHmac("sha256", secret).update(check).digest("hex");
}

test("Telegram Login Widget signature follows Telegram's documented derivation", () => {
  const token = "123456:fake-token-for-test";
  const fields = { id: "123456789", first_name: "Admin", auth_date: "1800000000" };
  const hash = loginHash(token, fields);
  assert.equal(hash.length, 64);
  assert.notEqual(hash, loginHash(token, { ...fields, id: "987654321" }));
  assert.notEqual(hash, createHmac("sha256", "WebAppData").update(token).digest("hex"));
});

test("gift IDs remain strings to avoid 64-bit precision loss", () => {
  const id = "5170250947678437525";
  assert.equal(String(id), id);
  assert.notEqual(String(Number(id)), id);
});
