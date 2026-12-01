// ---------------- "הטיולים שלי": התחברות עם Google והערות על מסלולים ----------------
// התחברות: Firebase Authentication עם Google (SSO).
// מסד נתונים: Cloud Firestore. כל מסלול שמור הוא מסמך ב- users/{uid}/plans/{placeId},
// כך שלכל משתמש יש רשימה משלו. כללי האבטחה (firestore.rules) מבטיחים שרק הוא רואה ועורך אותה.
// הקובץ נטען כ-module (type="module") כי ספריית Firebase מגיעה כמודולים.

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import {
  getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut,
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import {
  getFirestore, collection, doc, setDoc, deleteDoc, onSnapshot, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

const NOTE_MAX = 2000; // אותה מגבלה כמו בכללי האבטחה

const authBox = document.getElementById("auth");
const plansSection = document.getElementById("my-plans");
const dialog = document.getElementById("plan-dialog");
const dialogForm = document.getElementById("plan-form");

let user = null;
let plans = new Map();          // planId -> נתוני המסלול השמור
let stopListening = null;       // מפסיק את ההאזנה לרשימה (בהתנתקות)
let editing = null;             // המסלול שפתוח כרגע בחלון העריכה

if (typeof FIREBASE_CONFIG === "undefined" || !FIREBASE_CONFIG) {
  // Firebase עוד לא הוגדר (config.js) – האתר עובד כרגיל, בלי התחברות
  console.info("FIREBASE_CONFIG is not set – sign-in and 'my trips' are disabled.");
} else {
  start();
}

function start() {
  const app = initializeApp(FIREBASE_CONFIG);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" }); // תמיד לשאול איזה חשבון

  const plansRef = () => collection(db, "users", user.uid, "plans");

  // ---- התחברות / התנתקות ----
  authBox.hidden = false;
  renderAuth();

  async function signIn() {
    try {
      await signInWithPopup(auth, provider);
      return true;
    } catch (err) {
      if (err.code !== "auth/popup-closed-by-user" && err.code !== "auth/cancelled-popup-request") {
        console.error("Sign-in failed:", err);
        alertInline("ההתחברות נכשלה. אם נפתח חלון קופץ – אשרו אותו בדפדפן ונסו שוב.");
      }
      return false;
    }
  }

  authBox.addEventListener("click", (event) => {
    if (event.target.closest("[data-sign-in]")) signIn();
    if (event.target.closest("[data-sign-out]")) signOut(auth);
  });

  onAuthStateChanged(auth, (u) => {
    user = u;
    if (stopListening) { stopListening(); stopListening = null; }
    plans = new Map();
    renderAuth();
    if (user) {
      // האזנה חיה: שינוי במחשב אחד מופיע מיד גם בטלפון
      stopListening = onSnapshot(plansRef(), (snap) => {
        plans = new Map(snap.docs.map((d) => [d.id, d.data()]));
        renderPlans();
        updatePlanButtons();
      }, (err) => {
        console.error("Plans listener failed:", err);
        plansSection.innerHTML = '<p class="plans-error">לא ניתן לטעון את הטיולים שלך כרגע.</p>';
      });
    } else {
      renderPlans();
      updatePlanButtons();
    }
  });

  // ---- כפתור "לתוכניות שלי" בכרטיסי המסלולים ----
  document.addEventListener("hikes:rendered", updatePlanButtons);
  document.getElementById("results").addEventListener("click", async (event) => {
    const btn = event.target.closest(".btn-plan");
    if (!btn) return;
    if (!user && !(await signIn())) return;
    const d = btn.dataset;
    openEditor(d.planId, plans.get(d.planId) || {
      name: d.name, lat: +d.lat, lng: +d.lng, mapsUri: d.maps, note: "", date: "",
    });
  });

  // ---- רשימת "הטיולים שלי" ----
  plansSection.addEventListener("click", (event) => {
    const edit = event.target.closest("[data-edit]");
    if (edit) openEditor(edit.dataset.edit, plans.get(edit.dataset.edit));
  });

  // ---- חלון העריכה ----
  dialogForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const action = event.submitter?.value;
    if (action === "cancel") return dialog.close();
    const ref = doc(plansRef(), editing.id);
    setBusy(true);
    try {
      if (action === "delete") {
        await deleteDoc(ref);
      } else {
        const existing = plans.get(editing.id);
        await setDoc(ref, {
          name: editing.data.name.slice(0, 200),
          lat: Number(editing.data.lat) || 0,
          lng: Number(editing.data.lng) || 0,
          mapsUri: (editing.data.mapsUri || "").slice(0, 500),
          note: dialogForm.note.value.slice(0, NOTE_MAX),
          date: dialogForm.date.value || "",
          createdAt: existing?.createdAt || serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      dialog.close();
    } catch (err) {
      console.error("Save failed:", err);
      document.getElementById("plan-error").textContent = "השמירה נכשלה. בדקו את החיבור ונסו שוב.";
    } finally {
      setBusy(false);
    }
  });

  function openEditor(id, data) {
    if (!id) return;
    editing = { id, data };
    document.getElementById("plan-title").textContent = data.name;
    dialogForm.note.value = data.note || "";
    dialogForm.date.value = data.date || "";
    dialogForm.querySelector('[value="delete"]').hidden = !plans.has(id);
    document.getElementById("plan-error").textContent = "";
    updateCounter();
    dialog.showModal();
    dialogForm.note.focus();
  }
}

// ---------------- תצוגה ----------------
function renderAuth() {
  if (!user) {
    authBox.innerHTML = '<button type="button" class="auth-btn" data-sign-in>התחברות עם Google</button>';
    return;
  }
  const first = escapeHtml((user.displayName || user.email || "").split(" ")[0]);
  const photo = user.photoURL
    ? `<img src="${escapeHtml(user.photoURL)}" alt="" referrerpolicy="no-referrer" />`
    : `<span class="avatar-letter">${first.slice(0, 1)}</span>`;
  authBox.innerHTML = `
    <span class="auth-user">${photo}<span>שלום, ${first}</span></span>
    <button type="button" class="auth-link" data-sign-out>התנתקות</button>`;
}

function renderPlans() {
  plansSection.hidden = !user;
  if (!user) { plansSection.innerHTML = ""; return; }

  // קודם טיולים עם תאריך (הקרוב ראשון), אחר כך בלי תאריך (האחרון שעודכן ראשון)
  const list = [...plans.entries()].sort(([, a], [, b]) =>
    (a.date ? 0 : 1) - (b.date ? 0 : 1) ||
    (a.date && b.date ? a.date.localeCompare(b.date) : 0) ||
    (b.updatedAt?.seconds || 0) - (a.updatedAt?.seconds || 0));

  const today = new Date().toISOString().slice(0, 10);
  plansSection.innerHTML = `
    <h2>הטיולים שלי</h2>
    ${list.length === 0
      ? '<p class="plans-empty">עוד אין כאן טיולים. חפשו מקום ולחצו "＋ לתוכניות שלי" על מסלול שמעניין אתכם.</p>'
      : `<div class="plans-grid">${list.map(([id, p]) => `
          <article class="plan${p.date && p.date < today ? " plan-past" : ""}">
            <div class="plan-head">
              <h3>${escapeHtml(p.name)}</h3>
              ${p.date ? `<span class="plan-date">${formatDate(p.date)}</span>` : '<span class="plan-date plan-nodate">בלי תאריך</span>'}
            </div>
            ${p.note ? `<p class="plan-note">${escapeHtml(p.note)}</p>` : '<p class="plan-note plan-empty-note">אין הערות עדיין</p>'}
            <div class="plan-actions">
              <button type="button" class="btn" data-edit="${escapeHtml(id)}">עריכה</button>
              ${p.mapsUri ? `<a class="btn" href="${escapeHtml(p.mapsUri)}" target="_blank" rel="noopener">Google Maps</a>` : ""}
            </div>
          </article>`).join("")}</div>`}`;
}

// כפתורי "לתוכניות שלי" בכרטיסים: מוצגים תמיד כשההתחברות זמינה, ומסמנים מסלולים ששמורים
function updatePlanButtons() {
  document.querySelectorAll(".btn-plan").forEach((btn) => {
    btn.hidden = !btn.dataset.planId;
    const saved = plans.has(btn.dataset.planId);
    btn.classList.toggle("is-saved", saved);
    btn.textContent = saved ? "✓ בתוכניות שלי" : "＋ לתוכניות שלי";
  });
}

function formatDate(iso) {
  const d = new Date(iso + "T12:00");
  return d.toLocaleDateString("he-IL", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

function updateCounter() {
  document.getElementById("note-count").textContent = `${dialogForm.note.value.length}/${NOTE_MAX}`;
}
dialogForm.note.addEventListener("input", updateCounter);

function setBusy(busy) {
  dialogForm.querySelectorAll("button").forEach((b) => { b.disabled = busy; });
}

function alertInline(message) {
  const el = document.getElementById("auth-message");
  el.textContent = message;
  setTimeout(() => { el.textContent = ""; }, 6000);
}
