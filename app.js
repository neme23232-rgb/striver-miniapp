const tg = window.Telegram?.WebApp;
if (tg) {
  tg.ready();
  tg.expand();
}

// URL твоего FastAPI бэкенда (замени при деплое)
const API_BASE_URL = "";

const STICKERS = [
  "003", "009", "010", "011", "012", "013", "014",
  "015", "016", "017", "018", "019", "020", "022",
  "023", "024", "040", "044", "047", "048", "049",
  "050", "052", "053", "054", "055", "058", "059"
];

// Координаты области текста (для 260x260 превью; на бэкенде масштабируется к 512x512)
const PRESETS = {
  "003": { x: 0, y: -6, size: 34, rot: -18, color: "#ffffff" },
  "009": { x: 0, y: -76, size: 26, rot: 0, color: "#ff4da6" },
  "010": { x: 0, y: -76, size: 26, rot: 0, color: "#ff4da6" },
  "011": { x: -4, y: 0, size: 24, rot: 22, color: "#ffffff" },
  "012": { x: 0, y: 12, size: 32, rot: -16, color: "#ffffff" },
  "013": { x: -6, y: -22, size: 24, rot: -10, color: "#ffffff" },
  "014": { x: -4, y: -26, size: 24, rot: -12, color: "#ffffff" },
  "015": { x: -4, y: -22, size: 24, rot: -10, color: "#ffffff" },
  "016": { x: 0, y: -18, size: 38, rot: 0, color: "#d95d00" },
  "017": { x: 46, y: 34, size: 20, rot: -4, color: "#3b4252" },
  "018": { x: 0, y: -96, size: 20, rot: 0, color: "#d8dee9" },
  "019": { x: -16, y: 18, size: 17, rot: 36, color: "#ffffff" },
  "020": { x: 0, y: -8, size: 40, rot: 0, color: "#ff99dd" },
  "022": { x: 0, y: 68, size: 22, rot: 0, color: "#ffffff" },
  "023": { x: 0, y: 8, size: 22, rot: 0, color: "#ffffff" },
  "024": { x: 14, y: -42, size: 34, rot: -12, color: "#d96b00" },
  "040": { x: 0, y: -86, size: 20, rot: 0, color: "#ffccd5" },
  "044": { x: -6, y: 42, size: 22, rot: 0, color: "#434c5e" },
  "047": { x: 10, y: 52, size: 18, rot: 0, color: "#ffffff" },
  "048": { x: 0, y: -6, size: 40, rot: 0, color: "#990018" },
  "049": { x: 0, y: -6, size: 40, rot: 0, color: "#7a0012" },
  "050": { x: 0, y: 74, size: 22, rot: 0, color: "#88c0ff" },
  "052": { x: -46, y: 44, size: 18, rot: 12, color: "#434c5e" },
  "053": { x: -10, y: 18, size: 26, rot: 0, color: "#8c6239" },
  "054": { x: -16, y: 80, size: 22, rot: 0, color: "#ffffff" },
  "055": { x: 14, y: -42, size: 34, rot: -12, color: "#d96b00" },
  "058": { x: 0, y: -76, size: 15, rot: 0, color: "#ffffff" },
  "059": { x: 0, y: -6, size: 28, rot: 0, color: "#ffffff" }
};

let currentStep = 1;
let selectedTemplate = "054";
let cards = [];
let activeCardIdx = 0;
let mainAnim = null;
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
const textPreview = document.getElementById("textPreview");
const lottieContainer = document.getElementById("lottieContainer");
const cardsBar = document.getElementById("cardsBar");
const gallery = document.getElementById("gallery");
const statusBox = document.getElementById("statusBox");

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

async function loadStickerJson(id) {
  if (!jsonCache[id]) {
    const res = await fetch(`stickers/${id}.json`);
    jsonCache[id] = await res.json();
  }
  return jsonCache[id];
}

function makeCard(stickerId, text = "") {
  const p = PRESETS[stickerId] || { x: 0, y: 0, size: 26, rot: 0, color: "#ffffff" };
  return {
    stickerId,
    text,
    color: p.color,
    x: p.x,
    y: p.y,
    size: p.size,
    rot: p.rot
  };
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

function syncActiveCardUI() {
  const card = cards[activeCardIdx];
  textInput.value = card.text;
  charCounter.textContent = `${card.text.length} / 12`;
  colorPicker.value = card.color;
  colorDot.style.background = card.color;

  textPreview.textContent = card.text || "Ваш текст";
  textPreview.style.opacity = card.text ? "1" : "0.45";
  textPreview.style.fontSize = `${card.size}px`;
  textPreview.style.color = card.color;
  textPreview.style.textShadow = "0 2px 6px rgba(0,0,0,0.45)";
  textPreview.style.transform = `translate(${card.x}px, ${card.y}px) rotate(${card.rot}deg)`;

  renderCardsBar();
}

async function openStep2WithTemplate(id) {
  selectedTemplate = id;
  cards = [makeCard(id, "Привет")];
  activeCardIdx = 0;
  syncActiveCardUI();
  goToStep(2);

  const data = await loadStickerJson(id);
  if (mainAnim) mainAnim.destroy();
  lottieContainer.innerHTML = "";
  mainAnim = lottie.loadAnimation({
    container: lottieContainer,
    renderer: "canvas",
    loop: true,
    autoplay: true,
    animationData: data,
    rendererSettings: { clearCanvas: true }
  });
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
      // Перевод координат из 260x260 превью в 512x512 Lottie
      x: Math.round(256 + c.x * (512 / 260)),
      y: Math.round(256 + c.y * (512 / 260)),
      fontSize: Math.round(c.size * (512 / 260)),
      rot: c.rot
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
