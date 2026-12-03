# AduLearn Local Host Setup & Deployment Guide 🚀
*A detailed step-by-step guide for local hosting, pgAdmin 4 + PostgreSQL 18 database integration, and sending real outbound emails to users.*

Congratulations on downloading the source code of your student LMS! By following this document, you can get a fully functional, highly localized development server running on your computer (`http://localhost:3000`), with persistent database records inside **PostgreSQL 18** managed via **pgAdmin 4**, and **real outbound emails** successfully hitting your users' inboxes.

---

## 📋 Table of Contents
1. [Environment & Prerequisites](#1-environment--prerequisites)
2. [Setting Up PostgreSQL 18 & pgAdmin 4](#2-setting-up-postgresql-18--pgadmin-4)
3. [Drizzle ORM vs. Direct pgAdmin Query Tool Setup (Database Tables DDL)](#3-drizzle-orm-vs-direct-pgadmin-query-tool-setup)
4. [Setting Up Real Outbound SMTP Emails](#4-setting-up-real-outbound-smtp-emails)
5. [Starting the Application Locally](#5-starting-the-application-locally)
6. [Administrator Data Mastery (Erase & Add Your Own Course Data)](#6-administrator-data-mastery)

---

## 1. Environment & Prerequisites

Before starting, make sure you have the following software installed on your local computer:
- **Node.js**: [Download and install Node.js (v18 or higher recommended)](https://nodejs.org/)
- **PostgreSQL Database Server**: [Download and install PostgreSQL 18](https://www.postgresql.org/download/)
- **pgAdmin 4**: [Download pgAdmin 4 for Postgres inspection](https://www.pgadmin.org/download/)

---

## 2. Setting Up PostgreSQL 18 & pgAdmin 4

Follow these steps to connect your database:
1. Open **pgAdmin 4** on your computer.
2. Log in with your master database passcode.
3. In the left navigation menu, expand **Servers**, right-click **Databases** and select **Create** -> **Database...**
4. Set the Database name to: `adulearn_db`
5. Click **Save**.

Now, inside your unzipped source code folder, create a new file named `.env` in the root (side-by-side with `package.json`). Copy the settings below and update them to match your local credentials:

```env
# Google Gemini API proxy Key (Optional, for course chat/AI help)
GEMINI_API_KEY="YOUR_GEMINI_API_KEY_HERE"

# Local Host port routing
APP_URL="http://localhost:3000"

# --- PostgreSQL Connection Details (For localhost) ---
SQL_HOST="localhost"
SQL_PORT="5432"
SQL_USER="postgres"
SQL_PASSWORD="YOUR_PGADMIN_PASSWORD_HERE"  # Update with your pgAdmin password
SQL_DB_NAME="adulearn_db"

# --- Outbound GMail SMTP Server Details (To send real emails!) ---
SMTP_HOST="smtp.gmail.com"
SMTP_PORT="587"
SMTP_USER="youremail@gmail.com"             # Your Gmail or custom email address
SMTP_PASS="xxxx xxxx xxxx xxxx"             # Your Gmail 16-character App Password
```

---

## 3. Drizzle ORM vs. Direct pgAdmin Query Tool Setup

Your code uses **Drizzle ORM**. On your terminal, you can run Drizzle's migration utility to create your database tables with a single command:
```bash
npx drizzle-kit push
```

### Option B: Manual pgAdmin 4 SQL Schema Scripts (Direct Insertion)
If you prefer to execute create table commands manually from **pgAdmin 4**, right-click the `adulearn_db` database you created, select **Query Tool**, copy and paste the following standard SQL queries, and click the **Run (Play)** button:

```sql
-- Create users storage table
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  uid VARCHAR(255) NOT NULL UNIQUE,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  avatar VARCHAR(255) DEFAULT '0' NOT NULL,
  role VARCHAR(50) DEFAULT 'student' NOT NULL,
  joined_date VARCHAR(100) NOT NULL,
  enrolled_course_ids JSONB DEFAULT '[]'::JSONB NOT NULL,
  course_progress JSONB DEFAULT '{}'::JSONB NOT NULL,
  completed_material_ids JSONB DEFAULT '[]'::JSONB NOT NULL,
  phone VARCHAR(100),
  location VARCHAR(255),
  plan VARCHAR(50) DEFAULT 'none' NOT NULL,
  payment_status VARCHAR(50) DEFAULT 'unpaid' NOT NULL,
  telebirr_txn_id VARCHAR(255),
  created_at TIMESTAMP DEFAULT NOW()
);

-- Create messages thread communication tables
CREATE TABLE IF NOT EXISTS messages (
  id SERIAL PRIMARY KEY,
  sender VARCHAR(255) NOT NULL,
  text TEXT NOT NULL,
  time VARCHAR(100) NOT NULL,
  sender_avatar VARCHAR(255) NOT NULL,
  is_me BOOLEAN DEFAULT FALSE NOT NULL,
  channel_id VARCHAR(100) DEFAULT 'admin' NOT NULL,
  user_id VARCHAR(255),
  created_at TIMESTAMP DEFAULT NOW()
);

-- Create notifications tables
CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  type VARCHAR(50) DEFAULT 'info' NOT NULL,
  time VARCHAR(100) NOT NULL,
  read BOOLEAN DEFAULT FALSE NOT NULL,
  user_id VARCHAR(255),
  created_at TIMESTAMP DEFAULT NOW()
);

-- Create dynamic learning materials and courses library
CREATE TABLE IF NOT EXISTS courses (
  id SERIAL PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  category VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  instructor VARCHAR(255) NOT NULL,
  instructor_bio TEXT DEFAULT '' NOT NULL,
  rating VARCHAR(50) DEFAULT '4.8' NOT NULL,
  students INTEGER DEFAULT 0 NOT NULL,
  color VARCHAR(50) DEFAULT 'blue' NOT NULL,
  price VARCHAR(50) DEFAULT '$0.00' NOT NULL,
  lessons JSONB DEFAULT '[]'::JSONB NOT NULL,
  materials JSONB DEFAULT '[]'::JSONB NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);
```

---

## 4. Setting Up Real Outbound SMTP Emails

To allow students to receive real registration status updates, OTP login passcodes, and academic transcripts directly in their real inbox, set up your mail server.

### For Gmail Users:
1. Go to your **Google Account** settings -> **Security**.
2. Enable **2-Step Verification** (required for app integration).
3. Search for **App passwords** in the search bar.
4. Set a custom name (e.g. `LMS Portal`), and click **Create**.
5. Copy the yellow **16-character passcode** generated on your screen.
6. Paste it inside your `.env` file as your `SMTP_PASS` value:
   `SMTP_PASS="xxxx xxxx xxxx xxxx"`.

---

## 5. Starting the Application Locally

Open your terminal or command prompt inside your project's directory and run these commands sequentially:

```bash
# 1. Install all dependencies
npm install

# 2. Compile the database mapping schemas
npx drizzle-kit push

# 3. Boot your fullstack dev server (Vite + Express Proxy running simultaneously)
npm run dev
```

Your terminal will print confirmation:
`Server running on http://localhost:3000`

Minimize the terminal, open your favorite internet browser, and navigate to:  
👉 **`http://localhost:3000`**

---

## 6. Administrator Data Mastery

### Clear out all simulated / demo data
When Node.js boots for the first time, if you haven't populated any databases manually, it seeds with base course examples to guarantee a beautiful interface.

To strip these out or rewrite them entirely, you have two choices:
1. **Via Database Tool (pgAdmin 4)**: Enter pgAdmin 4 Query window and truncate the table:
   ```sql
   TRUNCATE TABLE courses;
   ```
2. **Via Administrator Console UI**: 
   - Log in as the master Admin.
   - Go to **Courses Dashboard** -> **Edit Courses Manager**.
   - Create, edit titles, add modules, drag and drop files.
   - Any write or modification triggers a complete database write directly to your local PostgreSQL table `courses`. Live students will immediately see these on their dashboards in real-time.

---

### Need Help or Troubleshooting?
- **Is Postgres failing to connect?** Verify that the `SQL_PORT` (typically `5432` or `5433` for multiple installs), `SQL_USER` (usually `postgres`), and `SQL_PASSWORD` in your `.env` file match pgAdmin parameters perfectly.
- **Is Gmail blocking emails?** Ensure you are using a 16-character App Password, not your standard account login password!
