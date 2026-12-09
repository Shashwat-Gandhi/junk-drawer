import { itemFace, itemName } from "./items.js";
import { makeLevel } from "./levels.js";
import { playCoin, playLose, playMatch, playTap, playWin, setMuted } from "./audio.js";

const SAVE_KEY = "junk-drawer-v1";

const DECOR = [
  { id: "lamp", name: "Desk lamp", cost: 50, blurb: "A warm pool of light" },
  { id: "rug", name: "Rug", cost: 120, blurb: "Somewhere to stand" },
  { id: "plant", name: "Plant", cost: 220, blurb: "It forgives you" },
  { id: "frame", name: "Picture", cost: 400, blurb: "The room, finished" },
];

const app = document.querySelector("#app");

let save = loadSave();
let art = null;
let run = null;
let moveGen = 0;
let adTimer = null;
let pending = null;

function defaultSave() {
  return {
    level: 1,
    coins: 0,
    fifth: false,
    noAds: false,
    decor: {},
    muted: false,
    introSeen: false,
    coinAdLevel: 0,
  };
}

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    return { ...defaultSave(), ...JSON.parse(raw), decor: { ...defaultSave().decor, ...(JSON.parse(raw).decor || {}) } };
  } catch {
    return defaultSave();
  }
}

function persist() {
  localStorage.setItem(SAVE_KEY, JSON.stringify(save));
}

async function loadArt() {
  try {
    const response = await fetch("assets/manifest.json", { cache: "no-cache" });
    if (response.ok) art = await response.json();
  } catch {
    art = null;
  }
}

function face(id) {
  const src = art?.items?.[id];
  if (!src) return itemFace(id);
  return `<img src="${src}" alt="" draggable="false" data-fallback="${id}">`;
}

function capacity() {
  return (save.fifth ? 5 : 4) + (run?.bonusSlot ? 1 : 0);
}

function tilesLeft() {
  return run.piles.reduce((sum, pile) => sum + pile.length, 0);
}

function buildChrome() {
  app.innerHTML = `
    <header class="top">
      <div class="plaque" id="levelLabel">Level 1</div>
      <div class="top-actions">
        <button type="button" class="icon-btn" id="muteBtn">Mute</button>
        <button type="button" class="icon-btn" id="roomBtn">Room</button>
      </div>
      <div class="coins" id="coins">0</div>
    </header>
    <section class="stage">
      <div class="drawer" id="drawer">
        <div class="handle"></div>
        <div class="liner" id="liner"></div>
      </div>
    </section>
    <section class="tray" id="tray"></section>
    <footer class="tools">
      <button type="button" class="btn ghost" id="undoBtn">Undo</button>
      <button type="button" class="btn ghost" id="slotBtn">Extra slot</button>
    </footer>
    <div id="overlay" class="hidden"></div>
    <section id="room" class="hidden"></section>
  `;
  setMuted(save.muted);
  app.addEventListener("click", onClick);
  app.addEventListener("error", onAssetError, true);
  document.addEventListener("keydown", onKey);
}

function onAssetError(event) {
  const image = event.target;
  if (!(image instanceof HTMLImageElement) || !image.dataset.fallback) return;
  image.outerHTML = itemFace(image.dataset.fallback);
}

function onClick(event) {
  const target = event.target.closest("button");
  if (!target || target.disabled) return;
  const id = target.id;
  if (target.dataset.pile != null) onTap(Number(target.dataset.pile));
  else if (id === "undoBtn" || id === "loseUndo") onUndo();
  else if (id === "slotBtn" || id === "loseSlot") askSlot();
  else if (id === "muteBtn") toggleMute();
  else if (id === "roomBtn") openRoom();
  else if (id === "closeRoom") closeRoom();
  else if (target.dataset.buy) buy(target.dataset.buy);
  else if (id === "buyFifth") askFifth();
  else if (id === "confirmFifth") confirmFifth();
  else if (id === "coinAd") askCoins();
  else if (id === "resetSave") resetSave();
  else if (id === "confirmReset" || id === "claimAd") claimAd();
  else if (id === "startBtn") begin();
  else if (id === "retryBtn" || id === "replayBtn") startLevel(run.level);
  else if (id === "nextBtn") advance();
  else if (id === "dismiss") hideOverlay();
}

