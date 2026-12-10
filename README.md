# India Book Centre — Frontend

React + Vite + Tailwind CSS web application for India Book Centre.

## Tech Stack
- React 19 + Vite
- TanStack Query
- Tailwind CSS
- Lucide Icons

## Environment Variables
Create or update `.env` (or configure in Cloudflare Pages):
- `VITE_API_URL` — Backend API base URL (e.g. `https://api.yourdomain.com/api`, defaults to `/api` in local Vite proxy)
- `VITE_APP_NAME` — Application title
- `VITE_APP_SHORT_NAME` — Short brand label

## Local Development
```bash
npm install
npm run dev
```

## Production Build & Cloudflare Pages
```bash
npm run build
```
- **Framework preset:** Vite
- **Root directory:** `frontend`
- **Build command:** `npm run build`
- **Build output directory:** `dist`
