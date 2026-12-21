import { preset } from "./presets.js";
import { api } from "./api.js";
import { draw } from "./intersection.js";
import { pages, $, btn, icon, pill, updateLive } from "./ui.js";
import { content } from "./pages.js";
import { clearCharts, plot, refreshDistribution } from "./charts.js";
import { configure, fill, parse, csv } from "./forms.js";

// ==========================================
// VISITOR NAME AND PROFILE SYSTEM
// ==========================================

let visitorName = "";
let visitorInitials = "";

function generateInitials(name) {
  const words = name.trim().split(/\s+/);

  if (words.length === 1) {
    return words[0].charAt(0).toUpperCase();
  }

  return (
    words[0].charAt(0) +
    words[words.length - 1].charAt(0)
  ).toUpperCase();
}

function askVisitorName() {
  const welcome = document.createElement("dialog");

  welcome.id = "welcomeDialog";

  welcome.style.cssText = `
    width: min(440px, 92vw);
    padding: 32px;
    border-radius: 20px;
    background: var(--panel);
    color: var(--text);
    border: 1px solid var(--line);
    box-shadow: 0 25px 80px rgba(0,0,0,0.35);
  `;

  welcome.innerHTML = `
    <form id="visitorForm">

      <div style="
        display:flex;
        justify-content:center;
        margin-bottom:20px;
      ">

        <div style="
          width:68px;
          height:68px;
          border-radius:18px;
          background:linear-gradient(135deg,#3986ff,#2155d9);
          display:flex;
          align-items:center;
          justify-content:center;
          color:white;
          box-shadow:0 8px 25px rgba(59,130,246,0.25);
        ">
          ${icon("TrafficCone", 34)}
        </div>

      </div>

      <div style="text-align:center;">

        <h2 style="
          font-size:26px;
          font-weight:700;
          margin-bottom:10px;
        ">
          Welcome to
          <span style="color:#438aff;">
            SignalFlow
          </span>
        </h2>

        <p style="
          font-size:14px;
          color:var(--sub);
          margin-bottom:25px;
        ">
          Smart Traffic Signal Optimization System
        </p>

      </div>

      <label style="
        display:flex;
        flex-direction:column;
        gap:8px;
        margin-bottom:20px;
        font-size:14px;
      ">

        Your Full Name

        <input
          type="text"
          id="visitorInput"
          placeholder="Enter your full name"
          autocomplete="name"
          maxlength="60"
          required
          autofocus
          style="
            width:100%;
            height:48px;
            border-radius:10px;
            padding:0 15px;
            font-size:14px;
          "
        >

      </label>

      <button
        type="submit"
        class="primary"
        style="
          width:100%;
          height:48px;
          border-radius:10px;
          font-size:15px;
          font-weight:600;
        "
      >
        Enter Dashboard
        ${icon("ArrowRight", 18)}
      </button>

      <p style="
        text-align:center;
        font-size:12px;
        color:var(--sub);
        margin-top:18px;
        margin-bottom:0;
      ">
        Your personalized traffic simulation workspace
      </p>

    </form>
  `;

  document.body.appendChild(welcome);

  welcome.showModal();

  // Prevent closing without entering a name
  welcome.addEventListener("cancel", (e) => {
    e.preventDefault();
  });

  const form = welcome.querySelector("#visitorForm");
  const input = welcome.querySelector("#visitorInput");

  input.addEventListener("input", () => {
    input.setCustomValidity("");
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    e.stopPropagation();

    const name = input.value.trim().replace(/\s+/g, " ");

    if (!name) {
      input.setCustomValidity("Please enter your name.");
      input.reportValidity();
      return;
    }

    visitorName = name;
    visitorInitials = generateInitials(name);

    welcome.close();
    welcome.remove();

    // Start application after entering name
    boot();
  });
}

// ==========================================
// LOCAL STORAGE AND PREFERENCES
// ==========================================

function read(key, fallback) {
  try {
    return JSON.parse(
      localStorage.getItem("sf-" + key)
    ) ?? fallback;
  } catch {
    return fallback;
  }
}