function onKey(event) {
  if (event.key === "Escape") closeRoom();
  if (!run || run.over || run.busy) return;
  if (event.key >= "1" && event.key <= "6") onTap(Number(event.key) - 1);
  if (event.key === "u" || event.key === "U") onUndo();
}

function begin() {
  save.introSeen = true;
  persist();
  startLevel(save.level || 1);
}

function startLevel(level) {
  const made = makeLevel(level);
  run = {
    level,
    piles: made.piles.map((pile) => pile.slice()),
    slots: [],
    bonusSlot: false,
    history: [],
    over: null,
    busy: false,
    bonus: 0,
    freeUndo: true,
  };
  moveGen += 1;
  closeRoom();
  hideOverlay();
  render();
}

function render() {
  document.getElementById("levelLabel").textContent = `Level ${run.level}`;
  document.getElementById("coins").textContent = String(save.coins);
  document.getElementById("muteBtn").textContent = save.muted ? "Sound" : "Mute";
  const undoBtn = document.getElementById("undoBtn");
  const slotBtn = document.getElementById("slotBtn");
  undoBtn.disabled = !run.history.length || run.over === "win" || run.busy;
  undoBtn.textContent = run.freeUndo ? "Undo" : "Undo · 40";
  slotBtn.hidden = Boolean(run.bonusSlot || save.fifth);
  document.getElementById("drawer").classList.toggle("locked", run.busy || Boolean(run.over));
  renderPiles();
  renderTray();
}

function gridFor(count) {
  if (count <= 3) return { cols: count, rows: 1 };
  if (count === 4) return { cols: 2, rows: 2 };
  if (count <= 6) return { cols: 3, rows: 2 };
  return { cols: 4, rows: 2 };
}

function renderPiles() {
  const liner = document.getElementById("liner");
  const width = liner.clientWidth;
  const height = liner.clientHeight;
  if (width < 40 || height < 40) {
    requestAnimationFrame(renderPiles);
    return;
  }

  const piles = run.piles;
  const { cols, rows } = gridFor(piles.length);
  const cellW = width / cols;
  const cellH = height / rows;
  const tile = Math.max(48, Math.min(68, Math.floor(Math.min(cellW, cellH) - 18)));

  liner.innerHTML = piles.map((pile, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const depth = pile.length;
    const room = Math.max(0, cellH - tile - 10);
    const step = depth <= 1 ? 0 : Math.min(18, room / (depth - 1));
    const stackH = tile + Math.max(0, depth - 1) * step;
    const bottom = (rows - 1 - row) * cellH + Math.max(4, (cellH - stackH) / 2);
    const left = col * cellW + cellW / 2;
    const tokens = pile.map((type, layer) => {
      const top = layer === pile.length - 1;
      if (!top) return `<div class="token buried" style="--d:${layer}">${face(type)}</div>`;
      return `<button type="button" class="token top" style="--d:${layer}" data-pile="${index}" aria-label="${itemName(type)}">${face(type)}</button>`;
    }).join("");
    return `<div class="pile" style="left:${left}px;bottom:${bottom}px;z-index:${row + 1};--tile:${tile}px;--step:${step}px">${tokens}</div>`;
  }).join("");
}

function renderTray() {
  const cap = capacity();
  const shown = Math.max(cap, run.slots.length);
  const tray = document.getElementById("tray");
  tray.style.setProperty("--slots", String(shown));
  tray.classList.toggle("danger", run.slots.length >= cap - 1 && cap > 1 && !run.over);
  tray.innerHTML = Array.from({ length: shown }, (_, index) => {
    const slot = run.slots[index];
    if (!slot) return `<div class="slot"></div>`;
    return `<div class="slot filled" data-type="${slot.type}"><div class="token">${face(slot.type)}</div></div>`;
  }).join("");
}

