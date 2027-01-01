import { createDefaultState, setState, registerPersistHandler } from "./state.js";
import { logError, showToast } from "./toast.js";
import { createDefaultState, setState, registerPersistHandler } from "./state.js";

const { SUPABASE_URL, SUPABASE_KEY } = window.APP_CONFIG;
if (!SUPABASE_URL || !SUPABASE_KEY || SUPABASE_KEY.includes("YOUR_")) {
  showToast("Supabase keys are missing in config.js. Add your Project URL and Publishable/Anon Key.", "error", 8000);
}
export const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let currentUser = null;
let saveTimer = null;

function cacheKey(uid) { return `pulse2027_${uid}`; }

export function setSyncBadge(text, saving = false) {
  const el = document.getElementById("sync-badge");
  if (!el) return;
  el.textContent = text;
  el.classList.toggle("saving", saving);
}

export async function loadUserState(user) {
  currentUser = user;
  const fallbackName =
    user.user_metadata?.display_name ||
    user.user_metadata?.full_name ||
    user.email.split("@")[0];
  const cached = localStorage.getItem(cacheKey(user.id));
  let loaded = cached ? JSON.parse(cached) : createDefaultState(fallbackName);

  const { data, error } = await sb
    .from("user_dashboards")
    .select("state, display_name")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!error && data?.state && Object.keys(data.state).length) {
    loaded = { ...createDefaultState(fallbackName), ...data.state };
    if (data.display_name) loaded.displayName = data.display_name;
    localStorage.setItem(cacheKey(user.id), JSON.stringify(loaded));
  } else if (!data) {
    await sb.from("user_dashboards").insert({
      user_id: user.id,
      display_name: fallbackName,
      state: loaded
    });
  }

  setState(loaded);
  registerPersistHandler(persistState);
  return loaded;
}

export function persistState(nextState) {
  if (!currentUser) return;
  localStorage.setItem(cacheKey(currentUser.id), JSON.stringify(nextState));
  setSyncBadge("Saving...", true);
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    const { error } = await sb.from("user_dashboards").upsert({
      user_id: currentUser.id,
      display_name: nextState.displayName,
      state: nextState
    });
    if (error) {
      logError("sync", error);
      setSyncBadge("Sync error", false);
    } else {
      setSyncBadge("Synced", false);
    }
  }, 450);
}