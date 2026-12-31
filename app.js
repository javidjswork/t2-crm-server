/**
 * T2 Ticket Queue CRM - Shared Frontend
 * Talks to the Node server so all agents see the same data.
 * - Unique passwords per agent
 * - Exclusive assignment (once claimed, others cannot get the same ticket)
 */

const API = ""; // same origin

let state = {
  currentAgent: null,
  isAvailable: false,
  currentTicket: null,
  onholdTicket: null,
  pendingOnholdId: null
};

// ---------- Helpers ----------
async function api(path, options = {}) {
  const res = await fetch(API + path, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || err.error || "Request failed");
  }
  return res.json();
}

function formatDate(iso) {
  if (!iso) return "—";
  try { return new Date(iso).toLocaleString(); } catch { return iso; }
}

function showScreen(id) {
  document.getElementById("login-screen").classList.toggle("hidden", id !== "login");
  document.getElementById("app-screen").classList.toggle("hidden", id !== "app");
}

// ---------- Login ----------
async function loadAgents() {
  const agents = await api("/api/agents");
  const sel = document.getElementById("agent-select");
  sel.innerHTML = agents.map(a => `<option value="${a}">${a}</option>`).join("");
}

document.getElementById("login-btn").onclick = async () => {
  const agent = document.getElementById("agent-select").value;
  const password = document.getElementById("password").value;
  const errEl = document.getElementById("login-error");
  try {
    await api("/api/login", {
      method: "POST",
      body: JSON.stringify({ agent, password })
    });
    state.currentAgent = agent;
    state.isAvailable = false;
    sessionStorage.setItem("t2_agent", agent);
    document.getElementById("current-agent-name").textContent = agent;
    errEl.classList.add("hidden");
    document.getElementById("password").value = "";
    showScreen("app");
    updateAvailabilityUI();
    refreshQueue();
    refreshOnhold();
    refreshStats();
    loadPasswordEditor();
  } catch (e) {
    errEl.textContent = e.message || "Login failed";
    errEl.classList.remove("hidden");
  }
};

document.getElementById("password").addEventListener("keydown", e => {
  if (e.key === "Enter") document.getElementById("login-btn").click();
});

// ---------- Availability ----------
function updateAvailabilityUI() {
  const badge = document.getElementById("availability-badge");
  const btn = document.getElementById("toggle-available-btn");
  const myStatus = document.getElementById("my-status");
  if (state.isAvailable) {
    badge.textContent = "Available";
    badge.className = "badge online";
    btn.textContent = "Mark Offline";
    myStatus.textContent = "You are Available – exclusive tickets only";
  } else {
    badge.textContent = "Offline";
    badge.className = "badge offline";
    btn.textContent = "Mark Available";
    myStatus.textContent = "You are Offline";
  }
}

document.getElementById("toggle-available-btn").onclick = async () => {
  if (state.isAvailable) {
    // Going offline → release any In-Progress ticket so others can take it
    await api("/api/tickets/release", {
      method: "POST",
      body: JSON.stringify({ agent: state.currentAgent })
    });
    state.isAvailable = false;
    state.currentTicket = null;
  } else {
    state.isAvailable = true;
  }
  updateAvailabilityUI();
  refreshQueue();
};

document.getElementById("logout-btn").onclick = async () => {
  if (state.isAvailable) {
    await api("/api/tickets/release", {
      method: "POST",
      body: JSON.stringify({ agent: state.currentAgent })
    });
  }
  state.currentAgent = null;
  state.isAvailable = false;
  state.currentTicket = null;
  sessionStorage.removeItem("t2_agent");
  showScreen("login");
};