function onTap(index) {
  if (!run || run.busy || run.over) return;
  const pile = run.piles[index];
  if (!pile?.length) return;
  const type = pile[pile.length - 1];
  const held = run.slots.filter((slot) => slot.type === type).length;
  if (held < 2 && run.slots.length >= capacity()) return;

  const from = document.querySelector(`[data-pile="${index}"]`);
  const fromRect = from?.getBoundingClientRect();
  const ghostHtml = from?.innerHTML ?? "";

  run.history.push({
    piles: run.piles.map((stack) => stack.slice()),
    slots: run.slots.map((slot) => ({ ...slot })),
    matched: false,
  });
  pile.pop();
  run.slots.push({ type, pile: index });
  playTap();
  if (navigator.vibrate) navigator.vibrate(8);

  const willMatch = held + 1 === 3;
  const gen = ++moveGen;
  render();
  fly(fromRect, ghostHtml, type);

  if (!willMatch) {
    finish(false);
    return;
  }

  run.busy = true;
  document.getElementById("drawer").classList.add("locked");
  document.querySelectorAll(`.slot[data-type="${type}"]`).forEach((slot) => slot.classList.add("matching"));
  window.setTimeout(() => {
    if (gen !== moveGen) return;
    const entry = run.history[run.history.length - 1];
    if (entry) entry.matched = true;
    run.slots = run.slots.filter((slot) => slot.type !== type);
    save.coins += 3;
    persist();
    playMatch();
    playCoin();
    run.busy = false;
    render();
    floater("+3");
    finish(true);
  }, 280);
}

function fly(fromRect, html, type) {
  if (!fromRect) return;
  const slots = [...document.querySelectorAll(".slot.filled")].reverse();
  const target = slots.find((slot) => slot.dataset.type === type);
  if (!target) return;
  const to = target.getBoundingClientRect();
  target.classList.add("incoming");
  const ghost = document.createElement("div");
  ghost.className = "token ghost-fly";
  ghost.innerHTML = html;
  ghost.style.left = `${fromRect.left}px`;
  ghost.style.top = `${fromRect.top}px`;
  ghost.style.width = `${fromRect.width}px`;
  ghost.style.height = `${fromRect.height}px`;
  document.body.appendChild(ghost);
  requestAnimationFrame(() => {
    ghost.style.transform = `translate(${to.left - fromRect.left}px, ${to.top - fromRect.top}px) scale(0.92)`;
  });
  const done = () => {
    ghost.remove();
    target.classList.remove("incoming");
  };
  ghost.addEventListener("transitionend", done, { once: true });
  window.setTimeout(done, 320);
}

function finish(matched) {
  if (!run || run.over) return;
  const left = tilesLeft();
  if (left === 0 && run.slots.length === 0) {
    run.over = "win";
    run.bonus = 20 + run.level * 2;
    save.coins += run.bonus;
    if (save.level <= run.level) save.level = run.level + 1;
    persist();
    playWin();
    render();
    showCard(`
      <p class="eyebrow">Cleared</p>
      <h2>Drawer empty.</h2>
      <p>+${run.bonus} coins for the room.</p>
      <button type="button" class="btn primary" id="nextBtn">Next drawer</button>
      <button type="button" class="btn ghost" id="replayBtn">Replay</button>
    `);
    return;
  }
  if (left === 0 || (!matched && run.slots.length >= capacity())) {
    run.over = "lose";
    playLose();
    render();
    const undo = run.history.length ? `<button type="button" class="btn ghost" id="loseUndo">Undo last move</button>` : "";
    const slot = run.bonusSlot || save.fifth ? "" : `<button type="button" class="btn primary" id="loseSlot">Watch ad · add a slot</button>`;
    showCard(`
      <p class="eyebrow">Jammed</p>
      <h2>No room left.</h2>
      <p>The slots are full and the drawer is not.</p>
      ${slot}
      ${undo}
      <button type="button" class="btn ghost" id="retryBtn">Retry</button>
    `);
  }
}

