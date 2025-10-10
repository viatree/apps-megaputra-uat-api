# Work Order & QHSE Patrol API (Express.js + Sequelize + MySQL)

API backend untuk sistem Work Order & QHSE Patrol.

## Fitur Utama
- Auth JWT (login / refresh placeholder) + RBAC (role-based access).
- Entity: Users, Roles, Divisions, WorkOrders, Comments, Attachments.
- QHSE Patrol: PatrolReports & PatrolActions (close hanya untuk role QHSE/Admin).
- Upload lampiran via `multer` (PDF/JPG/PNG default).
- Pencarian & filter dasar (status, division, assignedTo, query).
- Struktur folder rapi (controllers, routes, models, middleware).

## Quick Start
1. **Install deps:**
   ```bash
   npm install
   ```

2. **Copy env:**
   ```bash
   cp .env.example .env
   # edit nilai sesuai MySQL kamu
   ```

3. **Siapkan database (pilih salah satu cara):**
   - **Cara A: SQL schema** (disarankan awal):
     ```bash
     mysql -u root -p < db/mysql/schema.sql
     mysql -u root -p wo_system < db/mysql/seeds.sql
     ```
   - **Cara B: Sync model (dev only!)**: set `SYNC_DB=true` di `.env` agar Sequelize `sync({alter:true})` saat start.

4. **Jalankan:**
   ```bash
   npm run dev
   # server di http://localhost:4000
   ```

## Default Roles
- `admin` (full access)
- `supervisor`
- `technician`
- `staff`
- `qhse` (boleh close Patrol)

## Endpoints (ringkas)
- `POST /api/auth/login`
- `GET  /api/users` (admin)
- `POST /api/users` (admin)
- `GET  /api/divisions`
- `POST /api/divisions` (admin)
- `GET  /api/workorders`
- `POST /api/workorders`
- `GET  /api/workorders/:id`
- `POST /api/workorders/:id/comments`
- `POST /api/workorders/:id/assign`
- `POST /api/workorders/:id/status`
- `POST /api/workorders/:id/attachments`
- `GET  /api/workorders/:id/activities`
- `GET  /api/patrol/reports`
- `POST /api/patrol/reports`
- `POST /api/patrol/reports/:id/actions`
- `POST /api/patrol/reports/:id/status` (close hanya qhse/admin)

## Catatan
- Endpoint di atas mencakup alur umum WO & Patrol. Silakan sesuaikan field sesuai UI kamu.
- Untuk produksi, **hindari** `sync({alter:true})`, gunakan **migrations**.
