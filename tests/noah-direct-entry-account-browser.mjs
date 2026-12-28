// Isolated authenticated client test adapted from the repository's cloud-save-browser fixture. No live accounts or requests.
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {randomUUID} from "node:crypto";
import {mkdirSync} from "node:fs";
import {readFile} from "node:fs/promises";
import {chromium} from "playwright";
import {accountSlot} from "../ro-survivors-frontend-2026-12-02/save-slots.js";

const server = spawn("python3", ["serve_local.py", "--no-browser", "--port", "0"], {
  cwd: new URL("../", import.meta.url),
});
const chrome = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const email = "player@example.test";
const owner = randomUUID();
const testToken = "test-cloud-session";
const authUser = {id: owner, email, aud: "authenticated", app_metadata: {}, user_metadata: {}};
const authResponse = {access_token: testToken, refresh_token: "test-refresh-token", expires_in: 3600, user: authUser};
const firstPassword = "Test-123";
const updatedPassword = "Edit-234";
const resetPassword = "Next-456";
let password = firstPassword;
let pendingSignup;
let signupRequests = 0;
let signupResends = 0;
let signupFailure;
let resendFailure;
let claimedId;
let lastOtpCreatesUser;
let otpRequests = 0;
const gameEmailRedirect = "https://xaidating.com/auth/callback?client=ro-survivors";
const gameEmailSubject = "RO Survivors 登入驗證碼";
const signupEmailSubject = "RO Survivors 註冊驗證碼";
const resetEmailRedirect = "https://xaidating.com/auth/callback?client=ro-survivors-reset-password";
const resetEmailSubject = "RO Survivors 重設密碼驗證碼";
let lastOtpRedirect;
const charactersKey = "ro-survivors.characters.v1";
const errors = [];
let browser;
let row;
let raceOnWrite = false;

function character(id, name) {
  return {id, name, job: "swordsman", slot: 0, level: 12, jobLevel: 6, record: {},
    look: {gender: "m", hair: 1, hairColor: 0, cloth: 0}};
}

const oldCharacter = character("old-device", "OriginalHero");
const authKey = base => `ro-survivors.cloud-auth.v1:${new URL("cloud-test", base).href}:${new URL(base).pathname}`;
const accountKey = (base, key) => accountSlot(authKey(base), owner) + key;

