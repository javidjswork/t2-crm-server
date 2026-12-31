/**
 * T2 Ticket Queue CRM - Shared Server
 * Ready for Render / Railway / any Node host
 */

const express = require("express");
const cors = require("cors");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const XLSX = require("xlsx");
const { v4: uuidv4 } = require("uuid");

const app = express();
const PORT = process.env.PORT || 3000;

// ---------- Paths ----------
const DATA_DIR = path.join(__dirname, "data");
const TICKETS_FILE = path.join(DATA_DIR, "tickets.json");
const PASSWORDS_FILE = path.join(DATA_DIR, "passwords.json");

// Ensure data folder exists
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

// ---------- Default Agents & Passwords ----------
const AGENTS = [
  "Aarav Sharma", "Priya Patel", "Rohan Mehta", "Sneha Reddy", "Vikram Singh",
  "Ananya Gupta", "Karan Malhotra", "Isha Nair", "Aditya Joshi", "Neha Kapoor",
  "Rahul Verma", "Pooja Desai", "Siddharth Rao", "Meera Iyer", "Arjun Khanna"
];
const DEFAULT_PASSWORD = "t2agent";
const COMPLETED_STATUSES = ["Cleared from T2", "Closed", "Forwarded to T1"];

// ---------- Helpers ----------
function readJSON(file, fallback) {
  try {
    if (fs.existsSync(file)) {
      return JSON.parse(fs.readFileSync(file, "utf8"));
    }
  } catch (e) {
    console.error("Error reading", file, e.message);
  }
  return fallback;
}

function writeJSON(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2), "utf8");
}

function initData() {
  if (!fs.existsSync(TICKETS_FILE)) {
    const samples = [
      { id: uuidv4(), CaseNumber: "CASE-10021", Description: "User unable to reset password after MFA change.", IssueType: "Account Access", Status: "Open", CreatedDate: "2026-12-28T09:15:00Z", AssignedTo: "", LastUpdated: new Date().toISOString() },
      { id: uuidv4(), CaseNumber: "CASE-10022", Description: "Outlook keeps asking for credentials on shared mailbox.", IssueType: "Email", Status: "Open", CreatedDate: "2026-12-28T10:02:00Z", AssignedTo: "", LastUpdated: new Date().toISOString() },
      { id: uuidv4(), CaseNumber: "CASE-10023", Description: "VPN disconnects every 30 minutes on Windows 11.", IssueType: "Network", Status: "Open", CreatedDate: "2026-12-29T08:40:00Z", AssignedTo: "", LastUpdated: new Date().toISOString() },
      { id: uuidv4(), CaseNumber: "CASE-10024", Description: "Teams meeting link not working for external guest.", IssueType: "Teams", Status: "Open", CreatedDate: "2026-12-29T11:20:00Z", AssignedTo: "", LastUpdated: new Date().toISOString() },
      { id: uuidv4(), CaseNumber: "CASE-10025", Description: "OneDrive sync stuck at 99%.", IssueType: "OneDrive", Status: "Open", CreatedDate: "2026-12-30T07:55:00Z", AssignedTo: "", LastUpdated: new Date().toISOString() },
      { id: uuidv4(), CaseNumber: "CASE-10026", Description: "Printer mapping missing after profile rebuild.", IssueType: "Hardware", Status: "On-Hold", CreatedDate: "2026-12-27T14:10:00Z", AssignedTo: "", LastUpdated: new Date().toISOString() },
      { id: uuidv4(), CaseNumber: "CASE-10027", Description: "SAP transaction code authorization missing.", IssueType: "SAP", Status: "On-Hold", CreatedDate: "2026-12-28T16:30:00Z", AssignedTo: "", LastUpdated: new Date().toISOString() },
      { id: uuidv4(), CaseNumber: "CASE-10028", Description: "Cannot access shared calendar after mailbox migration.", IssueType: "Email", Status: "Open", CreatedDate: "2026-12-31T09:00:00Z", AssignedTo: "", LastUpdated: new Date().toISOString() },
      { id: uuidv4(), CaseNumber: "CASE-10029", Description: "Laptop not detecting docking station.", IssueType: "Hardware", Status: "Open", CreatedDate: "2026-12-31T11:45:00Z", AssignedTo: "", LastUpdated: new Date().toISOString() },
      { id: uuidv4(), CaseNumber: "CASE-10030", Description: "Power BI report refresh failing with gateway error.", IssueType: "Reporting", Status: "Open", CreatedDate: "2027-01-01T02:10:00Z", AssignedTo: "", LastUpdated: new Date().toISOString() }
    ];
    writeJSON(TICKETS_FILE, samples);
  }

  if (!fs.existsSync(PASSWORDS_FILE)) {
    // Unique default passwords for each agent (change after first deploy)
    const pw = {
      "Aarav Sharma": "aarav@t2",
      "Priya Patel": "priya@t2",
      "Rohan Mehta": "rohan@t2",
      "Sneha Reddy": "sneha@t2",
      "Vikram Singh": "vikram@t2",
      "Ananya Gupta": "ananya@t2",
      "Karan Malhotra": "karan@t2",
      "Isha Nair": "isha@t2",
      "Aditya Joshi": "aditya@t2",
      "Neha Kapoor": "neha@t2",
      "Rahul Verma": "rahul@t2",
      "Pooja Desai": "pooja@t2",
      "Siddharth Rao": "sid@t2",
      "Meera Iyer": "meera@t2",
      "Arjun Khanna": "arjun@t2"
    };
    writeJSON(PASSWORDS_FILE, pw);
  }
}

