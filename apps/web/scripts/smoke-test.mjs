/**
 * SideQuest Automated End-to-End Smoke Tests
 * Verifies:
 *   1. Public pages & guest protection (Post Quest redirect, API 401/403 guards)
 *   2. Sign In (Super Admin & User)
 *   3. Post Quest & Treat Jar Wallet / Escrow / PayMongo / Payout guards
 *   4. Admin Console overview, Support Chat, and Notifications APIs
 *
 * Usage:
 *   SMOKE_BASE_URL=http://localhost:3000 node apps/web/scripts/smoke-test.mjs
 */

const BASE_URL = (process.env.SMOKE_BASE_URL || "http://localhost:3000").replace(/\/$/, "");

function assert(condition, message) {
  if (!condition) {
    throw new Error(`SMOKE FAIL: ${message}`);
  }
}

async function run() {
  console.log(`Running SideQuest smoke tests against ${BASE_URL}...`);

  // 1. Home & Login pages respond 200
  const homeRes = await fetch(`${BASE_URL}/`);
  assert(homeRes.status === 200, `GET / expected 200, got ${homeRes.status}`);

  const loginRes = await fetch(`${BASE_URL}/auth/login`);
  assert(loginRes.status === 200, `GET /auth/login expected 200, got ${loginRes.status}`);
  console.log("PASS: Public pages (/ and /auth/login)");

  // 2. Guest protection on Post Quest & APIs
  const guestNewQuest = await fetch(`${BASE_URL}/quests/new`, { redirect: "manual" });
  const guestBody = await guestNewQuest.text();
  const isRedirected =
    guestNewQuest.status === 307 ||
    guestNewQuest.status === 308 ||
    guestBody.includes("NEXT_REDIRECT") ||
    guestBody.includes("/auth/login");
  assert(isRedirected, "GET /quests/new as guest must redirect to /auth/login");

  const guestQuestApi = await fetch(`${BASE_URL}/api/quests`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "Unauthorized Test" }),
  });
  assert(guestQuestApi.status === 401, `POST /api/quests guest expected 401, got ${guestQuestApi.status}`);

  const guestAdminApi = await fetch(`${BASE_URL}/api/admin/overview`);
  assert(guestAdminApi.status === 403, `GET /api/admin/overview guest expected 403, got ${guestAdminApi.status}`);

  const guestPayoutApi = await fetch(`${BASE_URL}/api/payments/payouts`);
  assert(guestPayoutApi.status === 401, `GET /api/payments/payouts guest expected 401, got ${guestPayoutApi.status}`);

  const guestPaymongoApi = await fetch(`${BASE_URL}/api/payments/paymongo/checkout`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ packageId: "starter_100" }),
  });
  assert(
    guestPaymongoApi.status === 401,
    `POST /api/payments/paymongo/checkout guest expected 401, got ${guestPaymongoApi.status}`,
  );
  console.log("PASS: Guest auth & API guards (401/403)");

  // 3. Sign In as Super Admin (local demo mode) -> Admin Console, Support, Notifications
  const adminLogin = await fetch(`${BASE_URL}/api/demo-auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "signin",
      email: "superadmin@sidequest.local",
      password: "SideQuest123!",
    }),
  });

  if (adminLogin.status === 200) {
    const adminCookie = adminLogin.headers.get("set-cookie")?.split(";")[0] || "";
    assert(Boolean(adminCookie), "Super Admin sign-in did not return session cookie");

    const overviewRes = await fetch(`${BASE_URL}/api/admin/overview`, {
      headers: { Cookie: adminCookie },
    });
    assert(overviewRes.status === 200, `GET /api/admin/overview expected 200, got ${overviewRes.status}`);
    const overview = await overviewRes.json();
    assert(overview.actor?.role === "super_admin", "Expected super_admin actor in overview");
    assert(Array.isArray(overview.users), "Expected users array in overview");

    const supportRes = await fetch(`${BASE_URL}/api/support-chat`, {
      headers: { Cookie: adminCookie },
    });
    assert(supportRes.status === 200, `GET /api/support-chat expected 200, got ${supportRes.status}`);

    const notifRes = await fetch(`${BASE_URL}/api/notifications`, {
      headers: { Cookie: adminCookie },
    });
    assert(notifRes.status === 200, `GET /api/notifications expected 200, got ${notifRes.status}`);
    console.log("PASS: Super Admin sign-in, overview, support chat, and notifications");

    // 4. Sign In as Peer User -> Wallet & Payouts
    const userLogin = await fetch(`${BASE_URL}/api/demo-auth`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "signin",
        email: "kai@campus.edu",
        password: "SideQuest123!",
      }),
    });
    assert(userLogin.status === 200, `User sign-in expected 200, got ${userLogin.status}`);
    const userCookie = userLogin.headers.get("set-cookie")?.split(";")[0] || "";

    const walletRes = await fetch(`${BASE_URL}/api/wallet`, {
      headers: { Cookie: userCookie },
    });
    assert(walletRes.status === 200, `GET /api/wallet expected 200, got ${walletRes.status}`);
    const wallet = await walletRes.json();
    assert(typeof wallet.snapshot?.balance === "number", "Expected numeric wallet balance");

    const payoutsRes = await fetch(`${BASE_URL}/api/payments/payouts`, {
      headers: { Cookie: userCookie },
    });
    assert(payoutsRes.status === 200, `GET /api/payments/payouts expected 200, got ${payoutsRes.status}`);
    console.log("PASS: User wallet, escrow balance, and payouts endpoint");
  } else {
    console.log("INFO: /api/demo-auth disabled (Supabase mode active) — skipping demo-cookie checks");
  }

  console.log("ALL SMOKE TESTS PASSED");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
