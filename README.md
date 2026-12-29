# MoneyLive — Offline-First Personal Money Management PWA

> **"Give Every Rupee a Purpose."**

MoneyLive is an installable, offline-first Progressive Web App (PWA) for **Income Allocation, Expense Management, Family & Emergency Savings, Financial Intelligence, and Client-Encrypted Personal Google Drive Backup**.

---

## 1. Key Capabilities

- **Offline-First PWA (Next.js Static Export + Service Worker + IndexedDB):**
  - Primary local database is **IndexedDB (`moneylive_db_v1`)** with automatic migration of any earlier `localStorage` data and `navigator.storage.persist()` storage durability request.
  - Versioned Service Worker (`public/sw.js` + `scripts/build-sw-assets.mjs`) precaches every HTML, CSS, JS, font, icon, and manifest file into CacheStorage after the first online load.
  - Safe automatic updates: new versions download in the background and wait before reloading if an unsaved form or active transaction is open.
- **Google Account Backup & Restore (Optional):**
  - Uses official **Google Identity Services (OAuth 2.0)** and **Google Drive API v3** with the minimal **`https://www.googleapis.com/auth/drive.file`** scope.
  - Stores **`MoneyLive_Backup.json`** inside a visible **`MoneyLive Backups`** folder in the user's own Google Drive.
  - Supports **Backup Now**, **Automatic Debounced Backup** (with offline queueing & retry), **Last Backup / Status / History**, and **Restore from Google Drive** with preview + confirmation.
  - Never deletes the previous valid backup before a new upload succeeds.
- **Client-Side AES-GCM-256 Encryption:**
  - Optional encryption using Web Crypto PBKDF2-SHA256 (`250,000` iterations) + AES-256-GCM before uploading or exporting.
  - Encryption password and derived key are **never stored** on any server, IndexedDB, or Google Drive.
- **Local Backup & Recovery:**
  - Export / Import `.json` (plain or encrypted) with full schema validation, preview, and destructive-restore confirmation.
- **Core MoneyLive Financial Modules:**
  - 10-step dynamic personalized onboarding, multi-source income tracking (expected vs. actual, business revenue vs. profit, loans kept separate), mixed percentage/fixed allocation engine, Manual + Voice (EN/HI/Hinglish) + Quick expense entry, EG Fund (Emergency Fund), Planned Expenses, Birthdays & Occasions, Loved-Ones Savings, Rule-Based Money Assistant, Affordability Checker, Reports & Activity Ledger.

---

## 2. Environment Variables

Copy `.env.example` to `.env.local` (for local builds) or add them to **GitHub Repository Settings → Secrets and variables → Actions → Variables**:

| Variable | Required? | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Optional (Required for Google Drive Backup) | Google Cloud OAuth 2.0 Web Client ID |
| `NEXT_PUBLIC_BASE_PATH` | Optional (Auto-set in GitHub Actions) | Subpath e.g. `/MoneyLive` for project GitHub Pages, empty for root domains |
| `NEXT_PUBLIC_SUPABASE_URL` | Optional | Supabase project URL if using optional cloud PostgreSQL sync |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Optional | Supabase anon public key |

MoneyLive runs **100% offline without Google login or Supabase**.

---

## 3. Google Cloud OAuth 2.0 Setup (for Google Drive Backup)

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create or select a project.
2. Go to **APIs & Services → Library**, search for **Google Drive API**, and click **Enable**.
3. Go to **APIs & Services → OAuth consent screen**:
   - Choose **External**, fill in App Name (**MoneyLive**), User Support Email, and Developer Contact Email.
   - Add scope: `https://www.googleapis.com/auth/drive.file`.
   - Under **Test users**, add the Gmail addresses you want to test before publishing.
4. Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID**:
   - Application type: **Web application**.
   - **Authorized JavaScript origins** (add every origin where MoneyLive runs):
     - `http://localhost:3000`
     - `https://<your-github-username>.github.io`
5. Copy the generated Client ID (`...apps.googleusercontent.com`) into:
   - `.env.local` (`NEXT_PUBLIC_GOOGLE_CLIENT_ID=...`) for local testing, and
   - GitHub Repository **Settings → Secrets and variables → Actions → Variables** as `NEXT_PUBLIC_GOOGLE_CLIENT_ID`.

---

## 4. GitHub Pages vs. Cloudflare Pages Deployment

- **GitHub Pages (Personal / Non-Commercial):**
  - Push this repository to GitHub on branch `main`.
  - In GitHub Repository **Settings → Pages → Source**, select **GitHub Actions**.
  - `.github/workflows/deploy-gh-pages.yml` runs tests, lint, builds the static `out/` bundle with automatic `NEXT_PUBLIC_BASE_PATH`, and deploys to `https://<username>.github.io/<repo-name>/`.
- **Cloudflare Pages (Recommended for Commercial Use):**
  - GitHub Pages terms prohibit commercial/business hosting. If deploying commercially, use `.github/workflows/deploy-cloudflare-pages.yml` with `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` GitHub Secrets.

---

## 5. PWA Installation & Backup Guide

### Installing on Android (Chrome)
1. Open your deployed HTTPS URL (e.g., `https://<username>.github.io/<repo-name>/`) online once so the Service Worker caches all app files.
2. Tap **Settings → Application → Install MoneyLive** (or Chrome menu **⋮ → Install app / Add to Home screen**).
3. Once installed, MoneyLive opens standalone without internet and saves all records in IndexedDB.

### Backup & Restore
- **Google Drive:** Go to **Profile & Settings → Data & Backup → Connect Google Account**, then use **Backup Now** or enable **Automatic Backup**.
- **Encryption:** Under **Privacy & Security**, enable AES-GCM-256 encryption and enter a password. **If you forget this password, encrypted backups cannot be restored.**
- **Local File:** Use **Export JSON Backup** to download a `.json` file and **Import JSON Backup** to preview and restore on any device.

---

## 6. Local Verification Commands

```bash
npm install
npm test        # Vitest unit & integration suite
npm run lint    # ESLint checks
npm run build   # Static export (out/) + Service Worker precache manifest generation
```