function persist(key, data) {
  try {
    localStorage.setItem(
      "sf-" + key,
      JSON.stringify(data)
    );

    return true;
  } catch {
    toast("Browser storage unavailable. Changes are temporary.");
    return false;
  }
}

const prefs = read("prefs", {
  speed: 1,
  play: true,
  save: true,
  clock: true,
});

const state = {
  prefs,
  history: [],
  speed: prefs.speed,
  time: 0,
  playing: prefs.play,
};

let page;
let notice;
let previous = -1;

let events = ["Flask simulation connected"];

let confirmAction;

const modal = $("dialog");

let busy = false;

// ==========================================
// APPLICATION TASK HANDLING
// ==========================================

async function task(work) {
  if (busy) return false;

  busy = true;

  document.body.classList.add("busy");

  try {
    await work();
    return true;
  } catch (error) {
    console.error(error);

    toast("Request failed. Check the server and try again.");

    return false;
  } finally {
    busy = false;

    document.body.classList.remove("busy");
  }
}

function applyRun(data) {
  Object.assign(state, data, {
    baseline: data.baseline ?? data.run,
    time: 0,
  });

  previous = -1;
}

async function prepare(c, mode = "fixed") {
  return task(async () => {
    applyRun(await api.simulate(c, mode));
  });
}

// ==========================================
// NOTIFICATIONS
// ==========================================

function toast(message) {
  events.unshift(message);

  events = events.slice(0, 10);

  $("#toast").textContent = message;

  $("#toast").classList.add("show");

  clearTimeout(notice);

  notice = setTimeout(() => {
    $("#toast").classList.remove("show");
  }, 3100);
}

// ==========================================
// POPUP SYSTEM
// ==========================================

function popup(title, body) {
  modal.innerHTML =
    "<h3>" +
    title +
    btn("close", "", "X", "bare ms-auto", "Close") +
    "</h3>" +
    body;

  modal.showModal();
}

// ==========================================
// DELETE SIMULATION HISTORY
// ==========================================

function confirmDelete(index) {
  confirmAction = async () => {
    await task(async () => {

      await api.remove(
        index === undefined
          ? null
          : state.history[index].id
      );

      state.history = await api.history();

      toast("History updated");

      render();
    });
  };

  popup(
    "Remove " +
      (index === undefined
        ? "all saved runs"
        : "this run") +
      "?",

    `
      <p>
        This permanently deletes history for the selected runs.
      </p>

      <div class="actions">

        ${btn("close", "Cancel")}

        ${btn("confirm", "Delete", "Trash2", "danger")}

      </div>
    `
  );
}

// ==========================================
// SAVE SIMULATION
// ==========================================

async function save() {
  await task(async () => {

    await api.save(state.run.c, state.mode);

    state.history = await api.history();

    toast("Full run saved to SQLite");

    if (["reports", "history"].includes(page)) {
      render();
    }
  });
}

// ==========================================
// LIVE CLOCK
// ==========================================

function clock() {
  const now = new Date();

  $("#date").textContent = now.toLocaleDateString(
    "en-US",
    {
      month: "short",
      day: "numeric",
      year: "numeric",
    }
  );

  $("#time").textContent = now.toLocaleTimeString(
    "en-GB",
    {
      hour12: !state.prefs.clock,
    }
  );
}

// ==========================================
// LIGHT AND DARK THEME
// ==========================================

function updateThemeButtons() {
  const light =
    document.documentElement.dataset.bsTheme === "light";

  const toggle = $('[data-do="theme"]');

  toggle.title = light
    ? "Switch to dark theme"
    : "Switch to light theme";

  toggle.setAttribute("aria-label", toggle.title);

  toggle.innerHTML = icon(light ? "Moon" : "Sun");

  document
    .querySelectorAll(".theme-choice button")
    .forEach((b) => {
      b.setAttribute(
        "aria-pressed",
        String(
          b.dataset.do ===
          document.documentElement.dataset.bsTheme
        )
      );
    });
}

function changeTheme(key) {
  const root = document.documentElement;

  const next =
    key === "theme"
      ? root.dataset.bsTheme === "light"
        ? "dark"
        : "light"
      : key;

  root.dataset.bsTheme = next;

  persist("theme", next);

  updateThemeButtons();

  clearCharts();

  plot(
    state.run,
    state.baseline,
    state.run.samples[Math.floor(state.time)],
    state.history
  );
}

