import { sb, loadUserState, setSyncBadge } from "./supabase.js";
import { getState } from "./state.js";
import { todayKey, daysUntil } from "./utils.js";
import { showToast, logError } from "./toast.js";
import { renderToday } from "./views/today.js";
import { renderWeek } from "./views/week.js";
import { renderYear } from "./views/year.js";
import { renderGoals } from "./views/goals.js";
import { renderBalance } from "./views/balance.js";

const authScreen = document.getElementById("auth-screen");
const appScreen = document.getElementById("app-screen");
const authForm = document.getElementById("auth-form");
const authError = document.getElementById("auth-error");
const authSuccess = document.getElementById("auth-success");
const authHeading = document.getElementById("auth-heading");
const authSubtitle = document.getElementById("auth-subtitle");
const authDividerText = document.getElementById("auth-divider-text");
const authPassword = document.getElementById("auth-password");
const btnGoogle = document.getElementById("btn-google");
const nameGroup = document.getElementById("name-group");
const authSubmit = document.getElementById("auth-submit");
const viewMount = document.getElementById("app-view");

let authMode = "signin";
let activeView = "today";

document.getElementById("tab-signin").onclick = () => switchAuthTab("signin");
document.getElementById("tab-signup").onclick = () => switchAuthTab("signup");

function switchAuthTab(mode) {
  authMode = mode;
  const isSignup = mode === "signup";
  document.getElementById("tab-signin").classList.toggle("active", !isSignup);
  document.getElementById("tab-signup").classList.toggle("active", isSignup);
  nameGroup.classList.toggle("hidden", !isSignup);

  authHeading.textContent = isSignup ? "Create your account." : "Welcome back.";
  authSubtitle.textContent = isSignup
    ? "Start tracking your habits, goals, year grid, and weekly balance."
    : "Sign in to access your habits, goals, year grid, and weekly balance.";
  authSubmit.textContent = isSignup ? "Create Account" : "Sign In";
  authDividerText.textContent = isSignup ? "or register with" : "or sign in with";
  btnGoogle.textContent = isSignup ? "Sign up with Google" : "Sign in with Google";
  authPassword.setAttribute("autocomplete", isSignup ? "new-password" : "current-password");

  authError.classList.add("hidden");
  authSuccess.classList.add("hidden");
}

authForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  authError.classList.add("hidden");
  authSuccess.classList.add("hidden");
  const email = document.getElementById("auth-email").value.trim();
  const password = authPassword.value;
  const name = document.getElementById("auth-name").value.trim() || email.split("@")[0];

  authSubmit.disabled = true;
  try {
    if (authMode === "signup") {
      const { data, error } = await sb.auth.signUp({
        email,
        password,
        options: { data: { display_name: name } }
      });
      if (error) throw error;

      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        const msg = "An account with this email already exists. Try signing in with Google or your password.";
        showToast(msg, "info", 6000);
        authError.textContent = msg;
        authError.classList.remove("hidden");
      } else if (data.session) {
        await onSignedIn(data.user);
      } else {
        showToast("Account created! Check your email to confirm before signing in.", "success", 6000);
        authSuccess.textContent = "Account created! Check your email to confirm, then sign in.";
        authSuccess.classList.remove("hidden");
      }
    } else {
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
      await onSignedIn(data.user);
    }
  } catch (err) {
    logError("auth", err);
    authError.textContent = err.message || "Authentication failed.";
    authError.classList.remove("hidden");
  } finally {
    authSubmit.disabled = false;
  }
});

btnGoogle.addEventListener("click", async () => {
  authError.classList.add("hidden");
  const { error } = await sb.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: "https://salilbajracharya.github.io/life-dashboard/"
    }
  });
  if (error) {
    logError("google-oauth", error);
    authError.textContent = error.message;
    authError.classList.remove("hidden");
  }
});

document.getElementById("btn-logout").onclick = async () => {
  await sb.auth.signOut();
  appScreen.classList.add("hidden");
  authScreen.classList.remove("hidden");
};

document.getElementById("btn-export").onclick = () => {
  const blob = new Blob([JSON.stringify(getState(), null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `life-dashboard-backup-${todayKey()}.json`;
  a.click();
};

function renderHeader() {
  const s = getState();
  const hr = new Date().getHours();
  const part = hr < 12 ? "Good morning" : hr < 18 ? "Good afternoon" : "Good evening";
  const name = s.displayName || "Friend";
  document.getElementById("greeting-text").textContent = `${part}, ${name}`;
  document.getElementById("brand-title").innerHTML = `Life - <strong>Dashboard</strong>`;

  const remaining = s.plan.filter(p => !p.done).length + s.top3.filter(t => !t.done).length;
  const cd = daysUntil(s.countdowns[1]?.date);
  document.getElementById("hero-subtitle").textContent =
    `${remaining} item${remaining === 1 ? "" : "s"} left today · ${s.countdowns[1]?.label || "Next adventure"} in ${cd} days.`;
}

function renderActiveView() {
  renderHeader();
  if (activeView === "today") renderToday(viewMount, renderHeader);
  else if (activeView === "week") renderWeek(viewMount);
  else if (activeView === "year") renderYear(viewMount, renderHeader);
  else if (activeView === "goals") renderGoals(viewMount);
  else if (activeView === "balance") renderBalance(viewMount);
}

document.querySelectorAll(".nav-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    activeView = btn.dataset.view;
    renderActiveView();
  });
});

async function onSignedIn(user) {
  authScreen.classList.add("hidden");
  appScreen.classList.remove("hidden");
  setSyncBadge("Loading...", true);
  await loadUserState(user);
  setSyncBadge("Synced", false);
  renderActiveView();
}

(async function boot() {
  const params = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const oauthError = params.get("error") || hashParams.get("error");

  if (oauthError) {
    const desc = params.get("error_description") || hashParams.get("error_description") || "Google sign-in was cancelled.";
    showToast(decodeURIComponent(desc.replace(/\+/g, " ")), "info", 5000);
    window.history.replaceState({}, document.title, window.location.pathname);
    return;
  }

  const { data: { session } } = await sb.auth.getSession();
  if (session?.user) await onSignedIn(session.user);
})();