const tg = window.Telegram?.WebApp;
if (tg) {
  tg.ready();
  tg.expand();
}

const API_BASE_URL = "https://countries-gadgets-saturn-waves.trycloudflare.com";
const MAX_TGS_BYTES = 65536;

const STICKERS = [
  "003", "009", "010", "011", "012", "013", "014",
  "015", "016", "017", "018", "019", "020", "022",
  "023", "024", "040", "044", "047", "048", "049",
  "050", "052", "053", "054", "055", "058", "059"
];

// Конфиг шаблонов: offsetX, offsetY (в 512x512), size, scale, rotation, color, parentInd
const PRESETS = {
  "003": { offsetX: 256, offsetY: 244, size: 68, scale: 100, rotation: -18, color: "#ffffff", parentInd: 53 },
  "009": { offsetX: 256, offsetY: 102, size: 52, scale: 100, rotation: 0, color: "#ff4da6", parentInd: 24 },
  "010": { offsetX: 256, offsetY: 102, size: 52, scale: 100, rotation: 0, color: "#ff4da6", parentInd: 24 },
  "011": { offsetX: 248, offsetY: 256, size: 48, scale: 100, rotation: 22, color: "#ffffff", parentInd: 27 },
  "012": { offsetX: 256, offsetY: 280, size: 62, scale: 100, rotation: -16, color: "#ffffff", parentInd: 53 },
  "013": { offsetX: 244, offsetY: 214, size: 48, scale: 100, rotation: -10, color: "#ffffff", parentInd: null },
  "014": { offsetX: 248, offsetY: 206, size: 48, scale: 100, rotation: -12, color: "#ffffff", parentInd: null },
  "015": { offsetX: 248, offsetY: 214, size: 48, scale: 100, rotation: -10, color: "#ffffff", parentInd: 1 },
  "016": { offsetX: 256, offsetY: 220, size: 74, scale: 100, rotation: 0, color: "#d95d00", parentInd: null },
  "017": { offsetX: 346, offsetY: 324, size: 40, scale: 100, rotation: -4, color: "#3b4252", parentInd: null },
  "018": { offsetX: 256, offsetY: 66, size: 40, scale: 100, rotation: 0, color: "#d8dee9", parentInd: null },
  "019": { offsetX: 224, offsetY: 292, size: 34, scale: 100, rotation: 36, color: "#ffffff", parentInd: 6 },
  "020": { offsetX: 256, offsetY: 240, size: 78, scale: 100, rotation: 0, color: "#ff99dd", parentInd: null },
  "022": { offsetX: 256, offsetY: 390, size: 44, scale: 100, rotation: 0, color: "#ffffff", parentInd: 38 },
  "023": { offsetX: 256, offsetY: 272, size: 44, scale: 100, rotation: 0, color: "#ffffff", parentInd: null },
  "024": { offsetX: 284, offsetY: 172, size: 68, scale: 100, rotation: -12, color: "#d96b00", parentInd: 15 },
  "040": { offsetX: 256, offsetY: 86, size: 40, scale: 100, rotation: 0, color: "#ffccd5", parentInd: null },
  "044": { offsetX: 244, offsetY: 338, size: 44, scale: 100, rotation: 0, color: "#434c5e", parentInd: null },
  "047": { offsetX: 276, offsetY: 358, size: 36, scale: 100, rotation: 0, color: "#ffffff", parentInd: 7 },
  "048": { offsetX: 256, offsetY: 244, size: 78, scale: 100, rotation: 0, color: "#990018", parentInd: null },
  "049": { offsetX: 256, offsetY: 244, size: 78, scale: 100, rotation: 0, color: "#7a0012", parentInd: null },
  "050": { offsetX: 256, offsetY: 402, size: 44, scale: 100, rotation: 0, color: "#88c0ff", parentInd: null },
  "052": { offsetX: 166, offsetY: 342, size: 36, scale: 100, rotation: 12, color: "#434c5e", parentInd: null },
  "053": { offsetX: 236, offsetY: 292, size: 52, scale: 100, rotation: 0, color: "#8c6239", parentInd: 15 },
  "054": { offsetX: 224, offsetY: 414, size: 46, scale: 100, rotation: 0, color: "#ffffff", parentInd: null },
  "055": { offsetX: 284, offsetY: 172, size: 68, scale: 100, rotation: -12, color: "#d96b00", parentInd: 15 },
  "058": { offsetX: 256, offsetY: 106, size: 30, scale: 100, rotation: 0, color: "#ffffff", parentInd: 6 },
  "059": { offsetX: 256, offsetY: 244, size: 56, scale: 100, rotation: 0, color: "#ffffff", parentInd: 32 }
};

