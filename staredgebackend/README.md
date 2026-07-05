# staredgebackend

Backend API for the new Staredge Next.js dashboard (`../staredge`). Express + MongoDB.
Stores **Projects** and their per-project **design-tool workspaces** (BOQ today; Finance & Layout next).

## Run

```bash
cd staredgebackend
npm install
npm run seed     # optional: insert 3 sample projects (demo-epc owner)
npm run dev      # starts on http://localhost:5001  (npm start for prod)
```

Then run the dashboard:

```bash
cd ../staredge
npm run dev      # http://localhost:3000  → open /dashboard
```

The dashboard reads `NEXT_PUBLIC_API_URL` (set in `staredge/.env.local`, defaults to `http://localhost:5001/api`).

## Config (`.env`)

| Key | Purpose |
| --- | --- |
| `PORT` | API port (default 5001) |
| `MONGO_URI` | MongoDB connection (uses the `staredge_os` database) |
| `CLIENT_URL` | Allowed dashboard origin(s), comma-separated |

## API

All routes are namespaced under `/api/projects`. Until auth is added, every request acts
as the `demo-epc` owner (override with the `x-owner-id` header).

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/api/projects` | List projects (+ workspace summary) |
| POST | `/api/projects` | Create project |
| GET | `/api/projects/:id` | Get one project |
| PUT | `/api/projects/:id` | Update project fields |
| PUT | `/api/projects/:id/status` | Update interaction / execution status |
| DELETE | `/api/projects/:id` | Delete project + its workspace |
| GET | `/api/projects/:id/workspace` | Get the design-tool workspace |
| PUT | `/api/projects/:id/workspace` | Save `boq` / `finance` / `layout` / `quotation` |

## Models

- **Project** — customer/site details, capacity, pipeline + execution status, quoted amount.
- **ProjectWorkspace** — one per project; holds saved `boq`, `finance`, `layout`, `quotation` state.
