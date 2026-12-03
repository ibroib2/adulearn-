# AduLearn LMS - PostgreSQL 18 & Node.js Production Integration Guide

This guide walks you through deploying, configuring, and connecting **PostgreSQL 18** with **Node.js / Express / Remix** on **Google Cloud Run** and **Google Cloud SQL** to support **5,000 concurrent active students** without connection pool exhaustion, latency spikes, or container crashes.

---

## 1. High-Concurrency Architecture (5,000 Students)

### The Problem:
When an LMS experiences an exam or lecture spike with 5,000 active students:
- Google Cloud Run horizontally autoscales up to **100 container instances** (`--max-instances 100`).
- If each container defaults to a pool size of 20 connections, 100 containers would attempt to open `100 * 20 = 2,000` concurrent database connections.
- PostgreSQL standard configuration maxes out at 100–300 connections, immediately causing `FATAL: remaining connection slots are reserved for non-replication superuser connections` and crashing the application.

### The Solution: Throttled Singleton Connection Pools
- We cap each Cloud Run container to **max 2 to 3 connections** (`DB_POOL_MAX=3`).
- 100 containers $\times$ 3 connections = **300 total connections maximum**.
- Short query execution times (2–10ms) combined with non-blocking Node.js event loop allows 3 connections per container to easily handle 50 concurrent requests per container ($50 \times 100 = 5,000$ active users).

---

## 2. Step 1: Run PostgreSQL 18 Locally (Docker)

To run PostgreSQL 18 locally with high-performance settings:

```bash
# 1. Pull and run PostgreSQL 18 in Docker
docker run -d \
  --name adulearn-postgres18 \
  -e POSTGRES_USER=adulearn_admin \
  -e POSTGRES_PASSWORD=adulearn_secure_pass_2026 \
  -e POSTGRES_DB=adulearn_lms \
  -p 5432:5432 \
  -v adulearn_pg18_data:/var/lib/postgresql/data \
  postgres:18-alpine \
  -c max_connections=300 \
  -c shared_buffers=512MB \
  -c effective_cache_size=1536MB \
  -c work_mem=16MB \
  -c maintenance_work_mem=128MB \
  -c checkpoint_completion_target=0.9 \
  -c wal_buffers=16MB \
  -c default_statistics_target=100

# 2. Check that the container is healthy
docker ps | grep adulearn-postgres18
```

---

## 3. Step 2: Deploy Schema to PostgreSQL 18

Run the `postgres18-schema.sql` script into your database:

```bash
# Using standard psql command line
PGPASSWORD="adulearn_secure_pass_2026" psql \
  -h localhost \
  -p 5432 \
  -U adulearn_admin \
  -d adulearn_lms \
  -f ./postgres18-schema.sql
```

The schema creates:
- Extensions: `uuid-ossp`, `pgcrypto`, `pg_trgm`, `btree_gist`
- Tables: `instructors`, `users`, `courses`, `course_lessons`, `enrollments`, `payment_receipts`, `student_progress`, `quiz_submissions`, `device_sessions`, `gpa_courses`
- Monthly partitioned audit table: `system_audit_logs`
- Triggers for automatic `updated_at` timestamps
- Initial seed records:
  - Super Admin: **Ibrahim Mohammed** (`ibrahim7mohammdd@gmail.com`, `is_super_admin = true`, `is_payable_course_adder = false`, `fee = 0`)
  - No demo lecturers or courses are seeded. Add course adders and courses from the admin panel.

---

## 4. Step 3: Google Cloud SQL Provisioning (Production)

For production deployment in `europe-west1`:

```bash
# 1. Create Cloud SQL Enterprise instance (PostgreSQL 17/18)
gcloud sql instances create adulearn-postgres-db \
  --database-version=POSTGRES_17 \
  --tier=db-custom-4-16384 \
  --region=europe-west1 \
  --storage-size=100GB \
  --storage-auto-increase \
  --backup \
  --enable-bin-log \
  --insights-config-query-insights-enabled \
  --database-flags=max_connections=500,shared_preload_libraries=pg_stat_statements

# 2. Create the production database and user
gcloud sql databases create adulearn_lms --instance=adulearn-postgres-db
gcloud sql users create adulearn_admin \
  --instance=adulearn-postgres-db \
  --password="YOUR_STRONG_GENERATED_PASSWORD"

# 3. Store Database URL in Google Secret Manager
echo -n "postgresql://adulearn_admin:YOUR_STRONG_GENERATED_PASSWORD@/adulearn_lms?host=/cloudsql/YOUR_PROJECT_ID:europe-west1:adulearn-postgres-db" | \
  gcloud secrets create DATABASE_URL --data-file=-
```

