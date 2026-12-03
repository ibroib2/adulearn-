-- ==============================================================================
-- PostgreSQL High-Performance LMS Indexing Suite (Target: 5,000+ Concurrent Users)
-- ==============================================================================
-- Execution: Run in pgAdmin 8, psql, or via database migration tool.
-- Purpose:
-- Under 5,000 concurrent students, any full-table sequential scan (Seq Scan)
-- on high-traffic tables locks CPU cores and causes connection queue pileups.
-- This script adds tailored composite, covering (INCLUDE), and partial B-Tree indexes.
-- ==============================================================================

-- 1. USERS TABLE INDEXES (Authentication, Session Verification & Role Lookups)
-- ------------------------------------------------------------------------------
-- Fast authentication by email (case-insensitive)
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower 
ON users (LOWER(email));

-- Fast session token / auth ID verification
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_uid 
ON users (uid);

-- Fast filtered query for active students & payment approval checks
CREATE INDEX IF NOT EXISTS idx_users_role_payment_status 
ON users (role, payment_status)
INCLUDE (name, email, plan);

-- Partial index for students awaiting manual payment approval (admin dashboard query)
CREATE INDEX IF NOT EXISTS idx_users_pending_approval 
ON users (created_at DESC) 
WHERE payment_status = 'pending';


-- 2. COURSES & LESSONS TABLE INDEXES (Catalog Browsing & Syllabus Streaming)
-- ------------------------------------------------------------------------------
-- Composite index for category browsing and rating sorting
CREATE INDEX IF NOT EXISTS idx_courses_category_rating 
ON courses (category, rating DESC)
WHERE is_published = TRUE;

-- Fast foreign key lookup for courses created by a specific lecturer
CREATE INDEX IF NOT EXISTS idx_courses_instructor_id 
ON courses (instructor_id) 
WHERE instructor_id IS NOT NULL;

-- Covering index on course lessons for ordering within a course without table reads
CREATE INDEX IF NOT EXISTS idx_course_lessons_course_order 
ON course_lessons (course_id, order_index ASC)
INCLUDE (title, duration, video_url, is_offline_video);


-- 3. STUDENT ENROLLMENTS & LESSON PROGRESS (High-Frequency Read/Write)
-- ------------------------------------------------------------------------------
-- Ensure enrollment checks are O(1) index scans:
CREATE TABLE IF NOT EXISTS student_enrollments (
    id SERIAL PRIMARY KEY,
    student_uid VARCHAR(255) NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    enrolled_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(50) NOT NULL DEFAULT 'active',
    CONSTRAINT uq_student_course UNIQUE (student_uid, course_id)
);

CREATE INDEX IF NOT EXISTS idx_enrollments_student_status 
ON student_enrollments (student_uid, status)
INCLUDE (course_id, enrolled_at);

CREATE INDEX IF NOT EXISTS idx_enrollments_course_status 
ON student_enrollments (course_id, status);

-- Lesson completion tracker table and index
CREATE TABLE IF NOT EXISTS lesson_completions (
    id SERIAL PRIMARY KEY,
    student_uid VARCHAR(255) NOT NULL,
    course_id INTEGER NOT NULL,
    lesson_id INTEGER NOT NULL,
    completed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_student_lesson UNIQUE (student_uid, course_id, lesson_id)
);

CREATE INDEX IF NOT EXISTS idx_lesson_completions_student_course 
ON lesson_completions (student_uid, course_id)
INCLUDE (lesson_id, completed_at);


-- 4. QUIZ / EXAM SUBMISSIONS & ASSESSMENTS (Peak Exam Spike Queries)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS quiz_submissions (
    id SERIAL PRIMARY KEY,
    quiz_id VARCHAR(100) NOT NULL,
    course_id INTEGER NOT NULL,
    student_uid VARCHAR(255) NOT NULL,
    score NUMERIC(5, 2) DEFAULT 0.00,
    answers JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_graded BOOLEAN NOT NULL DEFAULT FALSE,
    submitted_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Fast lookup for student's submission history
CREATE INDEX IF NOT EXISTS idx_quiz_submissions_student_quiz 
ON quiz_submissions (student_uid, quiz_id, submitted_at DESC);

-- Fast lookup for instructor grading queue (partial index on ungraded submissions)
CREATE INDEX IF NOT EXISTS idx_quiz_submissions_ungraded 
ON quiz_submissions (course_id, submitted_at ASC)
WHERE is_graded = FALSE;


-- 5. PAYMENT AUDIT LEDGER & SCREENSHOTS (Telebirr & CBE Verification)
-- ------------------------------------------------------------------------------
-- Fast deduplication check for Telebirr transaction IDs (prevents double-spending)
CREATE UNIQUE INDEX IF NOT EXISTS idx_payment_approvals_txn_unique 
ON payment_approvals (transaction_id);

-- Fast lookup for Course Adder's pending receipt inbox
CREATE INDEX IF NOT EXISTS idx_payment_approvals_lecturer_status 
ON payment_approvals (target_lecturer_id, status, created_at DESC);


-- 6. POMODORO STUDY SESSIONS & GPA RECORDS
-- ------------------------------------------------------------------------------
-- Fast query for student's session tally today
CREATE INDEX IF NOT EXISTS idx_pomodoro_student_time 
ON pomodoro_sessions (user_uid, completed_at DESC);


-- ------------------------------------------------------------------------------
-- 7. RUNTIME QUERY VERIFICATION EXAMPLES:
-- ------------------------------------------------------------------------------
-- Run these in your psql shell to confirm index scans (Index Scan / Index Only Scan):
--
-- EXPLAIN (ANALYZE, BUFFERS) 
-- SELECT * FROM courses WHERE is_published = TRUE AND category = 'Computer Science' ORDER BY rating DESC;
--
-- EXPLAIN (ANALYZE, BUFFERS) 
-- SELECT lesson_id FROM lesson_completions WHERE student_uid = 'STU-12345' AND course_id = 1;
