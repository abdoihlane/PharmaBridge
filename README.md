# 💊 PharmaBridge

PharmaBridge is a lightweight full-stack web app for pharmacy learning. The project currently provides a polished static frontend for browsing pharmacy-related courses, taking timed exams, using a mock AI study assistant, and saving exam results for authenticated users.

This repository is best understood as a prototype/educational platform rather than a production pharmacy marketplace.

---

## What the project does

PharmaBridge includes:

- a public landing page with course and exam navigation
- user registration and login with JWT-based authentication
- a dashboard that shows each user’s saved exam history
- exam-taking pages with timed, scored quizzes
- a simple mock AI assistant for study support
- JSON-backed course and exam data
- SQLite storage for user accounts and exam results

---

## Current features

### Learning experience
- Browse pharmacy-themed courses and lessons
- Take multiple-choice exams with scoring and pass/fail logic
- View exam history from a personal dashboard
- Use a mock AI assistant for basic study questions

### Authentication and persistence
- Register a new account
- Log in securely with a JWT token
- Store exam results in a local SQLite database
- Protect result routes with authentication middleware

---

## Tech stack

### Backend
- Node.js
- Express.js
- SQLite3
- JSON Web Tokens (jsonwebtoken)
- bcryptjs
- dotenv
- cors

### Frontend
- Plain HTML, CSS, and JavaScript
- Tailwind CSS via CDN

---

## Project structure

```text
PharmaBridge/
├── data/
│   ├── courses.json
│   └── exams.json
├── middleware/
│   └── auth.js
├── public/
│   ├── ai-assistant.html
│   ├── courses.html
│   ├── dashboard.html
│   ├── exam-taking.html
│   ├── exams.html
│   ├── index.html
│   ├── lesson.html
│   ├── login.html
│   └── register.html
├── routes/
│   ├── auth.js
│   └── results.js
├── database.js
├── package.json
├── server.js
└── README.md
```

---

## Installation

Clone the repository and install dependencies:

```bash
git clone https://github.com/abdoihlane/PharmaBridge.git
cd PharmaBridge
npm install
```

---

## Environment variables

The server uses `dotenv` and expects a JWT secret for authentication.

Create a `.env` file in the project root:

```env
PORT=5000
JWT_SECRET=your-secret-key
```

If `JWT_SECRET` is not set, authentication will not work reliably.

---

## Running the app

Start the server:

```bash
npm start
```

Then open:

```text
http://localhost:5000
```

The app serves the static frontend from the `public` folder and exposes API routes under `/api`.

---

## API overview

### Authentication
- `POST /api/auth/register`
  - Registers a new user
- `POST /api/auth/login`
  - Authenticates a user and returns a JWT token

### Results
- `POST /api/results`
  - Saves an exam result for the authenticated user
- `GET /api/results`
  - Returns the authenticated user’s saved exam history

---

## Data files

The app loads course and exam content from:

- `data/courses.json`
- `data/exams.json`

Exam results are stored in a local SQLite database file created automatically as `pharma.db`.

---

## Notes about the current version

This version is a functional prototype with the following characteristics:

- no real AI API integration yet
- no payment or inventory management system
- no full admin panel or multi-role backend
- no production-grade database or deployment setup

It is well suited for demonstration, learning, and further expansion.

---

## Future improvements

Possible next steps include:

- connect the AI assistant to a real LLM API
- add more courses and richer lesson content
- support more exam types and question banks
- add user profiles and role-based access
- introduce a proper backend database and deployment workflow

---

## License

This project is provided for educational and demo purposes.

```

This README follows common GitHub documentation practices by including project overview, setup, architecture, API, and usage guidance. :contentReference[oaicite:0]{index=0}
