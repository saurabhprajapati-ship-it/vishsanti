const STORAGE_KEY = "vishsanti_edits_v1";
const THEME_KEY = "smartClassTheme";

const themes = [
  { id: "royal", name: "Royal Blue" },
  { id: "black", name: "Pure Black" },
  { id: "green", name: "Disha Green" },
  { id: "cyber", name: "Cyber Dark" },
  { id: "gold", name: "Warm Gold" }
];

const state = {
  slides: [],
  index: 0,
  panel: null,
  saveTimer: null,
  theme: localStorage.getItem(THEME_KEY) || "royal"
};

const els = {
  content: document.getElementById("slideContent"),
  slideMeter: document.getElementById("slideMeter"),
  progress: document.getElementById("progressFill"),
  prev: document.getElementById("prevBtn"),
  next: document.getElementById("nextBtn"),
  fullscreen: document.getElementById("fullscreenBtn"),
  panel: document.getElementById("sidePanel"),
  panelTitle: document.getElementById("panelTitle"),
  panelEyebrow: document.getElementById("panelEyebrow"),
  panelBody: document.getElementById("panelBody"),
  closePanel: document.getElementById("closePanel"),
  railButtons: document.querySelectorAll(".rail-button[data-panel]")
};

const importantTerms = [];

document.body.dataset.theme = themes.some((theme) => theme.id === state.theme) ? state.theme : "royal";
updateSmartScale();

async function loadSlides() {
  try {
    const response = await fetch("slides.json", { cache: "no-store" });
    if (!response.ok) throw new Error("slides.json not found");
    state.slides = await response.json();
    applySavedEdits();
    renderSlide();
  } catch (error) {
    els.content.innerHTML = "<p class=\"teaching-line\">Presentation को local server से खोलें ताकि slides.json load हो सके।</p>";
  }
}

function applySavedEdits() {
  const edits = readStoredEdits();
  state.slides.forEach((slide) => {
    const editedContent = edits[String(slide.id)];
    if (editedContent) {
      slide.content = editedContent;
    }
  });
}

function readStoredEdits() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

function persistSlideContent(slide) {
  const edits = readStoredEdits();
  edits[String(slide.id)] = slide.content;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(edits));
}

function renderSlide() {
  if (state.slides.length === 0) return;
  const slide = currentSlide();
  renderSlideContentOnly(slide);

  const total = state.slides.length;
  els.slideMeter.textContent = `${state.index + 1}/${total}`;
  els.slideMeter.setAttribute("aria-label", `Slide ${state.index + 1} of ${total}`);
  els.progress.style.width = `${((state.index + 1) / total) * 100}%`;
  els.prev.disabled = state.index === 0;
  els.next.disabled = state.index === total - 1;

  if (state.panel) renderPanel(state.panel);
}

function currentSlide() {
  return state.slides[state.index];
}

function renderSlideContentOnly(slide) {
  let html = "";
  
  // Rule: 1st slide MUST explicitly show the Chapter Name at the top
  if (state.index === 0) {
    const chapterName = "त्रयोदशः पाठः - विश्वशान्तिः";
    html += `<h2 class="slide-title" style="text-align: center; margin-bottom: clamp(16px, calc(24px * var(--smart-scale)), 32px); color: var(--accent-2);">${chapterName}</h2>`;
  } else if (slide.title) {
    // Other slides show their slide title
    html += `<h2 class="slide-title">${slide.title}</h2>`;
  }
  
  if (Array.isArray(slide.content)) {
    slide.content.forEach((line) => {
      const cleanLine = line.trim();
      if (!cleanLine) return;
      
      // Check if this slide contains any Sanskrit verses (shlokas)
      const isPoetrySlide = Array.isArray(slide.content) && slide.content.some(l => {
        const cl = l.trim();
        return cl.includes("॥") || (cl.includes("।") && cl.length < 60);
      });
      
      // Sanskrit Shlokas and dialogue centering rule:
      // On a poetry slide, any line that is relatively short (length < 80) must be center-aligned
      // to keep all parts of the shloka and its short introductory dialogue symmetrically centered.
      // Lines with explicit verse marks (॥ or ।) are always centered.
      const isShloka = cleanLine.includes("॥") || 
                       (cleanLine.includes("।") && cleanLine.length < 75) ||
                       (isPoetrySlide && cleanLine.length < 80);
      
      if (isShloka) {
        html += `<p class="teaching-line shloka-line" style="text-align: center; font-weight: 800; color: var(--accent-2); margin-bottom: clamp(12px, calc(16px * var(--smart-scale)), 22px); display: block; width: 100%;">${cleanLine}</p>`;
      } else {
        html += `<p class="teaching-line">${cleanLine}</p>`;
      }
    });
  } else if (typeof slide.content === "string") {
    html += slide.content;
  }
  
  els.content.innerHTML = html;
  
  // Re-trigger the enterSlide animation by cloning and replacing
  const newContent = els.content.cloneNode(true);
  els.content.parentNode.replaceChild(newContent, els.content);
  els.content = newContent; // Update reference
}

