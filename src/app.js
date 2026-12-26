import { MODELS, SketchJudgeClient } from "./api.js";
import { SketchBoard, SWATCHES } from "./canvas.js";
import { downloadVerdictPoster } from "./poster.js";
import { getDailyPromptIndex, PROMPTS, stampForScore } from "./prompts.js";

const GALLERY_KEY = "sketchcourt_gallery_v1";
const MAX_GALLERY = 10;

const client = new SketchJudgeClient();

const els = {
  connect: document.getElementById("polli-connect"),
  connectWrap: document.getElementById("connect-wrap"),
  authBanner: document.getElementById("auth-banner"),
  ctaConnect: document.getElementById("cta-connect"),
  modelSelect: document.getElementById("model-select"),
  usageText: document.getElementById("usage-text"),

  promptModeTag: document.getElementById("prompt-mode-tag"),
  promptDiffTag: document.getElementById("prompt-diff-tag"),
  promptText: document.getElementById("prompt-text"),
  timerChips: Array.from(document.querySelectorAll(".timer-switch .chip")),
  timerReadout: document.getElementById("timer-readout"),
  timerText: document.getElementById("timer-text"),
  btnDaily: document.getElementById("btn-daily"),
  btnShuffle: document.getElementById("btn-shuffle"),
  btnCustom: document.getElementById("btn-custom"),
  customForm: document.getElementById("custom-form"),
  customInput: document.getElementById("custom-input"),
  customCancel: document.getElementById("custom-cancel"),

  paperHint: document.getElementById("paper-hint"),
  timesUpPill: document.getElementById("times-up-pill"),
  swatches: document.getElementById("swatches"),
  sizeBtns: Array.from(document.querySelectorAll(".size-btn")),
  btnEraser: document.getElementById("btn-eraser"),
  btnUndo: document.getElementById("btn-undo"),
  btnClear: document.getElementById("btn-clear"),
  judgePills: Array.from(document.querySelectorAll(".judge-pill")),
  btnJudge: document.getElementById("btn-judge"),
  judgeBtnLabel: document.getElementById("judge-btn-label"),
  statusMsg: document.getElementById("status-msg"),

  docketEmpty: document.getElementById("docket-empty"),
  verdictCard: document.getElementById("verdict-card"),
  btnDownloadCard: document.getElementById("btn-download-card"),
  vScore: document.getElementById("v-score"),
  vStamp: document.getElementById("v-stamp"),
  vGuess: document.getElementById("v-guess"),
  subRec: document.getElementById("sub-rec"),
  subRecVal: document.getElementById("sub-rec-val"),
  subCre: document.getElementById("sub-cre"),
  subCreVal: document.getElementById("sub-cre-val"),
  subCon: document.getElementById("sub-con"),
  subConVal: document.getElementById("sub-con-val"),
  judgeNotes: document.getElementById("judge-notes"),
  vTip: document.getElementById("v-tip"),
  btnNextRound: document.getElementById("btn-next-round"),
  btnRedraw: document.getElementById("btn-redraw"),
  btnShareText: document.getElementById("btn-share-text"),

  gallerySection: document.getElementById("gallery-section"),
  galleryCount: document.getElementById("gallery-count"),
  galleryStrip: document.getElementById("gallery-strip"),
  btnClearGallery: document.getElementById("btn-clear-gallery"),

  toast: document.getElementById("toast"),
  confetti: document.getElementById("confetti-canvas"),
};

const state = {
  promptIdx: getDailyPromptIndex(),
  customPrompt: null,
  timerDuration: 0,
  timeLeft: 0,
  timerHandle: null,
  judgeMode: "jury",
  busy: false,
  currentResult: null,
  gallery: loadGallery(),
};

const board = new SketchBoard(document.getElementById("draw-canvas"), ({ canUndo, hasInk }) => {
  els.btnUndo.disabled = !canUndo;
  els.paperHint.hidden = hasInk;
  if (hasInk && state.timerDuration > 0 && !state.timerHandle && state.timeLeft === state.timerDuration) {
    startTimer();
  }
});

