# Nursery Management System — نظام إدارة حضانة

## Project Overview

An Arabic, right-to-left dashboard that replaces paper registers and spreadsheets in a nursery: children and guardians, classes, daily attendance, staff accounts with per-permission access, notes, and printable reports. The API is Flask on MySQL; the interface is a Vite multi-page build with Tailwind CSS. Both halves live in this repository.

## Features

- Children records with age, birth date, guardian details and class, searchable and filterable.
- Classes with capacity, age stage and the teacher responsible for each.
- Attendance taken per class for the day, with a live completion indicator so a missing register is visible immediately.
- Staff accounts with their own login and the permissions the admin sets; teachers reach only their own class.
- Notes recorded against a child.
- Reports on attendance, absences and class occupancy for any date range, with charts and a printable view.
- First-admin registration guarded by a bootstrap code from the server environment, limited to five attempts per IP, closing permanently once an admin exists.

## Technologies Used

| Layer | Technology |
| --- | --- |
| Front end | HTML5, CSS3, JavaScript ES modules, Tailwind CSS 4, Vite 7, Arabic RTL |
| Back end | Python, Flask, SQLAlchemy, Flask-Migrate, MySQL Connector/Python |
| Database | MySQL, TiDB Cloud when hosted |
| Authentication | JWT in an HttpOnly cookie, role and permission checks on every route |

## Screenshots

![Nursery dashboard in Arabic](https://res.cloudinary.com/dvjdwxxv/image/upload/v1797114735/portfolio/projects/covers/kd2h5pjcbbjdmofl1clf.png)

![Children management screen with summary cards and searchable child cards](https://res.cloudinary.com/dvjdwxxv/image/upload/v1797114736/portfolio/projects/gallery/trbfnagxltyzr4u9kzua.png)

## Live Demo

- Web app: https://nursery-management-system-ten.vercel.app

## Installation and Setup

Prerequisites: Node.js 20 or newer, Python 3.12, and a running MySQL server.

Backend:

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
python server.py
```

Set the database, `JWT_SECRET_KEY` and `ADMIN_BOOTSTRAP_CODE` in `.env` before starting. The health endpoint is `http://127.0.0.1:5000/api/v1/health` and needs no database.

Front end, in a second terminal:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

`VITE_API_BASE_URL` should point at `http://127.0.0.1:5000/api/v1` for a local backend.

## Project Structure

```
.
├── backend/
│   ├── app/
│   │   ├── core/         security, permissions, responses, errors
│   │   └── features/     auth, profile, employees, teachers, classes,
│   │                     children, attendance, notes, reports, dashboard
│   ├── migrations/
│   ├── server.py         local entry point
│   └── README.md         every endpoint, role and permission
└── frontend/
    ├── src/
    │   ├── pages/        login, register, dashboard, children, classes,
    │   │                 attendance, teachers, employees, reports, profile, 404
    │   ├── js/           components, page modules, services
    │   ├── css/          Tailwind entry and per-page styles
    │   └── index.html
    └── vite.config.js    every page is a build entry
```

## Author

**Ahmed Elsayed** — Full-Stack Web Developer

- Portfolio: https://ahmed-portfolio-alpha-dusky.vercel.app
- GitHub: https://github.com/ahmedelsaidn10-art
