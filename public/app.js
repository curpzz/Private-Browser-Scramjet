"use strict";
window.__zuxAppScriptLoaded = true;
const login = document.getElementById("login");
const browser = document.getElementById("browser");
const loginForm = document.getElementById("login-form");
const pinInput = document.getElementById("pin");
const loginError = document.getElementById("login-error");
const browseForm = document.getElementById("browse-form");
const addressInput = document.getElementById("address");
const status = document.getElementById("status");
const frameHost = document.getElementById("frame-host");
const embedded = new URLSearchParams(location.search).get("embed") === "1";

function setStatus(message, target = "") {
  status.replaceChildren(document.createTextNode(message));
  if (target) {
    const link = document.createElement("a");
    link.href = target;
    link.target = "_self";
    link.rel = "noopener noreferrer";
    link.className = "status-open-link";
    link.textContent = "Open here ↗";
    status.append(" ", link);
  }
}

const parentOrigin = "https://schools-math.higgsfield.app";


const RESET_VERSION = "zux-clean-reset-20261031";
async function cleanResetOnce() {
  if (sessionStorage.getItem(RESET_VERSION) === "done") return;
  sessionStorage.setItem(RESET_VERSION, "done");
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map((registration) => registration.unregister()));
  } catch (error) { console.warn("Service worker reset:", error); }
  try {
    await new Promise((resolve) => {
      const request = indexedDB.deleteDatabase("$scramjet");
      request.onsuccess = request.onerror = request.onblocked = () => resolve();
    });
  } catch (error) { console.warn("Scramjet database reset:", error); }
  try {
    await Promise.all((await caches.keys()).map((name) => caches.delete(name)));
  } catch (error) { console.warn("Cache reset:", error); }
  location.reload();
  await new Promise(() => {});
}

function notifyParent(type, extra = {}) {
  if (embedded && window.parent !== window) {
    window.parent.postMessage({ type, ...extra }, parentOrigin);
  }
}

function normalizeTarget(value) {
  const input = value.trim();
  if (!input) throw new Error("Enter a website or search term.");
  if (/^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}([/:?#]|$)/i.test(input)) {
    return new URL(/^https?:\/\//i.test(input) ? input : "https://" + input).href;
  }
  return "https://duckduckgo.com/?q=" + encodeURIComponent(input);
}

async function openTarget(raw) {
  const target = normalizeTarget(raw);
  const hostname = new URL(target).hostname;
  // Navigate in this same tab; do not create a popup or a second tab.
  // Top-level navigation works for sites that refuse iframe embedding.
  try {
    const historyKey = "zux-history";
    const history = JSON.parse(localStorage.getItem(historyKey) || "[]");
    localStorage.setItem(historyKey, JSON.stringify([target, ...history.filter(item => item !== target)].slice(0, 50)));
  } catch (error) { console.warn("Could not save browsing history:", error); }
  setStatus("Loading " + hostname + " inside ZUX.OS…");
  const frame = document.createElement("iframe");
  frame.className = "zux-site-frame";
  frame.style.cssText = "display:block;width:100%;height:100%;min-height:70vh;border:0;background:#111";
  frame.title = hostname;
  frame.referrerPolicy = "strict-origin-when-cross-origin";
  frame.setAttribute("sandbox", "allow-scripts allow-forms allow-same-origin allow-popups allow-popups-to-escape-sandbox");
  frame.src = target;
  frame.addEventListener("load", () => setStatus("Loaded inside ZUX.OS: " + hostname));
  frame.addEventListener("error", () => setStatus("The site could not be displayed inside ZUX.OS."));
  frameHost.replaceChildren(frame);
  document.getElementById("start-page")?.classList.add("hidden");
  window.saveTabFrame?.(frame);
  window.setTabTitle?.(hostname);
  return target;
}

// Direct mode: no proxy session, worker, or transport initialization.
login?.classList.add("hidden");
browser?.classList.remove("hidden");
setStatus("Ready. Enter a website or search term.");

browseForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  try { await openTarget(addressInput.value); }
  catch (error) { setStatus(error?.message || "Could not open that site."); }
});