function loadGallery() {
  try {
    const parsed = JSON.parse(localStorage.getItem(GALLERY_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.slice(0, MAX_GALLERY) : [];
  } catch {
    return [];
  }
}

function saveGallery() {
  try {
    localStorage.setItem(GALLERY_KEY, JSON.stringify(state.gallery.slice(0, MAX_GALLERY)));
  } catch {
    // Storage quota full on small devices.
  }
}

function currentPromptObj() {
  if (state.customPrompt) return { text: state.customPrompt, diff: "Custom", isDaily: false };
  const daily = getDailyPromptIndex();
  const item = PROMPTS[state.promptIdx];
  return { ...item, isDaily: state.promptIdx === daily };
}

function renderPrompt() {
  const p = currentPromptObj();
  els.promptModeTag.textContent = state.customPrompt ? "Custom Case" : p.isDaily ? "Daily Case" : `Case #${state.promptIdx + 1}`;
  els.promptDiffTag.textContent = p.diff;
  els.promptText.textContent = p.text;
}

let toastTimer;
function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.hidden = true;
  }, 2400);
}

function setStatus(msg, isError = false) {
  if (!msg) {
    els.statusMsg.hidden = true;
    els.statusMsg.textContent = "";
    return;
  }
  els.statusMsg.hidden = false;
  els.statusMsg.className = isError ? "status-msg is-error" : "status-msg";
  els.statusMsg.textContent = msg;
}

function updateAuthUI() {
  const connected = Boolean(client.apiKey);
  els.authBanner.hidden = connected;
  if (connected) els.connectWrap.classList.remove("is-pulsing");
}

function promptConnect() {
  els.connectWrap.classList.remove("is-pulsing");
  void els.connectWrap.offsetWidth;
  els.connectWrap.classList.add("is-pulsing");
  els.connectWrap.scrollIntoView({ behavior: "smooth", block: "center" });
  const btn = els.connect?.querySelector("button");
  if (btn) btn.click();
  else showToast("Click Connect Pollinations in the top right.");
}

function stopTimer() {
  if (state.timerHandle) {
    clearInterval(state.timerHandle);
    state.timerHandle = null;
  }
}

function resetTimer(seconds = state.timerDuration) {
  stopTimer();
  state.timerDuration = seconds;
  state.timeLeft = seconds;
  els.timesUpPill.hidden = true;
  board.setLocked(false);

  for (const chip of els.timerChips) {
    chip.classList.toggle("is-active", Number(chip.dataset.seconds) === seconds);
  }

  if (seconds > 0) {
    els.timerReadout.hidden = false;
    els.timerReadout.classList.remove("is-urgent");
    els.timerText.textContent = `${seconds}s`;
  } else {
    els.timerReadout.hidden = true;
  }
}

function startTimer() {
  stopTimer();
  if (state.timerDuration <= 0) return;
  state.timerHandle = setInterval(() => {
    state.timeLeft = Math.max(0, state.timeLeft - 1);
    els.timerText.textContent = `${state.timeLeft}s`;
    els.timerReadout.classList.toggle("is-urgent", state.timeLeft <= 8);
    if (state.timeLeft === 0) {
      stopTimer();
      board.setLocked(true);
      els.timesUpPill.hidden = false;
      showToast("Time's up! Submit your sketch to the jury.");
    }
  }, 1000);
}

function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function launchConfetti() {
  const canvas = els.confetti;
  const ctx = canvas.getContext("2d");
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  const colors = ["#e8553e", "#eab308", "#10b981", "#3b82f6", "#faf6ee"];
  const parts = Array.from({ length: 60 }, () => ({
    x: canvas.width * 0.65 + (Math.random() - 0.5) * 260,
    y: canvas.height * 0.28,
    vx: (Math.random() - 0.5) * 10,
    vy: -Math.random() * 10 - 3,
    size: 5 + Math.random() * 6,
    rot: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.28,
    color: colors[Math.floor(Math.random() * colors.length)],
    life: 1,
  }));
  const step = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    let alive = false;
    for (const p of parts) {
      p.vy += 0.26;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      p.life -= 0.015;
      if (p.life <= 0) continue;
      alive = true;
      ctx.save();
      ctx.globalAlpha = p.life;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.55);
      ctx.restore();
    }
    if (alive) requestAnimationFrame(step);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
  };
  requestAnimationFrame(step);
}

