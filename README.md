# TechnoSchool Products

This repository contains both TechnoSchool applications organized into separate folders for clean deployment:

```text
TechnoSchoolProducts/
├── online/     # TechnoSchool Online Deployment Portal (React + Vite + Express)
└── offline/    # TechnoSchool Offline Learning Suite (React + Vite + Electron)
```

## Deploying `online/` (Live)

Set the **Root Directory** on your hosting platform (e.g., Render, Railway, VPS, Vercel, etc.) to:

```text
online
```

Build & start commands:

```bash
cd online
npm install
npm run build
npm run server   # starts Express API (or `npm run dev` locally)
```

> **Security Note:** Private licensing keys (`online/data/license-keys.json`) and live user/school records (`users.json`, `schools.json`, `exams/`) are excluded via `.gitignore` and must be configured/generated securely on the live server.

## Developing `offline/` (Desktop App)

```bash
cd offline
npm install
npm run dev       # Vite + Electron
npm run build     # Web/renderer production build
```

> Large offline curriculum media (`content/`, `Regular Revised/`, `.mp4`, `.ppsx`, `.exe`) are excluded from Git and staged locally during packaging.
