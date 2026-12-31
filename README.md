# T2 Ticket Queue CRM – Shared Server Version

All 15 agents use the **same website link**.  
Tickets are stored on the server so everyone sees the same live queue.

## Key Features

- **Unique password** for every agent
- **Exclusive assignment**: Once a ticket is claimed by an agent it cannot be given to anyone else
- FIFO (oldest first)
- On-Hold with Issue Type filter
- Excel (.xlsx) / CSV upload by team lead
- Auto-refresh every 15 seconds

## Default Login Credentials (change after deploy!)

| Agent            | Password   |
|------------------|------------|
| Aarav Sharma     | aarav@t2   |
| Priya Patel      | priya@t2   |
| Rohan Mehta      | rohan@t2   |
| Sneha Reddy      | sneha@t2   |
| Vikram Singh     | vikram@t2  |
| Ananya Gupta     | ananya@t2  |
| Karan Malhotra   | karan@t2   |
| Isha Nair        | isha@t2    |
| Aditya Joshi     | aditya@t2  |
| Neha Kapoor      | neha@t2    |
| Rahul Verma      | rahul@t2   |
| Pooja Desai      | pooja@t2   |
| Siddharth Rao    | sid@t2     |
| Meera Iyer       | meera@t2   |
| Arjun Khanna     | arjun@t2   |

You can change any password later from the **Admin / Upload** tab.

## How Exclusive Assignment Works

1. Agent clicks **Mark Available**
2. Server gives the oldest **Open** ticket and immediately sets:
   - `Status = In Progress`
   - `AssignedTo = that agent`
3. No other agent can receive the same ticket
4. When the agent marks **Offline** or completes the ticket, it is released or closed

## Deploy to Render (Free)

1. Create a free account at [https://render.com](https://render.com)
2. Click **New → Web Service**
3. Connect your GitHub repo (or upload the folder)
4. Settings:
   - **Runtime**: Node
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
5. Click **Create Web Service**
6. Wait 1–2 minutes → you get a public URL like `https://t2-crm-xxxx.onrender.com`
7. Share that URL with all 15 agents

## Deploy to Railway (Free tier available)

1. Go to [https://railway.app](https://railway.app)
2. New Project → Deploy from GitHub / local folder
3. Railway auto-detects Node.js
4. After deploy you get a public URL

## Run Locally (for testing)

```bash
cd t2-crm-server
npm install
npm start
```

Open http://localhost:3000

## Excel Upload

Team lead goes to **Admin / Upload** tab → chooses the .xlsx or .csv file exported from Microsoft Forms / Excel Online → clicks **Upload & Refresh Tickets**.  
All agents immediately see the new tickets.

## Files

- `server.js` – backend + API
- `public/` – frontend
- `data/` – tickets.json & passwords.json (created automatically)
- `package.json`
