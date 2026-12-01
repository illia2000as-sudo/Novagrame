const $ = (id) => document.getElementById(id);
const state = { admin: null, users: [], selectedUser: null, gifts: [], selectedGift: null, quantity: 1, busy: false };
let searchTimer = null;
function toast(message) {
  const el = $("toast"); el.textContent = message; el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 3200);
}
async function api(path, options = {}) {
  const response = await fetch(path, { credentials: "same-origin", ...options, headers: { ...(options.body ? { "Content-Type": "application/json" } : {}), ...(options.headers || {}) } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || data.error || `Request failed (${response.status})`);
  return data;
}
function showApp() { $("login-screen").classList.add("hidden"); $("app").classList.remove("hidden"); }
function showLogin(message = "") { $("app").classList.add("hidden"); $("login-screen").classList.remove("hidden"); $("login-error").textContent = message; }
window.onTelegramAuth = async (user) => {
  try {
    const result = await api("/api/auth/telegram", { method: "POST", body: JSON.stringify(user) });
    state.admin = result.admin; showApp(); $("admin-name").textContent = result.admin.username ? "@" + result.admin.username : result.admin.first_name;
    await loadCatalog();
  } catch (error) { showLogin(error.message); }
};
async function init() {
  try {
    const me = await api("/api/me");
    state.admin = me.admin; showApp();
    $("admin-name").textContent = me.admin.username ? "@" + me.admin.username : me.admin.first_name;
    await loadCatalog();
  } catch {
    try {
      const config = await api("/api/config");
      const container = $("telegram-login");
      const script = document.createElement("script");
      script.async = true; script.src = "https://telegram.org/js/telegram-widget.js?22";
      script.dataset.telegramLogin = config.botUsername;
      script.dataset.size = "large"; script.dataset.radius = "8";
      script.dataset.requestAccess = "write"; script.dataset.onauth = "onTelegramAuth(user)";
      container.appendChild(script);
    } catch (error) { showLogin("Cannot load login configuration: " + error.message); }
  }
}
function renderUsers(users) {
  const box = $("user-results"); box.replaceChildren();
  if (!users.length) { box.innerHTML = '<div class="empty-state">No matching users found. They must start the gifts bot first.</div>'; return; }
  for (const user of users) {
    const button = document.createElement("button"); button.className = "user-row";
    const avatar = document.createElement("span"); avatar.className = "avatar"; avatar.textContent = (user.firstName || user.username || "?").slice(0,1).toUpperCase();
    const meta = document.createElement("span"); meta.className = "user-meta";
    const name = document.createElement("strong"); name.textContent = user.firstName || "Telegram user";
    const id = document.createElement("small"); id.textContent = (user.username ? "@" + user.username + " · " : "") + "ID " + user.id;
    meta.append(name,id); button.append(avatar,meta); button.addEventListener("click", () => selectUser(user)); box.append(button);
  }
}
function selectUser(user) {
  state.selectedUser = user; $("selected-user").classList.remove("hidden");
  $("selected-user").textContent = (user.firstName || "Telegram user") + (user.username ? " · @" + user.username : "") + " · ID " + user.id;
  $("confirm-recipient").textContent = user.username ? "@" + user.username : user.firstName + " (" + user.id + ")";
  renderUsers([]); updateConfirmation();
}
function renderGifts() {
  const grid = $("gift-grid"); grid.replaceChildren();
  const query = $("gift-search").value.trim().toLowerCase();
  const filter = $("gift-filter").value;
  const gifts = state.gifts.filter(g => {
    const limited = g.limited;
    return (!query || (g.name + " " + g.emoji + " " + g.id).toLowerCase().includes(query)) &&
      (filter === "all" || filter === "limited" && limited || filter === "unlimited" && !limited || filter === "premium" && g.premiumOnly);
  });
  if (!gifts.length) { grid.innerHTML = '<div class="empty-state">No gifts match this filter.</div>'; return; }
  for (const gift of gifts) {
    const card = document.createElement("button"); card.className = "gift-card" + (state.selectedGift?.id === gift.id ? " selected" : "");
    const image = document.createElement("div"); image.className = "gift-image";
    if (gift.imageUrl) { const img = document.createElement("img"); img.src = gift.imageUrl; img.alt = gift.name; img.loading = "lazy"; img.onerror = () => { img.remove(); image.textContent = gift.emoji; }; image.append(img); }
    else image.textContent = gift.emoji;
    const title = document.createElement("strong"); title.textContent = gift.name;
    const cost = document.createElement("small"); cost.textContent = gift.stars + " ⭐";
    const tags = document.createElement("div"); tags.className = "gift-tags";
    tags.textContent = gift.limited ? "LIMITED · " + (gift.remainingCount ?? "?") + " LEFT" : "AVAILABLE";
    if (gift.premiumOnly) tags.textContent += " · PREMIUM";
    card.append(image,title,cost,tags); card.addEventListener("click", () => { state.selectedGift = gift; renderGifts(); updateConfirmation(); }); grid.append(card);
  }
}
async function loadCatalog() {
  $("catalog-status").textContent = "Loading official Telegram catalogue…";
  try {
    const data = await api("/api/catalog"); state.gifts = data.gifts;
    $("catalog-status").textContent = `${state.gifts.length} gifts loaded from Telegram · ${new Date(data.fetchedAt).toLocaleTimeString()}`;
    renderGifts(); updateConfirmation();
  } catch (error) { $("catalog-status").textContent = "Catalogue unavailable: " + error.message; toast(error.message); }
}
function updateConfirmation() {
  $("confirm-gift").textContent = state.selectedGift ? state.selectedGift.name : "Not selected";
  $("quantity").textContent = state.quantity;
  $("confirm-cost").textContent = state.selectedGift ? (state.selectedGift.stars * state.quantity) + " ⭐" : "—";
  const ready = !!state.selectedUser && !!state.selectedGift && !state.busy;
  $("give-button").disabled = !ready;
  $("give-status").textContent = ready ? "Ready. The next step requires explicit confirmation." : "Select a recipient and a gift to continue.";
}
async function giveGift() {
  if (state.busy || !state.selectedUser || !state.selectedGift) return;
  const user = state.selectedUser, gift = state.selectedGift, quantity = state.quantity;
  const cost = gift.stars * quantity;
  const recipient = user.username ? "@" + user.username : "ID " + user.id;
  if (!confirm(`Send ${quantity} × ${gift.name} to ${recipient}?\n\nEstimated bot balance cost: ${cost} Stars.\n\nTelegram will perform the real operation.`)) return;
  state.busy = true; $("give-button").disabled = true; $("give-button").textContent = "SENDING…";
  try {
    const result = await api("/api/give", { method: "POST", body: JSON.stringify({ recipientId: user.id, giftId: gift.id, quantity, requestId: crypto.randomUUID() }) });
    toast(`Telegram confirmed ${result.sent} of ${result.requested} gift(s).`);
    $("give-status").textContent = result.sent === result.requested ? "Telegram confirmed delivery." : `Partial delivery: ${result.sent}/${result.requested}.`;
    await loadHistory();
  } catch (error) { toast("Gift was not confirmed: " + error.message); $("give-status").textContent = error.message; }
  finally { state.busy = false; $("give-button").innerHTML = 'GIVE GIFT <span>→</span>'; updateConfirmation(); }
}
async function loadHistory() {
  const q = $("history-search").value.trim();
  try {
    const data = await api("/api/history" + (q ? "?q=" + encodeURIComponent(q) : ""));
    const body = $("history-body"); body.replaceChildren();
    if (!data.operations.length) { body.innerHTML = '<tr><td colspan="6" class="empty-cell">No operations recorded.</td></tr>'; return; }
    for (const op of data.operations) {
      const tr = document.createElement("tr");
      const values = [new Date(op.created_at).toLocaleString(), (op.recipient_username ? "@" + op.recipient_username + " · " : "") + op.recipient_id, op.gift_name, op.admin_name, op.status, op.telegram_message_id || "—"];
      values.forEach((value, i) => { const td = document.createElement("td"); td.textContent = value; if (i === 4) { const badge = document.createElement("span"); badge.className = "status-badge status-" + op.status; badge.textContent = op.status; td.replaceChildren(badge); } tr.append(td); });
      body.append(tr);
    }
  } catch (error) { toast(error.message); }
}
document.querySelectorAll(".nav").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll(".nav").forEach(x => x.classList.toggle("active", x === button));
  const history = button.dataset.page === "history";
  $("give-page").classList.toggle("hidden", history); $("history-page").classList.toggle("hidden", !history);
  $("page-title").textContent = history ? "Gift history" : "Give gifts";
  if (history) loadHistory();
}));
$("user-search").addEventListener("input", () => {
  clearTimeout(searchTimer); state.selectedUser = null; $("selected-user").classList.add("hidden"); updateConfirmation();
  const q = $("user-search").value.trim(); if (q.length < 2) { renderUsers([]); return; }
  searchTimer = setTimeout(async () => { try { const data = await api("/api/users?q=" + encodeURIComponent(q)); renderUsers(data.users); } catch (error) { toast(error.message); } }, 250);
});
$("clear-user").addEventListener("click", () => { $("user-search").value = ""; state.selectedUser = null; $("selected-user").classList.add("hidden"); renderUsers([]); updateConfirmation(); });
$("gift-search").addEventListener("input", renderGifts); $("gift-filter").addEventListener("change", renderGifts);
$("reload-catalog").addEventListener("click", loadCatalog); $("refresh").addEventListener("click", loadCatalog);
$("qty-minus").addEventListener("click", () => { state.quantity = Math.max(1, state.quantity - 1); updateConfirmation(); });
$("qty-plus").addEventListener("click", () => { state.quantity = Math.min(10, state.quantity + 1); updateConfirmation(); });
$("give-button").addEventListener("click", giveGift);
$("history-refresh").addEventListener("click", loadHistory);
$("history-search").addEventListener("input", () => { clearTimeout(searchTimer); searchTimer = setTimeout(loadHistory, 250); });
$("logout").addEventListener("click", async () => { await api("/api/auth/logout", { method: "POST" }).catch(() => {}); state.admin = null; showLogin(); });
init();
