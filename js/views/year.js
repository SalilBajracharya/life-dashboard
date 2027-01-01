import { getState, commitState, CATEGORIES } from "../state.js";
import { escapeHtml, daysUntil } from "../utils.js";
import { showToast } from "../toast.js";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
let activeBrush = "health";

function pad(n) { return String(n).padStart(2, "0"); }

export function renderYear(mount, onHeaderRefresh) {
  const s = getState();
  if (!s.yearDays) s.yearDays = {};
  if (!s.bigPlans) s.bigPlans = [];

  const loggedCount = Object.keys(s.yearDays).length;
  const activeGoals = (s.goals || []).length;
  const adventuresDone = s.bigPlans.filter(p => p.done).length;
  const adventuresTarget = Math.max(6, s.bigPlans.length);
  const topHabit = s.habits?.[0]?.text || "Set a daily habit";

  const planByDate = {};
  s.bigPlans.forEach(p => { if (p.date) planByDate[p.date] = p; });

  const oneBig = s.countdowns?.[0] || { label: "Finish a project that scares me", date: "2027-10-16" };

  mount.innerHTML = `
    <div class="year-summary">
      <div class="glass card">
        <div class="eyebrow">One Big Thing</div>
        <div class="card-title" style="margin:6px 0 4px;">${escapeHtml(oneBig.label)}</div>
        <div class="muted small">${daysUntil(oneBig.date)} days left</div>
      </div>
      <div class="glass card">
        <div class="eyebrow">Logged Days</div>
        <div class="big-stat">${loggedCount}<span class="muted small"> / 365</span></div>
        <div class="muted small">${Math.round((loggedCount / 365) * 100)}% of 2027 painted</div>
      </div>
      <div class="glass card">
        <div class="eyebrow">Adventures Lived</div>
        <div class="big-stat">${adventuresDone}<span class="muted small"> of ${adventuresTarget}</span></div>
        <div class="muted small">${activeGoals} active goals</div>
      </div>
      <div class="glass card">
        <div class="eyebrow">This Season's Habit</div>
        <div class="card-title" style="margin:6px 0 4px;">${escapeHtml(topHabit)}</div>
        <div class="muted small">${s.habits?.[0]?.streak || 0}d streak</div>
      </div>
    </div>

    <div class="glass card">
      <div class="card-top wrap">
        <div>
          <div class="card-title">2027 Year Grid</div>
          <div class="muted small">Pick a category brush and click any day to paint it. Hover any date to see events.</div>
        </div>
        <div class="brush-bar">
          ${Object.entries(CATEGORIES).map(([k, v]) => `
            <button class="brush-btn ${activeBrush === k ? "active" : ""}" data-brush="${k}" type="button">
              <span class="cat-dot" style="background:${v.color}"></span>
              ${v.label}
            </button>
          `).join("")}
          <button class="brush-btn ${activeBrush === "erase" ? "active" : ""}" data-brush="erase" type="button">Erase</button>
          <button id="btn-open-plans" class="btn-primary small" type="button">Edit big plans</button>
        </div>
      </div>

      <div class="year-grid-wrap">
        <div class="year-grid">
          <div class="year-row header-row">
            <div class="month-label"></div>
            ${Array.from({ length: 31 }, (_, i) => `<div class="day-head">${i + 1}</div>`).join("")}
          </div>
          ${MONTHS.map((mName, mIdx) => `
            <div class="year-row">
              <div class="month-label">${mName}</div>
              ${Array.from({ length: 31 }, (_, dIdx) => {
                if (dIdx >= DAYS_IN_MONTH[mIdx]) return `<div class="day-cell empty"></div>`;
                const dKey = `2027-${pad(mIdx + 1)}-${pad(dIdx + 1)}`;
                const catKey = s.yearDays[dKey];
                const cat = CATEGORIES[catKey];
                const plan = planByDate[dKey];
                const title = plan
                  ? `${dKey} — ${plan.title}${cat ? ` (${cat.label})` : ""}`
                  : `${dKey}${cat ? ` — ${cat.label}` : ""}`;
                return `
                  <button
                    type="button"
                    class="day-cell ${plan ? "has-plan" : ""}"
                    data-day="${dKey}"
                    data-tooltip="${escapeHtml(title)}"
                    aria-label="${escapeHtml(title)}"
                    style="${cat ? `background:${cat.color};border-color:${cat.color};` : ""}"
                  ></button>
                `;
              }).join("")}
            </div>
          `).join("")}
        </div>
      </div>
    </div>

    <!-- Big Plans Modal -->
    <div id="plans-modal" class="modal-backdrop hidden">
      <div class="glass modal-card">
        <div class="card-top">
          <span class="card-title">Big Plans &amp; Adventures (2027)</span>
          <button id="btn-close-plans" class="del-btn" type="button">×</button>
        </div>
        <form id="form-big-plan" class="inline-form wrap" style="margin-bottom:14px;">
          <input id="plan-title" type="text" placeholder="e.g. Trip to Pokhara" required style="flex:2;" />
          <input id="plan-date" type="date" min="2027-01-01" max="2027-12-31" required />
          <button class="btn-primary small" type="submit">Add</button>
        </form>
        <div class="check-list">
          ${s.bigPlans.map(p => `
            <div class="check-item ${p.done ? "done" : ""}" data-toggle-bp="${p.id}">
              <span class="check-circle">${p.done ? "✓" : ""}</span>
              <div style="flex:1;">
                <div class="check-label">${escapeHtml(p.title)}</div>
                <div class="muted small">${escapeHtml(p.date)}</div>
              </div>
              <button class="del-btn" data-del-bp="${p.id}" type="button">×</button>
            </div>
          `).join("") || `<p class="muted small">No big plans added yet.</p>`}
        </div>
      </div>
    </div>
  `;

  mount.querySelectorAll("[data-brush]").forEach(btn => {
    btn.onclick = () => {
      activeBrush = btn.dataset.brush;
      renderYear(mount, onHeaderRefresh);
    };
  });

  mount.querySelectorAll("[data-day]").forEach(cell => {
    cell.onclick = () => {
      const dk = cell.dataset.day;
      if (activeBrush === "erase") delete s.yearDays[dk];
      else s.yearDays[dk] = activeBrush;
      commitState();
      renderYear(mount, onHeaderRefresh);
    };
  });

  const modal = mount.querySelector("#plans-modal");
  mount.querySelector("#btn-open-plans").onclick = () => modal.classList.remove("hidden");
  mount.querySelector("#btn-close-plans").onclick = () => modal.classList.add("hidden");
  modal.onclick = e => { if (e.target === modal) modal.classList.add("hidden"); };

  mount.querySelector("#form-big-plan").onsubmit = e => {
    e.preventDefault();
    const title = mount.querySelector("#plan-title").value.trim();
    const date = mount.querySelector("#plan-date").value;
    if (!title || !date) return;
    s.bigPlans.push({ id: crypto.randomUUID(), title, date, done: false });
    commitState();
    showToast(`Added "${title}" to ${date}`, "success");
    renderYear(mount, onHeaderRefresh);
    mount.querySelector("#plans-modal").classList.remove("hidden");
  };

  mount.querySelectorAll("[data-toggle-bp]").forEach(el => {
    el.onclick = e => {
      if (e.target.closest("[data-del-bp]")) return;
      const bp = s.bigPlans.find(x => x.id === el.dataset.toggleBp);
      if (bp) {
        bp.done = !bp.done;
        commitState();
        renderYear(mount, onHeaderRefresh);
        mount.querySelector("#plans-modal").classList.remove("hidden");
      }
    };
  });

  mount.querySelectorAll("[data-del-bp]").forEach(btn => {
    btn.onclick = () => {
      s.bigPlans = s.bigPlans.filter(x => x.id !== btn.dataset.delBp);
      commitState();
      renderYear(mount, onHeaderRefresh);
      mount.querySelector("#plans-modal").classList.remove("hidden");
    };
  });
}