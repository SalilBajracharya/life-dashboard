import { getState, commitState, CATEGORIES } from "../state.js";

function drawWheel(canvas, balance) {
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const maxR = Math.min(cx, cy) - 38;
  ctx.clearRect(0, 0, w, h);

  const keys = Object.keys(CATEGORIES);
  const step = (Math.PI * 2) / keys.length;

  // Grid rings
  for (let r = 2; r <= 10; r += 2) {
    ctx.beginPath();
    ctx.arc(cx, cy, (r / 10) * maxR, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(148,163,184,0.14)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Wedges
  keys.forEach((k, i) => {
    const val = Math.max(1, Math.min(10, Number(balance[k] ?? 5)));
    const r = (val / 10) * maxR;
    const a0 = i * step - Math.PI / 2;
    const a1 = a0 + step;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, a0, a1);
    ctx.closePath();
    ctx.fillStyle = CATEGORIES[k].color + "66";
    ctx.fill();
    ctx.strokeStyle = CATEGORIES[k].color;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Label
    const mid = (a0 + a1) / 2;
    const lx = cx + Math.cos(mid) * (maxR + 20);
    const ly = cy + Math.sin(mid) * (maxR + 20);
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "600 11px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${CATEGORIES[k].label.split(" ")[0]} (${val})`, lx, ly);
  });
}

export function renderBalance(mount) {
  const s = getState();
  if (!s.balance) s.balance = { health: 7, family: 8, money: 6, fun: 6, growth: 7, calm: 5 };
  if (!s.weekBudget) s.weekBudget = { sleepPerNight: 7.5, work: 40, life: 35 };

  const keys = Object.keys(CATEGORIES);
  let lowestKey = keys[0];
  keys.forEach(k => {
    if ((s.balance[k] ?? 5) < (s.balance[lowestKey] ?? 5)) lowestKey = k;
  });

  // Compute weekly hours per category from active goals' recurring activities
  const catHours = {};
  keys.forEach(k => { catHours[k] = 0; });
  (s.goals || []).forEach(g => {
    (g.activities || []).forEach(a => {
      if (catHours[g.cat] !== undefined) {
        catHours[g.cat] += Number(a.hoursPerWeek || 1);
      }
    });
  });

  const sleepWeek = Number(s.weekBudget.sleepPerNight || 7.5) * 7;
  const workWeek = Number(s.weekBudget.work || 0);
  const lifeWeek = Number(s.weekBudget.life || 0);
  const goalHoursTotal = Object.values(catHours).reduce((a, b) => a + b, 0);
  const used = sleepWeek + workWeek + lifeWeek + goalHoursTotal;
  const freeHours = Math.max(0, 168 - used);

  mount.innerHTML = `
    <div class="balance-grid">
      <div class="glass card">
        <div class="card-top">
          <div>
            <div class="eyebrow">Life Wheel</div>
            <div class="card-title">${CATEGORIES[lowestKey].label} needs you most</div>
          </div>
          <span class="chip" style="border:1px solid ${CATEGORIES[lowestKey].color};">${s.balance[lowestKey]}/10</span>
        </div>
        <div style="display:grid;place-items:center;">
          <canvas id="balance-wheel" width="320" height="320"></canvas>
        </div>
      </div>

      <div class="glass card">
        <div class="card-top">
          <span class="card-title">Rate Your Life Areas (1–10)</span>
        </div>
        <div class="slider-list">
          ${keys.map(k => `
            <div class="slider-row">
              <div style="display:flex;justify-content:space-between;font-size:0.86rem;margin-bottom:4px;">
                <span style="display:inline-flex;align-items:center;gap:8px;">
                  <span class="cat-dot" style="background:${CATEGORIES[k].color}"></span>
                  ${CATEGORIES[k].label}
                </span>
                <strong class="mono">${s.balance[k]}/10</strong>
              </div>
              <input class="bal-slider" type="range" min="1" max="10" value="${s.balance[k]}" data-bal="${k}" />
            </div>
          `).join("")}
        </div>
      </div>
    </div>

    <div class="glass card" style="margin-top:16px;">
      <div class="card-top wrap">
        <div>
          <div class="eyebrow">168-Hour Weekly Budget</div>
          <div class="card-title">${freeHours.toFixed(1)} free hours left each week</div>
        </div>
        <span class="chip">${used.toFixed(1)} / 168h allocated</span>
      </div>

      <div class="budget-bar">
        <div class="seg" style="width:${(sleepWeek / 168) * 100}%;background:#8b5cf6;" title="Sleep: ${sleepWeek.toFixed(1)}h"></div>
        <div class="seg" style="width:${(workWeek / 168) * 100}%;background:#3b82f6;" title="Work: ${workWeek.toFixed(1)}h"></div>
        <div class="seg" style="width:${(lifeWeek / 168) * 100}%;background:#f59e0b;" title="Life chores: ${lifeWeek.toFixed(1)}h"></div>
        <div class="seg" style="width:${(goalHoursTotal / 168) * 100}%;background:#10b981;" title="Goals: ${goalHoursTotal.toFixed(1)}h"></div>
      </div>

      <div class="budget-inputs">
        <label class="field">
          <span>Sleep / night (h)</span>
          <input id="wb-sleep" type="number" step="0.5" min="0" max="14" value="${s.weekBudget.sleepPerNight}" />
        </label>
        <label class="field">
          <span>Work / week (h)</span>
          <input id="wb-work" type="number" step="1" min="0" max="100" value="${s.weekBudget.work}" />
        </label>
        <label class="field">
          <span>Life chores / week (h)</span>
          <input id="wb-life" type="number" step="1" min="0" max="100" value="${s.weekBudget.life}" />
        </label>
      </div>

      <div class="cat-hours-grid">
        ${keys.map(k => `
          <div class="cat-hour-pill">
            <span class="cat-dot" style="background:${CATEGORIES[k].color}"></span>
            <span class="small">${CATEGORIES[k].label}</span>
            <strong class="mono">${catHours[k].toFixed(1)}h</strong>
          </div>
        `).join("")}
      </div>
    </div>
  `;

  drawWheel(mount.querySelector("#balance-wheel"), s.balance);

  mount.querySelectorAll("[data-bal]").forEach(sl => {
    sl.oninput = () => {
      s.balance[sl.dataset.bal] = Number(sl.value);
      commitState();
      renderBalance(mount);
    };
  });

  mount.querySelector("#wb-sleep").onchange = e => { s.weekBudget.sleepPerNight = Number(e.target.value) || 0; commitState(); renderBalance(mount); };
  mount.querySelector("#wb-work").onchange = e => { s.weekBudget.work = Number(e.target.value) || 0; commitState(); renderBalance(mount); };
  mount.querySelector("#wb-life").onchange = e => { s.weekBudget.life = Number(e.target.value) || 0; commitState(); renderBalance(mount); };
}