/* Intro shortcut and direct workspace navigation */
(() => {
 const intro=document.getElementById("intro");
 const dismiss=()=>{intro?.classList.add("dismissed");sessionStorage.setItem("zux-intro-seen","1")};
 // Never require Enter or another keyboard shortcut to unlock the browser.
 // If an intro overlay exists, dismiss it automatically during startup.
 dismiss();
 document.getElementById("intro-continue")?.addEventListener("click",dismiss);
 const pages=["home","history","games","blocklands","movies","calculator","settings"];
 const show=name=>{pages.forEach(p=>document.getElementById(p==="home"?"start-page":p+"-page")?.classList.toggle("hidden",p!==name));document.querySelectorAll(".side-link").forEach(b=>b.classList.toggle("active",b.dataset.page===name))};
 const launchGame=(url,name)=>{
  setStatus("Opening "+name+" in this tab…");
  location.assign(url);
 };
 const launchMineral=()=>launchGame("https://mineral.surge.sh/","Minecraft");
 const launchMin=()=>launchGame("https://dobberr.github.io/min/","Minecraft 2");
 document.querySelectorAll("[data-page]").forEach(b=>b.addEventListener("click",()=>{
  const page=b.dataset.page;
  show(page);
  if(page==="history") render();
 }));
 document.getElementById("open-mineral")?.addEventListener("click",launchMineral);
 document.getElementById("open-min")?.addEventListener("click",launchMin);
 document.querySelectorAll("[data-target]").forEach(b=>b.addEventListener("click",()=>{addressInput.value=b.dataset.target;show("home");browseForm.requestSubmit()}));
 document.addEventListener("zux-home",()=>{frameHost.replaceChildren();document.getElementById("start-page")?.classList.remove("hidden");pages.filter(p=>p!=="home").forEach(p=>document.getElementById(p+"-page")?.classList.add("hidden"));document.querySelectorAll(".side-link").forEach(b=>b.classList.toggle("active",b.dataset.page==="home"));addressInput.value="";setStatus("Home");setTabTitle("New");window.scrollTo({top:0,left:0,behavior:"instant"});document.querySelector(".browser-area")?.scrollTo({top:0,left:0,behavior:"instant"});});
 // A compact multi-tab strip: each tab keeps its own loaded page while switching.
 const tabHost=document.getElementById("tabs");let tabCounter=1,activeTab=1;const tabData=new Map([[1,{title:"New",node:null}]]);
 const renderTabs=()=>{tabHost.replaceChildren();for(const [id,data] of tabData){const b=document.createElement("button");b.className="tab"+(id===activeTab?" active":"");b.dataset.tabId=id;b.innerHTML='<span class="tab-favicon">◎</span><span class="tab-title"></span><span class="tab-close">×</span>';b.querySelector(".tab-title").textContent=data.title;b.addEventListener("click",e=>{if(e.target.closest(".tab-close")){closeTab(id);return;}switchTab(id)});tabHost.appendChild(b)}};
 const setTabTitle=title=>{const t=tabData.get(activeTab);if(t){t.title=title||"New";renderTabs()}};
 const switchTab=id=>{const t=tabData.get(id);if(!t)return;activeTab=id;frameHost.replaceChildren();if(t.node){frameHost.appendChild(t.node);document.getElementById("start-page")?.classList.add("hidden")}else{document.getElementById("start-page")?.classList.remove("hidden")}renderTabs()};
 const closeTab=id=>{tabData.delete(id);if(!tabData.size){tabCounter++;tabData.set(tabCounter,{title:"New",node:null})}if(activeTab===id)activeTab=[...tabData.keys()].at(-1);switchTab(activeTab);};
 document.querySelector(".new-tab")?.addEventListener("click",()=>{tabCounter++;tabData.set(tabCounter,{title:"New",node:null});switchTab(tabCounter);show("home");addressInput.value="";});
 window.setTabTitle=setTabTitle;window.saveTabFrame=node=>{const t=tabData.get(activeTab);if(t)t.node=node};renderTabs();
 document.addEventListener("zux-home",()=>{const t=tabData.get(activeTab);if(t){t.node=null;t.title="New";renderTabs()}});
 document.querySelectorAll("[data-calc]").forEach(()=>{});
 const display=document.getElementById("calc-display");let calcExpr="";document.querySelectorAll(".calculator-keys button").forEach(btn=>btn.addEventListener("click",()=>{const v=btn.textContent.trim(),action=btn.dataset.calc;if(!display)return;if(action==="clear")calcExpr="";else if(action==="back")calcExpr=calcExpr.slice(0,-1);else if(action==="equals"){try{const safe=calcExpr.replace(/×/g,"*").replace(/÷/g,"/").replace(/−/g,"-");if(!/^[0-9+*/(). -]+$/.test(safe))throw Error();const result=Function("return ("+safe+")")();calcExpr=Number.isFinite(result)?String(result):""}catch{calcExpr=""}}else calcExpr+=v;display.value=calcExpr||"0"}));
 const key="zux-history",read=()=>{try{return JSON.parse(localStorage.getItem(key)||"[]")}catch{return[]}};
 const render=()=>{const el=document.getElementById("history-list");if(!el)return;el.replaceChildren();const a=read();if(!a.length){el.textContent="Your history is empty";return}a.forEach(url=>{const b=document.createElement("button");b.className="history-entry";b.textContent=url;b.onclick=()=>{addressInput.value=url;show("home");browseForm.requestSubmit()};el.appendChild(b)})};
 document.querySelector('[data-page="history"]')?.addEventListener("click",render);
 document.getElementById("clear-history")?.addEventListener("click",()=>{localStorage.removeItem(key);render()});
 const original=openTarget;openTarget=async raw=>{const target=await original(raw);localStorage.setItem(key,JSON.stringify([target,...read().filter(x=>x!==target)].slice(0,50)));render();return target};
})();