// ==========================================
// SIDEBAR AND HEADER
// ==========================================

function shell() {
  $("aside").innerHTML = `

    <a class="brand" href="#overview">

      <svg viewBox="0 0 40 40" width="36" height="36">

        <rect
          width="40"
          height="40"
          rx="11"
          fill="#397cff"
        />

        <path
          d="M8 29V20L15 13V29ZM17 29V11L24 5V29ZM26 29V17L33 11V29Z"
          fill="white"
        />

      </svg>

      <span>
        Signal<span>Flow</span>
      </span>

    </a>

    <nav>

      ${Object.entries(pages)
        .map(([id, [name, img]], i) =>

          ([0, 5, 8].includes(i)
            ? "<small>" +
              {
                0: "Workspace",
                5: "Insights",
                8: "System",
              }[i] +
              "</small>"
            : "") +

          `
            <a
              href="#${id}"
              title="${name}"
              class="${page === id ? "active" : ""}"
            >
              ${icon(img, 19)}
              <span>${name}</span>
            </a>
          `
        )
        .join("")}

    </nav>

    <div class="foot">

      ${icon("Layers")}

      <span>
        Flask connected
        <br>
        <small>SQLite history</small>
      </span>

    </div>
  `;

  $("header").innerHTML = `

    ${btn(
      "menu",
      "",
      "PanelLeft",
      "bare",
      "Toggle sidebar"
    )}

    <span class="crumb">
      Workspace ${icon("ChevronRight", 14)}
    </span>

    <strong>${pages[page][0]}</strong>

    <div class="spacer"></div>

    ${pill("System online")}

    <span id="date"></span>

    <span id="time"></span>

    ${btn(
      "theme",
      "",
      "Sun",
      "bare",
      "Switch theme"
    )}

    ${btn(
      "notifications",
      "",
      "Bell",
      "bare bell",
      "Notifications"
    )}

    ${btn(
      "profile",
      '<span class="avatar"></span>' +
        icon("ChevronDown", 15),
      "",
      "bare profile",
      "Profile"
    )}

  `;

  // Dynamic visitor initials
  $(".avatar").textContent = visitorInitials;

  $(".profile").title = visitorName;

  clock();
}

// ==========================================
// RENDER APPLICATION PAGES
// ==========================================

function render() {
  clearCharts();

  document.body.classList.remove(
    "mobile",
    "expanded"
  );

  page = Object.hasOwn(
    pages,
    location.hash.slice(1)
  )
    ? location.hash.slice(1)
    : "overview";

  shell();

  const {
    run,
    time,
    baseline,
    mode,
    history,
  } = state;

  const title = pages[page][2];

  document.title = title + " · SignalFlow";

  $("main").innerHTML = `

    <div class="pagehead">

      <div>

        <h1>${title}</h1>

        ${
          page === "settings" || page === "history"
            ? ""
            : `
              <div class="context">

                ${icon("Route", 16)}

                ${run.c.name}

                <i></i>

                ${
                  mode === "fixed"
                    ? "Fixed timing"
                    : "Optimized timing"
                }

                <i></i>

                ${run.c.duration}s

              </div>
            `
        }

      </div>

      ${
        page !== "settings"
          ? btn(
              "scenario",
              "<span>New scenario</span>",
              "Plus",
              "primary",
              "New scenario"
            )
          : ""
      }

    </div>

  ` + content(page, state);

  updateThemeButtons();

  if ($("#speed")) {
    $("#speed").value = state.speed;
  }

  plot(
    run,
    baseline,
    run.samples[Math.floor(time)],
    history
  );

  updateLive(state);

  if ($("#scene")) {
    draw($("#scene"), run, time);
  }
}

// ==========================================
// PAGE NAVIGATION
// ==========================================

function navigate(id) {
  if (location.hash === "#" + id) {

    render();

    window.scrollTo({
      top: 0,
      behavior: "instant",
    });

  } else {
    location.hash = id;
  }
}

