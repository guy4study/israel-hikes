// ---------------- היסטוריית חיפושים והשלמה אוטומטית ----------------
// כל חיפוש שהצליח נשמר בדפדפן (localStorage) – עד 10 אחרונים.
// בזמן ההקלדה מוצעות השלמות: קודם חיפושים קודמים שמתאימים, ואחריהם שמות מקומות מהרשימה (places.js).
// ההיסטוריה נשמרת רק בדפדפן הזה (במחשב או בטלפון בנפרד) ולא נשלחת לשום מקום.

const HISTORY_KEY = "israel-hikes.search-history";
const HISTORY_MAX = 10;        // כמה חיפושים לזכור
const SUGGEST_MAX = 8;         // כמה הצעות להציג ברשימה

const placeInput = document.getElementById("place-input");
const suggestList = document.getElementById("place-suggestions");
let suggestItems = [];         // ההצעות שמוצגות כרגע: { text, kind: "history" | "place" }
let activeIndex = -1;          // ההצעה המסומנת במקלדת

// ---- שמירה וקריאה (עטוף ב-try כי בחלון פרטי או בחסימת עוגיות זה יכול להיכשל) ----
function loadHistory() {
  try {
    const list = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    return Array.isArray(list) ? list.filter((s) => typeof s === "string") : [];
  } catch {
    return [];
  }
}

function saveHistory(list) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, HISTORY_MAX)));
  } catch {
    // אין גישה לאחסון – פשוט לא זוכרים
  }
}

// נקרא מ-app.js אחרי חיפוש שמצא את המקום
function rememberSearch(query) {
  const text = query.trim();
  if (!text) return;
  const rest = loadHistory().filter((s) => s.toLowerCase() !== text.toLowerCase());
  saveHistory([text, ...rest]);
}

function forgetSearch(text) {
  saveHistory(loadHistory().filter((s) => s !== text));
}

// ---- חישוב ההצעות ----
const normalize = (s) => s.trim().toLowerCase().replace(/['"״׳]/g, "");

function buildSuggestions(typed) {
  const q = normalize(typed);
  const history = loadHistory();

  // תיבה ריקה: החיפושים האחרונים
  if (!q) return history.slice(0, SUGGEST_MAX).map((text) => ({ text, kind: "history" }));

  // קודם מה שמתחיל במה שהוקלד, אחר כך מה שמכיל אותו (רק מ-2 אותיות, כדי ש"ת" לא יציע את "צפת")
  const rank = (s) => (normalize(s).startsWith(q) ? 0 : q.length >= 2 && normalize(s).includes(q) ? 1 : 2);
  const fromHistory = history
    .filter((s) => rank(s) < 2 && normalize(s) !== q)
    .sort((a, b) => rank(a) - rank(b))
    .map((text) => ({ text, kind: "history" }));

  const seen = new Set(history.map(normalize));
  const fromPlaces = Object.keys(PLACES)
    .filter((name) => normalize(name).startsWith(q) && normalize(name) !== q && !seen.has(normalize(name)))
    .sort((a, b) => a.length - b.length)
    .map((text) => ({ text, kind: "place" }));

  return [...fromHistory, ...fromPlaces].slice(0, SUGGEST_MAX);
}

// ---- תצוגת הרשימה ----
function renderSuggestions() {
  suggestItems = buildSuggestions(placeInput.value);
  activeIndex = -1;
  if (suggestItems.length === 0) return closeSuggestions();

  const isRecent = !normalize(placeInput.value);
  suggestList.innerHTML =
    (isRecent ? '<li class="suggest-head" role="presentation">חיפושים אחרונים</li>' : "") +
    suggestItems.map((item, i) => `
      <li id="suggest-${i}" class="suggest-item" role="option" aria-selected="false" data-index="${i}">
        <span class="suggest-icon" aria-hidden="true">${item.kind === "history" ? "🕘" : "📍"}</span>
        <span class="suggest-text">${escapeHtml(item.text)}</span>
        ${item.kind === "history"
          ? `<button type="button" class="suggest-remove" data-remove="${i}" aria-label="הסרה מההיסטוריה: ${escapeHtml(item.text)}">×</button>`
          : ""}
      </li>`).join("") +
    (isRecent ? '<li class="suggest-clear" role="presentation"><button type="button" data-clear>נקה היסטוריה</button></li>' : "");

  suggestList.hidden = false;
  placeInput.setAttribute("aria-expanded", "true");
}

function closeSuggestions() {
  suggestList.hidden = true;
  suggestList.innerHTML = "";
  suggestItems = [];
  activeIndex = -1;
  placeInput.setAttribute("aria-expanded", "false");
  placeInput.removeAttribute("aria-activedescendant");
}

function highlight(index) {
  const items = suggestList.querySelectorAll(".suggest-item");
  items.forEach((el, i) => el.setAttribute("aria-selected", i === index ? "true" : "false"));
  activeIndex = index;
  if (index >= 0) {
    placeInput.setAttribute("aria-activedescendant", `suggest-${index}`);
    items[index].scrollIntoView({ block: "nearest" });
  } else {
    placeInput.removeAttribute("aria-activedescendant");
  }
}

// בחירת הצעה: ממלאים את התיבה ומחפשים מיד
function chooseSuggestion(index) {
  const item = suggestItems[index];
  if (!item) return;
  placeInput.value = item.text;
  closeSuggestions();
  document.getElementById("search-form").requestSubmit();
}

// ---- אירועים ----
placeInput.addEventListener("input", renderSuggestions);
placeInput.addEventListener("focus", renderSuggestions);
placeInput.addEventListener("blur", () => setTimeout(closeSuggestions, 120));

placeInput.addEventListener("keydown", (event) => {
  if (suggestList.hidden) {
    if (event.key === "ArrowDown") renderSuggestions();
    return;
  }
  if (event.key === "ArrowDown") {
    event.preventDefault();
    highlight((activeIndex + 1) % suggestItems.length);
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    highlight(activeIndex <= 0 ? suggestItems.length - 1 : activeIndex - 1);
  } else if (event.key === "Enter" && activeIndex >= 0) {
    event.preventDefault();
    chooseSuggestion(activeIndex);
  } else if (event.key === "Escape") {
    closeSuggestions();
  }
});

// mousedown (ולא click) כדי שהבחירה תקרה לפני שהתיבה מאבדת פוקוס
suggestList.addEventListener("mousedown", (event) => {
  event.preventDefault();
  const removeBtn = event.target.closest("[data-remove]");
  if (removeBtn) {
    forgetSearch(suggestItems[+removeBtn.dataset.remove].text);
    renderSuggestions();
    return;
  }
  if (event.target.closest("[data-clear]")) {
    saveHistory([]);
    closeSuggestions();
    return;
  }
  const item = event.target.closest(".suggest-item");
  if (item) chooseSuggestion(+item.dataset.index);
});

// אחרי שליחת החיפוש – סוגרים את הרשימה
document.getElementById("search-form").addEventListener("submit", closeSuggestions);