function renderVerdict(entry) {
  state.currentResult = entry;
  const { verdict } = entry;
  const stamp = stampForScore(verdict.score);

  els.docketEmpty.hidden = true;
  els.verdictCard.hidden = false;
  els.btnDownloadCard.hidden = false;

  els.vScore.textContent = String(verdict.score);
  els.vStamp.textContent = stamp.label;
  els.vStamp.style.color = stamp.color;
  els.vStamp.style.borderColor = stamp.color;
  // Re-trigger stamp animation cleanly
  els.vStamp.style.animation = "none";
  void els.vStamp.offsetWidth;
  els.vStamp.style.animation = "";

  els.vGuess.textContent = `"${verdict.guess}"`;
  els.subRec.style.width = `${verdict.recognizability}%`;
  els.subRecVal.textContent = String(verdict.recognizability);
  els.subCre.style.width = `${verdict.creativity}%`;
  els.subCreVal.textContent = String(verdict.creativity);
  els.subCon.style.width = `${verdict.confidence}%`;
  els.subConVal.textContent = String(verdict.confidence);
  els.vTip.textContent = verdict.tip;

  els.judgeNotes.innerHTML = verdict.judges
    .map(
      (j) => `
      <div class="note-item" data-persona="${escapeHtml(j.id)}">
        <div class="note-head">
          <strong>${escapeHtml(j.name)}</strong>
          <span>${j.score}/100</span>
        </div>
        <p>${escapeHtml(j.comment)}</p>
      </div>
    `,
    )
    .join("");
}

function renderGallery() {
  els.gallerySection.hidden = state.gallery.length === 0;
  els.galleryCount.textContent = String(state.gallery.length);
  els.galleryStrip.innerHTML = state.gallery
    .map(
      (entry, i) => `
      <button type="button" class="gal-item" data-idx="${i}" title="View verdict for ${escapeHtml(entry.promptText)}">
        <img src="${entry.thumb}" alt="${escapeHtml(entry.promptText)}" />
        <div class="gal-meta">
          <span class="gal-prompt">${escapeHtml(entry.promptText)}</span>
          <span class="gal-score">${entry.verdict.score}</span>
        </div>
      </button>
    `,
    )
    .join("");

  els.galleryStrip.querySelectorAll(".gal-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.idx);
      const item = state.gallery[idx];
      if (!item) return;
      renderVerdict({ ...item, imageUrl: item.thumb });
      els.verdictCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  });
}

function buildSwatches() {
  els.swatches.innerHTML = SWATCHES.map(
    (s, idx) => `
      <button
        type="button"
        class="swatch${idx === 0 ? " is-active" : ""}"
        data-hex="${s.hex}"
        title="${s.label}"
        aria-label="${s.label} marker"
        style="background:${s.hex};"
      ></button>
    `,
  ).join("");

  els.swatches.querySelectorAll(".swatch").forEach((btn) => {
    btn.addEventListener("click", () => {
      board.setColor(btn.dataset.hex);
      els.btnEraser.classList.remove("is-active");
      els.swatches.querySelectorAll(".swatch").forEach((s) => s.classList.remove("is-active"));
      btn.classList.add("is-active");
    });
  });
}

function startNewRound(nextPromptIdx = null, custom = null) {
  if (custom !== null) {
    state.customPrompt = custom;
  } else if (nextPromptIdx !== null) {
    state.customPrompt = null;
    state.promptIdx = nextPromptIdx;
  }
  board.clear();
  resetTimer(state.timerDuration);
  els.judgeBtnLabel.textContent = "Submit to Jury";
  setStatus("");
  renderPrompt();
}

async function handleJudgeSubmit() {
  if (state.busy) return;
  if (!client.apiKey) {
    promptConnect();
    return;
  }
  if (!board.hasInk) {
    setStatus("Sketch at least one line before summoning the jury!", true);
    return;
  }

  stopTimer();
  state.busy = true;
  els.btnJudge.disabled = true;
  els.judgeBtnLabel.textContent = "Judging sketch…";
  setStatus("");

  let failed = false;
  try {
    const promptText = currentPromptObj().text;
    const imageDataUrl = board.exportForVision();
    const verdict = await client.judgeSketch({
      promptText,
      imageDataUrl,
      judgeMode: state.judgeMode,
    });
    const thumb = board.exportThumbnail();
    const entry = { promptText, imageUrl: imageDataUrl, thumb, verdict, at: Date.now() };
    state.gallery.unshift({ promptText, thumb, verdict, at: entry.at });
    state.gallery = state.gallery.slice(0, MAX_GALLERY);
    saveGallery();
    renderGallery();
    renderVerdict(entry);
    els.usageText.textContent = client.getUsageText();
    if (verdict.score >= 75) launchConfetti();
  } catch (err) {
    failed = true;
    els.usageText.textContent = client.getUsageText();
    setStatus(err.message || "Could not reach the jury. Try again.", true);
  } finally {
    state.busy = false;
    els.btnJudge.disabled = false;
    els.judgeBtnLabel.textContent = failed ? "Try Again" : "Submit to Jury";
  }
}