async function startDevice(base, viewport, seed, enabled = true, protection = null) {
  const context = await browser.newContext({viewport, locale: "zh-TW", reducedMotion: "reduce", serviceWorkers: "block"});
  const page = await context.newPage();
  await page.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await page.route("**/standalone-town-config.json",r=>r.fulfill({json:{}}));
  await page.route("**/standalone-party-config.json",r=>r.fulfill({json:{enabled:false}}));
  const main=await readFile(new URL("../ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js",import.meta.url),"utf8");
  await page.route("**/build/main-B5fPZH1M.js",r=>r.fulfill({contentType:"text/javascript",body:main+'\nwindow.__qa={town:()=>ce,id:()=>pc,roster:()=>js().map(c=>({id:c.id,name:c.name,level:c.level,job:c.job,record:c.record,equipped:c.equipped,inventory:c.inventory,cards:c.cards}))};'}));
  page.on("pageerror", error => {
    errors.push(error);
    console.error(error);
  });
  await page.addInitScript(() => {
    window.turnstile = {
      render(node, options) {
        if (options.sitekey !== "test-site") throw new Error("Incorrect test key");
        node.dataset.fixtureChallenge = options.action;
        queueMicrotask(() => options.callback("test-" + options.action));
        return "fixture";
      },
      remove() {},
    };
  });
  if (protection?.legacySave) {
    await page.addInitScript(entries => {
      if (!localStorage.getItem("ro-survivors.slot.v1:legacy")) {
        for (const [key,value] of entries) localStorage.setItem(key, JSON.stringify(value));
      }
    }, protection.legacySave);
  }
  if (seed) {
    // This fixture represents existing local progress for the test account.
    await page.addInitScript(({charactersKey, stashKey, seed}) => {
      if (!sessionStorage.getItem("seeded-cloud-save")) {
        localStorage.setItem(charactersKey, JSON.stringify([seed]));
        localStorage.setItem(stashKey, JSON.stringify({kafra: 125, inventory: []}));
        sessionStorage.setItem("seeded-cloud-save", "yes");
      }
    }, {charactersKey: accountKey(base, charactersKey), stashKey: accountKey(base, "ro-survivors.account.v1"), seed});
  }
  await page.route("**/cloud-save-config.json", route => route.fulfill({json: enabled ? {
    supabaseUrl: new URL("cloud-test/", base).href,
    publishableKey: "sb_publishable_local_fixture",
    emailSender: "RO Survivors",
    turnstileSiteKey: "test-site",
    sharedPassword: true,
    emailRedirectTo: gameEmailRedirect,
    emailSubject: gameEmailSubject,
    signupEmailSubject,
    resetEmailRedirectTo: resetEmailRedirect,
    resetEmailSubject,
    saveProtection: Boolean(protection),
    confirmedImports: Boolean(protection),
    liveHandoff: Boolean(protection?.socket),
  } : {supabaseUrl: "", publishableKey: ""}}));
  if (protection?.socket) {
    await page.routeWebSocket("**/realtime/v1/websocket*", ws => protection.socket(ws));
  }
  if (protection?.gameHook) {
    const main = await readFile(new URL("../ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js", import.meta.url), "utf8");
    await page.route("**/build/main-B5fPZH1M.js", route =>
      route.fulfill({contentType: "text/javascript", body: main + protection.gameHook}));
  }
  if (enabled) {
    await page.route("**/cloud-test/**", async route => {
      const request = route.request();
      const url = new URL(request.url());
      const payload = request.postDataJSON();
      const method = request.method();
      const action = url.pathname.split("/").at(-1);
      if (["signup", "otp", "resend"].includes(action)) {
        assert.equal(payload.gotrue_meta_security.captcha_token, "test-" + action);
      } else {
        assert.equal(payload?.gotrue_meta_security?.captcha_token, undefined);
      }
      if (url.pathname.endsWith("/signup")) {
        assert.equal(payload.email, email);
        assert.equal(url.searchParams.get("redirect_to"), gameEmailRedirect);
        signupRequests++;
        if (signupFailure) return route.fulfill(signupFailure);
        if (!password) pendingSignup = payload.password;
        return route.fulfill({json: {...authUser, identities: password ? [] : [{provider:"email"}]}});
      }
      if (url.pathname.endsWith("/resend")) {
        assert.equal(payload.type, "signup");
        assert.equal(payload.email, email);
        assert.equal(payload.password, undefined);
        assert.equal(url.searchParams.get("redirect_to"), gameEmailRedirect);
        signupResends++;
        if (resendFailure) return route.fulfill(resendFailure);
        return route.fulfill({json: {}});
      }
      if (url.pathname.endsWith("/otp")) {
        otpRequests++;
        assert.equal(payload.email, email);
        lastOtpRedirect = url.searchParams.get("redirect_to");
        lastOtpCreatesUser = payload.create_user;
        if (!password) {
          return route.fulfill({status: 422, json: {code: "otp_disabled", msg: "Signups not allowed for OTP"}});
        }
        return route.fulfill({json: {}});
      }
      if (url.pathname.endsWith("/verify")) {
        assert.equal(payload.email, email);
        assert.equal(payload.type, pendingSignup ? "signup" : "email");
        if (payload.token !== "083912") {
          return route.fulfill({status: 403, json: {code: "otp_expired", msg: "Invalid test code"}});
        }
        if (pendingSignup) {
          password = pendingSignup;
          pendingSignup = undefined;
        }
        return route.fulfill({json: authResponse});
      }
      if (url.pathname.endsWith("/token") && url.searchParams.get("grant_type") === "password") {
        if (payload.email !== email || payload.password !== password) {
          return route.fulfill({status: 400, json: {code: "invalid_credentials", msg: "Invalid login credentials"}});
        }
        return route.fulfill({json: authResponse});
      }
      assert.equal((await request.allHeaders()).authorization, "Bearer " + testToken);
      if (protection && url.pathname.includes("/rest/v1/rpc/")) {
        return route.fulfill({json: protection.rpc(url.pathname.split("/").pop(), payload)});
      }
      if (protection && url.pathname.endsWith("/ro_cloud_history")) {
        const revision = url.searchParams.get("revision")?.slice(3);
        assert.equal(url.searchParams.get("owner_id"), "eq." + owner);
        if (revision) return route.fulfill({json: protection.history.filter(entry => entry.revision === revision)});
        assert.equal(url.searchParams.get("select"), "revision,updated_at");
        return route.fulfill({json: protection.history.map(({revision, updated_at}) => ({revision, updated_at}))});
      }
      if (url.pathname.endsWith("/auth/v1/user") && method === "PUT") {
        password = payload.password;
        return route.fulfill({json: authUser});
      }
      if (url.pathname.endsWith("/rest/v1/ro_player_profiles")) {
        if (method === "GET") {
          assert.equal(url.searchParams.get("owner_id"), "eq." + owner);
          return route.fulfill({json: claimedId ? [{handle: claimedId}] : []});
        }
        assert.deepEqual(Object.keys(payload), ["handle"]);
        if (payload.handle === "reserved" || claimedId) {
          return route.fulfill({status: 409, json: {code: "23505", message: "duplicate handle"}});
        }
        claimedId = payload.handle;
        return route.fulfill({status: 201, json: {handle: claimedId}});
      }
      if (url.pathname.endsWith("/logout")) {
        assert.equal(url.searchParams.get("scope"), "local");
        return route.fulfill({status: 204});
      }
      assert.ok(url.pathname.endsWith("/rest/v1/ro_cloud_saves"));
      if (protection) assert.equal(method, "GET", "Protected writes must use a lease");
      if (method === "GET") {
        assert.equal(url.searchParams.get("owner_id"), "eq." + owner);
        const fields = url.searchParams.get("select").split(",");
        const data = row ? [Object.fromEntries(fields.map(field => [field, row[field]]))] : [];
        return route.fulfill({json: data});
      }
      if (method === "POST") {
        assert.equal(payload.owner_id, owner);
        if (row) return route.fulfill({status: 409, json: {code: "23505", message: "duplicate backup"}});
      } else {
        assert.equal(method, "PATCH");
        assert.equal(url.searchParams.get("owner_id"), "eq." + owner);
        if (raceOnWrite) {
          raceOnWrite = false;
          row = {...row, revision: randomUUID(), updated_at: new Date().toISOString()};
          row.save.data[charactersKey][0].name = "RemoteRaceHero";
        }
        if (url.searchParams.get("revision") !== "eq." + row.revision) return route.fulfill({json: []});
      }
      const metadata = {revision: randomUUID(), updated_at: new Date().toISOString()};
      row = {...metadata, save: payload.save};
      return route.fulfill({status: method === "POST" ? 201 : 200, json: method === "POST" ? metadata : [metadata]});
    });
  }
  await page.goto(base, {waitUntil: "domcontentloaded"});
  try {
    await page.waitForFunction(() => !document.getElementById("sp-play").disabled, undefined, {timeout: 120_000});
  } catch (error) {
    console.error("Splash state:", await page.locator("#splash").innerText({timeout: 3000}));
    throw error;
  }
  return page;
}

