const errorLog = [];

function ensureContainer() {
  let el = document.getElementById("toast-container");
  if (!el) {
    el = document.createElement("div");
    el.id = "toast-container";
    el.className = "toast-container";
    document.body.appendChild(el);
  }
  return el;
}

export function showToast(message, type = "info", duration = 4500) {
  const container = ensureContainer();
  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span class="toast-icon">${type === "error" ? "!" : type === "success" ? "✓" : "i"}</span>
    <span class="toast-text">${String(message)}</span>
    <button class="toast-close" aria-label="Dismiss">×</button>
  `;

  const remove = () => {
    toast.classList.add("toast-hide");
    setTimeout(() => toast.remove(), 220);
  };

  toast.querySelector(".toast-close").onclick = remove;
  container.appendChild(toast);
  setTimeout(remove, duration);
}

export function logError(context, err) {
  const entry = {
    time: new Date().toISOString(),
    context,
    message: err?.message || String(err),
    code: err?.status || err?.code || null
  };
  errorLog.unshift(entry);
  console.error(`[LifeDashboard:${context}]`, entry, err);
  showToast(entry.message, "error");
}

export function getErrorLog() {
  return [...errorLog];
}