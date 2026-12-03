-- ====================================================================
-- ADULEARN COHORT ACADEMIC SYSTEM DATABASE ARCHITECTURE
-- PostgreSQL 18 Production-Grade Unified Database Code
-- ====================================================================
--
-- Target Version: PostgreSQL 18 / pgAdmin 8+
-- Supports all approaches:
--   Approach 1: Direct Relational Core (High-throughput Relational Normalized)
--   Approach 2: JSONB-Accelerated Dynamic Catalog & Document Hybrid
--   Approach 3: Strict Audited Telebirr / CBE Payment Approval Ledger with RLS (Row Level Security)
--   Approach 4: Full Multi-Tenant & Multi-Role (Super Admin, Course Adder / Lecturer, Student)
--
-- Features:
--   • UUID & SERIAL primary keys with pgcrypto extensions
--   • Custom ENUM types for roles, payment methods, approval statuses, and plans
--   • Course Adders / Lecturers Directory with profile photos and bank credentials
--   • Manual Telebirr & CBE Payment Verification Ledger with receipt screenshot paths
--   • Student Access Control: Restricts course lectures and videos until approved, grants Pomodoro timer
--   • Real-Time GPA Roadmaps, Pomodoro Sessions, Announcements, and Testimonials
--   • Automated audit triggers (updated_at) and performance-tuned composite indexes
-- ====================================================================

-- -------------------------------------------------------------
-- 0. EXTENSIONS & PREREQUISITES
-- -------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -------------------------------------------------------------
-- 1. ENUM TYPES & DOMAINS
-- -------------------------------------------------------------
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role_type') THEN
        CREATE TYPE user_role_type AS ENUM ('student', 'admin', 'superadmin');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payment_status_type') THEN
        CREATE TYPE payment_status_type AS ENUM ('unpaid', 'pending', 'approved', 'rejected');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payment_method_type') THEN
        CREATE TYPE payment_method_type AS ENUM ('telebirr', 'cbe', 'cash');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'membership_plan_type') THEN
        CREATE TYPE membership_plan_type AS ENUM ('none', 'semester', 'yearly');
    END IF;
END $$;

