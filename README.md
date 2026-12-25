<div align="center">

# 🏪 Store Manager

### Lightweight POS & Inventory System

**A complete point-of-sale and inventory management system that runs entirely in your browser — fully offline, no server, no login, no tracking.**

[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Vanilla JS](https://img.shields.io/badge/Vanilla-JS-f7df1e?logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![Version](https://img.shields.io/badge/version-1.0.1-green.svg)](https://github.com/SeifElDeenElMahankar/Store-Manager/releases/latest)
[![Offline Ready](https://img.shields.io/badge/offline-ready-success.svg)](#)
[![PWA](https://img.shields.io/badge/PWA-enabled-purple.svg)](#)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](#contributing)

[🌐 Live Demo](https://seifeldeenelmahankar.github.io/Store-Manager/) · [⬇️ Download](https://github.com/SeifElDeenElMahankar/Store-Manager/releases/latest) · [📖 Docs](#-getting-started)

</div>

---

## 📖 About

**Store Manager** is a lightweight Point-of-Sale and inventory management system built for small grocery stores, tutoring centers, and small shops — anyone who needs to track sales, inventory, and customer credit without the complexity of bloated enterprise systems.

Built entirely with **Vanilla JavaScript** — no frameworks, no build tools, no dependencies. Just open it and go.

> ⚠️ **Learning demo project** — not production-ready. See [Disclaimer](#️-disclaimer) before real-world use.

---

## ✨ Features

### 🛒 Point of Sale
- **Multi-item invoices** — add multiple products to a single invoice
- **Retail & wholesale pricing** per product
- **Cash & credit sales** with customer linking
- **Discounts** (percentage or fixed amount)
- **Automatic low-stock warnings**
- **Return handling** — full or partial, with automatic stock restoration

### 📦 Inventory
- **Inline-editable table** — quantity, purchase price, retail price, wholesale price
- **Purchase / restock tracking** with weighted-average cost updates
- **Code128B barcode** generator (hand-rolled, no external libraries)
- **CSV export**

### 💰 Accounting
- **Operating expenses** (rent, utilities, wages, etc.)
- **Credit / debts tracking** with payment collection
- **Daily closing (Z-Report)** — cash reconciliation
- **Real net profit** — revenue − cost − expenses

### 📊 Dashboard
- **KPIs:** net profit, actual cash, revenue, expenses, debts, inventory value
- **Charts** (Chart.js local): last 7 days revenue, top-selling products
- **Time filters:** day / week / month / year
- **Per-product feasibility analysis** based on profit contribution
- **Smart insights:** low stock alerts, dead stock, recent transactions

### 👥 Customer Management
- Customer database with phone numbers
- Total unpaid debts per customer
- **One-click WhatsApp reminder**

### 🌍 Language & UX
- **Full Arabic / English** — instant switching (RTL ↔ LTR)
- **Dark Mode**
- **Global quick search** (`Ctrl+K`)
- **Keyboard shortcuts** (`F2`, `Enter`, `Esc`)
- **Toast notifications** instead of `alert()`
- **PWA** — installable, works offline

### 🖨️ Printing & Reports
- **80mm thermal receipts** (real cash register format)
- **PDF export** for thermal receipts
- **A4 reports** (dashboard, sales log with date range)
- **Barcode label printing** (thermal or A4)

### 🔒 Security
- **PIN lock** (4–6 digits)
- **Backup / Restore** (JSON export/import) with full validation

### 📋 Activity Log
- **Audit Log** for every action (sale, delete, edit, etc.)
- Filter by event type + full-text search

---

## 🛠️ Tech Stack

| Component | Technology |
|---|---|
| **Frontend** | Vanilla HTML / CSS / JS (no frameworks) |
| **Storage** | `localStorage` — all data stays on your device |
| **Charts** | Chart.js 4.4.7 (local — no CDN) |
| **PDF** | jsPDF + html2canvas (local) |
| **Fonts** | IBM Plex Sans Arabic + JetBrains Mono (local) |
| **PWA** | Service Worker + manifest |
| **Desktop** | Electron (EXE / AppImage / deb) |

**No internet · No server · No login · No tracking**

---

## 🚀 Getting Started

### Option 1 — Try it on the web
🔗 **[Live Demo](https://seifeldeenelmahankar.github.io/Store-Manager/)**

### Option 2 — Download for local use
- **Windows:** [Download `.exe`](https://github.com/SeifElDeenElMahankar/Store-Manager/releases/latest)
- **Linux:** [Download `.AppImage`](https://github.com/SeifElDeenElMahankar/Store-Manager/releases/latest)
- - **Linux:** [Download `.deb`](https://github.com/SeifElDeenElMahankar/Store-Manager/releases/latest)

### Option 3 — Run from source

# Clone the repo
git clone https://github.com/SeifElDeenElMahankar/Store-Manager.git
cd Store-Manager

# Serve locally (required for PWA / Service Worker)
python3 -m http.server 8000

# Open in your browser
# → http://localhost:8000/index.html
Why a local server? The Service Worker (PWA) requires http:// or https:// — it won't register on file://. If you just want to test quickly, opening index.html directly works too (minus offline mode).

📸 Screenshots
(Add screenshots here after you take them — 3-4 images of key screens)

Sales Screen	Dashboard	Inventory
coming soon	coming soon	coming soon
🧠 What I Learned Building This
Vanilla JS is more capable than people think — built a full POS without a single framework or build step.

localStorage has real limits — 5 MB cap, no transactions, no multi-tab sync. Learned to guard writes with try/catch and warn users on quota errors.

Security matters even in "local" apps — XSS via innerHTML, CSV formula injection, and non-hashed PINs all had to be addressed.

i18n is easier when designed in from day one — adding RTL/LTR switching later is painful.

Code review is a skill — reviewed 25 issues across 15 files, prioritized Critical → Major → Minor, fixed systematically.

Shipping is a feature — no point in a perfect app that never leaves your machine.

⚠️ Disclaimer
This is an educational demo project, not a production-grade product.

🎓 Purpose: Learning and experimenting with a full Vanilla JS application.

🧪 Not stable: May contain bugs. Data can be lost under certain conditions (storage full, browser data cleared, etc.).

📦 Local-only data: Everything lives in localStorage on your device — clearing browser data wipes everything. Always export backups.

🔐 PIN is not encrypted: stored as plain text in localStorage — a simple anti-tamper lock, not serious security.

👤 Single-user: designed for one device and one person — no multi-user or multi-device sync.

⚖️ No warranty: no guarantee of 100% accuracy in every edge case.

The author takes no responsibility for any financial losses, data loss, or issues arising from actual use. Use at your own risk.

If you want to actually use it for your business:

✅ Test it for two full periods alongside your current system

✅ Back up daily (Export JSON)

✅ Keep paper records for sensitive transactions for the first two weeks

✅ Reconcile the Z-Report daily against actual cash

🤝 Contributing
Found a bug? Have an idea? PRs and issues are welcome!

Fork the repo

Create a feature branch (git checkout -b feature/amazing-feature)

Commit your changes (git commit -m 'Add amazing feature')

Push to the branch (git push origin feature/amazing-feature)

Open a Pull Request

Since this is a learning project, don't hesitate to open an issue even if it's just a question or suggestion.

📜 License
MIT License — use it, modify it, distribute it freely. If it's useful to you, mention the source or drop a ⭐ on the repo.

👨‍💻 Developer
Seif El-Deen — Full-stack Developer

🐙 GitHub: @SeifElDeenElMahankar

📧 Email: seifreact819@gmail.com

💼 Portfolio: seifeldeenelmahankar.github.io

🙏 Credits
Chart.js — charts

jsPDF — PDF export

html2canvas — HTML to image

IBM Plex Sans Arabic — Arabic font

JetBrains Mono — monospace font

<div align="center">
Made with ❤️ in Vanilla JavaScript — no frameworks, no shortcuts.

Enjoy it, learn from it, and if you improve it — share your changes! 🚀

⭐ If this project helped or inspired you, consider giving it a star!

</div>
