<div align="center">

# 📚 Library Management System

**A full-stack MERN web app for running a library: members, books, issue / reserve / return tracking, waitlists, penalty points and fines.**

![React](https://img.shields.io/badge/React-17-61DAFB?logo=react&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-Express_4-339933?logo=node.js&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_5-47A248?logo=mongodb&logoColor=white)
![Material UI](https://img.shields.io/badge/UI-Material_UI-0081CB?logo=mui&logoColor=white)
![Status](https://img.shields.io/badge/status-active-brightgreen)
![License](https://img.shields.io/badge/license-ISC-blue)

[Features](#-features) · [Tech Stack](#-tech-stack) · [Quick Start](#-quick-start) · [API Reference](#-api-reference) · [Data Model](#-data-model)

</div>

---

## 📖 Table of Contents

- [About](#-about)
- [Features](#-features)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Quick Start](#-quick-start)
- [Environment Variables](#-environment-variables)
- [Library Rules & Workflows](#-library-rules--workflows)
- [API Reference](#-api-reference)
- [Data Model](#-data-model)
- [Scripts & Tests](#-scripts--tests)
- [Roadmap](#-roadmap)
- [Author](#-author)

---

## 🎯 About

The **Library Management System (Libro)** replaces paper registers and spreadsheets with a single web app. Librarians (admins) manage the catalogue and members and record every issue, reservation, return and fine payment. Students and staff sign in to view and edit their profile, see current loans, reservation requests, fines and reading history, reserve or join the waitlist for a book, and cancel their own pending/approved reservations.

**Two roles, two dashboards:**

| Role | Signs in with | Can do |
|------|---------------|--------|
| 🛡️ **Admin / Librarian** | Employee ID + password | Add books/categories/members, issue/reserve/return books, approve or reject reservation requests, issue reserved books, look up members, mark fines paid |
| 🎓 **Member (Student or Staff)** | Admission ID (students) or Employee ID (staff) + password | Edit profile, view active loans with penalty points, manage reservation requests, cancel pending/approved reservations, pay fines, view history |

---

## 🚀 Features

<details open>
<summary><b>▶ Authentication and roles</b></summary>

- Admin (Employee ID) and Student/Staff (Admission ID) sign-in, with a staff/member toggle on the sign-in page
- Passwords are salted and hashed with **bcrypt**
- Sessions use an **HMAC-SHA256 signed token** (dependency-free, `crypto`) sent as `Authorization: Bearer <token>`; the backend reloads the user and checks `isAdmin` from the database on every request
- Role-based routing: members cannot open the admin dashboard and vice versa; unauthorized API calls return 401/403
- Signed-in user and token persisted in `localStorage`; expired/invalid tokens are cleared automatically
- There is no public sign-up. `POST /api/auth/register` only creates non-admin members; admins are created with the `scripts/create-admin.mjs` script or by an existing admin via `POST /api/auth/register-admin`
- Sign-in is rate-limited to slow down password guessing

</details>

<details>
<summary><b>▶ Admin dashboard</b></summary>

| Section | What it does |
|---------|--------------|
| **Profile** | View the signed-in admin's own profile |
| **Add Book** | Create a book with title, alternate title, author, language, publisher, cover URL, copies and one or more categories |
| **Add Category** | Create a category and see all categories |
| **Add Transaction** | Issue or reserve a book for a member; shows live availability, fine status, current loans and reservations, and converts a member's reserved book into an issue |
| **Reservations** | Review reservation requests with queue position, overbooking/waitlist warnings, approve/reject pending requests, and issue an approved book on its reservation date |
| **Get Member** | Search any member and see their profile, penalty points, fine due, active loans, reservations and history; mark fines paid |
| **Add Member** | Register a Student (Admission ID) or Staff member (Employee ID) with profile details and password |
| **Return** | Return an issued book (with automatic overdue penalty/fine handling) or convert a reservation into an issue |
| **Log out** | Clears the token and stored user and redirects out of the dashboard |

Only the active dashboard tab is mounted, so switching tabs always loads fresh data.

</details>

<details>
<summary><b>▶ Member dashboard</b></summary>

- 👤 **Profile**: name, ID, email, phone, age, gender, date of birth, address, penalty points and fine due; inline edit form for self-service profile updates (optional password change)
- 📗 **Issued**: current loan with from/to dates in `DD/MM/YYYY` and live overdue **penalty points** (10 points per overdue day)
- 🔖 **Reserved**: active reservations
- 📌 **Requests**: reservation requests with status (Pending/Approved/Rejected/Expired/Cancelled/Fulfilled) and a **Cancel** action for pending or approved requests
- 🕘 **History**: every returned book with its return date and status
- 💳 **Pay Fine**: pay an outstanding Rs.500 fine directly when one is due

</details>

<details>
<summary><b>▶ Library rules</b></summary>

- **10-day loans**: every issued book is due 10 days after its issue date
- **One active issued + one active reserved per member** at a time
- **Reservation flow**: member sends a reservation request with a pickup date → admin approves (a copy is held) → on the pickup date the admin issues it (the reservation converts into an issued loan) → if not collected by the pickup date the reservation expires automatically and the copy returns to the shelf
- **Waitlist**: requests can be placed even when all copies are out. Pending requests are approved oldest-first; a request whose queue position exceeds available copies is marked overbooked/waitlisted until a copy frees up
- **Copy counts**: approving a reservation holds one copy; returning/uncollected expiry/cancelling an approved reservation releases it; issuing a converted reservation does not consume an extra copy
- **Penalty points (overdue only)**: overdue returns deduct **10 penalty points per overdue day**. On-time returns never add points; there are no positive points
- **Fine**: when a member's points reach **-100 or lower**, a **Rs.500 fine** is due. Issuing, reserving and approving reservations are blocked until the fine is paid
- **Dates** are stored, validated and displayed as **`DD/MM/YYYY`** everywhere (legacy dates are auto-migrated on startup)
- **Public pages** use PII-free endpoints (no borrower names/IDs exposed): home stats, recent/popular books and active reservations

</details>

---

## 🛠 Tech Stack

| Layer | Technologies |
|-------|--------------|
| **Frontend** | React 17 (Hooks, Context API, `useReducer`), React Router v5, Axios, Material-UI v4, React-Bootstrap / Bootstrap 4, custom accessible select and date picker, React DatePicker |
| **Backend** | Node.js (ES Modules), Express 4, Mongoose 5, bcrypt, CORS, dotenv, custom signed-token auth (`crypto`) |
| **Database** | MongoDB (local MongoDB or MongoDB Atlas) |
| **Tooling** | Create React App (`react-scripts` 4), Nodemon, Vitest + Supertest, Yarn / npm |

---

## 📁 Project Structure

```
Library-Management-System/
├── backend/
│   ├── models/                 # Book, BookCategory, BookTransaction, ReserveRequest, User
│   ├── routes/                 # auth, users, books, categories, transactions, reservations
│   ├── utils/                  # auth, lock, validate, dateHelpers, points, loanRules,
│   │                           # bookStatus, reservationExpiry, migrateDates, security
│   ├── scripts/                # create-admin.mjs, migrate-to-atlas.mjs
│   ├── tests/                  # integration + unit tests (vitest + supertest)
│   ├── app.js                  # Express app (middleware + routes)
│   └── server.js               # MongoDB connection, date migration, expiry interval
│
├── frontend/
│   ├── public/                 # index.html, manifest.json, icons, images
│   └── src/
│       ├── Components/         # Header, Footer, ImageSlider, Stats, About, News,
│       │                       # PhotoGallery, WelcomeBox, PopularBooks, RecentAddedBooks, ReservedBooks
│       ├── Context/            # AuthContext, AuthReducer, AuthActions
│       ├── Pages/              # Home, Allbooks, BookDetails, Signin, NotFound
│       │   └── Dashboard/
│       │       ├── AdminDashboard/Components/  # AddBook, AddMember, AddCategory,
│       │       │                               # AddTransaction, GetMember, Return,
│       │       │                               # Reservations, AdminProfile, DashboardSelect
│       │       └── MemberDashboard/
│       ├── utils/              # session, dateUtils, bookImage
│       ├── App.js
│       └── index.js
│
└── README.md
```

### 🧭 Frontend routes

| Path | Page | Access |
|------|------|--------|
| `/` | Home | Public |
| `/books` | All books (search `?q=`, category filters) | Public |
| `/book/:id` | Book details, reserve/waitlist, cancel request | Public (actions need sign-in) |
| `/signin` | Sign in | Public (redirects if already signed in) |
| `/dashboard@member` | Member dashboard | Signed-in members |
| `/dashboard@admin` | Admin dashboard | Signed-in admins |
| `*` | Not found | Public |

---

## ⚡ Quick Start

### Prerequisites

- [Node.js](https://nodejs.org/) 14+ (Node 17+ is supported via the scripts' `--openssl-legacy-provider` flag; Node 18+ recommended)
- Yarn or npm
- A MongoDB database: local MongoDB or a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster

### 1️⃣ Clone and configure the backend

```bash
git clone https://github.com/PramodNimare111/Library-Management-System.git
cd Library-Management-System/backend
yarn            # or: npm install
```

Create `backend/.env`:

```env
PORT=4000
MONGO_URL=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/library
AUTH_SECRET=replace-with-a-long-random-string
```

For local MongoDB use `MONGO_URL=mongodb://localhost:27017/library`.

Start the server:

```bash
npm start               # node server.js
# or with auto-reload:
npx nodemon server.js
```

You should see `Server is running in PORT 4000` and `MONGODB CONNECTED`. On startup the server migrates any legacy `MM/DD/YYYY` dates to `DD/MM/YYYY` once and periodically expires uncollected reservations.

### 2️⃣ Create your first admin

Public registration only creates members. Create the first admin directly in the database with the provided script:

```bash
cd backend
node scripts/create-admin.mjs "Admin User" EMP001 admin123 employee 9999999999 admin@library.com
```

Arguments: `fullName loginId password userType(staff|employee|student) mobile email`. You can also set `ADMIN_NAME`, `ADMIN_ID`, `ADMIN_PASSWORD`, `ADMIN_TYPE`, `ADMIN_MOBILE`, `ADMIN_EMAIL` in the environment. Running it for an existing login ID resets the password and grants admin rights. After that, additional admins can be created from an authenticated admin session via `POST /api/auth/register-admin`.

### 3️⃣ Configure and start the frontend

```bash
cd ../frontend
yarn            # or: npm install
```

Create `frontend/.env`:

```env
REACT_APP_API_URL=http://localhost:4000/
```

> ⚠️ The trailing `/` matters. The app builds URLs like `REACT_APP_API_URL + "api/books/allbooks"`.

```bash
yarn start      # or: npm start
```

Open **http://localhost:3000** 🎉

<details>
<summary><b>▶ Troubleshooting: <code>ERR_OSSL_EVP_UNSUPPORTED</code> / OpenSSL errors</b></summary>

The `start`/`build` scripts already pass `--openssl-legacy-provider`, which fixes the common Webpack 4 error on Node 17+. If you are on Node 14 or 16 and the flag is rejected, edit `frontend/package.json` and remove the flag from the scripts.

</details>

### 4️⃣ Deploying (Vercel + Render + MongoDB Atlas)

1. Create a free **MongoDB Atlas** cluster and copy its connection string with a database name (e.g. `.../library?retryWrites=true&w=majority`).
2. Optional: copy local data to Atlas from `backend/`:
   ```bash
   node scripts/migrate-to-atlas.mjs            # or add --overwrite
   ```
3. Deploy `backend/` to **Render** as a Web Service:
   - Build command: `npm install`
   - Start command: `npm start`
   - Environment: `MONGO_URL` (Atlas), `AUTH_SECRET` (long random string), `PORT` (Render sets it), and optionally `CORS_ORIGIN` (your Vercel URL)
4. Deploy `frontend/` to **Vercel** (Create React App preset):
   - Build command: `yarn build`
   - Output directory: `build`
   - Environment: `REACT_APP_API_URL=https://<your-render-service>.onrender.com/` (keep trailing `/`)

---

## 🔐 Environment Variables

| File | Variable | Required | Example | Description |
|------|----------|:--------:|---------|-------------|
| `backend/.env` | `MONGO_URL` | ✅ | `mongodb+srv://user:pass@cluster.mongodb.net/library` | MongoDB connection string |
| `backend/.env` | `AUTH_SECRET` | ✅ in production | long random string | HMAC secret used to sign auth tokens (falls back to a dev secret if unset) |
| `backend/.env` | `PORT` | ➖ | `4000` | API port (defaults to `4000`; Render sets it automatically) |
| `backend/.env` | `CORS_ORIGIN` | ➖ | `https://your-app.vercel.app` | Comma-separated extra allowed origins (localhost is always allowed) |
| `frontend/.env` | `REACT_APP_API_URL` | ✅ | `http://localhost:4000/` | Base URL of the backend, **with trailing slash** |

> 🔒 Never commit your `.env` files. Copy `.env.example` in each folder to get started.

---

## 🔄 Library Rules & Workflows

<details open>
<summary><b>▶ Reserve, waitlist and issue a book</b></summary>

```mermaid
sequenceDiagram
    actor Member
    actor Admin
    participant API as Express API
    participant DB as MongoDB

    Member->>API: POST /api/reservations/request {bookId, reserveDate}
    API->>DB: Validate fine, one-reservation limit, save Pending request
    Admin->>API: PUT /api/reservations/:id/approve
    API->>DB: Check copy + queue priority, hold 1 copy, create Reserved transaction, mark Approved
    Admin->>API: PUT /api/reservations/:id/issue (on reserve date)
    API->>DB: Convert Reserved -> Issued (from today, due in 10 days), mark Fulfilled
    Note over API,DB: If not issued by the reserve date the reservation expires and the copy is released
```

- Members can request a book even when no copies are available (waitlist). Requests are approved oldest-first; requests beyond available copies are flagged as overbooked until a copy frees up.
- Members may cancel their own `Pending` or `Approved` reservation; cancelling an approved reservation releases its held copy.

</details>

<details>
<summary><b>▶ Return a book, penalty points and fine</b></summary>

```mermaid
sequenceDiagram
    actor Admin
    participant API as Express API
    participant DB as MongoDB

    Admin->>API: PUT /api/transactions/update-transaction/:id {transactionStatus: "Completed"}
    API->>DB: Set returnDate, move transaction to history, restore copy count
    API->>DB: Deduct 10 penalty points per overdue day (no positive points)
    API->>DB: If points <= -100 and no fine yet, set fineDue = 500
```

- On-time returns do not change points; overdue returns only ever subtract points (`-10` per overdue day).
- A member with `fineDue > 0` cannot issue, reserve, be approved or have a reserved book issued until the fine is paid (`PUT /api/users/pay-fine/:id`, self or admin).

</details>

---

## 🔌 API Reference

Base URL: `http://localhost:4000/api`

Protected routes expect `Authorization: Bearer <token>` (returned by `/api/auth/signin`). 🛡️ marks admin-only routes.

<details>
<summary><b>▶ 🔑 Auth: <code>/api/auth</code></b></summary>

| Method | Endpoint | Description | Body |
|--------|----------|-------------|------|
| `POST` | `/register` | Register a non-admin member (any `isAdmin` field is ignored) | `userType, userFullName, admissionId / employeeId, age, dob (DD/MM/YYYY), gender, address, mobileNumber, email, password` |
| `POST` | `/register-admin` 🛡️ | Create another admin (existing admin token required) | Same as register, admin flags allowed |
| `POST` | `/signin` | Log in; returns `{ token, user }` (password omitted) | `admissionId` **or** `employeeId`, plus `password` |

</details>

<details>
<summary><b>▶ 👥 Users: <code>/api/users</code></b></summary>

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/getuser/:id` | Member profile with populated active and previous transactions (self or admin; password omitted) |
| `GET` | `/allmembers` 🛡️ | All members, newest first |
| `PUT` | `/updateuser/:id` | Update own account or any account as admin (whitelisted profile fields; only admin can adjust `points`, never above 0) |
| `PUT` | `/pay-fine/:id` | Mark the member's `fineDue` as paid (self or admin) |
| `DELETE` | `/deleteuser/:id` | Delete own account or any account as admin (cleans up transactions/reservations) |

</details>

<details>
<summary><b>▶ 📚 Books: <code>/api/books</code></b></summary>

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/allbooks` | Public catalogue list (newest first; summaries without borrower data) |
| `GET` | `/stats` | Public library stats for the home page |
| `GET` | `/getbook/:id` | Public book details with live available copy count |
| `GET` | `/?category=<name>&q=<term>` | Filter books by category and/or search term |
| `POST` | `/addbook` 🛡️ | Add a book and link it to its categories |
| `PUT` | `/updatebook/:id` 🛡️ | Update book fields |
| `DELETE` | `/removebook/:id` 🛡️ | Delete a book and unlink it from categories |

</details>

<details>
<summary><b>▶ 🏷️ Categories: <code>/api/categories</code></b></summary>

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/allcategories` | List all categories with book counts |
| `POST` | `/addcategory` 🛡️ | Create a category (`categoryName`) |

</details>

<details>
<summary><b>▶ 🔁 Transactions: <code>/api/transactions</code></b></summary>

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/add-transaction` 🛡️ | Issue or reserve a book for a member (enforces single-loan/reservation and fine rules; converts own reservation if issuing it) |
| `GET` | `/all-transactions` 🛡️ | All transactions, newest first |
| `PUT` | `/update-transaction/:id` 🛡️ | Return a book (`transactionStatus: "Completed"`) or convert a reservation to an issue (`transactionType: "Issued"`) |
| `DELETE` | `/remove-transaction/:id` 🛡️ | Delete a transaction and unlink it from its book/member |

</details>

<details>
<summary><b>▶ 📌 Reservations: <code>/api/reservations</code></b></summary>

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/request` | Member sends a reservation/waitlist request (`bookId`, `reserveDate` DD/MM/YYYY; defaults to the token user) |
| `GET` | `/all` 🛡️ | All requests enriched with availability, queue position and overbooking flags |
| `GET` | `/active` | Public, PII-free list of current active reservations |
| `GET` | `/user/:userId` | A member's requests (self or admin) |
| `PUT` | `/:id/approve` 🛡️ | Approve a pending request, hold one copy and create a Reserved transaction (queue-priority enforced) |
| `PUT` | `/:id/issue` 🛡️ | Issue an approved reservation on its reserve date (converts to a 10-day Issued loan) |
| `PUT` | `/:id/reject` 🛡️ | Reject a pending request (optional `adminMessage`) |
| `PUT` | `/:id/cancel` | Member or admin cancels a Pending/Approved reservation (releases a held copy) |

</details>

---

## 🗄 Data Model

```mermaid
erDiagram
    USER ||--o{ BOOKTRANSACTION : "active / previous"
    USER ||--o{ RESERVEREQUEST : "requests"
    BOOK ||--o{ BOOKTRANSACTION : "has"
    BOOK }o--o{ BOOKCATEGORY : "belongs to"

    USER {
        string userType "Student | Staff"
        string userFullName
        string admissionId
        string employeeId
        number age
        string gender
        string dob "DD/MM/YYYY"
        string address
        number mobileNumber
        string email
        string password "bcrypt hash"
        number points "<= 0"
        number fineDue "0 or 500"
        boolean isAdmin
    }
    BOOK {
        string bookName
        string alternateTitle
        string author
        string language
        string publisher
        string image
        number bookCountAvailable
        string bookStatus
    }
    BOOKCATEGORY {
        string categoryName
    }
    BOOKTRANSACTION {
        string bookId
        string borrowerId
        string bookName
        string borrowerName
        string transactionType "Issued | Reserved"
        string fromDate "DD/MM/YYYY"
        string toDate "DD/MM/YYYY"
        string returnDate "DD/MM/YYYY"
        string transactionStatus "Active | Completed | Cancelled | Expired"
    }
    RESERVEREQUEST {
        string bookId
        string userId
        string bookName
        string borrowerName
        string reserveDate "DD/MM/YYYY"
        string status "Pending | Approved | Rejected | Cancelled | Expired | Fulfilled"
        string transactionId
        string adminMessage
    }
```

---

## 📜 Scripts & Tests

<details open>
<summary><b>▶ Backend (<code>/backend</code>)</b></summary>

| Command | Description |
|---------|-------------|
| `npm start` | Run the server with Node |
| `npx nodemon server.js` | Run with auto-reload |
| `npm test` | Run Vitest integration and unit tests (`auth`, date helpers, points, reservations, library rules, date migration) |
| `node scripts/create-admin.mjs ...` | Create or reset an admin account |
| `node scripts/migrate-to-atlas.mjs [--overwrite]` | Copy the local `library` database to the Atlas cluster in `MONGO_URL` |

</details>

<details>
<summary><b>▶ Frontend (<code>/frontend</code>)</b></summary>

| Command | Description |
|---------|-------------|
| `yarn start` | Start the dev server at `localhost:3000` |
| `yarn build` | Production build into `build/` |
| `yarn test --watchAll=false` | Run the Jest/React Testing Library tests |

</details>

---

## 🗺 Roadmap

- [x] Admin and member dashboards
- [x] Issue, reserve, waitlist, return and reservation-expiry flows
- [x] Automatic overdue penalty points and Rs.500 fine rule
- [x] Server-side signed-token authentication and role checks (Bearer token, token verified against the database)
- [x] Public Home and Books pages connected to live PII-free data, with search and filters
- [x] Member profile editing, reservation request cancellation and fine payment
- [x] Unit and integration tests (backend Vitest + frontend Jest)
- [ ] 🖼 Book cover and profile photo upload (Multer is already installed)
- [ ] 📧 Email reminders for due dates
- [ ] 🔁 "Forgot password" flow
- [ ] 📊 Admin analytics and reports
- [ ] 🐳 Docker setup

---

## 🤝 Contributing

Contributions, issues and feature requests are welcome!

1. **Fork** the repository
2. **Create** a branch: `git checkout -b feature/amazing-feature`
3. **Commit** your changes: `git commit -m "Add amazing feature"`
4. **Push** the branch: `git push origin feature/amazing-feature`
5. **Open** a Pull Request

---

## 👤 Author

**Pramod Nimare**

[![GitHub](https://img.shields.io/badge/GitHub-PramodNimare111-181717?logo=github)](https://github.com/PramodNimare111)

---

<div align="center">

⭐ **If you found this project useful, please give it a star!** ⭐

</div>
