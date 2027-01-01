import { getState, commitState, CATEGORIES } from "../state.js";
import { escapeHtml, daysUntil } from "../utils.js";
import { showToast } from "../toast.js";

const FREQ_HOURS = {
  daily: 7,
  "3x/week": 3,
  "2x/week": 2,
  weekly: 1
};

function computePace(goal) {
  const start = new Date("2027-01-01T00:00:00");
  const end = new Date((goal.due || "2027-12-31") + "T00:00:00");
  const now = new Date();
  const totalDays = Math.max(1, (end - start) / 86400000);
  const elapsed = Math.min(totalDays, Math.max(0, (now - start) / 86400000));
  const expectedPct = elapsed / totalDays;
  const actualPct = goal.target > 0 ? goal.current / goal.target : 0;
  const diff = actualPct - expectedPct;
  if (diff >= 0.04) return { label: "Ahead of pace", cls: "pace-ahead" };
  if (diff <= -0.04) return { label: "Behind pace", cls: "pace-behind" };
  return { label: "On track", cls: "pace-ok" };
}

function formatBreakdown(goal) {
  const remaining = Math.max(0, (goal.target || 0) - (goal.current || 0));
  const dLeft = Math.max(1, daysUntil(goal.due || "2027-12-31"));
  const wLeft = Math.max(1, dLeft / 7);
  const mLeft = Math.max(1, dLeft / 30);
  return {
    month: (remaining / mLeft).toFixed(1),
    week: (remaining / wLeft).toFixed(1),
    day: (remaining / dLeft).toFixed(2)
  };
}

