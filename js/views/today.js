import { getState, commitState, CATEGORIES } from "../state.js";
import { todayKey, daysUntil, escapeHtml } from "../utils.js";
import { showToast } from "../toast.js";

let selectedDate = new Date();

function getSelectedKey() {
  return todayKey(selectedDate);
}

function ensureDailyLog(state, key) {
  if (!state.dailyLogs) state.dailyLogs = {};
  if (!state.dailyLogs[key]) {
    state.dailyLogs[key] = { water: 0, move: 0, sleep: 7.5, mood: 4, energy: 4, line: "" };
  }
  return state.dailyLogs[key];
}

function getLast7Days(baseDate) {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(baseDate);
    d.setDate(d.getDate() - i);
    days.push({
      key: todayKey(d),
      label: d.toLocaleDateString("en-US", { weekday: "short" })
    });
  }
  return days;
}

function getDayLivedPercent() {
  const now = new Date();
  const isToday = todayKey(selectedDate) === todayKey(now);
  if (!isToday) return selectedDate < now ? 100 : 0;
  const mins = now.getHours() * 60 + now.getMinutes();
  return Math.round((mins / 1440) * 100);
}

export function renderToday(mount, onHeaderRefresh) {
  const s = getState();
  const key = getSelectedKey();
  const log = ensureDailyLog(s, key);
  const last7 = getLast7Days(selectedDate);
  const livedPct = getDayLivedPercent();
  const circ = 2 * Math.PI * 38;
  const dashOffset = circ - (livedPct / 100) * circ;

  const habitCount = Math.max(1, s.habits.length);
  const habitBars = last7.map(d => {
    const doneCount = s.habits.filter(h => (h.history || []).includes(d.key)).length;
    const pct = Math.round((doneCount / habitCount) * 100);
    return { ...d, pct };
  });
  const habitAvg = Math.round(habitBars.reduce((sum, b) => sum + b.pct, 0) / 7);

  const sleepBars = last7.map(d => {
    const val = Number(s.dailyLogs?.[d.key]?.sleep ?? 0);
    return { ...d, val };
  });
  const loggedSleep = sleepBars.filter(b => b.val > 0);
  const sleepAvg = loggedSleep.length
    ? (loggedSleep.reduce((a, b) => a + b.val, 0) / loggedSleep.length).toFixed(1)
    : "0.0";

  const dateLabel = selectedDate.toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric"
  });

  mount.innerHTML = `
    <div class="bento-today">
      <!-- Date & Day Lived Ring -->
      <div class="glass card span-4 date-card">
        <div class="card-top">
          <button id="day-prev" class="btn-mini" title="Previous day">&lt;</button>
          <div style="text-align:center;">
            <div class="eyebrow">${key === todayKey() ? "Today" : "Viewing"}</div>
            <div class="card-title">${escapeHtml(dateLabel)}</div>
          </div>
          <button id="day-next" class="btn-mini" title="Next day">&gt;</button>
        </div>
        <div class="ring-row">
          <svg width="92" height="92" viewBox="0 0 92 92">
            <circle cx="46" cy="46" r="38" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="8"></circle>
            <circle cx="46" cy="46" r="38" fill="none" stroke="url(#ringGrad)" stroke-width="8"
              stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${dashOffset}"
              transform="rotate(-90 46 46)"></circle>
            <defs>
              <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#10b981"/>
                <stop offset="100%" stop-color="#06b6d4"/>
              </linearGradient>
            </defs>
          </svg>
          <div>
            <div class="big-stat">${livedPct}%</div>
            <div class="muted small">of this day lived</div>
          </div>
        </div>
      </div>

      <!-- Top 3 Priorities -->
      <div class="glass card span-4">
        <div class="card-top">
          <span class="card-title">Top 3 Priorities</span>
          <span class="chip">${s.top3.filter(t => t.done).length}/${s.top3.length}</span>
        </div>
        <div class="check-list">
          ${s.top3.map(t => `
            <div class="check-item ${t.done ? "done" : ""}" data-toggle-top3="${t.id}">
              <span class="check-circle">${t.done ? "✓" : ""}</span>
              <span class="check-label">${escapeHtml(t.text)}</span>
              <button class="del-btn" data-del-top3="${t.id}" title="Remove">×</button>
            </div>
          `).join("") || `<p class="muted small">Add up to 3 focus items for today.</p>`}
        </div>
        <form id="form-top3" class="inline-form">
          <input id="input-top3" type="text" placeholder="Add priority..." />
          <button class="btn-icon" type="submit">+</button>
        </form>
      </div>

      <!-- Countdowns / Big Horizons -->
      <div class="glass card span-4">
        <div class="card-top">
          <span class="card-title">Big Horizons</span>
          <button id="btn-edit-horizons" class="btn-mini" type="button">Edit</button>
        </div>
        <div id="horizons-view" class="countdown-list">
          ${(s.countdowns || []).map(cd => `
            <div class="cd-item">
              <div class="cd-days">${daysUntil(cd.date)}<span>d</span></div>
              <div>
                <div class="cd-label">${escapeHtml(cd.label)}</div>
                <div class="muted small">${escapeHtml(cd.date)}</div>
              </div>
            </div>
          `).join("")}
        </div>
       <form id="horizons-form" class="hidden" style="display:flex;flex-direction:column;gap:10px;">
          ${(s.countdowns || []).map((cd, i) => `
            <div class="horizon-edit-card">
              <div class="horizon-edit-label">Horizon ${i + 1}</div>
              <div class="horizon-edit-row">
                <input type="text" data-cd-label="${i}" value="${escapeHtml(cd.label)}" placeholder="Horizon name" required />
                <input type="date" data-cd-date="${i}" value="${escapeHtml(cd.date)}" required />
              </div>
            </div>
          `).join("")}
          <div class="horizon-edit-actions">
            <button id="btn-cancel-horizons" class="btn-ghost" type="button">Cancel</button>
            <button class="btn-primary small" type="submit">Save</button>
          </div>
        </form>
      </div>

      <!-- Today's Plan -->
      <div class="glass card span-6">
        <div class="card-top wrap">
          <span class="card-title">Today's Plan</span>
          <span class="chip">${s.plan.filter(p => p.done).length}/${s.plan.length} done</span>
        </div>
        <div class="check-list">
          ${s.plan.map(p => {
            const cat = CATEGORIES[p.cat] || { label: "Life", color: "#10b981" };
            return `
              <div class="check-item ${p.done ? "done" : ""}" data-toggle-plan="${p.id}">
                <span class="check-circle">${p.done ? "✓" : ""}</span>
                <span class="cat-dot" style="background:${cat.color}"></span>
                <div style="flex:1;min-width:0;">
                  <div class="check-label">${escapeHtml(p.text)}</div>
                  <div class="muted small">${p.minutes ? `${p.minutes} min · ` : ""}${cat.label}</div>
                </div>
                <button class="del-btn" data-del-plan="${p.id}" title="Remove">×</button>
              </div>
            `;
          }).join("") || `<p class="muted small">No planned items yet.</p>`}
        </div>
        <form id="form-plan" class="inline-form">
          <input id="input-plan" type="text" placeholder="Add task..." required />
          <input id="input-plan-min" type="number" min="5" max="480" placeholder="Min" style="max-width:74px;" />
          <select id="select-plan-cat">
            ${Object.entries(CATEGORIES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("")}
          </select>
          <button class="btn-icon" type="submit">+</button>
        </form>
      </div>

      <!-- Habits + 7-day consistency -->
      <div class="glass card span-6">
        <div class="card-top">
          <span class="card-title">Daily Habits</span>
          <span class="chip">${habitAvg}% avg (7d)</span>
        </div>
        <div class="check-list">
          ${s.habits.map(h => {
            const isDoneToday = (h.history || []).includes(key);
            const dots = last7.map(d => {
              const hit = (h.history || []).includes(d.key);
              return `<span class="streak-dot ${hit ? "hit" : ""}" title="${d.key}"></span>`;
            }).join("");
            return `
              <div class="check-item ${isDoneToday ? "done" : ""}" data-toggle-habit="${h.id}">
                <span class="check-circle">${isDoneToday ? "✓" : ""}</span>
                <span class="check-label">${escapeHtml(h.text)}</span>
                <span class="streak-dots">${dots}</span>
                <span class="mono muted small">${h.streak || 0}d</span>
                <button class="del-btn" data-del-habit="${h.id}" title="Remove">×</button>
              </div>
            `;
          }).join("")}
        </div>
        <form id="form-habit" class="inline-form" style="margin-bottom:14px;">
          <input id="input-habit" type="text" placeholder="New daily habit..." />
          <button class="btn-icon" type="submit">+</button>
        </form>
        <div class="mini-bars-label muted small">Last 7 days consistency</div>
        <div class="mini-bars">
          ${habitBars.map(b => `
            <div class="mini-bar-col">
              <div class="mini-bar-track">
                <div class="mini-bar-fill" style="height:${b.pct}%;"></div>
              </div>
              <span class="mini-bar-day">${b.label}</span>
            </div>
          `).join("")}
        </div>
      </div>

      <!-- Water & Move -->
      <div class="glass card span-4">
        <div class="card-top">
          <span class="card-title">Hydration &amp; Move</span>
        </div>
        <div class="tracker-row">
          <div>
            <div class="muted small">Water (glasses)</div>
            <div class="big-stat">${log.water}<span class="muted small"> / 8</span></div>
          </div>
          <div class="stepper">
            <button id="water-minus" class="btn-mini">−</button>
            <button id="water-plus" class="btn-icon">+</button>
          </div>
        </div>
        <div class="tracker-row" style="margin-top:14px;">
          <div>
            <div class="muted small">Move (minutes)</div>
            <div class="big-stat">${log.move}<span class="muted small"> / 45m</span></div>
          </div>
          <div class="stepper">
            <button id="move-minus" class="btn-mini">−10</button>
            <button id="move-plus" class="btn-icon">+10</button>
          </div>
        </div>
      </div>

      <!-- Sleep + 7-day history -->
      <div class="glass card span-4">
        <div class="card-top">
          <span class="card-title">Sleep</span>
          <span class="chip">${sleepAvg}h avg</span>
        </div>
        <div class="tracker-row" style="margin-bottom:14px;">
          <input id="input-sleep" type="number" step="0.5" min="0" max="16" value="${log.sleep}" style="max-width:100px;" />
          <span class="muted small">hours logged for ${key === todayKey() ? "today" : key}</span>
        </div>
        <div class="mini-bars sleep-bars">
          ${sleepBars.map(b => {
            const pct = Math.min(100, Math.round((b.val / 10) * 100));
            return `
              <div class="mini-bar-col" title="${b.key}: ${b.val}h">
                <div class="mini-bar-track">
                  <div class="mini-bar-fill sleep-fill" style="height:${pct}%;"></div>
                </div>
                <span class="mini-bar-day">${b.label}</span>
              </div>
            `;
          }).join("")}
        </div>
      </div>

      <!-- Mood & Energy -->
      <div class="glass card span-4">
        <div class="card-top">
          <span class="card-title">Mood &amp; Energy</span>
        </div>
        <div class="rating-group">
          <div class="muted small" style="margin-bottom:6px;">Mood: <strong>${log.mood}/5</strong></div>
          <div class="rating-pills">
            ${[1,2,3,4,5].map(n => `<button class="rating-btn ${log.mood === n ? "active" : ""}" data-mood="${n}">${n}</button>`).join("")}
          </div>
        </div>
        <div class="rating-group" style="margin-top:14px;">
          <div class="muted small" style="margin-bottom:6px;">Energy: <strong>${log.energy}/5</strong></div>
          <div class="rating-pills">
            ${[1,2,3,4,5].map(n => `<button class="rating-btn ${log.energy === n ? "active" : ""}" data-energy="${n}">${n}</button>`).join("")}
          </div>
        </div>
      </div>

      <!-- One Line a Day -->
      <div class="glass card span-6">
        <div class="card-top">
          <span class="card-title">One Line a Day</span>
          <span class="muted small">${key}</span>
        </div>
        <textarea id="input-line" rows="3" placeholder="What mattered most today?">${escapeHtml(log.line || "")}</textarea>
      </div>

      <!-- Clear Your Head / Brain Dump -->
      <div class="glass card span-6">
        <div class="card-top">
          <span class="card-title">Clear Your Head</span>
          <span class="chip">${(s.dumps || []).length}</span>
        </div>
        <form id="form-dump" class="inline-form" style="margin-bottom:10px;">
          <input id="input-dump" type="text" placeholder="Capture a thought or task..." />
          <button class="btn-icon" type="submit">+</button>
        </form>
        <div class="dump-list">
          ${(s.dumps || []).map(d => `
            <div class="dump-item">
              <span class="check-label">${escapeHtml(d.text)}</span>
              <button class="btn-mini" data-promote-dump="${d.id}" title="Move to Top 3">→ Top 3</button>
              <button class="del-btn" data-del-dump="${d.id}" title="Delete">×</button>
            </div>
          `).join("") || `<p class="muted small">Your mind is clear.</p>`}
        </div>
      </div>
    </div>
  `;

  // Date navigation
  mount.querySelector("#day-prev").onclick = () => {
    selectedDate.setDate(selectedDate.getDate() - 1);
    renderToday(mount, onHeaderRefresh);
  };
  mount.querySelector("#day-next").onclick = () => {
    selectedDate.setDate(selectedDate.getDate() + 1);
    renderToday(mount, onHeaderRefresh);
  };

  // Edit Big Horizons
  const hView = mount.querySelector("#horizons-view");
  const hForm = mount.querySelector("#horizons-form");
  mount.querySelector("#btn-edit-horizons").onclick = () => {
    hView.classList.toggle("hidden");
    hForm.classList.toggle("hidden");
  };
  mount.querySelector("#btn-cancel-horizons").onclick = () => {
    hForm.classList.add("hidden");
    hView.classList.remove("hidden");
  };
  hForm.onsubmit = e => {
    e.preventDefault();
    s.countdowns = s.countdowns.map((cd, i) => ({
      label: hForm.querySelector(`[data-cd-label="${i}"]`).value.trim() || cd.label,
      date: hForm.querySelector(`[data-cd-date="${i}"]`).value || cd.date
    }));
    commitState();
    onHeaderRefresh();
    showToast("Big Horizons updated", "success");
    renderToday(mount, onHeaderRefresh);
  };

  // Top 3 events
  mount.querySelector("#form-top3").onsubmit = e => {
    e.preventDefault();
    const val = mount.querySelector("#input-top3").value.trim();
    if (!val) return;
    if (s.top3.length >= 3) {
      showToast("Keep Top 3 focused—complete or remove one first.", "info");
      return;
    }
    s.top3.push({ id: crypto.randomUUID(), text: val, done: false });
    commitState(); onHeaderRefresh(); renderToday(mount, onHeaderRefresh);
  };
  mount.querySelectorAll("[data-toggle-top3]").forEach(el => {
    el.onclick = e => {
      if (e.target.closest("[data-del-top3]")) return;
      const item = s.top3.find(x => x.id === el.dataset.toggleTop3);
      if (item) { item.done = !item.done; commitState(); onHeaderRefresh(); renderToday(mount, onHeaderRefresh); }
    };
  });
  mount.querySelectorAll("[data-del-top3]").forEach(btn => {
    btn.onclick = () => {
      s.top3 = s.top3.filter(x => x.id !== btn.dataset.delTop3);
      commitState(); onHeaderRefresh(); renderToday(mount, onHeaderRefresh);
    };
  });

  // Plan events
  mount.querySelector("#form-plan").onsubmit = e => {
    e.preventDefault();
    const text = mount.querySelector("#input-plan").value.trim();
    const minutes = Number(mount.querySelector("#input-plan-min").value) || null;
    const cat = mount.querySelector("#select-plan-cat").value;
    if (!text) return;
    s.plan.push({ id: crypto.randomUUID(), text, cat, minutes, done: false });
    commitState(); onHeaderRefresh(); renderToday(mount, onHeaderRefresh);
  };
  mount.querySelectorAll("[data-toggle-plan]").forEach(el => {
    el.onclick = e => {
      if (e.target.closest("[data-del-plan]")) return;
      const item = s.plan.find(x => x.id === el.dataset.togglePlan);
      if (item) { item.done = !item.done; commitState(); onHeaderRefresh(); renderToday(mount, onHeaderRefresh); }
    };
  });
  mount.querySelectorAll("[data-del-plan]").forEach(btn => {
    btn.onclick = () => {
      s.plan = s.plan.filter(x => x.id !== btn.dataset.delPlan);
      commitState(); onHeaderRefresh(); renderToday(mount, onHeaderRefresh);
    };
  });

  // Habit events
  mount.querySelector("#form-habit").onsubmit = e => {
    e.preventDefault();
    const val = mount.querySelector("#input-habit").value.trim();
    if (!val) return;
    s.habits.push({ id: crypto.randomUUID(), text: val, done: false, streak: 0, history: [] });
    commitState(); renderToday(mount, onHeaderRefresh);
  };
  mount.querySelectorAll("[data-toggle-habit]").forEach(el => {
    el.onclick = e => {
      if (e.target.closest("[data-del-habit]")) return;
      const h = s.habits.find(x => x.id === el.dataset.toggleHabit);
      if (!h) return;
      if (!Array.isArray(h.history)) h.history = [];
      const idx = h.history.indexOf(key);
      if (idx >= 0) {
        h.history.splice(idx, 1);
        h.streak = Math.max(0, (h.streak || 1) - 1);
      } else {
        h.history.push(key);
        h.streak = (h.streak || 0) + 1;
      }
      commitState(); renderToday(mount, onHeaderRefresh);
    };
  });
  mount.querySelectorAll("[data-del-habit]").forEach(btn => {
    btn.onclick = () => {
      s.habits = s.habits.filter(x => x.id !== btn.dataset.delHabit);
      commitState(); renderToday(mount, onHeaderRefresh);
    };
  });

  // Water, Move, Sleep, Mood, Energy, Line
  mount.querySelector("#water-minus").onclick = () => { log.water = Math.max(0, log.water - 1); commitState(); renderToday(mount, onHeaderRefresh); };
  mount.querySelector("#water-plus").onclick = () => { log.water = Math.min(20, log.water + 1); commitState(); renderToday(mount, onHeaderRefresh); };
  mount.querySelector("#move-minus").onclick = () => { log.move = Math.max(0, log.move - 10); commitState(); renderToday(mount, onHeaderRefresh); };
  mount.querySelector("#move-plus").onclick = () => { log.move = Math.min(600, log.move + 10); commitState(); renderToday(mount, onHeaderRefresh); };
  mount.querySelector("#input-sleep").onchange = e => { log.sleep = Math.max(0, Number(e.target.value) || 0); commitState(); renderToday(mount, onHeaderRefresh); };

  mount.querySelectorAll("[data-mood]").forEach(btn => {
    btn.onclick = () => { log.mood = Number(btn.dataset.mood); commitState(); renderToday(mount, onHeaderRefresh); };
  });
  mount.querySelectorAll("[data-energy]").forEach(btn => {
    btn.onclick = () => { log.energy = Number(btn.dataset.energy); commitState(); renderToday(mount, onHeaderRefresh); };
  });
  mount.querySelector("#input-line").onchange = e => { log.line = e.target.value; commitState(); };

  // Brain dump events
  mount.querySelector("#form-dump").onsubmit = e => {
    e.preventDefault();
    const val = mount.querySelector("#input-dump").value.trim();
    if (!val) return;
    if (!s.dumps) s.dumps = [];
    s.dumps.unshift({ id: crypto.randomUUID(), text: val });
    commitState(); renderToday(mount, onHeaderRefresh);
  };
  mount.querySelectorAll("[data-promote-dump]").forEach(btn => {
    btn.onclick = () => {
      if (s.top3.length >= 3) {
        showToast("Top 3 is full—clear one item first.", "info");
        return;
      }
      const d = s.dumps.find(x => x.id === btn.dataset.promoteDump);
      if (!d) return;
      s.top3.push({ id: crypto.randomUUID(), text: d.text, done: false });
      s.dumps = s.dumps.filter(x => x.id !== d.id);
      showToast("Moved to Top 3!", "success");
      commitState(); onHeaderRefresh(); renderToday(mount, onHeaderRefresh);
    };
  });
  mount.querySelectorAll("[data-del-dump]").forEach(btn => {
    btn.onclick = () => {
      s.dumps = s.dumps.filter(x => x.id !== btn.dataset.delDump);
      commitState(); renderToday(mount, onHeaderRefresh);
    };
  });
}