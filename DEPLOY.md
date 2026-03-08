# APH Pharmacy — Cross-Device Deployment Guide

## What changed
Both HTML files now use **WebSockets** instead of `localStorage`.  
This means the Kiosk and Pharmacy dashboard stay in sync across any browser,
device, or network — as long as they connect to the same server.

---

## Quick Start (local test)

```bash
npm install
node server.js
# Open http://localhost:3000/APH-Kiosk.html  on one device
# Open http://localhost:3000/APH-Pharm-modified.html  on another
```

---

## Subdomain Deployment (recommended: Render.com — free tier)

### 1. Push to GitHub
```bash
git init
git add .
git commit -m "APH pharmacy sync server"
git remote add origin https://github.com/YOUR_USER/aph-pharmacy
git push -u origin main
```

### 2. Deploy on Render
1. Go to https://render.com → New → Web Service
2. Connect your GitHub repo
3. Settings:
   - **Build Command:** `npm install`
   - **Start Command:** `node server.js`
   - **Environment:** Node
4. Click **Deploy**

Render gives you a URL like `https://aph-pharmacy.onrender.com`

### 3. Point your subdomain
In your DNS provider, add a CNAME:
```
kiosk.yourhospital.com  →  aph-pharmacy.onrender.com
```

### 4. Access
- **Kiosk:**    https://kiosk.yourhospital.com/APH-Kiosk.html
- **Dashboard:** https://kiosk.yourhospital.com/APH-Pharm-modified.html

Both pages auto-upgrade to `wss://` (secure WebSocket) on HTTPS.

---

## Alternative: Railway.app
```bash
npm install -g @railway/cli
railway login
railway init
railway up
railway domain  # assign your custom subdomain
```

---

## File structure on server
```
/
├── server.js               ← WebSocket + Express server
├── package.json
└── public/
    ├── APH-Kiosk.html
    └── APH-Pharm-modified.html
```

---

## Data persistence note
By default, patient data lives **in memory** and clears on server restart.
For production, the server can be extended to write to a JSON file or SQLite.
Contact your developer to enable this.
