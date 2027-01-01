import { getState } from "../state.js";
import { todayKey, escapeHtml } from "../utils.js";

function getWeekDates() {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push({
      key: todayKey(d),
      weekday: d.toLocaleDateString("en-US", { weekday: "short" }),
      date: d.toLocaleDateString("en-US", { month: "short", day: "numeric" })
    });
  }
  return days;
}

export function renderWeek(mount) {
  const s = getState();
  const days = getWeekDates();
  const totalHabits = Math.max(1, s.habits.length);

  const avgHabits = Math.round(
    days.reduce((sum, d) => {
      const done = s.habits.filter(h => (h.history || []).includes(d.key)).length;
      return sum + (done / totalHabits) * 100;
    }, 0) / 7
  );

  const sleepVals = days.map(d => Number(s.dailyLogs?.[d.key]?.sleep || 0)).filter(v => v > 0);
  const avgSleep = sleepVals.length
    ? (sleepVals.reduce((a, b) => a + b, 0) / sleepVals.length).toFixed(1)
    : "0.0";

  const totalMove = days.reduce((sum, d) => sum + Number(s.dailyLogs?.[d.key]?.move || 0), 0);
  const totalWater = days.reduce((sum, d) => sum + Number(s.dailyLogs?.[d.key]?.water || 0), 0);

  mount.innerHTML = `
    <div class="year-summary">
      <div class="glass card">
        <div class="eyebrow">Habit Consistency</div>
        <div class="big-stat">${avgHabits}%</div>
        <div class="muted small">Last 7 days average</div>
      </div>
      <div class="glass card">
        <div class="eyebrow">Avg Sleep</div>
        <div class="big-stat">${avgSleep}h</div>
        <div class="muted small">Per logged night</div>
      </div>
      <div class="glass card">
        <div class="eyebrow">Total Move</div>
        <div class="big-stat">${totalMove}m</div>
        <div class="muted small">Across the week</div>
      </div>
      <div class="glass card">
        <div class="eyebrow">Total Water</div>
        <div class="big-stat">${totalWater}</div>
        <div class="muted small">Glasses logged</div>
      </div>
    </div>

    <div class="week-grid">
      ${days.map(d => {
        const log = s.dailyLogs?.[d.key] || {};
        const doneCount = s.habits.filter(h => (h.history || []).includes(d.key)).length;
        const pct = Math.round((doneCount / totalHabits) * 100);
        return `
          <div class="glass card week-day-card ${d.key === todayKey() ? "is-today" : ""}">
            <div class="card-top">
              <div>
                <div class="eyebrow">${d.weekday}</div>
                <div class="card-title">${d.date}</div>
              </div>
              <span class="chip">${pct}%</span>
            </div>
            <div class="week-stats">
              <div><span class="muted small">Sleep:</span> <strong>${log.sleep ?? "—"}h</strong></div>
              <div><span class="muted small">Move:</span> <strong>${log.move ?? 0}m</strong></div>
              <div><span class="muted small">Water:</span> <strong>${log.water ?? 0}/8</strong></div>
              <div><span class="muted small">Mood:</span> <strong>${log.mood ?? "—"}/5</strong></div>
            </div>
            ${log.line ? `<p class="week-line muted small">“${escapeHtml(log.line)}”</p>` : ""}
          </div>
        `;
      }).join("")}
    </div>
  `;
}