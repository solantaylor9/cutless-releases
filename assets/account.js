// Account page: sign in with an emailed code, buy Pro through Paddle, manage billing and computers.
// Talks to the license server (server/license-worker.js). Same calls as before the redesign.
(() => {
  // ---- fill these in (see server/README.md) ----
  const LICENSE_API = "https://cutless-license.cutless.workers.dev";              // the license server (move to e.g. https://api.cutlesseditor.com later)
  const PADDLE_CLIENT_TOKEN = "test_0dcfbc423ca19c1289780a8773c";    // Paddle > Developer tools > Authentication > client-side token
  const PADDLE_ENV = "sandbox";        // "sandbox" while testing, "production" when live
  const TURNSTILE_SITE_KEY = "0x4AAAAAAHFC77FS4iiVVCfu";   // Cloudflare > Turnstile > your widget > site key (public; blank = no bot check)
  // ----------------------------------------------

  const $ = (id) => document.getElementById(id);
  const store = { get: () => { try { return sessionStorage.getItem("cutless_session") || ""; } catch { return ""; } },
    set: (v) => { try { v ? sessionStorage.setItem("cutless_session", v) : sessionStorage.removeItem("cutless_session"); } catch {} } };
  const params = new URLSearchParams(location.search);
  // Until LICENSE_API is filled in, the page runs as a preview: any email works, the code is 123456,
  // and a small panel lets you switch the sample account between states. It goes away once the server is set.
  // Also a preview anywhere the license server doesn't allow (like the claude.ai preview link); real sign-in runs on the live site only.
  const REAL_HOST = /(^|\.)solantaylor9\.github\.io$|(^|\.)cutlesseditor\.com$/.test(location.hostname);
  const PREVIEW = !LICENSE_API || !REAL_HOST || params.has("demo");
  // Before launch (SITE.launched false), the live site shows "Accounts open at launch" instead of sign-in.
  // /account/?early opens the real sign-in anyway, to test it before launch. It isn't linked anywhere.
  if (!SITE.launched && REAL_HOST && !params.has("demo") && !params.has("early")) {
    $("signinCard").hidden = true; $("soonCard").hidden = false;
    $("lead").textContent = "Your Cutless account lives here. It opens on launch day.";
    return;
  }
  const DEMO = PREVIEW;
  let session = params.has("demo") ? "demo" : store.get();
  if (PREVIEW && session && session !== "demo") session = "";
  let plan = params.get("plan") === "year" ? "year" : "month";
  const plan0 = params.get("plan");
  let linkCode = (params.get("link") || "").toUpperCase();
  let linkElsewhere = false;
  const removeToken = params.get("remove") || "";
  let human = null;
  if (PREVIEW) $("demoTag").hidden = false;

  // Real sign-in only: the key works on cutlesseditor.com and nowhere else, so previews skip the check
  const HUMAN_CHECK = !!TURNSTILE_SITE_KEY && !PREVIEW;
  let mustTick = false;
  if (HUMAN_CHECK) {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.onload = () => { human = turnstile.render("#human", { sitekey: TURNSTILE_SITE_KEY, appearance: "interaction-only",
      "before-interactive-callback": () => { mustTick = true; }, "after-interactive-callback": () => { mustTick = false; } }); };
    document.head.append(s);
  }
  if (linkCode) $("lead").textContent = "Sign in with the email you bought Pro with to connect your computer.";

  // ---- sample account so the signed-in page can be seen before the server is set up
  const day = 86400, nowS = Math.floor(Date.now() / 1000);
  const SAMPLE = { email: "you@email.com", pro: true, plan: "year", until: nowS + 241 * day, state: "active", banned: false, renews: true, max_devices: 2, can_manage: true,
    devices: [{ id: "a", name: "GAMING-PC", last_seen: nowS - 3600 }, { id: "b", name: "Laptop", last_seen: nowS - 6 * day }] };
  const STATES = {
    free: { pro: false, plan: "", until: 0, state: "", banned: false, renews: false, can_manage: false },
    month: { pro: true, plan: "month", until: nowS + 23 * day, state: "active", banned: false, renews: true, can_manage: true },
    year: { pro: true, plan: "year", until: nowS + 241 * day, state: "active", banned: false, renews: true, can_manage: true },
    cancelled: { pro: true, plan: "month", until: nowS + 9 * day, state: "canceled", banned: false, renews: false, can_manage: true },
    late: { pro: true, plan: "month", until: nowS + 2 * day, state: "past_due", banned: false, renews: true, can_manage: true },
    ended: { pro: false, plan: "", until: nowS - 30 * day, state: "", banned: false, renews: false, can_manage: true },
    gift: { pro: true, plan: "gift", until: nowS + 300 * day, state: "active", banned: false, renews: false, can_manage: false },
    banned: { pro: false, plan: "", until: 0, state: "", banned: true, renews: false, can_manage: false },
  };

  async function api(path, body) {
    if (DEMO) {
      await new Promise((r) => setTimeout(r, 500));
      if (path === "/auth/start") { if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test((body.email || "").trim())) return { error: "Please type a real email address." }; return { ok: true, wait: 50, dev_code: "123456" }; }
      if (path === "/auth/verify") { if ((body.code || "").replace(/\D/g, "") !== "123456") return { error: "That code isn't right. In this preview the code is 123456." };
        SAMPLE.email = body.email.trim(); Object.assign(SAMPLE, STATES.free); return { session: "demo", account: SAMPLE }; }
      if (path === "/checkout") return { transaction_id: "preview" };
      if (path === "/portal") return { error: "Preview: on the real site this opens Paddle's billing page, where you can change your card, switch plans, cancel and download invoices." };
      if (path === "/devices/remove") { SAMPLE.devices = SAMPLE.devices.filter((d) => d.id !== body.device); return { account: SAMPLE }; }
      if (path === "/link/info") return { name: "NEW-PC", country: "US" };
      if (path === "/sessions") return { sessions: [{ id: "a", current: true, agent: "Chrome on Windows", country: "US", how: "code", last_used: nowS }, { id: "b", agent: "Safari on iPhone", country: "US", how: "passkey", last_used: nowS - 7200 }], passkeys: [] };
      if (path === "/sessions/end") return { ok: true };
      if (path === "/devices/remove-info") return { name: "NEW-PC", added: nowS - 600, removed: false };
      if (path === "/devices/remove-link") return { ok: true };
      if (path.startsWith("/passkey/")) return { error: "Preview: passkeys work on the live site." };
      if (path === "/link/approve") { SAMPLE.devices = SAMPLE.devices.slice(0, 1).concat({ id: "c", name: "NEW-PC", last_seen: nowS }); return { account: SAMPLE }; }
      return { account: SAMPLE };
    }
    if (!LICENSE_API) return { error: "Pro isn't on sale yet." };
    try {
      const r = await fetch(LICENSE_API + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json();
      if (r.status === 401) { session = ""; store.set(""); show(); }
      return j;
    } catch { return { error: "Couldn't connect. Check your internet and try again." }; }
  }
  const say = (el, text, kind) => { el.textContent = text || ""; el.className = "msg " + (kind || ""); };
  const date = (t) => new Date(t * 1000).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
  const ago = (t) => { const s = nowS - t; return s < 3600 ? "just now" : s < 7200 ? "an hour ago" : s < day ? Math.round(s / 3600) + " hours ago" : s < 2 * day ? "yesterday" : Math.round(s / day) + " days ago"; };

  // paddle.js is loaded (deferred) just before this file, so it's ready here
  if (PADDLE_CLIENT_TOKEN && window.Paddle) {
    if (PADDLE_ENV === "sandbox") Paddle.Environment.set("sandbox");
    Paddle.Initialize({ token: PADDLE_CLIENT_TOKEN, eventCallback: (e) => { if (e.name === "checkout.completed") waitForPro(); } });
  }
  function showPlanPrice() {
    $("buyAmt").textContent = plan === "year" ? "$" + SITE.prices.year : "$" + SITE.prices.month.toFixed(2);
    $("buyNote").textContent = plan === "year" ? `per year (about $${(SITE.prices.year / 12).toFixed(2)} a month)` : "per month, cancel anytime";
    $("checkout").textContent = plan === "year" ? "Get Pro yearly" : "Get Pro monthly";
  }
  $("planSeg").addEventListener("pick", (e) => { plan = e.detail; showPlanPrice(); });

  function show(account) {
    $("signin").hidden = !!session;
    $("acct").hidden = !session;
    $("lead").hidden = !!session;
    if (!session || !account) return;
    const a = account;
    $("who").textContent = a.email;
    $("avatar").textContent = (a.email[0] || "?").toUpperCase();
    $("max").textContent = a.max_devices;
    const badge = $("badge");
    if (a.banned) {
      $("state").textContent = "Pro is turned off"; $("when").textContent = "Please contact support."; badge.textContent = "Paused"; badge.className = "badge bad";
    } else if (a.pro) {
      $("state").innerHTML = a.plan === "gift" ? "Cutless Pro <i>(gift)</i>" : `Cutless Pro <i>${a.plan === "year" ? "yearly" : "monthly"}</i>`;
      const late = a.state === "past_due";
      $("when").textContent = late ? "Your last payment didn't go through. Update your card to keep Pro." : (a.renews ? "Renews on " : "Ends on ") + date(a.until) + (a.renews ? "" : ". It won't renew.");
      badge.textContent = late ? "Payment failed" : a.renews || a.plan === "gift" ? "Active" : "Cancelled"; badge.className = "badge " + (late ? "bad" : a.renews || a.plan === "gift" ? "good" : "warn");
    } else {
      $("state").textContent = "Free plan"; badge.textContent = "Free"; badge.className = "badge";
      $("when").textContent = a.until ? "Your Pro ended on " + date(a.until) + "." : "Everything in the Simple editor, no limits. Get Pro to save videos from the Pro editor.";
    }
    $("buy").hidden = a.banned || (a.pro && a.renews);
    $("manage").hidden = !a.can_manage;
    $("after").hidden = !a.pro;
    $("devCount").textContent = `${a.devices.length} of ${a.max_devices} used`;
    $("devMeter").style.width = Math.min(100, a.devices.length / a.max_devices * 100) + "%";
    $("devEmpty").hidden = !!a.devices.length;
    $("devs").replaceChildren(...a.devices.map((d) => {
      const row = document.createElement("div"); row.className = "dev";
      const ic = document.createElement("span"); ic.className = "dev-ico"; ic.textContent = "💻";
      const name = document.createElement("span"); name.className = "grow";
      const b1 = document.createElement("b"); b1.textContent = d.name;
      const s1 = document.createElement("small"); s1.className = "muted"; s1.textContent = "Last seen " + ago(d.last_seen);
      name.append(b1, document.createElement("br"), s1);
      const b = document.createElement("button"); b.className = "btn small"; b.textContent = "Sign out";
      b.onclick = async () => { b.disabled = true; b.textContent = "Signing out…"; const r = await api("/devices/remove", { session, device: d.id }); if (r.account) show(r.account); };
      row.append(ic, name, b);
      return row;
    }));
    showPlanPrice();
  }

  async function showLink() {
    $("linkcard").hidden = !linkCode || !session;
    if (!linkCode || !session) return;
    const r = await api("/link/info", { session, code: linkCode });
    if (r.error) { $("linkname").textContent = "-"; $("linkyes").hidden = true; return say($("msg3"), r.error, "bad"); }
    $("linkname").textContent = r.name;
    $("linkwhere").textContent = r.country ? "(" + r.country + ")" : "";
    linkElsewhere = false;
    $("linkwarn").hidden = !r.elsewhere;
    if (r.elsewhere) $("linkwarn").textContent = `Careful: this computer is in ${r.country}, but you're in ${r.your_country}. ` +
      "Unless you're using a VPN or remote desktop, someone else may be trying to use your Pro. If so, press Not me.";
    $("linkcode").textContent = linkCode.replace(/^(.{4})-?(.{4})$/, "$1-$2");
  }
  $("linkno").onclick = () => { linkCode = ""; history.replaceState(null, "", location.pathname); $("linkcard").hidden = true; };
  $("linkyes").onclick = async () => {
    $("linkyes").disabled = true;
    const r = await api("/link/approve", { session, code: linkCode, elsewhere_ok: linkElsewhere });
    $("linkyes").disabled = false;
    if (r.elsewhere) {           // the server wants a second, deliberate yes for a computer in another country
      linkElsewhere = true;
      $("linkwarn").hidden = false;
      $("linkwarn").textContent = r.error;
      $("linkyes").textContent = "It's mine, approve anyway";
      return;
    }
    if (r.account) show(r.account);
    if (r.error) return say($("msg3"), r.error + (r.full ? " Sign one out below, then click Approve again." : r.need_pro ? " Pick a plan below, then click Approve again." : ""), "bad");
    say($("msg3"), "Done! Go back to Cutless: Pro turns on there in a few seconds.", "ok");
    $("linkyes").hidden = $("linkno").hidden = true;
    linkCode = "";
    history.replaceState(null, "", location.pathname);
  };

  // ---- passkeys + where you're signed in
  const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const unb64u = (t) => Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (t.length % 4)) % 4)), (c) => c.charCodeAt(0));
  // passkeys belong to cutlesseditor.com, so they're offered there (and in the preview) only
  const PASSKEYS = !!window.PublicKeyCredential && (DEMO || /(^|\.)cutlesseditor\.com$/.test(location.hostname));
  $("pkBox").hidden = !PASSKEYS;
  $("pkSection").hidden = !PASSKEYS;

  $("pkSignin").onclick = async () => {
    say($("msg1"), "");
    const o = await api("/passkey/login/options", {});
    if (o.error) return say($("msg1"), o.error, "bad");
    let c;
    try {
      c = await navigator.credentials.get({ publicKey: { ...o.publicKey, challenge: unb64u(o.publicKey.challenge) } });
    } catch { return say($("msg1"), "No passkey was used. Try again, or sign in with an emailed code.", "bad"); }
    const r = await api("/passkey/login", { credential: { id: c.id, response: {
      clientDataJSON: b64u(c.response.clientDataJSON), authenticatorData: b64u(c.response.authenticatorData),
      signature: b64u(c.response.signature), userHandle: c.response.userHandle ? b64u(c.response.userHandle) : "" } } });
    if (r.error) return say($("msg1"), r.error, "bad");
    session = r.session; store.set(session);
    show(r.account); showSecurity(); showLink();
  };

  $("pkAdd").onclick = async () => {
    say($("msg5"), "");
    const o = await api("/passkey/register/options", { session });
    if (o.error) return say($("msg5"), o.error, "bad");
    const pk = o.publicKey;
    let c;
    try {
      c = await navigator.credentials.create({ publicKey: { ...pk, challenge: unb64u(pk.challenge),
        user: { ...pk.user, id: unb64u(pk.user.id) },
        excludeCredentials: (pk.excludeCredentials || []).map((x) => ({ ...x, id: unb64u(x.id) })) } });
    } catch { return say($("msg5"), "The passkey wasn't made. If this device already has one for Cutless, you're all set.", "bad"); }
    const r = await api("/passkey/register", { session, credential: { id: c.id, response: {
      clientDataJSON: b64u(c.response.clientDataJSON), attestationObject: b64u(c.response.attestationObject) } } });
    if (r.error) return say($("msg5"), r.error, "bad");
    say($("msg5"), "Passkey added. Next time, press Sign in with a passkey.", "ok");
    showSecurity();
  };

  function secRow(title, sub, button) {
    const row = document.createElement("div"); row.className = "dev";
    const t = document.createElement("span"); t.className = "grow";
    const b = document.createElement("b"); b.textContent = title;
    const sm = document.createElement("small"); sm.className = "muted"; sm.textContent = sub;
    t.append(b, document.createElement("br"), sm);
    row.append(t);
    if (button) row.append(button);
    return row;
  }
  function smallBtn(text, fn) { const b = document.createElement("button"); b.className = "btn small"; b.textContent = text; b.onclick = fn; return b; }

  async function showSecurity() {
    if (!session) return;
    const r = await api("/sessions", { session });
    if (r.error) return;
    $("sessList").replaceChildren(...(r.sessions || []).map((x) => secRow(
      (x.agent || "Browser") + (x.current ? " (this one)" : ""),
      [x.country, x.how === "passkey" ? "passkey" : "email code", "active " + ago(x.last_used)].filter(Boolean).join(" · "),
      x.current ? null : smallBtn("Sign out", async () => { await api("/sessions/end", { session, id: x.id }); showSecurity(); }))));
    $("pkList").replaceChildren(...(r.passkeys || []).map((k) => secRow(k.name || "Passkey",
      "added " + date(k.created) + (k.last_used ? " · used " + ago(k.last_used) : ""),
      smallBtn("Remove", async () => { if (!confirm("Remove this passkey? You can still sign in with an emailed code.")) return;
        await api("/passkey/remove", { session, id: k.id }); showSecurity(); }))));
  }

  $("outAll").onclick = async () => {
    if (!confirm("Sign out everywhere? Every browser signed in to your Cutless account is signed out, this one too. Your computers keep Pro.")) return;
    await api("/sessions/end", { session, all: true });
    session = ""; store.set(""); show();
    say($("msg1"), "Signed out everywhere.", "ok");
  };

  // ---- "Not you? Remove it" link from the new-computer email
  async function showRemove() {
    if (!removeToken) return;
    const r = await api("/devices/remove-info", { t: removeToken });
    $("removecard").hidden = false;
    if (r.error) { $("rmyes").hidden = true; $("rmno").hidden = true; return say($("msg4"), r.error, "bad"); }
    $("rmname").textContent = r.name;
    $("rmwhen").textContent = r.added ? "(added " + ago(r.added) + ")" : "";
    if (r.removed) { $("rmyes").hidden = true; say($("msg4"), "That computer is already signed out.", "ok"); }
  }
  const clearRemove = () => { history.replaceState(null, "", location.pathname); };
  $("rmno").onclick = () => { $("removecard").hidden = true; clearRemove(); };
  $("rmyes").onclick = async () => {
    $("rmyes").disabled = true;
    const r = await api("/devices/remove-link", { t: removeToken });
    $("rmyes").disabled = false;
    if (r.error) return say($("msg4"), r.error, "bad");
    $("rmyes").hidden = $("rmno").hidden = true;
    session = ""; store.set(""); show();
    clearRemove();
    say($("msg4"), "Done. That computer no longer has Pro, and everyone was signed out. Sign in again to check your computers.", "ok");
  };

  async function load() {
    if (plan === "year") $("planSeg").querySelector('[data-v="year"]').click();
    showRemove();
    if (!session) return show();
    const r = await api("/account", { session });
    if (r.account) show(r.account);
    if (r.account && plan0 && !r.account.pro) say($("msg2"), "Pick monthly or yearly, then Get Pro to check out.");
    showLink();
    showSecurity();
  }

  // The resend button counts down until the server will send another one to this address
  let resendTimer = 0;
  function resendIn(seconds) {
    clearInterval(resendTimer);
    const end = Date.now() + seconds * 1000;
    const tick = () => {
      const left = Math.ceil((end - Date.now()) / 1000);
      $("resend").disabled = left > 0;
      $("resend").textContent = left > 0 ? `Resend in 0:${String(left).padStart(2, "0")}` : "Send a new code";
      if (left <= 0) clearInterval(resendTimer);
    };
    resendTimer = setInterval(tick, 250);
    tick();
  }
  // Most people pass on their own within a second or two, so wait for that instead of making them press again
  async function humanToken() {
    for (let i = 0; i < 40 && !mustTick; i++) {
      const token = human !== null && turnstile.getResponse(human);
      if (token) return token;
      await new Promise((r) => setTimeout(r, 250));
    }
    return human !== null ? turnstile.getResponse(human) || "" : "";
  }
  async function sendCode() {
    const again = $("stepEmail").hidden;
    $("send").disabled = $("resend").disabled = true;
    const token = HUMAN_CHECK ? await humanToken() : "";
    if (HUMAN_CHECK && !token) {
      $("send").disabled = $("resend").disabled = false;
      return say($("msg1"), mustTick ? "Tick the box to show you're human, then try again."
        : "The \"I'm human\" check didn't load. Reload the page, and turn off any ad blocker here if it keeps happening.", "bad");
    }
    const r = await api("/auth/start", { email: $("email").value, turnstile: token });
    if (HUMAN_CHECK) turnstile.reset(human);
    $("send").disabled = $("resend").disabled = false;
    if (r.error && !r.wait) return say($("msg1"), r.error, "bad");
    // r.wait with an error: a code went out moments ago (say the page was reloaded), so let them type that one
    $("codebox").hidden = false; $("stepEmail").hidden = true;
    resendIn(r.wait || 50);
    if (r.error) say($("msg1"), r.error);
    else say($("msg1"), `We sent a ${again ? "new " : ""}code to ${$("email").value.trim()}.` + (r.dev_code ? " Test code: " + r.dev_code : ""), "ok");
    if (!r.error) $("code").value = "";
    $("code").focus();
  }
  $("send").onclick = sendCode;
  $("resend").onclick = sendCode;
  $("changeEmail").onclick = () => { $("codebox").hidden = true; $("stepEmail").hidden = false; say($("msg1"), ""); $("email").focus(); };
  $("email").onkeydown = (e) => { if (e.key === "Enter") sendCode(); };
  $("code").onkeydown = (e) => { if (e.key === "Enter") $("verify").click(); };
  $("code").oninput = () => { if ($("code").value.replace(/\D/g, "").length === 6) $("verify").click(); };
  $("verify").onclick = async () => {
    $("verify").disabled = true;
    const r = await api("/auth/verify", { email: $("email").value, code: $("code").value });
    $("verify").disabled = false;
    if (r.error) return say($("msg1"), r.error, "bad");
    session = r.session; store.set(session);
    say($("msg1"), "");
    show(r.account);
    if (plan0 && !r.account.pro) say($("msg2"), "Pick monthly or yearly, then Get Pro to check out.");
    showLink();
    showSecurity();
  };
  $("checkout").onclick = async () => {
    const b = $("checkout");
    if (!DEMO && (!PADDLE_CLIENT_TOKEN || !window.Paddle)) return say($("msg2"), "Checkout isn't set up yet. Pro goes on sale soon.", "bad");
    b.disabled = true;
    const r = await api("/checkout", { session, plan });
    b.disabled = false;
    if (r.error) { if (r.account) show(r.account); return say($("msg2"), r.error, "bad"); }
    if (DEMO) return fakeCheckout();
    Paddle.Checkout.open({ transactionId: r.transaction_id });
  };
  $("portal").onclick = async () => {
    $("portal").disabled = true;
    const r = await api("/portal", { session });
    $("portal").disabled = false;
    if (r.url && /^https:\/\/([a-z0-9-]+\.)*paddle\.(com|net)\//i.test(r.url)) location.href = r.url; else say($("msg2"), r.error || "Couldn't open that page.", DEMO ? "" : "bad");
  };
  $("out").onclick = () => {
    if (session && !DEMO) api("/sessions/end", { session });     // really ends it on the server too
    session = ""; store.set("");
    if (DEMO) { $("code").value = ""; $("codebox").hidden = true; $("stepEmail").hidden = false; say($("msg1"), ""); }
    show();
  };

  // Preview only: a pretend Paddle checkout window, then Pro turns on like it would after a real payment.
  function fakeCheckout() {
    const m = $("fakePay"); m.hidden = false;
    m.querySelector(".fp-plan").textContent = plan === "year" ? "Cutless Pro, yearly" : "Cutless Pro, monthly";
    m.querySelector(".fp-amt").textContent = plan === "year" ? "$" + SITE.prices.year + " / year" : "$" + SITE.prices.month.toFixed(2) + " / month";
    m.querySelector(".fp-pay").onclick = () => { m.hidden = true; Object.assign(SAMPLE, STATES[plan]); waitForPro(); };
    m.querySelector(".fp-close").onclick = () => { m.hidden = true; };
  }
  if (PREVIEW) {
    const bar = $("pvTools"); bar.hidden = false;
    bar.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.state) { Object.assign(SAMPLE, STATES[b.dataset.state]); if (!session) { session = "demo"; }
        bar.querySelectorAll("[data-state]").forEach((x) => x.classList.toggle("on", x === b)); say($("msg2"), ""); show(SAMPLE); showLink(); }
      if (b.dataset.act === "link") { if (!session) { session = "demo"; show(SAMPLE); } linkCode = "K7QX4M2P"; say($("msg3"), ""); $("linkyes").hidden = $("linkno").hidden = false; showLink(); $("linkcard").scrollIntoView({ behavior: "smooth", block: "center" }); }
      if (b.dataset.act === "full") { SAMPLE.devices = [{ id: "a", name: "GAMING-PC", last_seen: nowS - 3600 }, { id: "b", name: "Laptop", last_seen: nowS - 6 * day }]; if (session) show(SAMPLE); }
      if (b.dataset.act === "out") $("out").click();
      if (b.dataset.act === "hide") bar.classList.toggle("min");
    });
  }

  async function waitForPro() {   // Paddle tells our server a moment after checkout; wait for it
    say($("msg2"), "Payment received. Turning on Pro...", "ok");
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, DEMO ? 1200 : 3000));
      const r = await api("/account", { session });
      if (r.account?.pro) { show(r.account); try { Paddle.Checkout.close(); } catch {} return say($("msg2"), "You have Pro. Thanks for supporting Cutless!", "ok"); }
    }
    say($("msg2"), "Your payment went through. Pro can take a few minutes to show up here; refresh this page soon.", "ok");
  }
  load();
})();