let currentStep = 1;
let selectedTemplate = "054";
let cards = [];
let activeCardIdx = 0;
let mainAnim = null;
let loadedFont = null;
let lastModifiedJson = null;
const jsonCache = {};

const STEP_TITLES = {
  1: "Шаг 1 из 3 — Выбор шаблона",
  2: "Шаг 2 из 3 — Ваш текст",
  3: "Шаг 3 из 3 — Как забрать"
};

const textInput = document.getElementById("textInput");
const charCounter = document.getElementById("charCounter");
const colorPicker = document.getElementById("colorPicker");
const colorDot = document.getElementById("colorDot");
const lottieContainer = document.getElementById("lottieContainer");
const tgsSizeBadge = document.getElementById("tgsSizeBadge");
const cardsBar = document.getElementById("cardsBar");
const gallery = document.getElementById("gallery");
const statusBox = document.getElementById("statusBox");

function round2(n) {
  return Math.round(n * 100) / 100;
}

function hexToLottieRgba(hex) {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16) / 255;
  const g = parseInt(h.slice(2, 4), 16) / 255;
  const b = parseInt(h.slice(4, 6), 16) / 255;
  return [round2(r), round2(g), round2(b), 1];
}

// Конвертация текста в векторные кривые Безье Lottie (ty: "sh") через opentype.js
function textToLottieShapes(text, font, fontSize, colorHex) {
  if (!font || !text.trim()) return [];
  const path = font.getPath(text, 0, 0, fontSize);
  const bb = path.getBoundingBox();
  const dx = -(bb.x1 + bb.x2) / 2;
  const dy = -(bb.y1 + bb.y2) / 2;

  const contours = [];
  let v = [], i = [], o = [], cur = [0, 0];

  for (const cmd of path.commands) {
    if (cmd.type === "M") {
      if (v.length) contours.push({ c: false, v, i, o });
      const p = [round2(cmd.x + dx), round2(cmd.y + dy)];
      v = [p]; i = [[0, 0]]; o = [[0, 0]]; cur = p;
    } else if (cmd.type === "L") {
      const p = [round2(cmd.x + dx), round2(cmd.y + dy)];
      v.push(p); i.push([0, 0]); o.push([0, 0]); cur = p;
    } else if (cmd.type === "Q") {
      const x1 = round2(cmd.x1 + dx), y1 = round2(cmd.y1 + dy);
      const x2 = round2(cmd.x + dx), y2 = round2(cmd.y + dy);
      o[o.length - 1] = [round2((2 / 3) * (x1 - cur[0])), round2((2 / 3) * (y1 - cur[1]))];
      v.push([x2, y2]);
      i.push([round2((2 / 3) * (x1 - x2)), round2((2 / 3) * (y1 - y2))]);
      o.push([0, 0]);
      cur = [x2, y2];
    } else if (cmd.type === "C") {
      const x1 = round2(cmd.x1 + dx), y1 = round2(cmd.y1 + dy);
      const x2 = round2(cmd.x2 + dx), y2 = round2(cmd.y2 + dy);
      const x3 = round2(cmd.x + dx), y3 = round2(cmd.y + dy);
      o[o.length - 1] = [round2(x1 - cur[0]), round2(y1 - cur[1])];
      v.push([x3, y3]);
      i.push([round2(x2 - x3), round2(y2 - y3)]);
      o.push([0, 0]);
      cur = [x3, y3];
    } else if (cmd.type === "Z") {
      if (v.length > 1 && v[0][0] === v[v.length - 1][0] && v[0][1] === v[v.length - 1][1]) {
        i[0] = i[i.length - 1];
        v.pop(); i.pop(); o.pop();
      }
      if (v.length) contours.push({ c: true, v, i, o });
      v = []; i = []; o = [];
    }
  }
  if (v.length) contours.push({ c: false, v, i, o });

  const items = contours.map((contour, idx) => ({
    ind: idx,
    ty: "sh",
    ix: idx + 1,
    ks: { a: 0, k: contour },
    nm: `Path ${idx + 1}`
  }));

  items.push({
    ty: "fl",
    c: { a: 0, k: hexToLottieRgba(colorHex) },
    o: { a: 0, k: 100 },
    r: 1,
    bm: 0,
    nm: "TextFill"
  });

  items.push({
    ty: "tr",
    p: { a: 0, k: [0, 0] },
    a: { a: 0, k: [0, 0] },
    s: { a: 0, k: [100, 100] },
    r: { a: 0, k: 0 },
    o: { a: 0, k: 100 },
    sk: { a: 0, k: 0 },
    sa: { a: 0, k: 0 },
    nm: "Transform"
  });

  return [{
    ty: "gr",
    it: items,
    nm: "UserTextGroup",
    np: items.length,
    cix: 2,
    bm: 0
  }];
}

