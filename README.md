# Car Wash Employee Salary Management System

A full-stack web application for managing car wash employee salaries, monthly daily rates, daily attendance accumulation, advances, shared food/rice/gas expenses, monthly salary settlements, and CSV/PDF reporting.

## Tech Stack
- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, `jspdf` + `jspdf-autotable`
- **Backend:** Node.js, Express, TypeScript, Zod, `bcryptjs`, `jsonwebtoken`
- **Database:** PostgreSQL + Prisma ORM (compatible with local PostgreSQL or Supabase)

## Prerequisites
1. **Node.js LTS** (v20 or v22) — https://nodejs.org/
2. **PostgreSQL** (local PostgreSQL or a free Supabase PostgreSQL connection string)

## Setup Instructions

### 1. Install Dependencies
From `car-wash-salary-system`:
```powershell
npm run install:all
```

### 2. Configure Environment Variables
Copy `server/.env.example` to `server/.env` and set your PostgreSQL `DATABASE_URL` and a strong `JWT_SECRET`:
```powershell
Copy-Item server\.env.example server\.env
```

### 3. Generate Prisma Client & Run Migrations
```powershell
npm run db:generate
npm run db:migrate
```

### 4. Initial Admin & Optional Sample Data
- **First-time Admin Setup (UI):** Start the app and open `http://localhost:5173`. If no admin exists yet, the login page will automatically let you create your primary Admin account.
- **OR Seed via CLI:**
  - Admin only (`admin` / `Admin@123`): `npm run db:seed`
  - Admin + removable sample test employees/records: `npm --prefix server run db:seed -- --sample`
  - You can remove all sample data anytime from the **Admin Dashboard -> Remove Sample Data** button.

### 5. Run Backend Unit Tests
```powershell
npm run test:server
```

### 6. Start Development Servers
In two terminals:
```powershell
npm run dev:server
```
```powershell
npm run dev:client
```
Open `http://localhost:5173` in your browser.