// Wire events
buildSwatches();
renderPrompt();
renderGallery();
updateAuthUI();

els.ctaConnect.addEventListener("click", promptConnect);
els.modelSelect.addEventListener("change", () => {
  client.setModel(els.modelSelect.value);
  showToast(`Judge model: ${MODELS[client.model]?.label || client.model}`);
});

if (els.connect) {
  const syncKey = () => {
    client.setApiKey(els.connect.apiKey || null);
    updateAuthUI();
  };
  els.connect.addEventListener("change", syncKey);
  customElements.whenDefined("polli-connect").then(syncKey);
}

els.sizeBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    board.setSize(Number(btn.dataset.size));
    els.sizeBtns.forEach((b) => b.classList.remove("is-active"));
    btn.classList.add("is-active");
  });
});

els.btnEraser.addEventListener("click", () => {
  const active = board.toggleEraser();
  els.btnEraser.classList.toggle("is-active", active);
});

els.btnUndo.addEventListener("click", () => board.undo());
els.btnClear.addEventListener("click", () => {
  board.clear();
  resetTimer(state.timerDuration);
  setStatus("");
});

window.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && document.activeElement?.tagName !== "INPUT") {
    e.preventDefault();
    board.undo();
  }
});

els.judgePills.forEach((pill) => {
  pill.addEventListener("click", () => {
    state.judgeMode = pill.dataset.judge;
    els.judgePills.forEach((p) => p.classList.remove("is-active"));
    pill.classList.add("is-active");
  });
});

els.timerChips.forEach((chip) => {
  chip.addEventListener("click", () => resetTimer(Number(chip.dataset.seconds)));
});

els.btnDaily.addEventListener("click", () => startNewRound(getDailyPromptIndex()));
els.btnShuffle.addEventListener("click", () => {
  let next = Math.floor(Math.random() * PROMPTS.length);
  if (next === state.promptIdx && !state.customPrompt) next = (next + 1) % PROMPTS.length;
  startNewRound(next);
});

els.btnCustom.addEventListener("click", () => {
  els.customForm.hidden = false;
  els.customInput.focus();
});
els.customCancel.addEventListener("click", () => {
  els.customForm.hidden = true;
});
els.customForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const value = els.customInput.value.trim();
  if (!value) return;
  els.customForm.hidden = true;
  els.customInput.value = "";
  startNewRound(null, value);
});

els.btnJudge.addEventListener("click", handleJudgeSubmit);
els.btnNextRound.addEventListener("click", () => {
  startNewRound((state.promptIdx + 1) % PROMPTS.length);
});
els.btnRedraw.addEventListener("click", () => startNewRound());
els.btnDownloadCard.addEventListener("click", async () => {
  if (!state.currentResult) return;
  try {
    await downloadVerdictPoster(state.currentResult);
    showToast("Verdict poster saved!");
  } catch {
    showToast("Could not export poster.");
  }
});
els.btnShareText.addEventListener("click", async () => {
  if (!state.currentResult) return;
  const { promptText, verdict } = state.currentResult;
  const stamp = stampForScore(verdict.score).label;
  const lead = verdict.judges[0];
  const txt = `SketchCourt — "${promptText}"\n${verdict.score}/100 · ${stamp}\nSaw: "${verdict.guess}"\n${lead ? `${lead.name}: ${lead.comment}` : ""}`;
  try {
    await navigator.clipboard.writeText(txt);
    showToast("Verdict copied!");
  } catch {
    showToast("Could not copy verdict.");
  }
});

els.btnClearGallery.addEventListener("click", () => {
  state.gallery = [];
  saveGallery();
  renderGallery();
});