try {
 const base=await new Promise((resolve,reject)=>{
  server.once("error",reject);server.stdout.on("data",chunk=>{const match=String(chunk).match(/http:\/\/127\.0\.0\.1:\d+\//);if(match)resolve(match[0]);});setTimeout(()=>reject(Error("Local server timed out")),15000).unref();
 });
 browser=await chromium.launch({channel:"chrome",headless:true,args:["--enable-unsafe-swiftshader","--use-angle=swiftshader"]});
 mkdirSync("qa-screenshots",{recursive:true});
 const page=await startDevice(base,{width:1280,height:800},oldCharacter,true);
 await page.locator("#sp-login-tab").click();
 const panel=page.locator("#sp-login-panel");
 await panel.locator('input[name="email"]').fill(email);
 await panel.locator('input[autocomplete="current-password"]').fill(firstPassword);
 await panel.locator('input[autocomplete="current-password"]').press("Enter");
 await page.locator("#charselect:not(.hidden)").waitFor({timeout:60000});
 assert.equal(await page.evaluate(()=>document.body.classList.contains("cloud-player")),true);
 const before=await page.evaluate(()=>window.__qa.roster());
 assert.equal(before[0].id,oldCharacter.id);assert.equal(await page.evaluate(()=>!!window.__qa.town()),false);
 assert.ok(row?.save,"fixture account sync completed");
 await page.screenshot({path:"qa-screenshots/09-account-roster.png"});
 await page.locator("#slots .slot").filter({hasText:oldCharacter.name}).click();
 await page.waitForFunction(()=>window.__qa.town()?.map.name==="noah_harbor_v1"&&document.querySelector("#loading").classList.contains("hidden"),null,{timeout:40000});
 assert.equal(await page.evaluate(()=>window.__qa.id()),oldCharacter.id);
 assert.deepEqual(await page.evaluate(()=>window.__qa.roster()),before);
 console.log("ACCOUNT_FIXTURE_DIRECT_ENTRY",await page.evaluate(()=>({id:window.__qa.id(),map:window.__qa.town().map.name,cloud:document.body.classList.contains("cloud-player")})));
 await page.screenshot({path:"qa-screenshots/10-account-harbor.png"});
 await page.locator("#town-exit").click();await page.locator("#charselect:not(.hidden)").waitFor();
 assert.deepEqual(await page.evaluate(()=>window.__qa.roster()),before);
 await page.context().close();
 console.log("PASS authenticated client fixture, synced roster not auto-selected, actual harbor and preserved save");
}finally{await browser?.close();server.kill();}