function openPanel(type) {
  state.panel = type;
  renderPanel(type);
  els.panel.classList.add("open");
  els.panel.setAttribute("aria-hidden", "false");
  els.railButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.panel === type);
  });
}

function closePanel() {
  state.panel = null;
  els.panel.classList.remove("open");
  els.panel.setAttribute("aria-hidden", "true");
  els.railButtons.forEach((button) => button.classList.remove("active"));
}

function renderPanel(type) {
  const slide = currentSlide();
  const labels = {
    summary: "Summary",
    mcqs: "Objective Questions",
    subjectives: "Subjective Questions",
    edit: "Edit Slide Text",
    themes: "Theme Switcher"
  };

  els.panelEyebrow.textContent = type === "themes" ? "System Theme" : `Slide ${slide.id || (state.index + 1)}`;
  els.panelTitle.textContent = labels[type];
  els.panelBody.innerHTML = "";

  if (type === "summary") {
    const box = document.createElement("div");
    box.className = "summary-text";
    box.innerHTML = slide.summary || "सारांश उपलब्ध नहीं है।";
    els.panelBody.appendChild(box);
    return;
  }

  if (type === "mcqs") {
    renderMcqs(slide);
    return;
  }

  if (type === "subjectives") {
    renderSubjectives(slide);
    return;
  }

  if (type === "themes") {
    renderThemes();
    return;
  }

  renderEditor(slide);
}

function renderMcqs(slide) {
  if (!slide.mcqs || !slide.mcqs.length) {
    els.panelBody.innerHTML = "<div class=\"summary-text\">इस slide से कोई सार्थक MCQ आवश्यक नहीं है।</div>";
    return;
  }

  slide.mcqs.forEach((mcq, index) => {
    const card = document.createElement("article");
    card.className = "mcq-card";

    const question = document.createElement("h3");
    question.textContent = `${index + 1}. ${mcq.question || mcq.q}`;
    card.appendChild(question);

    const correctIdx = mcq.correctIndex !== undefined ? mcq.correctIndex : mcq.ans;
    const correctAnswer = mcq.options[correctIdx];

    mcq.options.forEach((option) => {
      const button = document.createElement("button");
      button.className = "option-button";
      button.textContent = option;
      button.addEventListener("click", () => selectOption(card, button, option, correctAnswer, mcq.explanation));
      card.appendChild(button);
    });

    els.panelBody.appendChild(card);
  });
}

function renderSubjectives(slide) {
  if (!slide.subjective || slide.subjective.length === 0) {
    els.panelBody.innerHTML = "<div class=\"summary-text\">प्रश्न उपलब्ध नहीं हैं।</div>";
    return;
  }

  const list = document.createElement("div");
  list.className = "subjective-list";
  
  slide.subjective.forEach((q, idx) => {
    const item = document.createElement("div");
    const questionText = q.question || q.q;
    const answerText = q.answer || q.a;
    item.innerHTML = `<strong>प्रश्न ${idx + 1}: ${questionText}</strong><br><span style="color: var(--muted); margin-top:12px; display:block;"><strong>उत्तर:</strong> ${answerText}</span>`;
    list.appendChild(item);
  });
  
  els.panelBody.appendChild(list);
}

function renderEditor(slide) {
  const wrapper = document.createElement("div");
  wrapper.className = "edit-box";

  const textarea = document.createElement("textarea");
  textarea.className = "edit-area";
  // Join array elements with newlines for cleaner text editing
  textarea.value = Array.isArray(slide.content) ? slide.content.join("\n") : slide.content;
  textarea.setAttribute("aria-label", "Edit current slide text");

  const actions = document.createElement("div");
  actions.className = "edit-actions";

  const status = document.createElement("span");
  status.className = "save-status";
  status.textContent = "Live edit ready";

  const saveButton = document.createElement("button");
  saveButton.className = "save-button";
  saveButton.textContent = "Save";

  const getEditedContent = () => {
    if (Array.isArray(slide.content)) {
      return textarea.value.split("\n").map(l => l.trim()).filter(Boolean);
    }
    return textarea.value;
  };

  const save = () => {
    slide.content = getEditedContent();
    persistSlideContent(slide);
    renderSlideContentOnly(slide);
    status.textContent = "Saved";
  };

  textarea.addEventListener("input", () => {
    clearTimeout(state.saveTimer);
    slide.content = getEditedContent();
    renderSlideContentOnly(slide);
    status.textContent = "Editing...";
    state.saveTimer = setTimeout(save, 500);
  });

  saveButton.addEventListener("click", save);
  actions.append(status, saveButton);
  wrapper.append(textarea, actions);
  els.panelBody.appendChild(wrapper);
  textarea.focus();
}