function normalizeTicket(row) {
  const caseNum = row["Case#"] || row["Case #"] || row["CaseNumber"] || row["TicketID"] || row["ID"] || "";
  const desc = row["Description"] || row["Desc"] || row["Details"] || "";
  const issue = row["IssueType"] || row["Issue Type"] || row["Category"] || row["Type"] || "";
  const status = row["Status"] || "Open";
  const created = row["CreatedDate"] || row["Created"] || row["Start time"] || row["Timestamp"] || new Date().toISOString();
  const assigned = row["AssignedTo"] || row["Assigned To"] || "";

  return {
    id: uuidv4(),
    CaseNumber: String(caseNum || ("CASE-" + Math.floor(Math.random() * 90000 + 10000))),
    Description: String(desc),
    IssueType: String(issue),
    Status: COMPLETED_STATUSES.includes(status) ? status : (status === "On-Hold" ? "On-Hold" : "Open"),
    CreatedDate: created,
    AssignedTo: String(assigned),
    LastUpdated: new Date().toISOString()
  };
}

// ---------- Middleware ----------
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.static(path.join(__dirname, "public")));

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

// ---------- API Routes ----------

// Login
app.post("/api/login", (req, res) => {
  const { agent, password } = req.body;
  const passwords = readJSON(PASSWORDS_FILE, {});
  if (passwords[agent] && passwords[agent] === password) {
    return res.json({ success: true, agent });
  }
  res.status(401).json({ success: false, message: "Incorrect password" });
});

// Get all tickets
app.get("/api/tickets", (req, res) => {
  const tickets = readJSON(TICKETS_FILE, []);
  res.json(tickets);
});

// Claim next open ticket (FIFO)
app.post("/api/tickets/claim", (req, res) => {
  const { agent } = req.body;
  if (!agent) return res.status(400).json({ error: "Agent required" });

  let tickets = readJSON(TICKETS_FILE, []);
  // Prefer already assigned to this agent
  let ticket = tickets.find(t => t.AssignedTo === agent && t.Status === "In Progress");
  if (!ticket) {
    // Oldest Open ticket
    const open = tickets
      .filter(t => !t.Status || t.Status === "Open" || t.Status === "")
      .sort((a, b) => new Date(a.CreatedDate || 0) - new Date(b.CreatedDate || 0));
    ticket = open[0];
    if (ticket) {
      ticket.Status = "In Progress";
      ticket.AssignedTo = agent;
      ticket.LastUpdated = new Date().toISOString();
      writeJSON(TICKETS_FILE, tickets);
    }
  }
  res.json(ticket || null);
});

// Update ticket status
app.post("/api/tickets/update", (req, res) => {
  const { id, status, agent, issueType } = req.body;
  let tickets = readJSON(TICKETS_FILE, []);
  const t = tickets.find(x => x.id === id);
  if (!t) return res.status(404).json({ error: "Ticket not found" });

  t.Status = status;
  t.LastUpdated = new Date().toISOString();
  if (agent) t.AssignedTo = agent;
  if (issueType !== undefined) t.IssueType = issueType;

  // If returning to Open, clear assignment
  if (status === "Open") {
    t.AssignedTo = "";
  }

  writeJSON(TICKETS_FILE, tickets);
  res.json(t);
});