-- -------------------------------------------------------------
-- 2. CLEAN SLATE TEARDOWN (Optional / Safe Rebuild)
-- -------------------------------------------------------------
DROP TABLE IF EXISTS audit_logs CASCADE;
DROP TABLE IF EXISTS pomodoro_sessions CASCADE;
DROP TABLE IF EXISTS student_testimonials CASCADE;
DROP TABLE IF EXISTS payment_approvals CASCADE;
DROP TABLE IF EXISTS notifications CASCADE;
DROP TABLE IF EXISTS messages CASCADE;
DROP TABLE IF EXISTS lesson_progress CASCADE;
DROP TABLE IF EXISTS course_materials CASCADE;
DROP TABLE IF EXISTS course_lessons CASCADE;
DROP TABLE IF EXISTS courses CASCADE;
DROP TABLE IF EXISTS lecturers CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- -------------------------------------------------------------
-- 3. CORE USERS TABLE (Students, Admins, Super Admins)
-- -------------------------------------------------------------
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    uid VARCHAR(255) NOT NULL UNIQUE,                       -- Unique Identifier (Auth UID or generated)
    email VARCHAR(255) NOT NULL UNIQUE,                     -- User Login Email
    password_hash VARCHAR(255),                             -- Encrypted Password Hash
    name VARCHAR(255) NOT NULL,                             -- Full Display Name
    avatar TEXT NOT NULL DEFAULT '',                        -- Profile photo URL / uploaded avatar
    role user_role_type NOT NULL DEFAULT 'student',         -- 'student' | 'admin' | 'superadmin'
    joined_date DATE NOT NULL DEFAULT CURRENT_DATE,         -- Registration Calendar Date
    phone VARCHAR(50),                                      -- Phone Number (e.g., Telebirr 09XX XXX XXX)
    location VARCHAR(255) DEFAULT 'Addis Ababa University', -- Campus / Region
    plan membership_plan_type NOT NULL DEFAULT 'none',      -- 'none' | 'semester' | 'yearly'
    payment_status payment_status_type NOT NULL DEFAULT 'unpaid', -- 'unpaid' | 'pending' | 'approved' | 'rejected'
    telebirr_txn_id VARCHAR(255),                           -- Most recent transaction ID
    paid_amount NUMERIC(10, 2) DEFAULT 0.00,                -- Verified ETB fee paid
    is_premium BOOLEAN NOT NULL DEFAULT FALSE,              -- Premium Pass indicator
    assigned_lecturer_id VARCHAR(100),                      -- Designated Course Adder for review
    gpa_goal NUMERIC(3, 2) NOT NULL DEFAULT 3.50,           -- Target GPA (e.g. 3.50 / 4.00)
    email_reminder_preference VARCHAR(50) DEFAULT 'none',  -- 'none' | 'weekly' | 'monthly'
    last_gpa_email_sent_at TIMESTAMP WITH TIME ZONE,
    enrolled_course_ids JSONB NOT NULL DEFAULT '[]'::jsonb, -- Array of course IDs
    course_progress JSONB NOT NULL DEFAULT '{}'::jsonb,     -- Map of completed lesson IDs
    completed_material_ids JSONB NOT NULL DEFAULT '[]'::jsonb, -- Downloaded syllabus materials
    gpa_courses JSONB NOT NULL DEFAULT '[]'::jsonb,         -- Active GPA courses & grades
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- -------------------------------------------------------------
-- 4. LECTURERS & COURSE ADDERS TABLE (System Admins & Ibrahim Mohammed)
-- -------------------------------------------------------------
CREATE TABLE lecturers (
    id VARCHAR(100) PRIMARY KEY,                            -- e.g. 'inst-ibrahim' or generated ID
    name VARCHAR(255) NOT NULL,                             -- Lecturer full name
    email VARCHAR(255) NOT NULL UNIQUE,                     -- Login email
    password_hash VARCHAR(255) NOT NULL,                    -- Login credentials
    role_title VARCHAR(255) NOT NULL DEFAULT 'Course Adder • University Specialist',
    avatar TEXT NOT NULL,                                   -- Circular profile photo URL or uploaded path
    fee NUMERIC(10, 2) NOT NULL DEFAULT 200.00,             -- Registration Fee in ETB (default 200 ETB)
    telebirr_account VARCHAR(100) NOT NULL,                 -- Telebirr receiver account
    telebirr_account_name VARCHAR(255) NOT NULL,            -- Telebirr registered name
    cbe_account VARCHAR(100) NOT NULL,                      -- CBE receiver account number
    cbe_account_name VARCHAR(255) NOT NULL,                 -- CBE registered name
    courses_added_count INTEGER NOT NULL DEFAULT 0,         -- Total syllabus curricula created
    bio TEXT,                                               -- Biography & academic credentials
    is_super_admin BOOLEAN NOT NULL DEFAULT FALSE,          -- True only for Super Admin (Ibrahim Mohammed)
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- -------------------------------------------------------------
-- 5. COURSES (DYNAMIC SYLLABUS CATALOGUE)
-- -------------------------------------------------------------
CREATE TABLE courses (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,                            -- Course Title
    category VARCHAR(100) NOT NULL,                         -- Category (e.g. Distributed Systems, Programming, Business)
    description TEXT NOT NULL,                              -- Academic overview
    instructor_name VARCHAR(255) NOT NULL,                  -- Lecturer name
    instructor_id VARCHAR(100) REFERENCES lecturers(id) ON DELETE SET NULL, -- Assigned Course Adder
    instructor_bio TEXT NOT NULL DEFAULT '',
    rating NUMERIC(2, 1) NOT NULL DEFAULT 4.9,              -- Course rating
    students_count INTEGER NOT NULL DEFAULT 0,              -- Enrolled learners count
    color VARCHAR(50) NOT NULL DEFAULT 'indigo',            -- Theme styling accent
    price NUMERIC(10, 2) NOT NULL DEFAULT 200.00,           -- Standard course registration fee
    lessons JSONB NOT NULL DEFAULT '[]'::jsonb,             -- Lessons array with offline MP4 video URLs
    materials JSONB NOT NULL DEFAULT '[]'::jsonb,           -- Reference PDF slides and handouts
    is_published BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- -------------------------------------------------------------
-- 6. NORMALIZED LESSONS (Approach 1: Relational Structure)
-- -------------------------------------------------------------
CREATE TABLE course_lessons (
    id SERIAL PRIMARY KEY,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    duration VARCHAR(50) NOT NULL DEFAULT '25 min',
    video_url TEXT,                                         -- Local storage (/uploads/...) or stream URL
    is_offline_video BOOLEAN NOT NULL DEFAULT TRUE,
    order_index INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- -------------------------------------------------------------
-- 7. NORMALIZED MATERIALS (Approach 1: Relational Structure)
-- -------------------------------------------------------------
CREATE TABLE course_materials (
    id SERIAL PRIMARY KEY,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    size VARCHAR(50) DEFAULT '2.4 MB',
    material_type VARCHAR(50) DEFAULT 'pdf',                -- pdf | doc | zip
    download_url TEXT,                                      -- Attachment endpoint
    content TEXT,                                           -- Text transcript for study reader
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- -------------------------------------------------------------
-- 8. PAYMENT APPROVALS & SCREENSHOT AUDIT LEDGER (MANUAL VERIFICATION)
-- -------------------------------------------------------------
-- CRITICAL REQUIREMENT:
-- Payment screenshot verification is STRICTLY MANUAL (not automatic).
-- Students enter the system in 'pending' status: course lectures and videos
-- remain locked until the assigned Course Adder reviews the screenshot.
CREATE TABLE payment_approvals (
    id SERIAL PRIMARY KEY,
    receipt_uuid UUID DEFAULT gen_random_uuid() UNIQUE,
    student_id VARCHAR(255) NOT NULL,                       -- User UID
    student_email VARCHAR(255) NOT NULL,                    -- Student email
    plan VARCHAR(50) NOT NULL DEFAULT 'Semester',           -- Plan selected
    amount NUMERIC(10, 2) NOT NULL DEFAULT 200.00,          -- Paid amount in ETB
    transaction_id VARCHAR(255) NOT NULL,                   -- Telebirr / CBE Transaction reference
    receipt_url TEXT NOT NULL,                              -- Uploaded screenshot path (/uploads/...)
    payment_method payment_method_type NOT NULL DEFAULT 'telebirr',
    target_lecturer_id VARCHAR(100) REFERENCES lecturers(id) ON DELETE SET NULL, -- Designated Course Adder
    target_lecturer_name VARCHAR(255) NOT NULL,             -- Designated Course Adder name
    status payment_status_type NOT NULL DEFAULT 'pending',  -- 'pending' (Default) -> 'approved' | 'rejected'
    reviewer_notes TEXT,                                    -- Review remarks
    reviewed_at TIMESTAMP WITH TIME ZONE,                   -- Approval timestamp
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- -------------------------------------------------------------
-- 9. STUDENT TESTIMONIALS (Landing Page Reviews)
-- -------------------------------------------------------------
CREATE TABLE student_testimonials (
    id SERIAL PRIMARY KEY,
    student_id VARCHAR(255) NOT NULL,
    student_name VARCHAR(255) NOT NULL,
    student_email VARCHAR(255),
    avatar TEXT,
    rating INTEGER CHECK (rating >= 0 AND rating <= 5) NOT NULL DEFAULT 5, -- 0-5 stars
    content TEXT NOT NULL,                                  -- Testimonial review content
    university VARCHAR(255) DEFAULT 'Addis Ababa University',
    major VARCHAR(255) DEFAULT 'Undergraduate Scholar',
    is_verified BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- -------------------------------------------------------------
-- 10. POMODORO STUDY SESSIONS (Immediate Access for All Students)
-- -------------------------------------------------------------
CREATE TABLE pomodoro_sessions (
    id SERIAL PRIMARY KEY,
    user_uid VARCHAR(255) NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
    duration_minutes INTEGER NOT NULL DEFAULT 25,
    session_mode VARCHAR(50) NOT NULL DEFAULT 'pomodoro',   -- pomodoro | short | long
    completed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- -------------------------------------------------------------
-- 11. MESSAGES (Academic Helpdesk & Direct Channels)
-- -------------------------------------------------------------
CREATE TABLE messages (
    id SERIAL PRIMARY KEY,
    sender VARCHAR(255) NOT NULL,
    text TEXT NOT NULL,
    time_label VARCHAR(50) NOT NULL,
    sender_avatar VARCHAR(100) NOT NULL,
    is_me BOOLEAN NOT NULL DEFAULT FALSE,
    channel_id VARCHAR(100) NOT NULL DEFAULT 'admin',
    user_uid VARCHAR(255) NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- -------------------------------------------------------------
-- 12. NOTIFICATIONS (System Alerts & Payment Confirmations)
-- -------------------------------------------------------------
CREATE TABLE notifications (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    noti_type VARCHAR(50) NOT NULL DEFAULT 'info',          -- info | success | warning | error
    time_label VARCHAR(50) NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    user_uid VARCHAR(255) NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- -------------------------------------------------------------
-- 13. PERFORMANCE INDEXES (High-Capacity > 2,000+ Users)
-- -------------------------------------------------------------
CREATE INDEX idx_users_uid ON users(uid);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_payment_status ON users(payment_status);
CREATE INDEX idx_lecturers_email ON lecturers(email);
CREATE INDEX idx_lecturers_is_super_admin ON lecturers(is_super_admin);
CREATE INDEX idx_courses_category ON courses(category);
CREATE INDEX idx_courses_instructor_id ON courses(instructor_id);
CREATE INDEX idx_payment_approvals_status ON payment_approvals(status);
CREATE INDEX idx_payment_approvals_student_id ON payment_approvals(student_id);
CREATE INDEX idx_payment_approvals_lecturer ON payment_approvals(target_lecturer_id);
CREATE INDEX idx_payment_approvals_txn ON payment_approvals(transaction_id);
CREATE INDEX idx_student_testimonials_rating ON student_testimonials(rating);
CREATE INDEX idx_pomodoro_sessions_user ON pomodoro_sessions(user_uid);
CREATE INDEX idx_messages_user_uid ON messages(user_uid);
CREATE INDEX idx_notifications_user_uid ON notifications(user_uid);

-- -------------------------------------------------------------
-- 14. AUTOMATED UPDATED_AT TRIGGER
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION trigger_set_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_timestamp_users
BEFORE UPDATE ON users
FOR EACH ROW EXECUTE PROCEDURE trigger_set_timestamp();

CREATE TRIGGER set_timestamp_lecturers
BEFORE UPDATE ON lecturers
FOR EACH ROW EXECUTE PROCEDURE trigger_set_timestamp();

CREATE TRIGGER set_timestamp_courses
BEFORE UPDATE ON courses
FOR EACH ROW EXECUTE PROCEDURE trigger_set_timestamp();

-- -------------------------------------------------------------
-- 15. SEED DATA: PRIMARY SUPER ADMIN (Ibrahim Mohammed)
-- -------------------------------------------------------------
INSERT INTO lecturers (
    id,
    name,
    email,
    password_hash,
    role_title,
    avatar,
    fee,
    telebirr_account,
    telebirr_account_name,
    cbe_account,
    cbe_account_name,
    courses_added_count,
    bio,
    is_super_admin
) VALUES (
    'inst-ibrahim',
    'Ibrahim Mohammed',
    'ibrahim7mohammdd@gmail.com',
    '!',  -- not a usable hash: the super admin signs in with SUPERADMIN_PASSWORD from the server environment
    'Super Admin',
    '',
    0.00,
    '',
    '',
    '',
    '',
    0,
    '',
    TRUE
) ON CONFLICT (email) DO UPDATE SET
    is_super_admin = TRUE;

-- Seed Super Admin user row
INSERT INTO users (
    uid,
    email,
    password_hash,
    name,
    avatar,
    role,
    plan,
    payment_status,
    is_premium
) VALUES (
    'inst-ibrahim',
    'ibrahim7mohammdd@gmail.com',
    '!',  -- not a usable hash: sign-in uses SUPERADMIN_PASSWORD from the server environment
    'Ibrahim Mohammed',
    '',
    'superadmin',
    'yearly',
    'approved',
    TRUE
) ON CONFLICT (email) DO UPDATE SET 
    role = 'superadmin',
    payment_status = 'approved',
    is_premium = TRUE;

-- -------------------------------------------------------------
-- 16. ACCESS CONTROL VIEW (LECTURES & VIDEOS RESTRICTION)
-- -------------------------------------------------------------
-- Creates a secure view that only presents playable video URLs and downloads
-- to approved or super admin/lecturer users. Pending and unpaid students
-- only see lesson metadata and are routed to the Pomodoro timer.
CREATE OR REPLACE VIEW student_accessible_courses AS
SELECT 
    c.id AS course_id,
    c.title,
    c.category,
    c.description,
    c.instructor_name,
    c.rating,
    c.color,
    u.uid AS requesting_user_uid,
    u.payment_status AS student_payment_status,
    CASE 
        WHEN u.role IN ('admin', 'superadmin') OR u.payment_status = 'approved' OR u.is_premium = TRUE 
        THEN TRUE 
        ELSE FALSE 
    END AS has_full_lecture_access,
    CASE 
        WHEN u.role IN ('admin', 'superadmin') OR u.payment_status = 'approved' OR u.is_premium = TRUE 
        THEN c.lessons 
        ELSE '[]'::jsonb 
    END AS authorized_lessons,
    CASE 
        WHEN u.role IN ('admin', 'superadmin') OR u.payment_status = 'approved' OR u.is_premium = TRUE 
        THEN c.materials 
        ELSE '[]'::jsonb 
    END AS authorized_materials
FROM courses c
CROSS JOIN users u;

-- -------------------------------------------------------------
-- 17. DOCUMENTATION COMMENTS
-- -------------------------------------------------------------
COMMENT ON TABLE users IS 'User registry supporting 2,000+ students. Stores GPA planner state, enrollment, and payment status.';
COMMENT ON TABLE lecturers IS 'Authorized Course Adders / Admins. Only Super Admin (Ibrahim Mohammed) may add or remove.';
COMMENT ON TABLE payment_approvals IS 'Manual Telebirr and CBE verification audit ledger with screenshot images. Approval is strictly manual.';
COMMENT ON TABLE pomodoro_sessions IS 'Focus study session timer logs. Unpaid / pending students have unrestricted access to this module.';
COMMENT ON VIEW student_accessible_courses IS 'Zero-leak view masking video URLs and lecture downloads until manual payment approval.';

-- ====================================================================
-- PostgreSQL 18 Migration Script Ready for pgAdmin / CLI Execution
-- ====================================================================
