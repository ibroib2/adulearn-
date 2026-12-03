# Security & bug fixes (summary)

Set these environment variables before running (see `.env.example`):
- `SESSION_SECRET` – long random string (required in production)
- `SUPERADMIN_EMAIL` / `SUPERADMIN_PASSWORD` – super admin login (no longer hardcoded)

On first start, plain-text passwords in `data/*.json` are hashed (scrypt). Known default passwords
(`password123`, `admin123`, `44017400`) are made unusable: set new instructor passwords from the
Instructors tab; demo students must use "Forgot password".

Fixed: missing auth on all admin/payment/course/message routes (role + ownership checks), hardcoded super-admin
password and instructor backdoors, plain-text passwords (and returning them), self-granted plan/payment/role,
fake `/api/telebirr/pay` approval, client-side OTP check with `123456` bypass, registration without email
verification, unlimited-guess 4-digit reset (now 5 tries), no rate limits, open file uploads / open redirect,
validate-session failing open, GPA emails always sent to the owner's inbox, HTML injection in emails,
unsubscribe without proof, hardcoded PORT, 100 MB JSON bodies, Firebase leftovers, missing Dockerfile.

Round 2: course adders can only create/edit/delete/add lessons to their OWN courses (server-enforced, the rest of the
catalogue is untouched); course sync to PostgreSQL is now one transaction; `DATA_DIR` / `UPLOADS_DIR` let you keep data
on a persistent volume; PWA rebuilt (installable manifest + icons, app-shell and public-catalogue caching, install button,
offline banner, offline queue for profile/progress updates that replays on reconnect).

Known limits: users/sessions/OTPs are still held in one instance's memory and data/*.json (use a persistent volume via
DATA_DIR and keep max-instances=1, or migrate fully to PostgreSQL); the original "Offline Vault" (saving lecture videos
to IndexedDB with RAM playback) and the Save Offline buttons were not in the zip and are not recreated.
