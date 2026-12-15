#!/usr/bin/env node
const fs = require("fs");
const os = require("os");
const path = require("path");
const readline = require("readline");

const CONFIG_FILE = path.join(os.homedir(), ".herdtrack.json");
const DEFAULT_API = "https://herdtrack-api-g6.azurewebsites.net";

function loadConfig() {
  try {
    return JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
  } catch {
    return {};
  }
}

function saveConfig(config) {
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), { mode: 0o600 });
}

const config = loadConfig();
const API = (process.env.HERDTRACK_API || config.apiUrl || DEFAULT_API).replace(/\/$/, "");

async function api(method, url, body) {
  const headers = { Accept: "application/json" };
  if (body) headers["Content-Type"] = "application/json";
  if (config.token) headers.Authorization = "Bearer " + config.token;

  let res;
  try {
    res = await fetch(API + "/api" + url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new Error("Could not reach the API at " + API);
  }

  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);

  if (res.status === 401 && url !== "/auth/login") {
    throw new Error("You are not logged in (or your session expired). Run: herdtrack login <email>");
  }
  if (!res.ok) {
    throw new Error((data && (data.error || data.message)) || "Request failed (" + res.status + ")");
  }
  return data;
}

function askHidden(question) {
  return new Promise((resolve) => {
    if (!process.stdin.isTTY) {
      const rl = readline.createInterface({ input: process.stdin });
      rl.once("line", (line) => {
        rl.close();
        resolve(line);
      });
      return;
    }
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (text) => {
      if (text.includes(question)) rl.output.write(text);
    };
    rl.question(question, (answer) => {
      rl.output.write("\n");
      rl.close();
      resolve(answer);
    });
  });
}

function readFlags(args) {
  const flags = {};
  const rest = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith("--")) {
      flags[args[i].slice(2)] = args[i + 1];
      i++;
    } else {
      rest.push(args[i]);
    }
  }
  return { flags, rest };
}

function day(value) {
  return value ? String(value).slice(0, 10) : "-";
}

function table(rows, columns) {
  if (rows.length === 0) {
    console.log("(nothing to show)");
    return;
  }
  const widths = columns.map(([key, label]) =>
    Math.max(label.length, ...rows.map((r) => String(r[key] ?? "-").length))
  );
  const line = (values) => values.map((v, i) => String(v ?? "-").padEnd(widths[i])).join("  ");
  console.log(line(columns.map((c) => c[1])));
  console.log(widths.map((w) => "-".repeat(w)).join("  "));
  for (const r of rows) console.log(line(columns.map((c) => r[c[0]])));
}

function kg(value) {
  return Number(value).toFixed(1) + " kg";
}

async function findAnimal(tag) {
  if (!tag) throw new Error("Give the animal's tag number, for example: C-101");
  const list = await api("GET", "/animals?search=" + encodeURIComponent(tag));
  const animal = list.find((a) => a.tagNumber.toLowerCase() === tag.toLowerCase());
  if (!animal) throw new Error("No animal with tag " + tag);
  return animal;
}

async function login(email) {
  if (!email) throw new Error("Usage: herdtrack login <email>");
  const password = await askHidden("Password: ");
  const data = await api("POST", "/auth/login", { email, password });
  config.token = data.token;
  saveConfig(config);
  console.log("Logged in as " + email);
}

function logout() {
  delete config.token;
  saveConfig(config);
  console.log("Logged out");
}

async function whoami() {
  const data = await api("GET", "/auth/me");
  const user = data.user || data;
  console.log(user.email + " - " + (user.farmName || "farm " + user.farmId));
}

async function dashboard() {
  const d = await api("GET", "/dashboard");
  console.log("Total animals: " + d.totalAnimals);
  console.log("By species:    " + d.animalsBySpecies.map((s) => s.species + " " + s._count.id).join(", "));
  console.log("By status:     " + d.animalsByStatus.map((s) => s.status + " " + s._count.id).join(", "));
  console.log("Health due in 30 days: " + d.upcomingHealthEvents + ", overdue: " + d.overdueHealthEvents);
  console.log("\nRecent activity:");
  for (const a of d.recentActivity) console.log("  " + day(a.date) + "  " + a.description);
}

