#!/usr/bin/env node
/**
 * Takes the store screenshots from the real app screens with headless Chrome.
 * Needs the dev server (3250) and scripts/preview-mobile.mjs (3251) running.
 */
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const OUT = path.resolve(import.meta.dirname, "../store");
const APP = "http://localhost:3251";
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const DEVICES = { "ios-6.9in": [440, 956, 3], android: [360, 720, 3] };
const SPLASH_MS = 3500;
const MAP_MS = 6000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const profile = mkdtempSync(path.join(tmpdir(), "wasalny-shots-"));
const chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--hide-scrollbars", "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding", "--no-first-run", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const browserWs = await new Promise((resolve) => chrome.stderr.on("data", (d) => String(d).match(/ws:\/\/\S+/)?.[0] && resolve(String(d).match(/ws:\/\/\S+/)[0])));

function inBrowser(method, params) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(browserWs);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method, params }));
    ws.onmessage = ({ data }) => {
      const m = JSON.parse(data);
      if (m.id !== 1) return;
      ws.close();
      if (m.error) reject(new Error(m.error.message));
      else resolve(m.result);
    };
  });
}

async function openPage([width, height, scale], locale) {
  // A window each: Chrome stops drawing maps in background tabs.
  const { targetId } = await inBrowser("Target.createTarget", { url: "about:blank", newWindow: true });
  const ws = new WebSocket(`ws://${new URL(browserWs).host}/devtools/page/${targetId}`);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const waiting = new Map();
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    waiting.get(m.id)?.(m);
    waiting.delete(m.id);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    waiting.set(++id, (m) => (m.error ? reject(new Error(m.error.message)) : resolve(m.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });
  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile: true });
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }] });
  await send("Page.addScriptToEvaluateOnNewDocument", { source: `localStorage.clear();localStorage.setItem("wasalny:onboarded","1");localStorage.setItem("wasalny_locale","${locale}");
    window.pick=async(i,v)=>{const el=document.querySelectorAll("form input")[i];el.focus();Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,v);el.dispatchEvent(new Event("input",{bubbles:true}));for(let n=0;n<40&&!document.querySelector("[role=option]");n++)await new Promise(r=>setTimeout(r,150));await new Promise(r=>setTimeout(r,300));(document.querySelector("[role=option] button")).click();await new Promise(r=>setTimeout(r,300));document.activeElement.blur()};
    window.until=async(f)=>{for(let n=0;n<80;n++){if(f())return true;await new Promise(r=>setTimeout(r,150))}throw new Error("timed out: "+f)};` });
  const run = async (expression) => {
    const r = await send("Runtime.evaluate", { expression: `(async()=>{${expression}})()`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? "page error");
    return r.result.value;
  };
  const shot = async (file) => writeFileSync(file, Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64"));
  return { send, run, shot };
}

const link = (href) => `document.querySelector('a[href="${href}"]').click();`;

async function capture(device, locale) {
  const ar = locale === "ar";
  const dir = path.join(OUT, "screenshots", device, locale);
  mkdirSync(dir, { recursive: true });
  const { send, run, shot } = await openPage(DEVICES[device], locale);
  const save = (name) => shot(path.join(dir, `${name}.png`));
  await send("Page.navigate", { url: `${APP}/` });
  await sleep(SPLASH_MS);
  await save("1-home");
  await run(`await pick(0,"${ar ? "الدقي" : "Dokki"}");await pick(1,"${ar ? "مدينة نصر" : "Nasr City"}");document.querySelector("button[type=submit]").click();await until(()=>[...document.querySelectorAll("button")].some(b=>/${ar ? "تبديل|مباشر" : "change|transfer|direct"}/i.test(b.innerText)&&/${ar ? "جنيه" : "EGP"}/.test(b.innerText)))`);
  await sleep(500);
  await save("2-options");
  await run(`[...document.querySelectorAll("button")].find(b=>/${ar ? "جنيه" : "EGP"}/.test(b.innerText)&&b.innerText.length>30).click();await until(()=>document.querySelector(".maplibregl-canvas"))`);
  await sleep(MAP_MS);
  const cover = await run(`const m=document.querySelector(".leaflet-container").getBoundingClientRect(),c=document.querySelector(".maplibregl-canvas").getBoundingClientRect();return {visible:document.visibilityState,covers:c.left<=m.left&&c.top<=m.top&&c.right>=m.right&&c.bottom>=m.bottom}`);
  if (!cover.covers) console.log(`warning ${device}/${locale}: map does not fill its frame (${cover.visible})`);
  await save("3-journey");
  const hasCard = await run(`const b=[...document.querySelectorAll("button")].find(b=>b.innerText.includes("${ar ? "اعرضها على السائق" : "Show the driver"}"));if(!b)return false;b.click();return true`);
  if (hasCard) {
    await sleep(400);
    await save("4-show-driver");
    await run(`document.querySelector("[role=dialog] button").click()`);
  }
  await run(link("/nearby"));
  await sleep(MAP_MS);
  await save("5-nearby");
  await run(`${link("/explore")}await until(()=>document.querySelector('a[href="/explore/metro"]'));${link("/explore/metro")}`);
  await sleep(2500);
  await save("6-metro");
  return `${device}/${locale}${hasCard ? "" : " (no driver card on this trip)"}`;
}

/** Google Play's 1024×500 banner, drawn with the app's own font. */
async function featureGraphic() {
  const { send, run, shot } = await openPage([1024, 500, 1], "ar");
  await send("Page.navigate", { url: `${APP}/` });
  await sleep(SPLASH_MS);
  await run(`document.body.innerHTML='<div style="position:fixed;inset:0;z-index:99999;background:#1769AA;overflow:hidden;color:#fff"><svg viewBox="0 0 1024 500" style="position:absolute;inset:0"><path d="M70 420 C70 250 330 330 330 190 S470 60 590 120" fill="none" stroke="#56B4E9" stroke-width="26" stroke-linecap="round"/><circle cx="70" cy="420" r="24" fill="#fff"/><g transform="translate(380 -62) scale(7)"><path d="M30 9a9 9 0 0 1 9 9c0 6.700-9 15.400-9 15.400s-9-8.700-9-15.400a9 9 0 0 1 9-9z" fill="#FF9F43"/><circle cx="30" cy="18" r="3.400" fill="#fff"/></g></svg><div dir="rtl" style="position:absolute;right:64px;bottom:56px;text-align:right"><div style="font-size:112px;font-weight:700;line-height:1.200">وصلني</div><div style="font-size:34px;font-weight:500">كل الطرق توصلك</div></div></div>'`);
  await sleep(400);
  await shot(path.join(OUT, "play-feature-graphic.png"));
  return "feature graphic";
}

try {
  // Languages take turns: tabs share localStorage, which holds the language choice.
  for (const locale of ["ar", "en"]) {
    const jobs = [...Object.keys(DEVICES).map((d) => capture(d, locale)), ...(locale === "ar" ? [featureGraphic()] : [])];
    for (const r of await Promise.allSettled(jobs)) console.log(r.status === "fulfilled" ? `ok ${r.value}` : `FAILED ${r.reason.message}`);
  }
} finally {
  chrome.kill();
  await sleep(500);
  rmSync(profile, { recursive: true, force: true });
}
