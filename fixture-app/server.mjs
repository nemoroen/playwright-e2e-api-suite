import http from "node:http";
import crypto from "node:crypto";

const PORT = Number(process.env.PORT || 4173);
const VALID_TOKEN = "tok_qa_live_2026";
const PLAN_PRICES = { starter: 19, pro: 49, team: 129 };

const ordersById = new Map();
const ordersByIdempotencyKey = new Map();

function sendJson(res, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    ...extraHeaders,
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 64_000) reject(new Error("Payload too large"));
    });
    req.on("end", () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function isAuthorized(req) {
  return req.headers["authorization"] === `Bearer ${VALID_TOKEN}`;
}

const INDEX_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>QA Checkout Fixture</title>
  <style>
    :root { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; background: #f8fafc; }
    body { margin: 0; padding: 24px; }
    main { max-width: 560px; margin: 0 auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px; }
    h1 { margin-top: 0; font-size: 1.5rem; }
    .field { margin-bottom: 16px; display: flex; flex-direction: column; gap: 6px; }
    label { font-weight: 600; font-size: 0.9rem; }
    input, select { padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 1rem; }
    input[aria-invalid="true"] { border-color: #dc2626; }
    button { padding: 10px 16px; border: 0; border-radius: 8px; background: #2563eb; color: #fff; font-weight: 600; cursor: pointer; }
    button:disabled { opacity: 0.6; cursor: not-allowed; }
    .secondary { background: #475569; }
    .alert { padding: 12px; border-radius: 8px; margin: 12px 0; font-size: 0.95rem; }
    .alert-error { background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; }
    .alert-success { background: #f0fdf4; color: #166534; border: 1px solid #bbf7d0; }
    .hidden { display: none; }
    .row { display: flex; gap: 10px; align-items: center; }
  </style>
</head>
<body>
  <main>
    <h1>Subscription Checkout</h1>

    <section id="auth-section" aria-labelledby="auth-heading">
      <h2 id="auth-heading">1. Sign in</h2>
      <form id="login-form" novalidate>
        <div class="field">
          <label for="login-email">Work email</label>
          <input id="login-email" name="email" type="email" autocomplete="username" required />
        </div>
        <div class="field">
          <label for="login-password">Password</label>
          <input id="login-password" name="password" type="password" autocomplete="current-password" required />
        </div>
        <button id="login-submit" type="submit">Sign in</button>
      </form>
      <div id="auth-error" role="alert" class="alert alert-error hidden"></div>
    </section>

    <section id="checkout-section" class="hidden" aria-labelledby="checkout-heading">
      <h2 id="checkout-heading">2. Order details</h2>
      <p id="session-banner" aria-live="polite"></p>
      <form id="checkout-form" novalidate>
        <div class="field">
          <label for="customer-name">Full name</label>
          <input id="customer-name" name="customerName" type="text" required />
        </div>
        <div class="field">
          <label for="customer-email">Receipt email</label>
          <input id="customer-email" name="email" type="email" required />
        </div>
        <div class="field">
          <label for="plan-select">Plan</label>
          <select id="plan-select" name="plan">
            <option value="starter">Starter (€19/seat)</option>
            <option value="pro" selected>Pro (€49/seat)</option>
            <option value="team">Team (€129/seat)</option>
          </select>
        </div>
        <div class="field">
          <label for="seat-qty">Seats</label>
          <input id="seat-qty" name="quantity" type="number" min="1" max="10" value="2" required />
        </div>
        <div class="row">
          <button id="order-submit" type="submit">Place order</button>
          <button id="retry-submit" type="button" class="secondary hidden">Retry submission</button>
        </div>
      </form>
      <div id="checkout-error" role="alert" class="alert alert-error hidden"></div>
      <div id="checkout-success" role="status" aria-live="polite" class="alert alert-success hidden"></div>
    </section>
  </main>

  <script>
    let authToken = null;
    let currentIdempotencyKey = "idem_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8);
    let inFlight = false;

    const loginForm = document.getElementById("login-form");
    const authError = document.getElementById("auth-error");
    const authSection = document.getElementById("auth-section");
    const checkoutSection = document.getElementById("checkout-section");
    const sessionBanner = document.getElementById("session-banner");

    const checkoutForm = document.getElementById("checkout-form");
    const orderSubmit = document.getElementById("order-submit");
    const retrySubmit = document.getElementById("retry-submit");
    const checkoutError = document.getElementById("checkout-error");
    const checkoutSuccess = document.getElementById("checkout-success");

    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      authError.classList.add("hidden");
      const email = document.getElementById("login-email").value.trim();
      const password = document.getElementById("login-password").value;
      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        const data = await res.json();
        if (!res.ok) {
          authError.textContent = data.error || "Sign-in failed";
          authError.classList.remove("hidden");
          return;
        }
        authToken = data.token;
        authSection.classList.add("hidden");
        checkoutSection.classList.remove("hidden");
        sessionBanner.textContent = "Signed in as " + data.user.email;
        document.getElementById("customer-email").value = data.user.email;
      } catch {
        authError.textContent = "Network error during sign-in";
        authError.classList.remove("hidden");
      }
    });

    async function submitOrder() {
      if (inFlight) return;
      checkoutError.classList.add("hidden");
      checkoutSuccess.classList.add("hidden");
      retrySubmit.classList.add("hidden");

      const nameEl = document.getElementById("customer-name");
      const emailEl = document.getElementById("customer-email");
      const qtyEl = document.getElementById("seat-qty");
      const planEl = document.getElementById("plan-select");

      [nameEl, emailEl, qtyEl].forEach((el) => el.setAttribute("aria-invalid", "false"));

      const customerName = nameEl.value.trim();
      const email = emailEl.value.trim();
      const quantity = Number(qtyEl.value);
      const plan = planEl.value;

      if (!customerName) {
        nameEl.setAttribute("aria-invalid", "true");
        checkoutError.textContent = "Full name is required.";
        checkoutError.classList.remove("hidden");
        return;
      }
      if (!email.includes("@")) {
        emailEl.setAttribute("aria-invalid", "true");
        checkoutError.textContent = "Enter a valid receipt email.";
        checkoutError.classList.remove("hidden");
        return;
      }
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
        qtyEl.setAttribute("aria-invalid", "true");
        checkoutError.textContent = "Seats must be between 1 and 10.";
        checkoutError.classList.remove("hidden");
        return;
      }

      inFlight = true;
      orderSubmit.disabled = true;
      try {
        const res = await fetch("/api/orders", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": "Bearer " + authToken,
            "Idempotency-Key": currentIdempotencyKey,
          },
          body: JSON.stringify({ customerName, email, plan, quantity }),
        });
        if (res.status >= 500) {
          throw new Error("Upstream payment service unavailable (HTTP " + res.status + ")");
        }
        const data = await res.json();
        if (!res.ok) {
          checkoutError.textContent = data.error || "Order rejected";
          checkoutError.classList.remove("hidden");
          return;
        }
        checkoutSuccess.textContent =
          "Order " + data.orderId + " confirmed — €" + data.totalEur + " (" + data.plan + " x" + data.quantity + ")";
        checkoutSuccess.dataset.orderId = data.orderId;
        checkoutSuccess.classList.remove("hidden");
      } catch (err) {
        checkoutError.textContent = err.message || "Temporary network error. Please retry.";
        checkoutError.classList.remove("hidden");
        retrySubmit.classList.remove("hidden");
      } finally {
        inFlight = false;
        orderSubmit.disabled = false;
      }
    }

    checkoutForm.addEventListener("submit", (e) => {
      e.preventDefault();
      submitOrder();
    });
    retrySubmit.addEventListener("click", () => {
      submitOrder();
    });
  </script>
