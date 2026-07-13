# 💊 PharmaBridge

PharmaBridge is a full-stack web application designed to connect patients, pharmacies, and administrators through a modern digital platform. It streamlines medicine discovery, ordering, inventory management, and user authentication while providing an intuitive interface for every type of user.

---

## 📖 Table of Contents

- Features
- Tech Stack
- Architecture
- Installation
- Environment Variables
- Running the Project
- Project Structure
- User Roles
- API Overview
- Future Improvements
- Contributors
- License

---

# ✨ Features

## Authentication
- Secure user registration
- User login with JWT authentication
- Password hashing using bcrypt
- Protected routes
- Role-based authorization

## Pharmacy Management
- Add medicines
- Update medicine information
- Delete medicines
- Manage inventory
- Search medicines

## User Features
- Browse available medicines
- Search by name or category
- View medicine details
- Place orders
- Track order history

## Admin Features
- Manage users
- Manage pharmacies
- Monitor inventory
- View platform statistics

---

# 🛠 Tech Stack

### Frontend
- React
- Vite
- Tailwind CSS
- Axios

### Backend
- Node.js
- Express.js

### Database
- MongoDB
- Mongoose

### Authentication
- JWT
- bcrypt

---

# 🏗 Architecture

```
Client (React)
       │
       ▼
REST API (Express)
       │
       ▼
Authentication Middleware
       │
       ▼
Controllers
       │
       ▼
MongoDB
```

---

# 🚀 Installation

Clone the repository

```bash
git clone https://github.com/yourusername/PharmaBridge.git
```

Move into the project

```bash
cd PharmaBridge
```

Install backend dependencies

```bash
cd backend
npm install
```

Install frontend dependencies

```bash
cd ../frontend
npm install
```

---

# 🔑 Environment Variables

Create a `.env` file inside the backend directory.

```env
PORT=5000

MONGO_URI=your_mongodb_connection

JWT_SECRET=your_secret_key

JWT_EXPIRES=7d
```

---

# ▶ Running the Project

Start the backend

```bash
cd backend
npm run dev
```

Start the frontend

```bash
cd frontend
npm run dev
```

Open

```
http://localhost:5173
```

---

# 📂 Project Structure

```
PharmaBridge/

├── backend/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── config/
│   ├── utils/
│   ├── app.js
│   └── server.js
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── context/
│   │   ├── hooks/
│   │   └── App.jsx
│   │
│   └── package.json
│
└── README.md
```

---

# 👥 User Roles

## Patient
- Register and login
- Browse medicines
- Place orders
- View order history

## Pharmacy
- Manage medicine inventory
- Update stock
- Process customer orders

## Administrator
- Manage users
- Manage pharmacies
- Monitor platform activity

---

# 📡 API Overview

## Authentication

```
POST /api/auth/register
POST /api/auth/login
GET  /api/auth/profile
```

## Medicines

```
GET    /api/medicines
GET    /api/medicines/:id
POST   /api/medicines
PUT    /api/medicines/:id
DELETE /api/medicines/:id
```

## Orders

```
GET    /api/orders
POST   /api/orders
PUT    /api/orders/:id
```

---

# 🔒 Security

- JWT Authentication
- Password Hashing
- Protected Routes
- Role-Based Authorization
- Input Validation
- Error Handling

---

# 📈 Future Improvements

- Online payment integration
- Real-time inventory updates
- Prescription upload
- Notifications
- Delivery tracking
- Mobile application
- Analytics dashboard

---

# 🤝 Contributors

- Abderrahmane Habibi
- PharmaBridge Team

---

# 📄 License

This project was developed for educational purposes.

```

This README follows common GitHub documentation practices by including project overview, setup, architecture, API, and usage guidance. :contentReference[oaicite:0]{index=0}