// ---------- Active Queue (exclusive claim) ----------
async function refreshQueue() {
  try {
    const all = await api("/api/tickets");
    const openCount = all.filter(t => !t.Status || t.Status === "Open").length;
    document.getElementById("queue-count").textContent = `${openCount} ticket${openCount !== 1 ? "s" : ""} waiting`;

    const card = document.getElementById("ticket-card");
    const empty = document.getElementById("no-ticket");
    document.getElementById("onhold-picker").classList.add("hidden");

    if (!state.isAvailable) {
      card.classList.add("hidden");
      empty.classList.remove("hidden");
      empty.querySelector("h2").textContent = "You are Offline";
      empty.querySelector("p").textContent = "Mark yourself Available to receive the next exclusive ticket.";
      state.currentTicket = null;
      return;
    }

    // Claim next (or get already assigned to me)
    const ticket = await api("/api/tickets/claim", {
      method: "POST",
      body: JSON.stringify({ agent: state.currentAgent })
    });

    if (!ticket) {
      card.classList.add("hidden");
      empty.classList.remove("hidden");
      empty.querySelector("h2").textContent = "No tickets available";
      empty.querySelector("p").textContent = "The active queue is empty.";
      state.currentTicket = null;
      return;
    }

    state.currentTicket = ticket;
    empty.classList.add("hidden");
    card.classList.remove("hidden");
    document.getElementById("ticket-case").textContent = ticket.CaseNumber;
    document.getElementById("ticket-desc").textContent = ticket.Description || "—";
    document.getElementById("ticket-issue").textContent = ticket.IssueType || "—";
    document.getElementById("ticket-created").textContent = formatDate(ticket.CreatedDate);
    document.getElementById("ticket-assigned").textContent = ticket.AssignedTo || "—";
  } catch (e) {
    console.error(e);
  }
}

// Status buttons – Active
document.querySelectorAll("#ticket-card .status-btn").forEach(btn => {
  btn.onclick = async () => {
    if (!state.currentTicket) return;
    const status = btn.dataset.status;
    if (status === "On-Hold") {
      showOnholdPicker(state.currentTicket);
      return;
    }
    await api("/api/tickets/update", {
      method: "POST",
      body: JSON.stringify({
        id: state.currentTicket.id,
        status,
        agent: state.currentAgent
      })
    });
    state.currentTicket = null;
    refreshQueue();
    refreshOnhold();
    refreshStats();
  };
});

async function showOnholdPicker(ticket) {
  state.pendingOnholdId = ticket.id;
  const types = await api("/api/issuetypes");
  const sel = document.getElementById("onhold-issue-select");
  sel.innerHTML = types.length
    ? types.map(t => `<option value="${t}">${t}</option>`).join("")
    : `<option value="">(no types yet)</option>`;
  if (ticket.IssueType && types.includes(ticket.IssueType)) sel.value = ticket.IssueType;
  document.getElementById("onhold-picker").classList.remove("hidden");
  document.getElementById("ticket-card").classList.add("hidden");
}

document.getElementById("confirm-onhold-btn").onclick = async () => {
  const issue = document.getElementById("onhold-issue-select").value;
  if (state.pendingOnholdId) {
    await api("/api/tickets/update", {
      method: "POST",
      body: JSON.stringify({
        id: state.pendingOnholdId,
        status: "On-Hold",
        agent: state.currentAgent,
        issueType: issue
      })
    });
  }
  state.pendingOnholdId = null;
  state.currentTicket = null;
  document.getElementById("onhold-picker").classList.add("hidden");
  refreshQueue();
  refreshOnhold();
  refreshStats();
};

document.getElementById("cancel-onhold-btn").onclick = () => {
  state.pendingOnholdId = null;
  document.getElementById("onhold-picker").classList.add("hidden");
  refreshQueue();
};

// ---------- On-Hold Queue ----------
async function refreshOnhold() {
  const filterSel = document.getElementById("onhold-filter");
  const types = await api("/api/issuetypes");
  const current = filterSel.value || "ALL";
  filterSel.innerHTML = `<option value="ALL">All Issue Types</option>` +
    types.map(t => `<option value="${t}">${t}</option>`).join("");
  filterSel.value = types.includes(current) ? current : "ALL";

  const list = await api("/api/tickets/onhold?issueType=" + encodeURIComponent(filterSel.value));
  document.getElementById("onhold-count").textContent = `${list.length} ticket${list.length !== 1 ? "s" : ""}`;

  const card = document.getElementById("onhold-ticket-card");
  const empty = document.getElementById("onhold-empty");

  if (list.length === 0) {
    card.classList.add("hidden");
    empty.classList.remove("hidden");
    state.onholdTicket = null;
    return;
  }

  // Show first (FIFO)
  const ticket = list[0];
  state.onholdTicket = ticket;
  empty.classList.add("hidden");
  card.classList.remove("hidden");
  document.getElementById("onhold-case").textContent = ticket.CaseNumber;
  document.getElementById("onhold-desc").textContent = ticket.Description || "—";
  document.getElementById("onhold-issue").textContent = ticket.IssueType || "—";
  document.getElementById("onhold-created").textContent = formatDate(ticket.CreatedDate);
}