window.addEventListener("hashchange", () => {
  modal.close();

  if (!state.run) return;

  render();

  window.scrollTo({
    top: 0,
    behavior: "instant",
  });
});

// ==========================================
// PRESENTATION MODE
// ==========================================

function expand() {
  const active =
    document.body.classList.toggle("expanded");

  const b = $("[data-do=expand]");

  b.innerHTML =
    icon(active ? "Minimize" : "Maximize") +
    (active ? "Exit" : "Present");

  b.title = active
    ? "Exit presentation"
    : "Presentation mode";

  b.setAttribute("aria-label", b.title);
}

// ==========================================
// KEYBOARD SHORTCUTS
// ==========================================

document.addEventListener("keydown", (e) => {

  if (
    !modal.open &&
    !e.repeat &&
    $("#scene") &&
    !e.target.matches("input,select,textarea")
  ) {

    if (e.key.toLowerCase() === "p") {
      expand();
    }

    if (
      e.code === "Space" &&
      !e.target.matches("button")
    ) {
      e.preventDefault();

      $("[data-do=toggle]").click();
    }
  }

  if (e.key === "Escape" && !modal.open) {

    document.body.classList.remove("mobile");

    if ($(".expanded")) {
      expand();
    }
  }
});

// ==========================================
// BUTTON CLICK EVENTS
// ==========================================

document.addEventListener("click", async (e) => {

  if (busy) return;

  if (e.target.closest("nav a,.brand,#shade")) {
    document.body.classList.remove("mobile");
  }

  const action =
    e.target.closest("[data-do]")?.dataset.do;

  if (!action) return;

  const [key, id] = action.split("-");

  switch (key) {

    case "theme":
    case "light":
    case "dark":

      changeTheme(key);
      break;

    case "menu":

      document.body.classList.toggle(
        innerWidth <= 1000
          ? "mobile"
          : "compact"
      );

      break;

    // DYNAMIC USER PROFILE

    case "profile":

      popup(
        "User Profile",

        `
          <div style="
            display:flex;
            flex-direction:column;
            align-items:center;
            text-align:center;
            padding:20px 0;
          ">

            <div
              id="profileInitials"
              style="
                width:80px;
                height:80px;
                display:flex;
                align-items:center;
                justify-content:center;
                border-radius:50%;
                background:linear-gradient(
                  135deg,
                  #438aff,
                  #2457d6
                );
                color:white;
                font-size:28px;
                font-weight:700;
                margin-bottom:15px;
              "
            ></div>

            <h2
              id="profileFullName"
              style="
                font-size:23px;
                overflow-wrap:anywhere;
                max-width:100%;
              "
            ></h2>

            <p>
              Traffic Simulation Operator
            </p>

            ${pill("Online")}

            <div style="margin-top:25px">

              <a
                href="#settings"
                data-do="close"
              >
                Playback settings →
              </a>

            </div>

          </div>
        `
      );

      $("#profileInitials").textContent =
        visitorInitials;

      $("#profileFullName").textContent =
        visitorName;

      break;

    case "notifications": {

      $(".bell")?.classList.remove("bell");

      popup(
        "Notifications",
        events.map(() => "<p></p>").join("")
      );

      modal.querySelectorAll("p").forEach((p, i) => {
        p.textContent = events[i];
      });

      break;
    }

    case "expand":

      expand();
      break;

    case "scenario":

      popup(
        "New scenario",
        configure(state.run.c)
      );

      break;

    case "defaults":

      fill("Normal Traffic");
      break;

    case "empty":

      modal
        .querySelectorAll("input")
        .forEach((i) => {
          i.value = "";
        });

      $("#scenario select").value = "Custom";

      $("#error").textContent = "";

      break;

    case "close":

      modal.close();
      break;

    case "toggle":

      if (state.time >= state.run.c.duration) {
        state.time = 0;
      }

      state.playing = !state.playing;

      previous = -1;

      break;

    case "reset":

      state.time = 0;
      state.playing = false;
      previous = -1;

      toast("Simulation reset");

      break;

    case "optimize":
    case "fixed":

      if (
        !(await prepare(
          state.run.c,
          key === "fixed"
            ? "fixed"
            : "optimized"
        ))
      ) {
        return;
      }

      state.playing = true;

      render();

      toast(
        key === "fixed"
          ? "Fixed timing restored"
          : "Timing search complete · New run started"
      );

      break;

    case "save":

      await save();
      break;

    case "csv":

      csv(state);
      break;

    case "print":

      window.print();
      break;

    case "open":
    case "load": {

      const h = state.history[id];

      if (
        !(await task(async () => {
          applyRun(await api.load(h.id));
        }))
      ) {
        return;
      }

      state.playing = key === "load";

      navigate(
        key === "load"
          ? "simulation"
          : "reports"
      );

      break;
    }

    case "delete":

      confirmDelete(+id);
      break;

    case "clearHistory":

      confirmDelete();
      break;

    case "confirm":

      modal.close();

      await confirmAction();

      break;
  }
});