function getLayerProp(prop) {
  if (!prop) return [0, 0];
  if (prop.a === 0 && Array.isArray(prop.k)) return [prop.k[0] || 0, prop.k[1] || 0];
  if (prop.a === 1 && Array.isArray(prop.k) && prop.k[0]?.s) return [prop.k[0].s[0] || 0, prop.k[0].s[1] || 0];
  return [0, 0];
}

// Внедрение векторного слоя текста внутрь Lottie JSON с привязкой к parent (учитывая p и a родителя)
function buildModifiedLottie(baseJson, card) {
  const clone = JSON.parse(JSON.stringify(baseJson));
  const shapes = textToLottieShapes(card.text, loadedFont, card.size, card.color);
  if (!shapes.length) return clone;

  const layers = clone.layers || (clone.layers = []);
  const maxInd = layers.reduce((m, l) => Math.max(m, l.ind || 0), 0);

  let posX = card.x;
  let posY = card.y;
  let parentInd = card.parentInd;

  if (parentInd != null) {
    const parentLayer = layers.find(l => l.ind === parentInd);
    if (parentLayer) {
      const [px, py] = getLayerProp(parentLayer.ks?.p);
      const [ax, ay] = getLayerProp(parentLayer.ks?.a);
      posX = round2(card.x - px + ax);
      posY = round2(card.y - py + ay);
    } else {
      parentInd = null;
    }
  }

  const sc = card.scale ?? 100;
  const textLayer = {
    ddd: 0,
    ind: maxInd + 1,
    ty: 4,
    nm: "UserTextLayer",
    sr: 1,
    ks: {
      o: { a: 0, k: 100 },
      r: { a: 0, k: card.rot },
      p: { a: 0, k: [posX, posY, 0] },
      a: { a: 0, k: [0, 0, 0] },
      s: { a: 0, k: [sc, sc, 100] }
    },
    ao: 0,
    shapes,
    ip: clone.ip ?? 0,
    op: clone.op ?? 180,
    st: 0,
    bm: 0
  };
  if (parentInd != null) textLayer.parent = parentInd;

  layers.unshift(textLayer);
  return clone;
}

function goToStep(step) {
  currentStep = step;
  document.querySelectorAll(".step-screen").forEach((el, idx) => {
    el.classList.toggle("active", idx + 1 === step);
  });
  document.getElementById("stepLabel").textContent = STEP_TITLES[step];
  document.getElementById("stepNum").textContent = `${step}/3`;
  document.getElementById("progressFill").style.width = `${(step / 3) * 100}%`;
  if (step === 3) {
    document.getElementById("summaryPill").textContent = `В паке: ${cards.length} шт.`;
  }
}

