# Nursery Management System — Backend

Flask API for the nursery management system. The API is versioned under `/api/v1`.

## Local development

Run these commands from the `backend` directory in PowerShell:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
python server.py
```

The health endpoint is `http://127.0.0.1:5000/api/v1/health`. It does not require a database.

Set `FRONTEND_ORIGINS` to a comma-separated list of allowed front-end origins. Database connections use SQLAlchemy's MySQL Connector/Python driver, so passwords are passed as Unicode strings rather than encoded as Latin-1. The ignored local `backend/.env` is configured for the TiDB Cloud `nursery_management` database. For local MySQL, use `127.0.0.1:3306`, your MySQL username/password, and the database name instead. TiDB connections require `DB_SSL_VERIFY=true`; the project bundles the public ISRG Root X1 CA certificate, and `DB_SSL_CA` can override its path. Keep credentials and production values in environment variables; never commit `.env`.

Authentication endpoints are available at `/api/v1/auth/login`, `/api/v1/auth/register-admin`, `/api/v1/auth/me`, and `/api/v1/auth/logout`. Profile endpoints are `GET /api/v1/profile/me`, `PATCH /api/v1/profile/me`, and `DELETE /api/v1/profile/me`; the patch accepts `name`, `email`, `current_password`, and optional `new_password`. Profile changes and permanent deletion require the current password and are restricted to the Admin role. Deleting the initial Admin preserves attendance and notes without account attribution, clears the auth cookie, and reopens first-admin registration; a valid `ADMIN_BOOTSTRAP_CODE` must be configured for this operation. Login sets an `HttpOnly` JWT cookie with a maximum lifetime of eight hours; browser requests use `credentials: include`. Set `JWT_SECRET_KEY` to a strong random value and configure `AUTH_COOKIE_SECURE=true` over HTTPS. Write requests are checked against the exact configured front-end origins. If the front end and API are deployed on different sites, cookie settings may need `AUTH_COOKIE_SAMESITE=None`; same-site custom domains or a same-origin proxy are preferable because some browsers block third-party cookies.

Employee endpoints are `GET` and `POST /api/v1/employees`, `PATCH /api/v1/employees/<id>`, `DELETE /api/v1/employees/<id>`, and `POST /api/v1/employees/<id>/reactivate`. Admins can manage employee records; employees can only view active employee records. Creation accepts `name`, `email`, `roleTitle`, and `hireDate`; setting `createAccount: true` also requires `password` and creates a linked `Employee` login with a backend-hashed password in the same database transaction. An active employee without an account can receive one later through `PATCH` with `createAccount: true` and `password`. `DELETE` deactivates the employee and any linked login, preserving the records; the reactivation route turns both back on. Migration `0003_employee_active` adds the employee deactivation flag.

The first-admin registration endpoint accepts `name`, `email`, `password`, and `bootstrap_code`. Set a random `ADMIN_BOOTSTRAP_CODE` of at least 32 characters in the backend `.env` before using `/api/v1/auth/register-admin`; for example, generate one with `python -c "import secrets; print(secrets.token_urlsafe(48))"`, then copy the output directly into the server environment without committing it. The code is never sent to or embedded in frontend configuration. The endpoint creates one `Admin` in `users`, applies a limit of five attempts per IP in a 15-minute window, and closes permanently as soon as an Admin exists. Run the migrations before registration so the bootstrap guard and rate-limit tables exist. Remove `ADMIN_BOOTSTRAP_CODE` during normal operation. If deleting the initial Admin later, configure a new bootstrap code before deletion so a new Admin can be registered. The password is hashed by the backend; no plain-text password is stored.

For IP-based rate limiting behind a trusted single reverse proxy, set `PROXY_FIX_X_FOR=1`. Leave it at `0` for direct/local connections; only enable proxy header handling when the app is actually behind that trusted proxy.

## Backend feature structure

Each feature follows the `TECHORA_Backend` layering pattern:

```text
app/
├── core/                 # Shared security, permissions, responses, and errors
└── features/
    └── <feature>/
        ├── routes.py     # Flask Blueprint and HTTP methods
        ├── controller.py # Request handling and response coordination
        ├── service.py    # Business rules and authorization
        ├── repository.py # Database queries and persistence
        └── models.py     # SQLAlchemy models when the feature owns data
```

Features are `auth`, `users`, `employees`, `teachers`, `children`, `classes`, `attendance`, `notes`, `dashboard`, `reports`, and `profile`. `auth` handles first-admin registration, login, current-session lookup, and logout; `users` handles later account administration restricted to admins.

The API can start before database credentials are configured. In that case `/api/v1/health/database` returns `503` with `not_configured`; after configuration it runs `SELECT 1` and reports whether TiDB is reachable. No tables are created by this check.

## Vercel deployment

The repository contains both `frontend/` and `backend/`. Create a separate Vercel project for each directory, importing the same GitHub repository and setting each project's Root Directory to its matching folder. For this project, set Root Directory to `backend`. Vercel detects the Flask WSGI application exported as `app` from `index.py`; no custom build command or `vercel.json` is required for this starter.

Do not commit or upload either real `.env` file; they are ignored by Git and may contain secrets. The `.env.example` files are safe templates for local development. After creating the Vercel projects and their URLs, add environment variables in the Vercel dashboard: in the backend project, set `FRONTEND_ORIGINS` to the exact deployed front-end origin (and any preview origins that need API access), a strong `JWT_SECRET_KEY`, `AUTH_COOKIE_SECURE=true`, plus `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME` from TiDB Cloud. Set `DB_SSL_VERIFY=true`; the bundled ISRG Root X1 certificate is used by default, or set `DB_SSL_CA` to override its path. In the front-end Vercel project, set `VITE_API_BASE_URL` to the backend URL plus `/api/v1`. Vite needs this value when building the frontend, so redeploy the frontend after setting or changing it.

## Database migrations

The SQLAlchemy models and the first reviewed Alembic revision are in place. The revision creates accounts, employee and teacher profiles, classrooms, children, attendance, and child notes. Attendance is unique per child and date. Deleting a child explicitly removes that child's attendance and notes in the same database transaction; foreign keys continue to prevent orphaned records.

After configuring the database variables in `.env`, apply the revision from this directory with:

```powershell
python -m flask --app index db upgrade
```

This command applies the migration to the database selected in `.env`. MySQL Workbench is the client used to connect to the local MySQL server and inspect the resulting schema; it does not execute Alembic Python revision files directly. Review the database in Workbench after the migration completes.