async function herd(args) {
  const { flags } = readFlags(args);
  const query = new URLSearchParams();
  for (const key of ["search", "species", "status", "sort"]) {
    if (flags[key]) query.append(key, key === "status" ? flags[key].toUpperCase() : flags[key]);
  }
  const list = await api("GET", "/animals" + (query.toString() ? "?" + query : ""));
  table(
    list.map((a) => ({ ...a, born: day(a.birthDate) })),
    [["tagNumber", "TAG"], ["name", "NAME"], ["species", "SPECIES"], ["breed", "BREED"], ["sex", "SEX"], ["born", "BORN"], ["status", "STATUS"]]
  );
  console.log("\n" + list.length + " animal(s)");
}

async function animal(args) {
  const found = await findAnimal(args[0]);
  const a = await api("GET", "/animals/" + found.id);
  const growth = await api("GET", "/animals/" + found.id + "/growth");
  console.log(a.name + " (" + a.tagNumber + ")");
  console.log("  " + [a.species, a.breed, a.sex, a.status].filter(Boolean).join(" / "));
  console.log("  Born: " + day(a.birthDate));
  console.log("  Latest weight: " + (a.latestWeight ? kg(a.latestWeight.weightKg) + " on " + day(a.latestWeight.date) : "none"));
  if (growth && growth.currentWeight !== undefined && growth.currentWeight !== null) {
    console.log("  Total gain: " + kg(growth.totalGain) + ", average daily gain: " + Number(growth.averageDailyGain).toFixed(2) + " kg/day");
  }
  console.log("  Next health event: " + (a.nextHealthEvent ? a.nextHealthEvent.description + " on " + day(a.nextHealthEvent.nextDueDate) : "none"));
}

async function weights(args) {
  const found = await findAnimal(args[0]);
  const list = await api("GET", "/animals/" + found.id + "/weights");
  table(
    list.map((w) => ({ date: day(w.date), weight: kg(w.weightKg), notes: w.notes || "" })),
    [["date", "DATE"], ["weight", "WEIGHT"], ["notes", "NOTES"]]
  );
}

async function weigh(args) {
  const { flags, rest } = readFlags(args);
  const [tag, value, unit = "kg"] = rest;
  if (!tag || !value) throw new Error("Usage: herdtrack weigh <tag> <weight> [kg|lb] [--date YYYY-MM-DD] [--notes text]");
  const found = await findAnimal(tag);
  const date = flags.date || new Date().toISOString().slice(0, 10);
  const saved = await api("POST", "/animals/" + found.id + "/weights", {
    date,
    weight: Number(value),
    unit: unit.toUpperCase(),
    notes: flags.notes,
  });
  console.log("Saved " + kg(saved.weightKg) + " for " + found.name + " on " + day(saved.date));
}

async function health(args) {
  const { flags, rest } = readFlags(args);
  const which = rest[0] || "upcoming";
  if (which !== "upcoming" && which !== "overdue") throw new Error("Usage: herdtrack health [upcoming|overdue] [--days N]");
  const url = which === "upcoming" ? "/health-events/upcoming?days=" + (flags.days || 30) : "/health-events/overdue";
  const list = await api("GET", url);
  table(
    list.map((e) => ({ due: day(e.nextDueDate), animal: e.animal.name + " (" + e.animal.tagNumber + ")", type: e.type, description: e.description })),
    [["due", "DUE"], ["animal", "ANIMAL"], ["type", "TYPE"], ["description", "DESCRIPTION"]]
  );
}

function help() {
  console.log(`HerdTrack command line

Usage: herdtrack <command>

  login <email>                    log in (asks for your password)
  logout                           forget the saved login
  whoami                           show who is logged in
  dashboard                        herd totals and recent activity
  herd [--search x] [--species x] [--status active|sold|deceased] [--sort name]
                                   list animals
  animal <tag>                     details and growth for one animal
  weights <tag>                    weight history for one animal
  weigh <tag> <weight> [kg|lb] [--date YYYY-MM-DD] [--notes text]
                                   log a new weight
  health [upcoming|overdue] [--days 30]
                                   health events that are due

API: ${API}  (change with the HERDTRACK_API environment variable)`);
}

async function main() {
  const [command, ...args] = process.argv.slice(2);
  const commands = { login: () => login(args[0]), logout, whoami, dashboard, herd: () => herd(args), animal: () => animal(args), weights: () => weights(args), weigh: () => weigh(args), health: () => health(args) };
  if (!command || command === "help" || command === "--help" || !commands[command]) {
    help();
    if (command && !commands[command] && command !== "help" && command !== "--help") process.exitCode = 1;
    return;
  }
  await commands[command]();
}

main().catch((err) => {
  console.error("Error: " + err.message);
  process.exitCode = 1;
});