async function ensureFontLoaded() {
  if (!loadedFont) {
    loadedFont = await opentype.load("font.ttf");
  }
  return loadedFont;
}

async function loadStickerJson(id) {
  if (!jsonCache[id]) {
    const res = await fetch(`stickers/${id}.json`);
    jsonCache[id] = await res.json();
  }
  return jsonCache[id];
}

function makeCard(stickerId, text = "") {
  const p = PRESETS[stickerId] || { offsetX: 256, offsetY: 256, size: 48, scale: 100, rotation: 0, color: "#ffffff", parentInd: null };
  return { stickerId, text, color: p.color, x: p.offsetX, y: p.offsetY, size: p.size, scale: p.scale ?? 100, rot: p.rotation, parentInd: p.parentInd };
}

function renderCardsBar() {
  cardsBar.innerHTML = "";
  cards.forEach((c, idx) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "card-chip" + (idx === activeCardIdx ? " active" : "");
    const label = c.text.trim() ? c.text : `#${idx + 1}`;
    chip.innerHTML = `<span>${label}</span>` + (cards.length > 1 ? `<span class="del" data-del="${idx}">×</span>` : "");
    chip.addEventListener("click", e => {
      if (e.target.dataset.del !== undefined) {
        const delIdx = Number(e.target.dataset.del);
        cards.splice(delIdx, 1);
        if (activeCardIdx >= cards.length) activeCardIdx = cards.length - 1;
        syncActiveCardUI();
      } else {
        activeCardIdx = idx;
        syncActiveCardUI();
      }
    });
    cardsBar.appendChild(chip);
  });
}

async function rebuildLiveLottiePreview() {
  const card = cards[activeCardIdx];
  await ensureFontLoaded();
  const baseJson = await loadStickerJson(card.stickerId);
  lastModifiedJson = buildModifiedLottie(baseJson, card);

  if (mainAnim) mainAnim.destroy();
  lottieContainer.innerHTML = "";
  mainAnim = lottie.loadAnimation({
    container: lottieContainer,
    renderer: "canvas",
    loop: true,
    autoplay: true,
    animationData: lastModifiedJson,
    rendererSettings: { clearCanvas: true }
  });

  if (window.pako) {
    const gz = pako.gzip(JSON.stringify(lastModifiedJson));
    const kb = (gz.length / 1024).toFixed(1);
    tgsSizeBadge.textContent = `Размер .tgs: ${kb} КБ / 64 КБ`;
    tgsSizeBadge.style.color = gz.length > MAX_TGS_BYTES ? "#ff5c77" : "var(--hint)";
  }
}

const sizeRange = document.getElementById("sizeRange");
const xRange = document.getElementById("xRange");
const yRange = document.getElementById("yRange");
const rotRange = document.getElementById("rotRange");

function syncActiveCardUI() {
  const card = cards[activeCardIdx];
  textInput.value = card.text;
  charCounter.textContent = `${card.text.length} / 12`;
  colorPicker.value = card.color;
  colorDot.style.background = card.color;
  sizeRange.value = card.size;
  xRange.value = card.x;
  yRange.value = card.y;
  rotRange.value = card.rot;
  renderCardsBar();
  rebuildLiveLottiePreview();
}

sizeRange.addEventListener("input", e => { cards[activeCardIdx].size = Number(e.target.value); rebuildLiveLottiePreview(); });
xRange.addEventListener("input", e => { cards[activeCardIdx].x = Number(e.target.value); rebuildLiveLottiePreview(); });
yRange.addEventListener("input", e => { cards[activeCardIdx].y = Number(e.target.value); rebuildLiveLottiePreview(); });
rotRange.addEventListener("input", e => { cards[activeCardIdx].rot = Number(e.target.value); rebuildLiveLottiePreview(); });