document.getElementById("onhold-filter").onchange = () => {
  state.onholdTicket = null;
  refreshOnhold();
};

document.querySelectorAll("#onhold-ticket-card .status-btn").forEach(btn => {
  btn.onclick = async () => {
    if (!state.onholdTicket) return;
    await api("/api/tickets/update", {
      method: "POST",
      body: JSON.stringify({
        id: state.onholdTicket.id,
        status: btn.dataset.status,
        agent: state.currentAgent
      })
    });
    state.onholdTicket = null;
    refreshOnhold();
    refreshQueue();
    refreshStats();
  };
});

// ---------- Admin ----------
async function refreshStats() {
  const s = await api("/api/stats");
  document.getElementById("stats-list").innerHTML = `
    <li>Total tickets: <strong>${s.total}</strong></li>
    <li>Open / waiting: <strong>${s.open}</strong></li>
    <li>In Progress (exclusively assigned): <strong>${s.inProgress}</strong></li>
    <li>On-Hold: <strong>${s.onHold}</strong></li>
    <li>Completed: <strong>${s.completed}</strong></li>
  `;
}

async function loadPasswordEditor() {
  const pw = await api("/api/passwords");
  const agents = await api("/api/agents");
  const container = document.getElementById("password-editor");
  container.innerHTML = agents.map(a => `
    <div class="form-group" style="display:flex;gap:0.5rem;align-items:center;">
      <label style="min-width:110px;margin:0;">${a}</label>
      <input type="text" data-agent="${a}" value="${pw[a] || ""}" style="flex:1;" />
    </div>
  `).join("") + `<button id="save-passwords-btn" class="btn primary" style="margin-top:0.75rem;width:auto;">Save Unique Passwords</button>`;

  document.getElementById("save-passwords-btn").onclick = async () => {
    const inputs = container.querySelectorAll("input[data-agent]");
    const newPw = {};
    inputs.forEach(inp => newPw[inp.dataset.agent] = inp.value.trim());
    await api("/api/passwords", {
      method: "POST",
      body: JSON.stringify({ passwords: newPw })
    });
    alert("Passwords saved. Each agent now has their own password.");
  };
}

document.getElementById("import-btn").onclick = async () => {
  const fileInput = document.getElementById("excel-file");
  const file = fileInput.files[0];
  if (!file) {
    alert("Please select an Excel (.xlsx) or CSV file first.");
    return;
  }
  const formData = new FormData();
  formData.append("file", file);
  try {
    const res = await fetch(API + "/api/upload", { method: "POST", body: formData });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Upload failed");
    alert(`Imported ${data.imported} rows.\nTotal tickets now: ${data.total}`);
    fileInput.value = "";
    refreshQueue();
    refreshOnhold();
    refreshStats();
  } catch (e) {
    alert(e.message);
  }
};

// ---------- Tabs ----------
document.querySelectorAll(".tab").forEach(tab => {
  tab.onclick = () => {
    document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    document.querySelectorAll(".tab-panel").forEach(p => p.classList.add("hidden"));
    document.getElementById("tab-" + tab.dataset.tab).classList.remove("hidden");
    if (tab.dataset.tab === "queue") refreshQueue();
    if (tab.dataset.tab === "onhold") refreshOnhold();
    if (tab.dataset.tab === "admin") {
      refreshStats();
      loadPasswordEditor();
    }
  };
});

// ---------- Init ----------
(async function init() {
  await loadAgents();
  const saved = sessionStorage.getItem("t2_agent");
  if (saved) {
    state.currentAgent = saved;
    document.getElementById("current-agent-name").textContent = saved;
    showScreen("app");
    updateAvailabilityUI();
    refreshQueue();
    refreshOnhold();
    refreshStats();
    loadPasswordEditor();
  } else {
    showScreen("login");
  }

  // Auto-refresh every 15 seconds so agents see updates
  setInterval(() => {
    if (state.currentAgent && state.isAvailable) refreshQueue();
    if (state.currentAgent) {
      refreshOnhold();
      refreshStats();
    }
  }, 15000);
})();