function onUndo() {
  if (!run || run.busy || !run.history.length || run.over === "win") return;
  const previous = run.history[run.history.length - 1];
  const refund = previous.matched ? 3 : 0;
  const needsPay = !run.freeUndo;
  if (needsPay && save.coins - refund < 40) {
    showAd("One more undo", "Take the last item back.", () => applyUndo("ad"));
    return;
  }
  applyUndo(needsPay ? "paid" : "free");
}

function applyUndo(kind) {
  const previous = run.history.pop();
  run.piles = previous.piles;
  run.slots = previous.slots;
  if (previous.matched) save.coins = Math.max(0, save.coins - 3);
  if (kind === "paid") save.coins = Math.max(0, save.coins - 40);
  if (kind === "free") run.freeUndo = false;
  run.over = null;
  run.busy = false;
  moveGen += 1;
  persist();
  hideOverlay();
  render();
}

function askSlot() {
  if (!run || run.bonusSlot || save.fifth || run.over === "win") return;
  showAd("Extra slot", "Add one slot for this drawer.", () => {
    run.bonusSlot = true;
    run.over = null;
    render();
  });
}

function advance() {
  const next = run.level + 1;
  if (!save.noAds && next >= 6 && next % 3 === 0) showInterstitial(() => startLevel(next));
  else startLevel(next);
}

function askCoins() {
  if (save.coinAdLevel === run?.level) return;
  showAd("A handful of coins", "40 coins for the room.", () => {
    save.coins += 40;
    save.coinAdLevel = run?.level ?? save.coinAdLevel;
    persist();
    playCoin();
    floater("+40");
    render();
    if (!document.getElementById("room").classList.contains("hidden")) renderRoom();
  });
}

function askFifth() {
  if (save.fifth) return;
  showCard(`
    <p class="eyebrow">Demo purchase</p>
    <h2>Deep pockets</h2>
    <p>Nothing is charged. On this device you get a fifth slot, and the ads between drawers go away.</p>
    <button type="button" class="btn primary" id="confirmFifth">Unlock</button>
    <button type="button" class="btn ghost" id="dismiss">Not now</button>
  `);
}

function confirmFifth() {
  save.fifth = true;
  save.noAds = true;
  persist();
  if (run?.over === "lose") run.over = null;
  hideOverlay();
  render();
  renderRoom();
}

function buy(id) {
  const item = DECOR.find((decor) => decor.id === id);
  if (!item || save.decor[id]) return;
  if (save.coins < item.cost) {
    shakeCoins();
    return;
  }
  save.coins -= item.cost;
  save.decor[id] = true;
  persist();
  playCoin();
  render();
  renderRoom();
}

function openRoom() {
  renderRoom();
  document.getElementById("room").classList.remove("hidden");
}

function closeRoom() {
  document.getElementById("room")?.classList.add("hidden");
}

function renderRoom() {
  const room = document.getElementById("room");
  room.innerHTML = `
    <header class="room-bar">
      <button type="button" class="btn ghost" id="closeRoom">Back</button>
      <div class="coins">${save.coins}</div>
    </header>
    <div class="scene">
      <div class="wall"></div>
      <div class="floor"></div>
      <div class="window"></div>
      ${DECOR.map((item) => `<div class="decor ${item.id}${save.decor[item.id] ? " owned" : ""}"></div>`).join("")}
    </div>
    <div class="shop">
      ${DECOR.map((item) => `
        <button type="button" class="shop-item" data-buy="${item.id}" ${save.decor[item.id] ? "disabled" : ""}>
          <strong>${item.name}</strong>
          <span>${save.decor[item.id] ? "Placed" : `${item.cost} coins`}</span>
          <small>${item.blurb}</small>
        </button>
      `).join("")}
      <button type="button" class="shop-item" id="buyFifth" ${save.fifth ? "disabled" : ""}>
        <strong>Deep pockets</strong>
        <span>${save.fifth ? "Unlocked" : "Demo unlock"}</span>
        <small>A fifth slot, and the ads between drawers go away.</small>
      </button>
      <button type="button" class="btn ghost" id="coinAd" ${save.coinAdLevel === run?.level ? "disabled" : ""}>Watch ad · 40 coins</button>
      <button type="button" class="text-btn" id="resetSave">Reset progress</button>
    </div>
  `;
  if (!art?.decor) return;
  for (const item of DECOR) {
    const src = art.decor[item.id];
    if (!src) continue;
    const el = room.querySelector(`.decor.${item.id}`);
    if (!el) continue;
    el.classList.add("has-art");
    el.style.backgroundImage = `url("${src}")`;
  }
}