</body>
</html>`;

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
  const path = url.pathname;
  const method = req.method || "GET";

  if (path === "/health" && method === "GET") {
    return sendJson(res, 200, {
      status: "ok",
      uptimeSeconds: Math.round(process.uptime()),
      version: "1.0.0",
    });
  }

  if (path === "/" && method === "GET") {
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
    });
    return res.end(INDEX_HTML);
  }

  if (path === "/api/auth/login") {
    if (method !== "POST") {
      return sendJson(res, 405, { error: "Method Not Allowed" }, { Allow: "POST" });
    }
    try {
      const body = await readJsonBody(req);
      if (!body.email || !body.password) {
        return sendJson(res, 400, { error: "Email and password are required" });
      }
      if (body.email === "qa@example.com" && body.password === "SecurePass!2026") {
        return sendJson(res, 200, {
          token: VALID_TOKEN,
          user: { email: body.email, role: "qa-engineer" },
        });
      }
      return sendJson(res, 401, { error: "Invalid credentials" });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (path === "/api/orders") {
    if (method !== "POST") {
      return sendJson(res, 405, { error: "Method Not Allowed" }, { Allow: "POST" });
    }
    if (!isAuthorized(req)) {
      return sendJson(res, 401, { error: "Unauthorized" });
    }
    const idempotencyKey = String(req.headers["idempotency-key"] || "").trim();
    if (!idempotencyKey) {
      return sendJson(res, 400, { error: "Idempotency-Key header is required" });
    }
    if (ordersByIdempotencyKey.has(idempotencyKey)) {
      const existing = ordersByIdempotencyKey.get(idempotencyKey);
      return sendJson(res, 200, { ...existing, idempotentReplay: true });
    }
    try {
      const body = await readJsonBody(req);
      const fields = {};
      if (!body.customerName || typeof body.customerName !== "string" || !body.customerName.trim()) {
        fields.customerName = "Required";
      }
      if (!body.email || typeof body.email !== "string" || !body.email.includes("@")) {
        fields.email = "Invalid email";
      }
      if (!PLAN_PRICES[body.plan]) {
        fields.plan = "Unsupported plan";
      }
      const qty = Number(body.quantity);
      if (!Number.isInteger(qty) || qty < 1 || qty > 10) {
        fields.quantity = "Must be an integer between 1 and 10";
      }
      if (Object.keys(fields).length > 0) {
        return sendJson(res, 422, { error: "Validation failed", fields });
      }
      const order = {
        orderId: "ord_" + crypto.randomBytes(4).toString("hex"),
        status: "confirmed",
        customerName: body.customerName.trim(),
        email: body.email.trim(),
        plan: body.plan,
        quantity: qty,
        totalEur: PLAN_PRICES[body.plan] * qty,
        idempotentReplay: false,
        createdAt: new Date().toISOString(),
      };
      ordersById.set(order.orderId, order);
      ordersByIdempotencyKey.set(idempotencyKey, order);
      return sendJson(res, 201, order);
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (path.startsWith("/api/orders/") && method === "GET") {
    if (!isAuthorized(req)) {
      return sendJson(res, 401, { error: "Unauthorized" });
    }
    const id = path.slice("/api/orders/".length);
    const order = ordersById.get(id);
    if (!order) {
      return sendJson(res, 404, { error: "Order not found" });
    }
    return sendJson(res, 200, order);
  }

  return sendJson(res, 404, { error: "Not Found", path });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`QA Fixture App listening on http://127.0.0.1:${PORT}`);
});