export function renderGoals(mount) {
  const s = getState();
  if (!s.goals) s.goals = [];

  mount.innerHTML = `
    <div class="glass card" style="margin-bottom:16px;">
      <div class="card-top">
        <span class="card-title">Add a 2027 Goal</span>
        <span class="chip">${s.goals.length} active</span>
      </div>
      <form id="form-add-goal" class="inline-form wrap">
        <input id="g-title" type="text" placeholder="Goal title (e.g. Run 300 km)" required style="flex:2;" />
        <select id="g-cat">
          ${Object.entries(CATEGORIES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("")}
        </select>
        <input id="g-target" type="number" min="1" step="any" placeholder="Target" required style="max-width:96px;" />
        <input id="g-unit" type="text" placeholder="Unit" value="units" style="max-width:90px;" />
        <input id="g-due" type="date" value="2027-12-31" />
        <button class="btn-primary small" type="submit">Add Goal</button>
      </form>
    </div>

    <div class="goals-grid">
      ${s.goals.map(g => {
        const cat = CATEGORIES[g.cat] || { label: "Life", color: "#10b981" };
        const pct = Math.min(100, Math.round(((g.current || 0) / Math.max(1, g.target || 1)) * 100));
        const pace = computePace(g);
        const br = formatBreakdown(g);
        const acts = g.activities || [];
        return `
          <div class="glass card goal-card">
            <div class="card-top">
              <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                <span class="cat-dot" style="background:${cat.color}"></span>
                <span class="card-title">${escapeHtml(g.title)}</span>
              </div>
              <button class="del-btn" data-del-goal="${g.id}" title="Delete goal">×</button>
            </div>

            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
              <span class="chip">${cat.label}</span>
              <span class="chip ${pace.cls}">${pace.label}</span>
              <input class="goal-due-input" type="date" value="${g.due || "2027-12-31"}" data-due-goal="${g.id}" />
            </div>

            <div class="progress-bar">
              <div class="progress-fill" style="width:${pct}%;background:${cat.color};"></div>
            </div>
            <div style="display:flex;justify-content:space-between;margin:8px 0 12px;" class="small">
              <span><strong>${g.current || 0}</strong> / ${g.target} ${escapeHtml(g.unit || "")}</span>
              <span class="mono">${pct}%</span>
            </div>

            <div class="breakdown-row">
              <div><span class="muted">Month</span><strong>${br.month}</strong></div>
              <div><span class="muted">Week</span><strong>${br.week}</strong></div>
              <div><span class="muted">Day</span><strong>${br.day}</strong></div>
            </div>

            <div class="milestones">
              ${[25, 50, 75, 100].map(m => `
                <span class="ms-pill ${pct >= m ? "hit" : ""}">${m}%</span>
              `).join("")}
            </div>

            <form class="inline-form" data-upd-goal="${g.id}" style="margin:12px 0;">
              <input type="number" step="any" placeholder="New progress" value="${g.current || 0}" />
              <button class="btn-primary small" type="submit">Update</button>
            </form>

            <div class="activities-box">
              <div class="muted small" style="margin-bottom:6px;">Recurring activities</div>
              ${acts.map(a => `
                <div class="act-item">
                  <span style="flex:1;min-width:0;">${escapeHtml(a.text)} <span class="muted">(${a.freq})</span></span>
                  <button class="btn-mini" data-push-act="${a.id}" data-push-goal="${g.id}" type="button">+ Today</button>
                  <button class="del-btn" data-del-act="${a.id}" data-del-act-goal="${g.id}" type="button">×</button>
                </div>
              `).join("")}
              <form class="inline-form" data-add-act="${g.id}" style="margin-top:8px;">
                <input type="text" placeholder="Add activity..." required />
                <select>
                  <option value="daily">Daily</option>
                  <option value="3x/week">3x/wk</option>
                  <option value="2x/week" selected>2x/wk</option>
                  <option value="weekly">Weekly</option>
                </select>
                <button class="btn-icon" type="submit">+</button>
              </form>
            </div>
          </div>
        `;
      }).join("") || `<div class="glass card placeholder-card"><p class="muted">Add your first 2027 goal above.</p></div>`}
    </div>
  `;

  // Add goal
  mount.querySelector("#form-add-goal").onsubmit = e => {
    e.preventDefault();
    const title = mount.querySelector("#g-title").value.trim();
    const cat = mount.querySelector("#g-cat").value;
    const target = Number(mount.querySelector("#g-target").value) || 1;
    const unit = mount.querySelector("#g-unit").value.trim() || "units";
    const due = mount.querySelector("#g-due").value || "2027-12-31";
    s.goals.unshift({ id: crypto.randomUUID(), title, cat, target, current: 0, unit, due, activities: [] });
    commitState();
    showToast(`Added goal: ${title}`, "success");
    renderGoals(mount);
  };

  // Delete goal
  mount.querySelectorAll("[data-del-goal]").forEach(btn => {
    btn.onclick = () => {
      s.goals = s.goals.filter(x => x.id !== btn.dataset.delGoal);
      commitState();
      renderGoals(mount);
    };
  });

  // Update due date
  mount.querySelectorAll("[data-due-goal]").forEach(inp => {
    inp.onchange = () => {
      const g = s.goals.find(x => x.id === inp.dataset.dueGoal);
      if (g) { g.due = inp.value; commitState(); renderGoals(mount); }
    };
  });

  // Update progress
  mount.querySelectorAll("[data-upd-goal]").forEach(form => {
    form.onsubmit = e => {
      e.preventDefault();
      const g = s.goals.find(x => x.id === form.dataset.updGoal);
      const val = Number(form.querySelector("input").value);
      if (g && !Number.isNaN(val)) {
        g.current = Math.max(0, val);
        commitState();
        showToast("Goal progress updated", "success");
        renderGoals(mount);
      }
    };
  });

  // Add activity
  mount.querySelectorAll("[data-add-act]").forEach(form => {
    form.onsubmit = e => {
      e.preventDefault();
      const g = s.goals.find(x => x.id === form.dataset.addAct);
      const text = form.querySelector("input").value.trim();
      const freq = form.querySelector("select").value;
      if (!g || !text) return;
      if (!g.activities) g.activities = [];
      g.activities.push({ id: crypto.randomUUID(), text, freq, hoursPerWeek: FREQ_HOURS[freq] || 1 });
      commitState();
      renderGoals(mount);
    };
  });

  // Push activity to Today's Plan
  mount.querySelectorAll("[data-push-act]").forEach(btn => {
    btn.onclick = () => {
      const g = s.goals.find(x => x.id === btn.dataset.pushGoal);
      const a = g?.activities?.find(x => x.id === btn.dataset.pushAct);
      if (!g || !a) return;
      s.plan.push({ id: crypto.randomUUID(), text: a.text, cat: g.cat, minutes: 30, done: false });
      commitState();
      showToast(`Added "${a.text}" to Today's Plan`, "success");
    };
  });

  // Delete activity
  mount.querySelectorAll("[data-del-act]").forEach(btn => {
    btn.onclick = () => {
      const g = s.goals.find(x => x.id === btn.dataset.delActGoal);
      if (!g) return;
      g.activities = (g.activities || []).filter(x => x.id !== btn.dataset.delAct);
      commitState();
      renderGoals(mount);
    };
  });
}