// ==========================================
// DROPDOWN EVENTS
// ==========================================

document.addEventListener("change", (e) => {

  if (e.target.id === "speed") {
    state.speed = +e.target.value;
  }

  if (
    e.target.name === "preset" &&
    e.target.value !== "Custom"
  ) {
    fill(e.target.value);
  }
});

// ==========================================
// INPUT EVENTS
// ==========================================

document.addEventListener("input", (e) => {

  if (e.target.id === "seek") {

    state.time = +e.target.value;

    state.playing = false;

    previous = -1;
  }

  if (e.target.matches("#scenario input")) {
    $("#scenario select").value = "Custom";
  }
});

// ==========================================
// FORM SUBMISSION
// ==========================================

document.addEventListener("submit", async (e) => {

  e.preventDefault();

  if (e.target.id === "visitorForm") {
    return;
  }

  if (e.target.id === "scenario") {

    const c = parse(e.target);

    if (!c) return;

    if (!(await prepare(c))) return;

    modal.close();

    state.playing = true;

    navigate("simulation");

    toast("Scenario started");

  } else if (e.target.id === "prefs") {

    const form = new FormData(e.target);

    state.speed =
      state.prefs.speed = +form.get("speed");

    for (const k of ["save", "clock", "play"]) {
      state.prefs[k] = form.has(k);
    }

    if (persist("prefs", state.prefs)) {
      toast("Preferences saved");
    }

    clock();
  }
});

// ==========================================
// SIMULATION ANIMATION LOOP
// ==========================================

let last = performance.now();

let lastDraw = 0;

function frame(now) {

  if (
    !busy &&
    state.playing &&
    !modal.open &&
    !document.hidden
  ) {

    state.time = Math.min(
      state.run.c.duration,
      state.time +
        Math.min(0.25, (now - last) / 1000) *
        state.speed
    );

    if (state.time >= state.run.c.duration) {

      state.playing = false;

      if (state.prefs.save) {
        save();
      } else {
        toast("Simulation complete");
      }
    }
  }

  last = now;

  const second = Math.floor(state.time);

  if (second !== previous) {

    previous = second;

    updateLive(state);

    refreshDistribution(
      state.run.samples[second]
    );
  }

  if (now - lastDraw > 30 && $("#scene")) {

    draw(
      $("#scene"),
      state.run,
      state.time
    );

    lastDraw = now;
  }

  requestAnimationFrame(frame);
}

// ==========================================
// APPLICATION STARTUP
// ==========================================

async function boot() {

  const ok = await task(async () => {

    const [data, history] = await Promise.all([
      api.simulate(preset(), "fixed"),
      api.history(),
    ]);

    state.history = history;

    applyRun(data);
  });

  if (!ok) {

    $("main").innerHTML = `
      <article>

        <h3>Could not start the simulation</h3>

        <p>
          Check the Flask server and try again.
        </p>

        <button>Retry</button>

      </article>
    `;

    $("main button").onclick = boot;

    return;
  }

  render();

  toast("Welcome, " + visitorName + "!");

  last = performance.now();

  setInterval(clock, 1000);

  requestAnimationFrame(frame);
}

// ==========================================
// ASK VISITOR NAME BEFORE STARTING
// ==========================================

askVisitorName();