async function openStep2WithTemplate(id) {
  selectedTemplate = id;
  cards = [makeCard(id, "Привет")];
  activeCardIdx = 0;
  goToStep(2);
  syncActiveCardUI();
}

function initGallery() {
  for (const id of STICKERS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "thumb" + (id === selectedTemplate ? " active" : "");
    btn.dataset.id = id;
    btn.innerHTML = `<div class="thumb-anim" id="th_${id}"></div><span class="thumb-id">#${id}</span>`;
    btn.addEventListener("click", () => {
      document.querySelectorAll(".thumb").forEach(el => el.classList.toggle("active", el.dataset.id === id));
      openStep2WithTemplate(id);
    });
    gallery.appendChild(btn);

    loadStickerJson(id).then(data => {
      lottie.loadAnimation({
        container: document.getElementById(`th_${id}`),
        renderer: "canvas",
        loop: false,
        autoplay: false,
        animationData: data
      }).goToAndStop(id === "059" ? 0 : Math.floor((data.op || 60) / 3), true);
    });
  }
}

textInput.addEventListener("input", e => {
  const val = e.target.value.slice(0, 12);
  e.target.value = val;
  cards[activeCardIdx].text = val;
  syncActiveCardUI();
});

colorPicker.addEventListener("input", e => {
  cards[activeCardIdx].color = e.target.value;
  syncActiveCardUI();
});

document.getElementById("btnAddMore").addEventListener("click", () => {
  cards.push(makeCard(selectedTemplate, ""));
  activeCardIdx = cards.length - 1;
  syncActiveCardUI();
  textInput.focus();
});

document.getElementById("btnDownloadTgs").addEventListener("click", () => {
  if (!lastModifiedJson || !window.pako) return;
  const gz = pako.gzip(JSON.stringify(lastModifiedJson));
  const blob = new Blob([gz], { type: "application/gzip" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `sticker_${cards[activeCardIdx].stickerId}.tgs`;
  a.click();
  URL.revokeObjectURL(url);
});

document.getElementById("btnBack1").addEventListener("click", () => goToStep(1));
document.getElementById("btnToStep3").addEventListener("click", () => goToStep(3));
document.getElementById("btnBack2").addEventListener("click", () => goToStep(2));

document.querySelectorAll(".format-card input").forEach(radio => {
  radio.addEventListener("change", () => {
    document.querySelectorAll(".format-card").forEach(c => c.classList.remove("active"));
    radio.closest(".format-card").classList.add("active");
  });
});

document.getElementById("btnSubmit").addEventListener("click", async () => {
  const format = document.querySelector('input[name="packFormat"]:checked').value;
  const packTitle = document.getElementById("packTitleInput").value.trim() || "My Sticker Pack";
  const noBotSuffix = document.getElementById("noBotSuffix").checked;

  const payload = {
    format,
    packTitle,
    noBotSuffix,
    items: cards.map(c => ({
      stickerId: c.stickerId,
      text: c.text || " ",
      color: c.color,
      x: c.x,
      y: c.y,
      fontSize: c.size,
      rot: c.rot,
      parentInd: c.parentInd
    })),
    initData: tg?.initData || ""
  };

  if (API_BASE_URL) {
    statusBox.hidden = false;
    statusBox.textContent = "Генерирую .tgs и собираю пак...";
    try {
      const res = await fetch(`${API_BASE_URL}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Ошибка сервера");
      statusBox.innerHTML = data.pack_url
        ? `Готово! <a href="${data.pack_url}" target="_blank" style="color:var(--accent)">Открыть пак в Telegram</a>`
        : `Готово! Архив отправлен в чат с ботом.`;
    } catch (err) {
      statusBox.textContent = `Ошибка: ${err.message}`;
    }
  } else if (tg && tg.initData) {
    tg.sendData(JSON.stringify(payload));
  } else {
    statusBox.hidden = false;
    statusBox.textContent = "Укажите API_BASE_URL в app.js или откройте Mini App через бота.";
  }
});

initGallery();