function renderThemes() {
  const list = document.createElement("div");
  list.className = "theme-list";

  themes.forEach((theme) => {
    const button = document.createElement("button");
    button.className = `theme-option${document.body.dataset.theme === theme.id ? " active" : ""}`;
    button.type = "button";
    button.innerHTML = `<span class="theme-name">${theme.name}</span><span class="theme-swatch ${theme.id}"></span>`;
    button.addEventListener("click", () => setTheme(theme.id));
    list.appendChild(button);
  });

  els.panelBody.appendChild(list);
}

function setTheme(themeId) {
  state.theme = themeId;
  document.body.dataset.theme = themeId;
  localStorage.setItem(THEME_KEY, themeId);
  if (state.panel === "themes") renderPanel("themes");
}

function selectOption(card, selectedButton, selected, answer, explanation) {
  card.querySelectorAll(".option-button").forEach((button) => {
    button.disabled = true;
    if (button.textContent === answer) button.classList.add("correct");
  });

  if (selected !== answer) selectedButton.classList.add("incorrect");

  const chip = document.createElement("div");
  chip.className = "answer-chip";
  chip.style.display = "flex";
  chip.style.flexDirection = "column";
  chip.style.alignItems = "flex-start";
  chip.style.gap = "8px";
  
  const correctText = document.createElement("span");
  correctText.textContent = `सही उत्तर: ${answer}`;
  chip.appendChild(correctText);
  
  if (explanation) {
    const expText = document.createElement("span");
    expText.style.color = "var(--ink)";
    expText.style.fontSize = "15px";
    expText.style.fontWeight = "normal";
    expText.textContent = `व्याख्या: ${explanation}`;
    chip.appendChild(expText);
  }
  
  card.appendChild(chip);
}

function goToSlide(targetIndex) {
  if (targetIndex < 0 || targetIndex >= state.slides.length) return;
  state.index = targetIndex;
  renderSlide();
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.();
  } else {
    document.exitFullscreen?.();
  }
}

function updateSmartScale() {
  const width = window.innerWidth || 1280;
  const height = window.innerHeight || 720;
  const diagonalFactor = Math.sqrt((width * height) / (1920 * 1080));
  const widthFactor = width / 1920;
  const heightFactor = height / 1080;
  const rawScale = (diagonalFactor * 0.5) + (Math.min(widthFactor, heightFactor) * 0.5);
  const smartScale = Math.min(1.18, Math.max(0.82, rawScale));
  document.documentElement.style.setProperty("--smart-scale", smartScale.toFixed(3));
  document.documentElement.dataset.viewport = `${width}x${height}`;
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\"", "&quot;")
    .replaceAll("'", "&#039;");
}

els.prev.addEventListener("click", () => goToSlide(state.index - 1));
els.next.addEventListener("click", () => goToSlide(state.index + 1));
els.fullscreen.addEventListener("click", toggleFullscreen);
els.closePanel.addEventListener("click", closePanel);

els.railButtons.forEach((button) => {
  button.addEventListener("click", () => {
    if (state.panel === button.dataset.panel) closePanel();
    else openPanel(button.dataset.panel);
  });
});

document.addEventListener("keydown", (event) => {
  if (event.target.matches("textarea")) return;
  if (event.key === "ArrowRight") goToSlide(state.index + 1);
  if (event.key === "ArrowLeft") goToSlide(state.index - 1);
  if (event.key === "Escape" && state.panel) closePanel();
  if (event.key.toLowerCase() === "f") toggleFullscreen();
});

window.addEventListener("resize", updateSmartScale);
window.addEventListener("orientationchange", () => {
  setTimeout(updateSmartScale, 120);
});

document.addEventListener("fullscreenchange", () => {
  setTimeout(updateSmartScale, 120);
});

loadSlides();