---

## 5. Step 4: Configure Node.js Environment Variables

In your production environment or `.env`:

```env
# Database Connection String
DATABASE_URL="postgresql://adulearn_admin:YOUR_PASSWORD@localhost:5432/adulearn_lms"

# Concurrency throttling for Cloud Run
DB_POOL_MAX=3
DB_IDLE_TIMEOUT_MS=10000
DB_CONNECTION_TIMEOUT_MS=2000
DB_SSL=false

# Node environment
NODE_ENV=production
PORT=3000
```

---

## 6. Step 5: Node.js Connection Pool Client

In your application, import `src/db/postgres18.ts`:

```typescript
import { query, transaction, checkPostgres18Health } from './src/db/postgres18';

// Example 1: Verify student and active device session
export async function authenticateStudent(email: string, sessionToken: string) {
  const result = await query(
    `SELECT id, name, email, role, plan, payment_status, instructor_id, instructor_name, active_session_token 
     FROM users 
     WHERE LOWER(email) = LOWER($1) LIMIT 1`,
    [email]
  );

  const student = result.rows[0];
  if (!student) return null;

  // Single-device policy check
  if (student.active_session_token && student.active_session_token !== sessionToken) {
    return { error: 'SESSION_TERMINATED_OTHER_DEVICE' };
  }

  return student;
}

// Example 2: Submit Payment Screenshot to Course Adder
export async function submitPaymentReceipt(data: {
  studentId: string;
  studentEmail: string;
  plan: string;
  amount: number;
  transactionId: string;
  receiptUrl: string;
  targetInstructorId: string;
  targetInstructorName: string;
  paymentMethod: 'telebirr' | 'cbe';
}) {
  const id = `PAY-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const result = await query(
    `INSERT INTO payment_receipts (
      id, student_id, student_email, plan, amount, transaction_id, 
      receipt_url, status, payment_method, target_instructor_id, target_instructor_name
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', $8, $9, $10)
    RETURNING *`,
    [
      id,
      data.studentId,
      data.studentEmail,
      data.plan,
      data.amount,
      data.transactionId,
      data.receiptUrl,
      data.paymentMethod,
      data.targetInstructorId,
      data.targetInstructorName
    ]
  );
  return result.rows[0];
}

// Example 3: Approve Payment & Unlock Courses
export async function approveStudentPayment(receiptId: string, reviewerId: string) {
  return await transaction(async (client) => {
    // 1. Update receipt status
    const receiptRes = await client.query(
      `UPDATE payment_receipts 
       SET status = 'approved', reviewed_by = $1, reviewed_at = NOW() 
       WHERE id = $2 
       RETURNING student_email, plan, target_instructor_id, target_instructor_name`,
      [reviewerId, receiptId]
    );

    const receipt = receiptRes.rows[0];
    if (!receipt) throw new Error('Receipt not found');

    // 2. Update student account to paid
    await client.query(
      `UPDATE users 
       SET payment_status = 'paid', 
           is_premium = ($1 = 'yearly'),
           plan = $1,
           instructor_id = CASE WHEN $1 = 'semester' THEN $2 ELSE instructor_id END,
           instructor_name = CASE WHEN $1 = 'semester' THEN $3 ELSE instructor_name END
       WHERE LOWER(email) = LOWER($4)`,
      [receipt.plan, receipt.target_instructor_id, receipt.target_instructor_name, receipt.student_email]
    );

    return receipt;
  });
}
```

---

## 7. Step 6: Health Check Endpoint for Cloud Run

Mount `/healthz` on your Express or Remix server to let Cloud Run check the pool:

```typescript
app.get('/healthz', async (_req, res) => {
  const health = await checkPostgres18Health();
  if (health.healthy) {
    return res.status(200).json({ status: 'OK', postgres18: health });
  } else {
    return res.status(503).json({ status: 'UNHEALTHY', postgres18: health });
  }
});
```

---

## 8. Summary Checklist

- [x] Schema deployed with composite indexes for `users`, `payment_receipts`, and `enrollments`.
- [x] Ibrahim Mohammed configured as Super Admin (`is_super_admin = true`, `is_payable_course_adder = false`, `fee = 0`).
- [x] No demo data seeded (course adders and courses are created from the admin panel).
- [x] Cloud Run container pool throttled to `max: 3` connections.
- [x] Single-device session validation query indexed by `active_session_token`.
- [x] Monthly table partitioning on `system_audit_logs`.
