-- ============================================================================
-- AduLearn LMS - Enterprise PostgreSQL 18 Production Schema
-- Optimized for Google Cloud Run, Cloud SQL & 5,000 Concurrent Students
-- ============================================================================

-- 1. EXTENSIONS & PREREQUISITES
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- Set timezone to UTC standard
SET timezone = 'UTC';

-- ----------------------------------------------------------------------------
-- 2. ENUM TYPES
-- ----------------------------------------------------------------------------
DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('superadmin', 'admin', 'student');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE subscription_plan AS ENUM ('none', 'semester', 'yearly');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE payment_status_type AS ENUM ('unpaid', 'pending', 'paid', 'rejected');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE payment_method_type AS ENUM ('telebirr', 'cbe');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- ----------------------------------------------------------------------------
-- 3. UPDATED_AT TRIGGER FUNCTION
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trigger_set_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ----------------------------------------------------------------------------
-- 4. INSTRUCTORS & COURSE ADDERS TABLE
-- Note: Super Admin (Ibrahim Mohammed) is platform director with fee = 0,
-- while Course Adders (e.g. Ace Uni) have fee = 200 and accept student payments.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS instructors (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(180) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role_title VARCHAR(180) NOT NULL DEFAULT 'Course Adder • Subject Specialist',
    avatar_url TEXT,
    fee NUMERIC(10, 2) NOT NULL DEFAULT 200.00,
    telebirr_account VARCHAR(64),
    telebirr_account_name VARCHAR(120),
    cbe_account VARCHAR(64),
    cbe_account_name VARCHAR(120),
    bio TEXT,
    is_super_admin BOOLEAN NOT NULL DEFAULT FALSE,
    is_payable_course_adder BOOLEAN NOT NULL DEFAULT TRUE,
    courses_added_count INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_timestamp_instructors
BEFORE UPDATE ON instructors
FOR EACH ROW EXECUTE FUNCTION trigger_set_timestamp();

-- ----------------------------------------------------------------------------
-- 5. USERS & STUDENTS TABLE
-- Includes Single-Device Session Enforcement, Uni ID, and Plan Tracking
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(64) PRIMARY KEY,
    uid VARCHAR(64) UNIQUE,
    email VARCHAR(180) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(120) NOT NULL,
    uni_id VARCHAR(64),
    age INT DEFAULT 21,
    phone VARCHAR(32),
    avatar VARCHAR(120),
    role user_role NOT NULL DEFAULT 'student',
    plan subscription_plan NOT NULL DEFAULT 'none',
    payment_status payment_status_type NOT NULL DEFAULT 'unpaid',
    paid_amount NUMERIC(10, 2) DEFAULT 0.00,
    is_premium BOOLEAN NOT NULL DEFAULT FALSE,
    instructor_id VARCHAR(64) REFERENCES instructors(id) ON DELETE SET NULL,
    instructor_name VARCHAR(120),
    active_session_token VARCHAR(255),
    session_last_active TIMESTAMPTZ,
    gpa_goal VARCHAR(16) DEFAULT '3.5',
    email_reminder_preference VARCHAR(32) DEFAULT 'none',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_timestamp_users
BEFORE UPDATE ON users
FOR EACH ROW EXECUTE FUNCTION trigger_set_timestamp();

-- High-performance indexes for 5,000 concurrent students
CREATE INDEX IF NOT EXISTS idx_users_email_lower ON users (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_users_session_token ON users (active_session_token) WHERE active_session_token IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_users_instructor_plan ON users (instructor_id, plan, payment_status);
CREATE INDEX IF NOT EXISTS idx_users_role_status ON users (role, payment_status);

-- ----------------------------------------------------------------------------
-- 6. COURSES TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS courses (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(64) NOT NULL DEFAULT 'general',
    description TEXT,
    price VARCHAR(32) DEFAULT '200 ETB',
    numeric_price NUMERIC(10, 2) DEFAULT 200.00,
    rating NUMERIC(3, 2) DEFAULT 5.0,
    instructor_id VARCHAR(64) REFERENCES instructors(id) ON DELETE SET NULL,
    instructor_name VARCHAR(120) NOT NULL,
    instructor_bio TEXT,
    instructor_avatar TEXT,
    color VARCHAR(32) DEFAULT 'indigo',
    students_count INT NOT NULL DEFAULT 0,
    is_published BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_timestamp_courses
BEFORE UPDATE ON courses
FOR EACH ROW EXECUTE FUNCTION trigger_set_timestamp();

CREATE INDEX IF NOT EXISTS idx_courses_instructor_id ON courses (instructor_id);
CREATE INDEX IF NOT EXISTS idx_courses_published ON courses (is_published, category);
CREATE INDEX IF NOT EXISTS idx_courses_title_trgm ON courses USING gin (title gin_trgm_ops);

-- ----------------------------------------------------------------------------
-- 7. COURSE LESSONS & MATERIALS TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS course_lessons (
    id BIGINT PRIMARY KEY,
    course_id INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    duration VARCHAR(32) DEFAULT '45 mins',
    duration_seconds INT DEFAULT 2700,
    video_url TEXT,
    is_free_preview BOOLEAN NOT NULL DEFAULT FALSE,
    order_index INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_timestamp_course_lessons
BEFORE UPDATE ON course_lessons
FOR EACH ROW EXECUTE FUNCTION trigger_set_timestamp();

CREATE INDEX IF NOT EXISTS idx_lessons_course_order ON course_lessons (course_id, order_index ASC);

-- ----------------------------------------------------------------------------
-- 8. STUDENT ENROLLMENTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS enrollments (
    id BIGSERIAL PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_id INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    instructor_id VARCHAR(64) REFERENCES instructors(id) ON DELETE SET NULL,
    plan_type subscription_plan NOT NULL DEFAULT 'semester',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    enrolled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ,
    UNIQUE (user_id, course_id)
);

CREATE INDEX IF NOT EXISTS idx_enrollments_user_active ON enrollments (user_id, is_active);
CREATE INDEX IF NOT EXISTS idx_enrollments_course_active ON enrollments (course_id, is_active);

-- ----------------------------------------------------------------------------
-- 9. PAYMENT RECEIPTS & APPROVAL WORKFLOW TABLE
-- Supports manual screenshot verification by Course Adders (for Semester pass)
-- and Super Admin (for Annual Premium & platform-wide audits)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payment_receipts (
    id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) NOT NULL,
    student_email VARCHAR(180) NOT NULL,
    plan VARCHAR(32) NOT NULL DEFAULT 'Semester',
    amount NUMERIC(10, 2) NOT NULL,
    transaction_id VARCHAR(120) NOT NULL UNIQUE,
    receipt_url TEXT NOT NULL,
    status payment_status_type NOT NULL DEFAULT 'pending',
    payment_method payment_method_type NOT NULL DEFAULT 'telebirr',
    target_instructor_id VARCHAR(64) NOT NULL REFERENCES instructors(id) ON DELETE RESTRICT,
    target_instructor_name VARCHAR(120) NOT NULL,
    rejection_reason TEXT,
    reviewed_by VARCHAR(64),
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_timestamp_payment_receipts
BEFORE UPDATE ON payment_receipts
FOR EACH ROW EXECUTE FUNCTION trigger_set_timestamp();

CREATE INDEX IF NOT EXISTS idx_receipts_instructor_status ON payment_receipts (target_instructor_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_receipts_student_email ON payment_receipts (student_email, status);
CREATE INDEX IF NOT EXISTS idx_receipts_txnid ON payment_receipts (transaction_id);

-- ----------------------------------------------------------------------------
-- 10. STUDENT PROGRESS & WATCH HISTORY
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS student_progress (
    id BIGSERIAL PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_id INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    lesson_id BIGINT NOT NULL,
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    watch_seconds INT NOT NULL DEFAULT 0,
    last_watched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, course_id, lesson_id)
);

CREATE INDEX IF NOT EXISTS idx_progress_user_course ON student_progress (user_id, course_id);

-- ----------------------------------------------------------------------------
-- 11. QUIZ SUBMISSIONS TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS quiz_submissions (
    id BIGSERIAL PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_id INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    quiz_id VARCHAR(64) NOT NULL,
    score INT NOT NULL DEFAULT 0,
    max_score INT NOT NULL DEFAULT 100,
    passed BOOLEAN NOT NULL DEFAULT FALSE,
    answers_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_quiz_submissions_user ON quiz_submissions (user_id, course_id);
CREATE INDEX IF NOT EXISTS idx_quiz_answers_gin ON quiz_submissions USING gin (answers_json);

-- ----------------------------------------------------------------------------
-- 12. SINGLE-DEVICE ACTIVE SESSIONS AUDIT TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS device_sessions (
    id BIGSERIAL PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    session_token VARCHAR(255) NOT NULL UNIQUE,
    ip_address INET,
    user_agent TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_active ON device_sessions (user_id, is_active);

-- ----------------------------------------------------------------------------
-- 13. GPA CALCULATOR & COURSES TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS gpa_courses (
    id BIGSERIAL PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_code VARCHAR(32) NOT NULL,
    course_name VARCHAR(120) NOT NULL,
    credit_hours INT NOT NULL DEFAULT 3,
    grade VARCHAR(4) NOT NULL DEFAULT 'A',
    grade_point NUMERIC(3, 2) NOT NULL DEFAULT 4.0,
    semester VARCHAR(32) DEFAULT 'Semester 1',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_gpa_user ON gpa_courses (user_id);

-- ----------------------------------------------------------------------------
-- 14. PARTITIONED SYSTEM AUDIT LOGS (PostgreSQL 18 Declarative Partitioning)
-- Prevents sequential table scan degradation when logging 5,000 active students
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS system_audit_logs (
    id BIGSERIAL,
    action VARCHAR(64) NOT NULL,
    actor_id VARCHAR(64),
    actor_role VARCHAR(32),
    entity_type VARCHAR(64),
    entity_id VARCHAR(64),
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (id, created_at)
) PARTITION BY RANGE (created_at);

-- Partitions for 2026/2027
CREATE TABLE IF NOT EXISTS audit_logs_2026_q1 PARTITION OF system_audit_logs
    FOR VALUES FROM ('2026-01-01 00:00:00+00') TO ('2026-04-01 00:00:00+00');

CREATE TABLE IF NOT EXISTS audit_logs_2026_q2 PARTITION OF system_audit_logs
    FOR VALUES FROM ('2026-04-01 00:00:00+00') TO ('2026-07-01 00:00:00+00');

CREATE TABLE IF NOT EXISTS audit_logs_2026_q3 PARTITION OF system_audit_logs
    FOR VALUES FROM ('2026-07-01 00:00:00+00') TO ('2026-10-01 00:00:00+00');

CREATE TABLE IF NOT EXISTS audit_logs_2026_q4 PARTITION OF system_audit_logs
    FOR VALUES FROM ('2026-10-01 00:00:00+00') TO ('2027-01-01 00:00:00+00');

-- ----------------------------------------------------------------------------
-- 15. SEED INITIAL ROLES & INSTRUCTORS
-- ----------------------------------------------------------------------------
INSERT INTO instructors (
    id, name, email, password_hash, role_title, avatar_url, fee,
    telebirr_account, telebirr_account_name, cbe_account, cbe_account_name,
    bio, is_super_admin, is_payable_course_adder, courses_added_count
) VALUES 
(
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
    '',
    TRUE,
    FALSE,
    0
)
ON CONFLICT (id) DO UPDATE SET
    is_super_admin = EXCLUDED.is_super_admin,
    is_payable_course_adder = EXCLUDED.is_payable_course_adder;

-- No demo courses are seeded: add courses from the admin panel.

-- Reset sequence for courses table
SELECT setval(pg_get_serial_sequence('courses', 'id'), COALESCE(MAX(id), 1)) FROM courses;
