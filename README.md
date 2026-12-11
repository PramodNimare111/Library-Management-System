<div align="center">

# 📚 Library Management System

**A full-stack MERN web app for running a library: members, books, issue / reserve / return tracking, fines and reward points.**

![React](https://img.shields.io/badge/React-17-61DAFB?logo=react&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-Express_4-339933?logo=node.js&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_5-47A248?logo=mongodb&logoColor=white)
![Material UI](https://img.shields.io/badge/UI-Material_UI_+_Bootstrap-0081CB?logo=mui&logoColor=white)
![Status](https://img.shields.io/badge/status-active-brightgreen)
![License](https://img.shields.io/badge/license-ISC-blue)

[Features](#-features) · [Tech Stack](#-tech-stack) · [Architecture](#-architecture) · [Quick Start](#-quick-start) · [API](#-api-reference) · [Data Model](#-data-model) · [Roadmap](#-roadmap)

</div>

---

> 💡 **How to use this README:** every section marked with ▶ is collapsible. Click it to expand. Code blocks have a copy button in the top-right corner on GitHub.

## 📖 Table of Contents

- [About](#-about)
- [Features](#-features)
- [Tech Stack](#-tech-stack)
- [Architecture](#-architecture)
- [Project Structure](#-project-structure)
- [Quick Start](#-quick-start)
- [Environment Variables](#-environment-variables)
- [How It Works (Workflows)](#-how-it-works-workflows)
- [API Reference](#-api-reference)
- [Data Model](#-data-model)
- [Scripts](#-scripts)
- [Roadmap](#-roadmap)
- [Contributing](#-contributing)
- [Author](#-author)

---

## 🎯 About

The **Library Management System (LCMS)** replaces paper registers and spreadsheets with a single web app. Librarians (admins) manage the catalogue and members and record every issue, reservation and return. Students and staff sign in to see their own profile, current loans, reservations and borrowing history, including any fine for overdue books.

**Two roles, two dashboards:**

| Role | Signs in with | Can do |
|------|---------------|--------|
| 🛡️ **Admin / Librarian** | Employee ID + password | Add books, add members, look up members, issue / reserve books, process returns |
| 🎓 **Member (Student or Staff)** | Admission ID (students) or Employee ID (staff) + password | View profile, active loans with fines, reservations and history |

---

## 🚀 Features

<details open>
<summary><b>▶ Authentication and roles</b></summary>

- Admin login and Student / Staff login, with a toggle on the sign-in page ("Are you a Staff member?")
- Passwords are salted and hashed with **bcrypt**
- Role-based routing: members are redirected away from the admin dashboard and vice versa
- Session persisted in `localStorage` through React Context + Reducer
- There is no public sign-up. New accounts are created by the librarian.

</details>

<details>
<summary><b>▶ Admin dashboard</b></summary>

| Section | What it does |
|---------|--------------|
| **Add Book** | Create a book with title, alternate title, author, language, publisher, number of copies and one or more categories |
| **Add Member** | Register a Student (Admission ID) or Staff member (Employee ID) with name, age, gender, date of birth, address, mobile number, email and password |
| **Get Member** | Search any member and see their profile, points, active transactions and previous transactions |
| **Add Transaction** | Issue or reserve a book for a member over a date range, with an availability check |
| **Return** | Return an issued book, or convert a reservation into an issue |
| **Profile / Log out** | Sidebar navigation (collapsible on mobile) |

</details>

<details>
<summary><b>▶ Member dashboard</b></summary>

- 👤 **Profile**: name, ID, email, phone, age, gender, date of birth, address, points
- 📗 **Issued books**: from / to dates and an **automatic fine** (10 per overdue day)
- 🔖 **Reserved books**: reservation periods
- 🕘 **History**: every returned book with its return date

</details>

<details>
<summary><b>▶ Transactions, fines and points</b></summary>

- Two transaction types: **Issued** and **Reserved**
- Issuing or reserving a book **decrements** its available copy count; returning it **increments** it
- A book with zero copies can still be **reserved** but not issued
- **Fine** = days overdue × 10, calculated on the member dashboard
- **Reward points:** returning on time gives **+10**, returning late gives **−10**
- When returned, a transaction moves from the member's *active* list to their *previous* list

</details>

<details>
<summary><b>▶ Public website</b></summary>

- Home page with image slider, welcome banner, about section, library stats, recently added books, popular books, reserved books, news, photo gallery and footer
- "Books" page with book cards (title, author, category)
- Fully responsive layout

</details>

---

## 🛠 Tech Stack

| Layer | Technologies |
|-------|--------------|
| **Frontend** | React 17 (Hooks, Context API, `useReducer`), React Router v5, Axios, Material-UI v4, React-Bootstrap / Bootstrap 4, Semantic UI React (dropdowns), React DatePicker, Moment.js |
| **Backend** | Node.js (ES Modules), Express 4, Mongoose 5, bcrypt, CORS, dotenv, Multer |
| **Database** | MongoDB (local or MongoDB Atlas) |
| **Tooling** | Create React App (`react-scripts` 4), Nodemon, Yarn / npm |

---

## 🏗 Architecture

```mermaid
flowchart LR
    subgraph Client["⚛️ React SPA (frontend)"]
        P[Public pages<br/>Home · Books · Sign in]
        A[Admin dashboard]
        M[Member dashboard]
        C[(AuthContext<br/>localStorage)]
    end

    subgraph Server["🟢 Express API (backend)"]
        R1["/api/auth"]
        R2["/api/users"]
        R3["/api/books"]
        R4["/api/transactions"]
        R5["/api/categories"]
    end

    DB[(🍃 MongoDB)]

    P --> C
    A --> C
    M --> C
    Client -- "Axios · REST/JSON" --> Server
    Server -- "Mongoose" --> DB
```

---

## 📁 Project Structure

<details>
<summary><b>▶ Click to expand the file tree</b></summary>

```
Library-Management-System/
├── backend/
│   ├── models/
│   │   ├── Book.js
│   │   ├── BookCategory.js
│   │   ├── BookTransaction.js
│   │   └── User.js
│   ├── routes/
│   │   ├── auth.js            # register, signin
│   │   ├── books.js           # CRUD for books
│   │   ├── categories.js      # book categories
│   │   ├── transactions.js    # issue / reserve / update / remove
│   │   └── users.js           # members + transaction lists
│   ├── server.js              # Express app + MongoDB connection
│   └── package.json
│
├── frontend/
│   ├── public/                # index.html, icons, dashboard images
│   └── src/
│       ├── Components/        # Header, Footer, ImageSlider, Stats, About, News,
│       │                      # PhotoGallery, PopularBooks, RecentAddedBooks, ...
│       ├── Context/           # AuthContext, AuthReducer, AuthActions
│       ├── Pages/
│       │   ├── Home.js
│       │   ├── Allbooks.js
│       │   ├── Signin.js
│       │   └── Dashboard/
│       │       ├── AdminDashboard/
│       │       │   └── Components/   # AddBook, AddMember, AddTransaction,
│       │       │                     # GetMember, Return
│       │       └── MemberDashboard/
│       ├── App.js             # routes
│       └── index.js
│
└── README.md
```

</details>

### 🧭 Frontend routes

| Path | Page | Access |
|------|------|--------|
| `/` | Home | Public |
| `/books` | All books | Public |
| `/signin` | Sign in | Public (redirects if already logged in) |
| `/dashboard@member` | Member dashboard | Logged-in members |
| `/dashboard@admin` | Admin dashboard | Logged-in admins |

---

## ⚡ Quick Start

### ✅ Prerequisites

- [Node.js](https://nodejs.org/) 14+ (see the note on Node 17+ below)
- [Yarn](https://yarnpkg.com/) or npm
- A MongoDB database: a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster or a local MongoDB install

### 1️⃣ Clone the repository

```bash
git clone https://github.com/PramodNimare111/Library-Management-System.git
cd Library-Management-System
```

### 2️⃣ Set up the backend 🍿

```bash
cd backend
yarn            # or: npm install
```

Create `backend/.env` (see [Environment Variables](#-environment-variables)):

```env
PORT=4000
MONGO_URL=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/library
```

Start the server:

```bash
npm start               # runs: node server.js
# or, with auto-reload:
npx nodemon server.js
```

You should see `Server is running in PORT 4000` and `MONGODB CONNECTED`.

### 3️⃣ Set up the frontend 🍧

Open a **second terminal**:

```bash
cd frontend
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

The `start` script already passes `--openssl-legacy-provider`, which fixes the common Webpack 4 error on Node 17+. If you are on Node 14 or 16 and the flag is rejected, edit `frontend/package.json` and change the script to:

```json
"start": "react-scripts start"
```

</details>

### 4️⃣ Create your first admin 🛡️

There is no sign-up page, and the admin dashboard needs an admin to log in. Create the first admin directly through the API:

<details>
<summary><b>▶ Show the request (cURL / PowerShell)</b></summary>

**cURL (macOS / Linux / Git Bash)**

```bash
curl -X POST http://localhost:4000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "userType": "Staff",
    "userFullName": "Admin User",
    "employeeId": "EMP001",
    "age": 30,
    "gender": "Male",
    "dob": "01/01/1995",
    "address": "Library Office",
    "mobileNumber": 9999999999,
    "email": "admin@library.com",
    "password": "admin123",
    "isAdmin": true
  }'
```

**PowerShell (Windows)**

```powershell
$body = @{
  userType="Staff"; userFullName="Admin User"; employeeId="EMP001"
  age=30; gender="Male"; dob="01/01/1995"; address="Library Office"
  mobileNumber=9999999999; email="admin@library.com"
  password="admin123"; isAdmin=$true
} | ConvertTo-Json

Invoke-RestMethod -Method Post -Uri http://localhost:4000/api/auth/register `
  -ContentType "application/json" -Body $body
```

Then go to `/signin`, switch on **"Are you a Staff member?"**, and log in with `EMP001` / `admin123`.

</details>

### 5️⃣ Add categories 🏷️

The **Add Book** form lets you pick categories, so create a few first:

```bash
curl -X POST http://localhost:4000/api/categories/addcategory \
  -H "Content-Type: application/json" \
  -d '{"categoryName": "Science Fiction"}'
```

---

## 🔐 Environment Variables

| File | Variable | Required | Example | Description |
|------|----------|:--------:|---------|-------------|
| `backend/.env` | `MONGO_URL` | ✅ | `mongodb+srv://user:pass@cluster.mongodb.net/library` | MongoDB connection string |
| `backend/.env` | `PORT` | ➖ | `4000` | API port (defaults to `4000`) |
| `frontend/.env` | `REACT_APP_API_URL` | ✅ | `http://localhost:4000/` | Base URL of the backend, **with trailing slash** |

> 🔒 Never commit your `.env` files. Both folders already ignore them through `.gitignore`.

---

## 🔄 How It Works (Workflows)

<details open>
<summary><b>▶ Issue / Reserve a book</b></summary>

```mermaid
sequenceDiagram
    actor Admin
    participant UI as Admin Dashboard
    participant API as Express API
    participant DB as MongoDB

    Admin->>UI: Pick member, book, type, dates
    UI->>API: GET /api/books/getbook/:id
    API-->>UI: bookCountAvailable
    alt copies available (or reserving)
        UI->>API: POST /api/transactions/add-transaction
        API->>DB: Save transaction, push id to book.transactions
        UI->>API: PUT /api/users/:txId/move-to-activetransactions
        UI->>API: PUT /api/books/updatebook/:id (count − 1)
        UI-->>Admin: "Transaction was Successful 🎉"
    else no copies left
        UI-->>Admin: "The book is not available"
    end
```

</details>

<details>
<summary><b>▶ Return a book</b></summary>

```mermaid
sequenceDiagram
    actor Admin
    participant UI as Return screen
    participant API as Express API

    Admin->>UI: Select member and transaction → Return
    UI->>API: PUT update-transaction (status = Completed, returnDate = today)
    alt returned after due date
        UI->>API: PUT updateuser (points − 10)
    else on time
        UI->>API: PUT updateuser (points + 10)
    end
    UI->>API: PUT updatebook (count + 1)
    UI->>API: PUT /users/:txId/move-to-prevtransactions
    UI-->>Admin: "Book returned to the library successfully"
```

</details>

---

## 🔌 API Reference

Base URL: `http://localhost:4000/api`

Routes marked 🛡️ expect `"isAdmin": true` in the request body.

<details>
<summary><b>▶ 🔑 Auth: <code>/api/auth</code></b></summary>

| Method | Endpoint | Description | Body |
|--------|----------|-------------|------|
| `POST` | `/register` | Register a new user (password is hashed) | `userType, userFullName, admissionId / employeeId, age, dob, gender, address, mobileNumber, email, password, isAdmin` |
| `POST` | `/signin` | Log in | `admissionId` **or** `employeeId`, plus `password` |

</details>

<details>
<summary><b>▶ 👥 Users: <code>/api/users</code></b></summary>

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/getuser/:id` | One user with populated active and previous transactions (password omitted) |
| `GET` | `/allmembers` | All members, newest first |
| `PUT` | `/updateuser/:id` | Update own account, or any account as admin |
| `PUT` | `/:id/move-to-activetransactions` 🛡️ | Add transaction `:id` to a user's active list (`userId` in body) |
| `PUT` | `/:id/move-to-prevtransactions` 🛡️ | Move transaction `:id` from active to previous list |
| `DELETE` | `/deleteuser/:id` | Delete own account, or any account as admin |

</details>

<details>
<summary><b>▶ 📚 Books: <code>/api/books</code></b></summary>

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/allbooks` | All books with transactions, newest first |
| `GET` | `/getbook/:id` | One book by id |
| `GET` | `/?category=<name>` | Books in a category |
| `POST` | `/addbook` 🛡️ | Add a book and link it to its categories |
| `PUT` | `/updatebook/:id` 🛡️ | Update book fields (e.g. `bookCountAvailable`) |
| `DELETE` | `/removebook/:id` 🛡️ | Delete a book and unlink it from categories |

</details>

<details>
<summary><b>▶ 🏷️ Categories: <code>/api/categories</code></b></summary>

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/allcategories` | List all categories |
| `POST` | `/addcategory` | Create a category (`categoryName`) |

</details>

<details>
<summary><b>▶ 🔁 Transactions: <code>/api/transactions</code></b></summary>

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/add-transaction` 🛡️ | Create an Issue / Reservation |
| `GET` | `/all-transactions` | All transactions, newest first |
| `PUT` | `/update-transaction/:id` 🛡️ | Update a transaction (status, return date, type) |
| `DELETE` | `/remove-transaction/:id` 🛡️ | Delete a transaction and unlink it from its book |

</details>

---

## 🗄 Data Model

```mermaid
erDiagram
    USER ||--o{ BOOKTRANSACTION : "active / previous"
    BOOK ||--o{ BOOKTRANSACTION : "has"
    BOOK }o--o{ BOOKCATEGORY : "belongs to"

    USER {
        string userType "Student | Staff"
        string userFullName
        string admissionId
        string employeeId
        number age
        string gender
        string dob
        string address
        number mobileNumber
        string email
        string password "bcrypt hash"
        number points
        boolean isAdmin
    }
    BOOK {
        string bookName
        string alternateTitle
        string author
        string language
        string publisher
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
        string fromDate
        string toDate
        string returnDate
        string transactionStatus "Active | Completed"
    }
```

---

## 📜 Scripts

<details>
<summary><b>▶ Backend (<code>/backend</code>)</b></summary>

| Command | Description |
|---------|-------------|
| `npm start` | Run the server with Node |
| `npx nodemon server.js` | Run with auto-reload (nodemon is a dev dependency) |

</details>

<details>
<summary><b>▶ Frontend (<code>/frontend</code>)</b></summary>

| Command | Description |
|---------|-------------|
| `yarn start` | Start the dev server at `localhost:3000` |
| `yarn build` | Production build into `build/` |
| `yarn test` | Run tests |

</details>

---

## 🗺 Roadmap

Ideas for taking the project further. Tick them off as you build them:

- [x] Admin and member dashboards
- [x] Issue, reserve and return flow with availability checks
- [x] Fine calculation and reward points
- [ ] 🔐 JWT-based authentication and server-side admin checks (admin status is currently sent from the client in the request body)
- [ ] 📖 Connect the public Home and Books pages to live data (they currently show sample content)
- [ ] 🔎 Search and filter books by title, author and category
- [ ] 🖼 Book cover and profile photo upload (Multer is already installed)
- [ ] 📧 Email reminders for due dates
- [ ] 🔁 "Forgot password" flow
- [ ] 📊 Admin analytics and reports
- [ ] 🐳 Docker setup
- [ ] ✅ Unit and integration tests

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