function toggleMute() {
  save.muted = !save.muted;
  setMuted(save.muted);
  persist();
  render();
}

function resetSave() {
  showCard(`
    <p class="eyebrow">Start over</p>
    <h2>Clear this phone?</h2>
    <p>Coins, the room, and your level go back to the start.</p>
    <button type="button" class="btn primary" id="confirmReset">Reset</button>
    <button type="button" class="btn ghost" id="dismiss">Keep playing</button>
  `);
  pending = () => {
    save = defaultSave();
    save.introSeen = true;
    persist();
    closeRoom();
    startLevel(1);
  };
}

function showAd(title, body, onDone) {
  openCountdown({
    eyebrow: "Ad",
    title,
    body: `${body} A real video would play here.`,
    button: "Claim",
    seconds: 3,
    cancelable: true,
    onDone,
  });
}

function showInterstitial(onDone) {
  openCountdown({
    eyebrow: "Ad",
    title: "A short break",
    body: "A real interstitial would play here.",
    button: "Skip",
    seconds: 2,
    onDone,
  });
}

function openCountdown({ eyebrow, title, body, button, seconds, onDone, cancelable = false }) {
  if (adTimer) clearInterval(adTimer);
  pending = onDone;
  let left = seconds;
  const cancel = cancelable ? `<button type="button" class="btn ghost" id="dismiss">Not now</button>` : "";
  showCard(`
    <p class="eyebrow">${eyebrow}</p>
    <h2>${title}</h2>
    <p class="ad-note">${body}</p>
    <button type="button" class="btn primary" id="claimAd" disabled>Playing… ${left}</button>
    ${cancel}
  `);
  const claim = document.getElementById("claimAd");
  adTimer = setInterval(() => {
    left -= 1;
    if (!claim) return;
    if (left <= 0) {
      clearInterval(adTimer);
      adTimer = null;
      claim.disabled = false;
      claim.textContent = button;
    } else {
      claim.textContent = `Playing… ${left}`;
    }
  }, 700);
}

function claimAd() {
  const action = pending;
  pending = null;
  hideOverlay();
  action?.();
}

function showCard(html) {
  const overlay = document.getElementById("overlay");
  overlay.innerHTML = `<div class="card">${html}</div>`;
  overlay.classList.remove("hidden");
}

function hideOverlay() {
  if (adTimer) clearInterval(adTimer);
  adTimer = null;
  pending = null;
  const overlay = document.getElementById("overlay");
  if (!overlay) return;
  overlay.classList.add("hidden");
  overlay.innerHTML = "";
}

function floater(text) {
  const anchor = document.getElementById("coins")?.getBoundingClientRect();
  if (!anchor) return;
  const el = document.createElement("div");
  el.className = "floater";
  el.textContent = text;
  el.style.left = `${anchor.left}px`;
  el.style.top = `${anchor.top}px`;
  document.body.appendChild(el);
  el.addEventListener("animationend", () => el.remove());
}

function shakeCoins() {
  document.querySelectorAll(".coins").forEach((el) => {
    el.classList.remove("shake");
    void el.offsetWidth;
    el.classList.add("shake");
  });
}

function showIntro() {
  showCard(`
    <p class="eyebrow">Junk Drawer</p>
    <h2>Clear the drawer.</h2>
    <p>Tap the top item of a pile. Three of a kind vanish. Fill every slot and the drawer jams.</p>
    <button type="button" class="btn primary" id="startBtn">Open the drawer</button>
  `);
}

async function boot() {
  await loadArt();
  buildChrome();
  window.addEventListener("resize", () => {
    if (run) renderPiles();
  });
  if (!save.introSeen) showIntro();
  else startLevel(save.level);
}

boot();
