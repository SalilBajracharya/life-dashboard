import { todayKey } from "./utils.js";

export const CATEGORIES = {
  health: { label: "Health", color: "#10b981" },
  family: { label: "Family", color: "#f59e0b" },
  money:  { label: "Money",  color: "#06b6d4" },
  fun:    { label: "Fun & Travel", color: "#8b5cf6" },
  growth: { label: "Growth", color: "#3b82f6" },
  calm:   { label: "Calm Mind", color: "#f43f5e" }
};

export function createDefaultState(name = "Friend") {
  return {
    displayName: name,
    top3: [
      { id: crypto.randomUUID(), text: "Set your top goal for 2027", done: false },
      { id: crypto.randomUUID(), text: "Plan one meaningful habit", done: false }
    ],
    plan: [
      { id: crypto.randomUUID(), text: "20 min walk outside", cat: "health", minutes: 20, done: false },
      { id: crypto.randomUUID(), text: "Read 15 pages", cat: "growth", minutes: 25, done: false }
    ],
    habits: [
      { id: crypto.randomUUID(), text: "Drink water before coffee", done: false, streak: 1, history: [] },
      { id: crypto.randomUUID(), text: "No phone first 30 min", done: false, streak: 1, history: [] }
    ],
    dailyLogs: {
      [todayKey()]: { water: 0, move: 0, sleep: 7.5, mood: 4, energy: 4, line: "" }
    },
    dumps: [],
    countdowns: [
      { label: "Finish a project that scares me", date: "2027-10-16" },
      { label: "Next adventure", date: "2027-02-13" }
    ],
    yearDays: {},
    bigPlans: [],
    goals: [
      { id: crypto.randomUUID(), title: "Read 18 books", cat: "growth", target: 18, current: 0, unit: "books", due: "2027-12-31", activities: [] },
      { id: crypto.randomUUID(), title: "Save emergency fund", cat: "money", target: 50000, current: 5000, unit: "NPR", due: "2027-12-31", activities: [] }
    ],
    balance: { health: 7, family: 8, money: 6, fun: 6, growth: 7, calm: 5 },
    weekBudget: { sleepPerNight: 7.5, work: 40, life: 35 }
  };
}

let state = createDefaultState();
let onPersist = () => {};

export function getState() { return state; }
export function setState(next) { state = next; }
export function registerPersistHandler(fn) { onPersist = fn; }
export function commitState() { onPersist(state); }