// Release ticket when agent goes offline
app.post("/api/tickets/release", (req, res) => {
  const { agent } = req.body;
  let tickets = readJSON(TICKETS_FILE, []);
  tickets.forEach(t => {
    if (t.AssignedTo === agent && t.Status === "In Progress") {
      t.Status = "Open";
      t.AssignedTo = "";
      t.LastUpdated = new Date().toISOString();
    }
  });
  writeJSON(TICKETS_FILE, tickets);
  res.json({ success: true });
});

// Get On-Hold tickets (optional filter)
app.get("/api/tickets/onhold", (req, res) => {
  const { issueType } = req.query;
  let tickets = readJSON(TICKETS_FILE, []);
  let list = tickets.filter(t => t.Status === "On-Hold");
  if (issueType && issueType !== "ALL") {
    list = list.filter(t => (t.IssueType || "") === issueType);
  }
  list.sort((a, b) => new Date(a.CreatedDate || 0) - new Date(b.CreatedDate || 0));
  res.json(list);
});

// Get unique issue types
app.get("/api/issuetypes", (req, res) => {
  const tickets = readJSON(TICKETS_FILE, []);
  const set = new Set();
  tickets.forEach(t => {
    if (t.IssueType && t.IssueType.trim()) set.add(t.IssueType.trim());
  });
  res.json(Array.from(set).sort());
});

// Upload Excel / CSV
app.post("/api/upload", upload.single("file"), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "No file uploaded" });

  try {
    let rows = [];
    const name = (req.file.originalname || "").toLowerCase();

    if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
      const workbook = XLSX.read(req.file.buffer, { type: "buffer" });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });
    } else if (name.endsWith(".csv")) {
      const text = req.file.buffer.toString("utf8");
      // Simple CSV parse
      const lines = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n").filter(l => l.trim());
      if (lines.length < 2) return res.status(400).json({ error: "Empty CSV" });
      const headers = lines[0].split(",").map(h => h.trim().replace(/^"|"$/g, ""));
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(",").map(c => c.trim().replace(/^"|"$/g, ""));
        const obj = {};
        headers.forEach((h, idx) => obj[h] = cols[idx] || "");
        rows.push(obj);
      }
    } else {
      return res.status(400).json({ error: "Only .xlsx, .xls or .csv allowed" });
    }

    if (rows.length === 0) return res.status(400).json({ error: "No data rows found" });

    const newTickets = rows.map(normalizeTicket);
    let tickets = readJSON(TICKETS_FILE, []);

    // Keep completed + merge by CaseNumber
    const byCase = new Map();
    tickets.filter(t => COMPLETED_STATUSES.includes(t.Status)).forEach(t => byCase.set(t.CaseNumber, t));
    newTickets.forEach(t => {
      if (!byCase.has(t.CaseNumber)) byCase.set(t.CaseNumber, t);
    });
    // Keep current In Progress
    tickets.forEach(t => {
      if (t.Status === "In Progress" && !byCase.has(t.CaseNumber)) byCase.set(t.CaseNumber, t);
    });

    tickets = Array.from(byCase.values());
    writeJSON(TICKETS_FILE, tickets);

    res.json({ success: true, imported: newTickets.length, total: tickets.length });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to process file: " + err.message });
  }
});

// Stats
app.get("/api/stats", (req, res) => {
  const tickets = readJSON(TICKETS_FILE, []);
  res.json({
    total: tickets.length,
    open: tickets.filter(t => !t.Status || t.Status === "Open").length,
    inProgress: tickets.filter(t => t.Status === "In Progress").length,
    onHold: tickets.filter(t => t.Status === "On-Hold").length,
    completed: tickets.filter(t => COMPLETED_STATUSES.includes(t.Status)).length
  });
});

// Change passwords (simple admin)
app.post("/api/passwords", (req, res) => {
  const { passwords } = req.body;
  if (!passwords || typeof passwords !== "object") {
    return res.status(400).json({ error: "Invalid data" });
  }
  writeJSON(PASSWORDS_FILE, passwords);
  res.json({ success: true });
});

app.get("/api/passwords", (req, res) => {
  res.json(readJSON(PASSWORDS_FILE, {}));
});

app.get("/api/agents", (req, res) => {
  res.json(AGENTS);
});

// Fallback to index.html for SPA
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// ---------- Start ----------
initData();
app.listen(PORT, () => {
  console.log(`T2 CRM Server running on port ${PORT}`);
  console.log(`Open http://localhost:${PORT}`);
});
