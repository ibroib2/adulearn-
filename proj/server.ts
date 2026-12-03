import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import nodemailer from "nodemailer";
import multer from "multer";
import { db, pool } from "./src/db/index.ts";
import { users, messages, notifications, courses, instructors, paymentReceipts, enrollments, deviceSessions } from "./src/db/schema.ts";
import { eq, and, or } from "drizzle-orm";
import { checkPostgres18Health } from "./src/db/postgres18";
import { hashPassword, verifyPassword, isHashed, randomUnusableHash, randomCode, newSessionId, signToken, verifyToken, bearerToken, rateLimit, safeEqual, escapeHtml } from "./security.ts";

dotenv.config();

// Ensure uploads directory exists
const uploadsDir = process.env.UPLOADS_DIR ? path.resolve(process.env.UPLOADS_DIR) : path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure Multer for processing Telebirr screenshots, offline lecture videos, and material assets
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname) || '';
    const safeBase = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_-]/g, '_');
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e6);
    cb(null, `${unique}-${safeBase}${ext}`);
  }
});

const ALLOWED_UPLOAD_EXT = new Set([
  '.png', '.jpg', '.jpeg', '.webp', '.gif',
  '.pdf', '.txt', '.md', '.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx', '.csv', '.zip',
  '.mp4', '.webm', '.mov', '.m4v', '.mp3', '.wav', '.ogg'
]);
const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif']);

const upload = multer({
  storage,
  limits: { fileSize: 300 * 1024 * 1024 }, // 300MB allows full offline video lectures and rich syllabus assets
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_UPLOAD_EXT.has(ext)) return cb(new Error(`File type "${ext || 'unknown'}" is not allowed.`));
    cb(null, true);
  }
});
// Receipts and avatars: images only, 8 MB
const imageUpload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!IMAGE_EXT.has(ext) || !String(file.mimetype).startsWith('image/')) return cb(new Error('Only image files (png, jpg, webp, gif) are allowed.'));
    cb(null, true);
  }
});

// Nodemailer Transporter Setup
const mailUser = process.env.GMAIL_USER || process.env.SMTP_USER || '';
const mailPass = process.env.GMAIL_APP_PASSWORD || process.env.SMTP_PASS || process.env.EMAIL_PASS || '';
const transporter = mailPass
  ? nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: mailUser,
        pass: mailPass,
      },
    })
  : ({
      sendMail: async (mailOptions: any) => {
        console.log(`[Preview Mail Transporter] Simulated email sent to ${mailOptions.to}: ${mailOptions.subject}`);
        return { messageId: 'simulated-' + Date.now() };
      }
    } as any);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use(express.json({ limit: '12mb' }));
  app.use(express.urlencoded({ extended: true, limit: '12mb' }));
  // Serve uploaded receipts, videos, and syllabus materials statically (only allow-listed types)
  app.use('/uploads', (req, res, next) => {
    const ext = path.extname(req.path).toLowerCase();
    if (!ALLOWED_UPLOAD_EXT.has(ext)) return res.status(404).json({ error: 'Not found' });
    next();
  }, express.static(uploadsDir));

  // Store active OTPs in memory with expiration and attempt limiter
  const activeOtps: Record<
    string,
    {
      code: string;
      expiresAt: number;
      attempts: number;
    }
  > = {};

  // Store active 4-digit password reset codes
  const activePasswordResets: Record<
    string,
    {
      code: string;
      expiresAt: number;
    }
  > = {};

  // Store active session tokens per user email to enforce single-device login
  const activeSessions: Record<string, string> = {};

  // Emails that completed OTP verification and may register (email -> expiry ms)
  const verifiedEmails: Record<string, number> = {};
  const otpAttemptsReset: Record<string, number> = {};

  const SUPERADMIN_EMAIL = (process.env.SUPERADMIN_EMAIL || 'ibrahim7mohammdd@gmail.com').trim().toLowerCase();
  let SUPERADMIN_PASSWORD = process.env.SUPERADMIN_PASSWORD || '';
  if (!SUPERADMIN_PASSWORD) {
    SUPERADMIN_PASSWORD = newSessionId().slice(0, 16);
    console.warn(`⚠️ SUPERADMIN_PASSWORD is not set. Temporary super admin password for this run: ${SUPERADMIN_PASSWORD}  (set SUPERADMIN_PASSWORD in your environment to make it permanent)`);
  }

  const sanitizeUser = (u: any) => {
    if (!u) return u;
    const { password, sessionToken, activeSessionToken, ...rest } = u;
    return rest;
  };

  type AuthCtx = { email: string; role: string; id: string; uid: string; kind: 'superadmin' | 'instructor' | 'student'; record: any };

  const findAccount = (email: string): (AuthCtx & { sid: string }) | null => {
    if (email === SUPERADMIN_EMAIL) {
      return { email, role: 'superadmin', id: 'super-admin-ibrahim', uid: 'super-admin-ibrahim', kind: 'superadmin', record: null, sid: activeSessions[email] || '' };
    }
    const inst = memoryInstructors.find(i => i.email && i.email.toLowerCase() === email);
    if (inst) {
      return { email, role: 'admin', id: inst.id, uid: inst.id, kind: 'instructor', record: inst, sid: activeSessions[email] || inst.sessionToken || '' };
    }
    const stu = memoryUsers.find(u => u.email && u.email.toLowerCase() === email);
    if (stu) {
      return { email, role: stu.role || 'student', id: String(stu.id), uid: String(stu.uid || stu.id), kind: 'student', record: stu, sid: activeSessions[email] || stu.sessionToken || '' };
    }
    return null;
  };

  const authenticate = (req: express.Request): AuthCtx | null => {
    const tok = bearerToken(req) || String(req.query.token || '');
    const payload = verifyToken(tok);
    if (!payload) return null;
    const acct = findAccount(payload.email.toLowerCase());
    if (!acct || !acct.sid || acct.sid !== payload.sid) return null;
    return acct;
  };

  const requireAuth = (req: any, res: express.Response, next: express.NextFunction) => {
    const a = authenticate(req);
    if (!a) return res.status(401).json({ success: false, error: 'Authentication required. Please sign in again.', message: 'Authentication required. Please sign in again.' });
    req.auth = a;
    next();
  };

  const requireRole = (...roles: string[]) => (req: any, res: express.Response, next: express.NextFunction) => {
    const a = authenticate(req);
    if (!a) return res.status(401).json({ success: false, error: 'Authentication required. Please sign in again.', message: 'Authentication required. Please sign in again.' });
    if (!roles.includes(a.role)) return res.status(403).json({ success: false, error: 'You do not have permission to do this.', message: 'You do not have permission to do this.' });
    req.auth = a;
    next();
  };

  const isStaff = (a: AuthCtx | null | undefined) => !!a && (a.role === 'admin' || a.role === 'superadmin');
  const sameUser = (a: AuthCtx, id: unknown) => !!id && (String(id) === a.uid || String(id) === a.id);

  const issueSession = (acct: { email: string; record: any }) => {
    const sid = newSessionId();
    activeSessions[acct.email] = sid;
    if (acct.record) acct.record.sessionToken = sid;
    return signToken(acct.email, sid);
  };

  const loginLimiter = rateLimit('login', 10, 10 * 60 * 1000);
  const loginEmailLimiter = rateLimit('login-email', 8, 10 * 60 * 1000, (r) => String(r.body?.email || '').toLowerCase());
  const otpSendLimiter = rateLimit('otp-send', 5, 10 * 60 * 1000, (r) => String(r.body?.email || r.ip).toLowerCase());
  const otpVerifyLimiter = rateLimit('otp-verify', 20, 10 * 60 * 1000);
  const aiLimiter = rateLimit('ai', 20, 60 * 1000, (r) => (r as any).auth?.email || r.ip);

  const smtpUser = process.env.SMTP_USER || process.env.GMAIL_USER || "";
  const smtpPass = process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || process.env.EMAIL_PASS || "";
  const hasSmtpConfigured = Boolean(smtpPass && smtpPass.trim().length > 0);

  const otpTransporter = hasSmtpConfigured
    ? nodemailer.createTransport({
        host: process.env.SMTP_HOST || "smtp.gmail.com",
        port: Number(process.env.SMTP_PORT || 587),
        secure: false,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      })
    : ({
        sendMail: async (mailOptions: any) => {
          console.log(`[Preview OTP Transporter] Simulated email sent to ${mailOptions.to}: ${mailOptions.subject}`);
          return { messageId: 'simulated-' + Date.now() };
        }
      } as any);

  // Verify SMTP when server starts only if real credentials are provided
  if (hasSmtpConfigured && typeof (otpTransporter as any).verify === 'function') {
    otpTransporter.verify((error: any) => {
      if (error) {
        console.warn("⚠️ SMTP notice: Real mail delivery may be limited:", error.message);
      } else {
        console.log("✅ Gmail SMTP is ready for OTP dispatch.");
      }
    });
  } else {
    console.log("ℹ️ SMTP credentials not provided (running in preview mode). OTP and verification codes will be logged and displayed in UI.");
  }

  // Store Pending Payments
  interface PaymentRecord {
    _id: string;
    studentId: string;
    studentEmail: string;
    plan: string;
    amount: number;
    transactionId: string;
    receiptUrl: string;
    status: 'pending' | 'approved' | 'rejected';
    createdAt: string;
    targetInstructorId?: string;
    targetInstructorName?: string;
    paymentMethod?: 'telebirr' | 'cbe';
  }
  const dataDir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(process.cwd(), "data");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  // File paths for persistent storage
  const instructorsFilePath = path.join(dataDir, "instructors.json");
  const usersFilePath = path.join(dataDir, "users.json");
  const paymentsFilePath = path.join(dataDir, "payments.json");
  const testimonialsFilePath = path.join(dataDir, "testimonials.json");
  const coursesFilePath = path.join(dataDir, "courses.json");

  // Load or initialize Instructors (only the Super Admin profile exists by default; no demo lecturers)
  let memoryInstructors: any[] = [];
  if (fs.existsSync(instructorsFilePath)) {
    try {
      const saved = JSON.parse(fs.readFileSync(instructorsFilePath, "utf8"));
      if (Array.isArray(saved) && saved.length > 0) {
        memoryInstructors = saved;
      }
    } catch (e) {
      console.warn("Failed reading instructors.json:", e);
    }
  }
  if (memoryInstructors.length === 0) {
    memoryInstructors = [
      {
        id: 'inst-ibrahim',
        name: 'Ibrahim Mohammed',
        email: 'ibrahim7mohammdd@gmail.com',
        // No password stored here: the super admin signs in with SUPERADMIN_PASSWORD from the environment.
        roleTitle: 'Super Admin',
        avatar: '',
        fee: 0,
        telebirrAccount: '',
        telebirrAccountName: '',
        cbeAccount: '',
        cbeAccountName: '',
        coursesAddedCount: 0,
        coursesList: [],
        bio: '',
        isSuperAdmin: true,
        isPayableCourseAdder: false,
      }
    ];
    fs.writeFileSync(instructorsFilePath, JSON.stringify(memoryInstructors, null, 2));
  }

  const saveInstructorsToFile = () => {
    try {
      fs.writeFileSync(instructorsFilePath, JSON.stringify(memoryInstructors, null, 2));
    } catch (e) {
      console.error("Error writing instructors.json:", e);
    }
  };

  // Load or initialize Registered Users (High Capacity > 2,000 users)
  let memoryUsers: any[] = [];
  if (fs.existsSync(usersFilePath)) {
    try {
      const saved = JSON.parse(fs.readFileSync(usersFilePath, "utf8"));
      if (Array.isArray(saved)) {
        memoryUsers = saved;
      }
    } catch (e) {
      console.warn("Failed reading users.json:", e);
    }
  }

  // No demo students: accounts are only created by real registrations.

  const saveUsersToFile = () => {
    try {
      fs.writeFileSync(usersFilePath, JSON.stringify(memoryUsers, null, 2));
    } catch (e) {
      console.error("Error writing users.json:", e);
    }
  };

  // Load or initialize Payments
  let pendingPayments: PaymentRecord[] = [];
  if (fs.existsSync(paymentsFilePath)) {
    try {
      const saved = JSON.parse(fs.readFileSync(paymentsFilePath, "utf8"));
      if (Array.isArray(saved)) {
        pendingPayments = saved;
      }
    } catch (e) {
      console.warn("Failed reading payments.json:", e);
    }
  }

  const savePaymentsToFile = () => {
    try {
      fs.writeFileSync(paymentsFilePath, JSON.stringify(pendingPayments, null, 2));
    } catch (e) {
      console.error("Error writing payments.json:", e);
    }
  };

  // Load or initialize Student Testimonials (0-5 stars)
  let memoryTestimonials: any[] = [];
  if (fs.existsSync(testimonialsFilePath)) {
    try {
      const saved = JSON.parse(fs.readFileSync(testimonialsFilePath, "utf8"));
      if (Array.isArray(saved)) {
        memoryTestimonials = saved;
      }
    } catch (e) {
      console.warn("Failed reading testimonials.json:", e);
    }
  }
  // No demo/seed testimonials: the list only ever contains reviews submitted by real, paid students.

  const saveTestimonialsToFile = () => {
    try {
      fs.writeFileSync(testimonialsFilePath, JSON.stringify(memoryTestimonials, null, 2));
    } catch (e) {
      console.error("Error writing testimonials.json:", e);
    }
  };

  // In-memory messages and notifications
  const memoryMessages: any[] = [];
  const memoryNotifications: any[] = [];

  let memoryCourses: any[] = [];
  if (fs.existsSync(coursesFilePath)) {
    try {
      const saved = JSON.parse(fs.readFileSync(coursesFilePath, "utf8"));
      if (Array.isArray(saved)) {
        memoryCourses = saved;
      }
    } catch (e) {
      console.warn("Failed to read courses.json:", e);
    }
  }
  // No demo courses: the catalogue starts empty and is filled from the admin panel.

  // One-time migration: hash plain-text passwords; neutralise known default passwords.
  {
    const WEAK = new Set(['password123', 'admin123', '44017400']);
    let usersDirty = false, instDirty = false;
    for (const u of memoryUsers) {
      if (u.password && !isHashed(u.password)) { u.password = WEAK.has(String(u.password)) ? randomUnusableHash() : hashPassword(String(u.password)); usersDirty = true; }
      if (u.sessionToken) { delete u.sessionToken; usersDirty = true; }
    }
    for (const i of memoryInstructors) {
      if (i.password && !isHashed(i.password)) { i.password = WEAK.has(String(i.password)) ? randomUnusableHash() : hashPassword(String(i.password)); instDirty = true; }
      if (i.sessionToken) { delete i.sessionToken; instDirty = true; }
    }
    if (usersDirty) { saveUsersToFile(); console.log('🔐 Migrated stored user passwords to scrypt hashes.'); }
    if (instDirty) { saveInstructorsToFile(); console.log('🔐 Migrated stored instructor passwords to scrypt hashes.'); }
  }

  let isPgAvailable = false;
  const initPostgres = async () => {
    try {
      const client = await pool.connect();
      try {
        await client.query(`
          CREATE TABLE IF NOT EXISTS instructors (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            role_title TEXT NOT NULL DEFAULT 'Course Adder • Subject Specialist',
            avatar TEXT,
            fee NUMERIC(10, 2) NOT NULL DEFAULT 200.00,
            telebirr_account TEXT,
            telebirr_account_name TEXT,
            cbe_account TEXT,
            cbe_account_name TEXT,
            bio TEXT,
            is_super_admin BOOLEAN NOT NULL DEFAULT FALSE,
            is_payable_course_adder BOOLEAN NOT NULL DEFAULT TRUE,
            courses_added_count INT NOT NULL DEFAULT 0,
            courses_list JSONB NOT NULL DEFAULT '[]'::jsonb,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );

          CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            uid TEXT UNIQUE,
            email TEXT NOT NULL UNIQUE,
            password TEXT NOT NULL,
            name TEXT NOT NULL,
            uni_id TEXT,
            age INT DEFAULT 21,
            phone TEXT,
            avatar TEXT NOT NULL DEFAULT '0',
            role TEXT NOT NULL DEFAULT 'student',
            joined_date TEXT NOT NULL,
            enrolled_course_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
            course_progress JSONB NOT NULL DEFAULT '{}'::jsonb,
            completed_material_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
            location TEXT,
            plan TEXT NOT NULL DEFAULT 'none',
            payment_status TEXT NOT NULL DEFAULT 'unpaid',
            paid_amount NUMERIC(10, 2) DEFAULT 0.00,
            is_premium BOOLEAN NOT NULL DEFAULT FALSE,
            instructor_id TEXT,
            instructor_name TEXT,
            telebirr_txn_id TEXT,
            active_session_token TEXT,
            gpa_goal TEXT DEFAULT '3.5',
            email_reminder_preference TEXT DEFAULT 'none',
            last_gpa_email_sent_at TEXT,
            gpa_courses JSONB NOT NULL DEFAULT '[]'::jsonb,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );

          CREATE TABLE IF NOT EXISTS courses (
            id SERIAL PRIMARY KEY,
            title TEXT NOT NULL,
            category TEXT NOT NULL,
            description TEXT NOT NULL,
            instructor TEXT NOT NULL,
            instructor_id TEXT,
            instructor_bio TEXT NOT NULL DEFAULT '',
            instructor_avatar TEXT,
            rating TEXT NOT NULL DEFAULT '4.8',
            students INT NOT NULL DEFAULT 0,
            color TEXT NOT NULL DEFAULT 'blue',
            price TEXT NOT NULL DEFAULT '200 ETB',
            numeric_price NUMERIC(10, 2) DEFAULT 200.00,
            is_published BOOLEAN NOT NULL DEFAULT TRUE,
            lessons JSONB NOT NULL DEFAULT '[]'::jsonb,
            materials JSONB NOT NULL DEFAULT '[]'::jsonb,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );

          CREATE TABLE IF NOT EXISTS payment_receipts (
            id TEXT PRIMARY KEY,
            student_id TEXT NOT NULL,
            student_email TEXT NOT NULL,
            plan TEXT NOT NULL DEFAULT 'Semester',
            amount NUMERIC(10, 2) NOT NULL DEFAULT 200.00,
            transaction_id TEXT NOT NULL UNIQUE,
            receipt_url TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending',
            payment_method TEXT NOT NULL DEFAULT 'telebirr',
            target_instructor_id TEXT NOT NULL,
            target_instructor_name TEXT NOT NULL,
            rejection_reason TEXT,
            reviewed_by TEXT,
            reviewed_at TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );

          CREATE TABLE IF NOT EXISTS enrollments (
            id SERIAL PRIMARY KEY,
            user_id TEXT NOT NULL,
            course_id INT NOT NULL,
            instructor_id TEXT,
            plan_type TEXT NOT NULL DEFAULT 'semester',
            is_active BOOLEAN NOT NULL DEFAULT TRUE,
            enrolled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            expires_at TIMESTAMPTZ
          );

          CREATE TABLE IF NOT EXISTS device_sessions (
            id SERIAL PRIMARY KEY,
            user_id TEXT NOT NULL,
            user_email TEXT NOT NULL,
            session_token TEXT NOT NULL UNIQUE,
            ip_address TEXT,
            user_agent TEXT,
            is_active BOOLEAN NOT NULL DEFAULT TRUE,
            last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );

          CREATE TABLE IF NOT EXISTS messages (
            id SERIAL PRIMARY KEY,
            sender TEXT NOT NULL,
            text TEXT NOT NULL,
            time TEXT NOT NULL,
            sender_avatar TEXT NOT NULL,
            is_me BOOLEAN NOT NULL DEFAULT FALSE,
            channel_id TEXT NOT NULL DEFAULT 'admin',
            user_id TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );

          CREATE TABLE IF NOT EXISTS notifications (
            id SERIAL PRIMARY KEY,
            title TEXT NOT NULL,
            message TEXT NOT NULL,
            type TEXT NOT NULL DEFAULT 'info',
            time TEXT NOT NULL,
            read BOOLEAN NOT NULL DEFAULT FALSE,
            user_id TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
        `);
        console.log("✅ PostgreSQL schema verified & synchronized.");
        return true;
      } finally {
        client.release();
      }
    } catch (e: any) {
      console.log("ℹ️ PostgreSQL database is not connected yet (running with local persistent storage):", e.message);
      return false;
    }
  };

  initPostgres().then(avail => {
    isPgAvailable = avail;
  });

  // -------------------------------------------------------------
  // POSTGRES DB ENDPOINTS WITH MEMORY FALLBACK
  // -------------------------------------------------------------

  // 1. User Sync (Fetch or Create if and only if registration context)
  app.post("/api/users/sync", requireAuth, async (req: any, res) => {
    try {
      // Identity always comes from the verified session, never from the request body.
      const a: AuthCtx = req.auth;
      const rec = a.record || memoryUsers.find(u => String(u.uid) === a.uid);
      if (a.kind === 'student' && rec) return res.json({ success: true, user: sanitizeUser(rec) });
      return res.json({ success: true, user: { id: a.id, uid: a.uid, email: a.email, role: a.role, name: rec?.name || a.email } });
    } catch (err: any) {
      console.error("Syncing user error:", err);
      return res.status(500).json({ error: "Failed to sync user." });
    }
  });

  // 2. User Update (own profile only; staff may update any student, including plan / payment status)
  app.post("/api/users/update", requireAuth, async (req: any, res) => {
    try {
      const a: AuthCtx = req.auth;
      const { uid, name, avatar, enrolledCourseIds, courseProgress, completedMaterialIds, phone, location, plan, paymentStatus, gpaGoal, emailReminderPreference, lastGpaEmailSentAt, gpaCourses } = req.body;
      if (!uid) {
        return res.status(400).json({ error: "Missing uid field for update target." });
      }
      if (!isStaff(a) && !sameUser(a, uid)) {
        return res.status(403).json({ error: "You can only update your own profile." });
      }

      const updateFields: any = {};
      if (name !== undefined) updateFields.name = String(name).slice(0, 120);
      if (avatar !== undefined) updateFields.avatar = avatar;
      if (enrolledCourseIds !== undefined) updateFields.enrolledCourseIds = enrolledCourseIds;
      if (courseProgress !== undefined) updateFields.courseProgress = courseProgress;
      if (completedMaterialIds !== undefined) updateFields.completedMaterialIds = completedMaterialIds;
      if (phone !== undefined) updateFields.phone = phone;
      if (location !== undefined) updateFields.location = location;
      if (isStaff(a)) {
        // Only staff may change billing state; students must go through receipt approval.
        if (plan !== undefined) updateFields.plan = plan;
        if (paymentStatus !== undefined) updateFields.paymentStatus = paymentStatus;
      }
      if (gpaGoal !== undefined) updateFields.gpaGoal = String(gpaGoal);
      if (emailReminderPreference !== undefined) updateFields.emailReminderPreference = emailReminderPreference;
      if (lastGpaEmailSentAt !== undefined) updateFields.lastGpaEmailSentAt = lastGpaEmailSentAt;
      if (gpaCourses !== undefined) updateFields.gpaCourses = gpaCourses;

      const userIdx = memoryUsers.findIndex(u => String(u.uid) === String(uid) || String(u.id) === String(uid));
      if (userIdx === -1) {
        return res.status(404).json({ error: "User not found." });
      }
      memoryUsers[userIdx] = { ...memoryUsers[userIdx], ...updateFields };
      saveUsersToFile();
      let updatedUser = memoryUsers[userIdx];

      if (isPgAvailable && Object.keys(updateFields).length > 0) {
        try {
          const [dbUpdated] = await db.update(users).set(updateFields).where(eq(users.uid, String(updatedUser.uid || uid))).returning();
          if (dbUpdated) updatedUser = { ...updatedUser, ...dbUpdated };
        } catch (dbErr: any) {
          console.warn("PostgreSQL user update skipped:", dbErr.message);
        }
      }

      return res.json({ success: true, user: sanitizeUser(updatedUser) });
    } catch (err: any) {
      console.error("Updating user error:", err);
      return res.status(500).json({ error: "Failed to update profile." });
    }
  });

  // 3. Telebirr simulated core checkout API
  app.post("/api/telebirr/pay", (_req, res) => {
    // The old endpoint "approved" any request without moving money. Payments now require a receipt
    // that a course adder / super admin approves (POST /api/payments/upload-receipt).
    return res.status(410).json({ success: false, error: "Instant simulated payment is disabled. Please submit your Telebirr/CBE receipt in the Membership tab and wait for approval." });
  });

  // 4. Chat messages
  app.get("/api/messages/all/:uid", requireAuth, async (req: any, res) => {
    try {
      const { uid } = req.params;
      if (!isStaff(req.auth) && !sameUser(req.auth, uid)) return res.status(403).json({ error: "Forbidden" });
      let allMsgs = [];
      if (isPgAvailable) {
        try {
          allMsgs = await db.select().from(messages).where(
            or(
              eq(messages.channelId, "announcements"),
              eq(messages.channelId, "notices"),
              eq(messages.userId, uid)
            )
          );
        } catch (dbErr: any) {
          allMsgs = memoryMessages.filter(m =>
            m.channelId === "announcements" ||
            m.channelId === "notices" ||
            m.userId === uid
          );
        }
      } else {
        allMsgs = memoryMessages.filter(m =>
          m.channelId === "announcements" ||
          m.channelId === "notices" ||
          m.userId === uid
        );
      }
      // Sort message threads chronologically by database insert sequence
      allMsgs.sort((a, b) => (a.id || 0) - (b.id || 0));
      return res.json({ success: true, messages: allMsgs });
    } catch (err: any) {
      console.error("Error fetching message threads:", err);
      return res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/messages/send", requireAuth, async (req: any, res) => {
    try {
      const { sender, text, senderAvatar, channelId, userId, isMe } = req.body;
      if (!isStaff(req.auth) && userId && !sameUser(req.auth, userId)) return res.status(403).json({ error: "Forbidden" });
      if (!isStaff(req.auth) && channelId && ["announcements", "notices"].includes(String(channelId))) return res.status(403).json({ error: "Only staff can post announcements." });
      const msgValues = {
        sender,
        text,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        senderAvatar,
        channelId: channelId || 'admin',
        userId: userId || null,
        isMe: isMe || false
      };

      let newMsg = null;
      if (isPgAvailable) {
        try {
          const [dbMsg] = await db.insert(messages).values(msgValues).returning();
          newMsg = dbMsg;
        } catch (dbErr: any) {
          const memoryMsg = {
            id: Math.floor(Date.now() + Math.random() * 100),
            ...msgValues
          };
          memoryMessages.push(memoryMsg);
          newMsg = memoryMsg;
        }
      } else {
        const memoryMsg = {
          id: Math.floor(Date.now() + Math.random() * 100),
          ...msgValues
        };
        memoryMessages.push(memoryMsg);
        newMsg = memoryMsg;
      }

      return res.json({ success: true, message: newMsg });
    } catch (err: any) {
      console.error("Error creating message:", err);
      return res.status(500).json({ error: err.message });
    }
  });

  // 5. Notifications sync
  app.get("/api/notifications/all/:uid", requireAuth, async (req: any, res) => {
    try {
      const { uid } = req.params;
      if (!isStaff(req.auth) && !sameUser(req.auth, uid)) return res.status(403).json({ error: "Forbidden" });
      let notifs = [];
      if (isPgAvailable) {
        try {
          notifs = await db.select().from(notifications).where(
            or(
              eq(notifications.userId, uid),
              eq(notifications.userId, "")
            )
          );
        } catch (dbErr: any) {
          notifs = memoryNotifications.filter(n => n.userId === uid || n.userId === "");
        }
      } else {
        notifs = memoryNotifications.filter(n => n.userId === uid || n.userId === "");
      }
      // Sort notification history descending
      notifs.sort((a, b) => (b.id || 0) - (a.id || 0));
      return res.json({ success: true, notifications: notifs });
    } catch (err: any) {
      console.error("Error fetching notifications:", err);
      return res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/notifications/create", requireRole("admin", "superadmin"), async (req, res) => {
    try {
      const { title, message: notiMsg, type, userId } = req.body;
      const notiValues = {
        title,
        message: notiMsg,
        type: type || 'info',
        time: "Just now",
        userId: userId || "",
        read: false
      };

      let newNoti = null;
      if (isPgAvailable) {
        try {
          const [dbNoti] = await db.insert(notifications).values(notiValues).returning();
          newNoti = dbNoti;
        } catch (dbErr: any) {
          const memoryNoti = {
            id: Math.floor(Date.now() + Math.random() * 100),
            ...notiValues
          };
          memoryNotifications.push(memoryNoti);
          newNoti = memoryNoti;
        }
      } else {
        const memoryNoti = {
          id: Math.floor(Date.now() + Math.random() * 100),
          ...notiValues
        };
        memoryNotifications.push(memoryNoti);
        newNoti = memoryNoti;
      }
      return res.json({ success: true, notification: newNoti });
    } catch (err: any) {
      console.error("Error creating notification:", err);
      return res.status(500).json({ error: err.message });
    }
  });

  // 6. Real dynamic courses fetch & write from persistent storage & PG DATABASE
  app.get("/api/courses/all", async (req, res) => {
    try {
      let allCourses: any[] = [];
      if (memoryCourses && memoryCourses.length > 0) {
        allCourses = memoryCourses;
      } else if (isPgAvailable) {
        try {
          allCourses = await db.select().from(courses);
        } catch (dbErr: any) {
          allCourses = memoryCourses;
        }
      }

      if (!allCourses) allCourses = [];

      return res.json({ success: true, courses: allCourses });
    } catch (err: any) {
      console.error("Error fetching courses from database:", err);
      return res.status(500).json({ error: err.message || "Failed to load courses." });
    }
  });

  app.post("/api/courses/save-all", requireRole("admin", "superadmin"), async (req, res) => {
    try {
      const { coursesList } = req.body;
      if (!Array.isArray(coursesList)) {
        return res.status(400).json({ error: "Invalid payload: coursesList must be an array" });
      }

      const auth: AuthCtx = (req as any).auth;
      const isSuper = auth.role === 'superadmin';
      const ownsCourse = (c: any) => c && (String(c.instructorId || '') === auth.id || (!c.instructorId && c.instructor && auth.record && c.instructor === auth.record.name));

      const normalize = (item: any, index: number) => ({
        id: item.id || (index + 1),
        title: item.title,
        category: item.category,
        description: item.description,
        instructor: item.instructor,
        instructorBio: item.instructorBio || '',
        instructorId: item.instructorId,
        instructorAvatar: item.instructorAvatar,
        rating: String(item.rating || '4.8'),
        students: parseInt(item.students) || 0,
        color: item.color || 'blue',
        price: item.price || '$0.00',
        lessons: item.lessons || [],
        materials: item.materials || []
      });

      if (isSuper) {
        memoryCourses = coursesList.map(normalize);
      } else {
        // Course adders may only create / edit / delete their OWN courses; everyone else's stay untouched.
        const existingById = new Map(memoryCourses.map((c: any) => [String(c.id), c]));
        const incomingMine = new Map<string, any>();
        coursesList.forEach((item: any, idx: number) => {
          const prev = existingById.get(String(item.id));
          if (prev && !ownsCourse(prev)) return; // someone else's course: ignore changes
          const n: any = normalize(item, idx);
          n.instructorId = auth.id;                 // can't hand a course to another instructor
          if (auth.record?.name) n.instructor = auth.record.name;
          if (prev) { n.students = prev.students; n.rating = prev.rating; } // server-owned stats
          incomingMine.set(String(n.id), n);
        });
        const kept = memoryCourses.filter((c: any) => !ownsCourse(c));
        memoryCourses = [...kept, ...incomingMine.values()];
      }

      // Write to persistent JSON storage file
      try {
        fs.writeFileSync(coursesFilePath, JSON.stringify(memoryCourses, null, 2));
      } catch (fErr) {
        console.warn("Failed to write courses.json:", fErr);
      }

      if (isPgAvailable) {
        try {
          // All-or-nothing: a failure midway must not leave the table empty.
          await db.transaction(async (tx) => {
            await tx.delete(courses);
            for (const item of memoryCourses) {
              await tx.insert(courses).values({
                title: item.title,
                category: item.category,
                description: item.description,
                instructor: item.instructor,
                instructorBio: item.instructorBio || '',
                rating: item.rating,
                students: item.students,
                color: item.color,
                price: item.price,
                lessons: item.lessons,
                materials: item.materials
              });
            }
          });
        } catch (dbErr: any) {
          console.warn("PostgreSQL course sync failed (JSON copy kept):", dbErr.message);
        }
      }

      return res.json({ success: true, courses: memoryCourses });
    } catch (err: any) {
      console.error("Failed to save courses:", err);
      return res.status(500).json({ error: err.message || "Failed to save courses." });
    }
  });

  // Dedicated Course File & Video Asset Upload (Multer disk storage)
  app.post("/api/courses/upload-asset", requireRole("admin", "superadmin"), upload.single("file"), (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No physical file was uploaded." });
      }

      const fileUrl = `/uploads/${req.file.filename}`;
      const sizeInMB = (req.file.size / (1024 * 1024)).toFixed(2);

      console.log(`[Courses] Asset uploaded: ${req.file.originalname} -> ${fileUrl} (${sizeInMB} MB)`);
      return res.json({
        success: true,
        fileUrl,
        filename: req.file.originalname,
        storedFilename: req.file.filename,
        size: `${sizeInMB} MB`,
        mimetype: req.file.mimetype
      });
    } catch (err: any) {
      console.error("[Courses] Asset upload error:", err);
      return res.status(500).json({ error: err.message || "Failed to store uploaded asset." });
    }
  });

  // Native File Download with Content-Disposition attachment header
  app.get("/api/courses/download", (req, res) => {
    try {
      const fileParam = (req.query.file as string) || '';
      const nameParam = (req.query.name as string) || '';

      if (!fileParam) {
        return res.status(400).send("File query parameter required.");
      }

      const safeBase = path.basename(fileParam);
      const ext = path.extname(safeBase).toLowerCase();

      // Enforce strict restriction: No downloading of video files
      if (['.mp4', '.mov', '.avi', '.mkv', '.webm', '.m4v', '.ogg'].includes(ext)) {
        return res.status(403).send("Video downloading is strictly restricted on this platform.");
      }

      // External URLs are never proxied or redirected (prevents open-redirect abuse).
      if (/^[a-z][a-z0-9+.-]*:/i.test(fileParam) || fileParam.startsWith("//")) {
        return res.status(400).send("Only files stored on this server can be downloaded here.");
      }
      const targetPath = path.join(uploadsDir, safeBase);
      const downloadName = nameParam.trim() || safeBase;

      if (fs.existsSync(targetPath)) {
        return res.download(targetPath, downloadName);
      } else {
        return res.status(404).send("Requested file is not stored on local server storage.");
      }
    } catch (err: any) {
      console.error("[Courses] Download stream error:", err);
      return res.status(500).send("Failed to stream requested file download.");
    }
  });

  // Atomic Lesson Addition & Persistence
  app.post("/api/courses/add-lesson", requireRole("admin", "superadmin"), async (req, res) => {
    try {
      const { courseId, lesson } = req.body;
      if (!courseId || !lesson) {
        return res.status(400).json({ error: "courseId and lesson payload are required." });
      }

      const targetIdx = memoryCourses.findIndex((c) => String(c.id) === String(courseId));
      if (targetIdx === -1) {
        return res.status(404).json({ error: `Course with id ${courseId} not found.` });
      }

      const currentCourse = memoryCourses[targetIdx];
      {
        const a: AuthCtx = (req as any).auth;
        const mine = String(currentCourse.instructorId || '') === a.id || (!currentCourse.instructorId && a.record && currentCourse.instructor === a.record.name);
        if (a.role !== 'superadmin' && !mine) return res.status(403).json({ error: "You can only add content to your own courses." });
      }
      const lessons = currentCourse.lessons || [];
      const updatedLesson = {
        ...lesson,
        id: lesson.id || Date.now()
      };
      currentCourse.lessons = [...lessons, updatedLesson];
      memoryCourses[targetIdx] = currentCourse;

      // Persist to disk
      try {
        fs.writeFileSync(coursesFilePath, JSON.stringify(memoryCourses, null, 2));
      } catch (fErr) {
        console.warn("Failed to write updated courses.json on add-lesson:", fErr);
      }

      return res.json({ success: true, courses: memoryCourses, addedLesson: updatedLesson });
    } catch (err: any) {
      console.error("[Courses] add-lesson error:", err);
      return res.status(500).json({ error: err.message || "Failed to persist lesson." });
    }
  });

  // Atomic Material Addition & Persistence
  app.post("/api/courses/add-material", requireRole("admin", "superadmin"), async (req, res) => {
    try {
      const { courseId, material } = req.body;
      if (!courseId || !material) {
        return res.status(400).json({ error: "courseId and material payload are required." });
      }

      const targetIdx = memoryCourses.findIndex((c) => String(c.id) === String(courseId));
      if (targetIdx === -1) {
        return res.status(404).json({ error: `Course with id ${courseId} not found.` });
      }

      const currentCourse = memoryCourses[targetIdx];
      {
        const a: AuthCtx = (req as any).auth;
        const mine = String(currentCourse.instructorId || '') === a.id || (!currentCourse.instructorId && a.record && currentCourse.instructor === a.record.name);
        if (a.role !== 'superadmin' && !mine) return res.status(403).json({ error: "You can only add content to your own courses." });
      }
      const materials = currentCourse.materials || [];
      const updatedMaterial = {
        ...material,
        id: material.id || Date.now()
      };
      currentCourse.materials = [...materials, updatedMaterial];
      memoryCourses[targetIdx] = currentCourse;

      // Persist to disk
      try {
        fs.writeFileSync(coursesFilePath, JSON.stringify(memoryCourses, null, 2));
      } catch (fErr) {
        console.warn("Failed to write updated courses.json on add-material:", fErr);
      }

      return res.json({ success: true, courses: memoryCourses, addedMaterial: updatedMaterial });
    } catch (err: any) {
      console.error("[Courses] add-material error:", err);
      return res.status(500).json({ error: err.message || "Failed to persist material." });
    }
  });


  // -------------------------------------------------------------
  // AI INTEGRATION CHAT ENDPOINT
  // -------------------------------------------------------------
  app.post("/api/gemini/chat", requireAuth, aiLimiter, async (req, res) => {
    try {
      const { message, history } = req.body;
      if (typeof message !== "string" || !message.trim() || message.length > 4000) {
        return res.status(400).json({ error: "Message must be 1-4000 characters." });
      }
      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey) {
        console.warn("GEMINI_API_KEY environment variable is missing on server side.");
        return res.json({
          text: "⚠️ LearnHub AI message proxy initialized, but GEMINI_API_KEY is not configured in Settings > Secrets. Here is a helpful response: Make sure you compile study resources and set your API keys! To proceed, you can ask about your syllabus and study timers."
        });
      }

      const ai = new GoogleGenAI({
        apiKey: apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const systemInstruction = `You are "LearnHub AI Smart Tutor", a supportive, professional, and knowledgeable academic tutor for students in our digital Learning Management System.
The student is currently stuck or seeking study assistance.
Your job is to:
1. Explain academic concepts clearly with step-by-step reasoning.
2. Provide code or design examples in a concise, eye-safe structured layout.
3. Be encouraging, guide the user on how they can solve their query, and check in on their learning.
4. Keep the content brief and highly relevant, to prevent token overflow.
`;

      const contents = Array.isArray(history) && history.length > 0
        ? [...history.slice(-20), { role: "user", parts: [{ text: message }] }]
        : [{ role: "user", parts: [{ text: message }] }];

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents,
        config: {
          systemInstruction,
        }
      });

      const textOutput = response.text || "I was unable to formulate an answer. Could you please rephrase your academic query?";
      return res.json({ text: textOutput });
    } catch (err: any) {
      console.error("Gemini API error:", err);
      return res.status(500).json({ error: "The AI tutor is temporarily unavailable. Please try again." });
    }
  });


  // -------------------------------------------------------------
  // SEND OTP
  // -------------------------------------------------------------
  app.post("/api/auth/send-otp", otpSendLimiter, async (req, res) => {
    try {
      const email = String(req.body.email || "")
        .trim()
        .toLowerCase();

      if (!email) {
        return res.status(400).json({
          success: false,
          message: "Email address is required.",
        });
      }

      // Basic email validation
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!emailRegex.test(email)) {
        return res.status(400).json({
          success: false,
          message: "Please enter a valid email address.",
        });
      }

      // Generate 6-digit OTP
      const otpCode = randomCode(6);

      // Save OTP for 10 minutes
      activeOtps[email] = {
        code: otpCode,
        expiresAt: Date.now() + 10 * 60 * 1000,
        attempts: 0,
      };

      const emailHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>AduLearn Email Verification</title>
</head>

<body style="
  margin:0;
  padding:0;
  background:#f4f7fb;
  font-family:Arial,Helvetica,sans-serif;
">

  <div style="
    max-width:560px;
    margin:40px auto;
    background:#ffffff;
    border-radius:18px;
    overflow:hidden;
    box-shadow:0 10px 35px rgba(0,0,0,0.08);
  ">

    <!-- Header -->
    <div style="
      background:linear-gradient(135deg,#4f46e5,#3730a3);
      padding:35px 25px;
      text-align:center;
      color:white;
    ">
      <h1 style="
        margin:0;
        font-size:28px;
        font-weight:800;
      ">
        AduLearn
      </h1>

      <p style="
        margin:8px 0 0;
        font-size:14px;
        opacity:.9;
      ">
        Email Verification
      </p>
    </div>

    <!-- Content -->
    <div style="
      padding:40px 30px;
      text-align:center;
    ">

      <h2 style="
        margin:0 0 12px;
        color:#1e293b;
        font-size:22px;
      ">
        Verify your email
      </h2>

      <p style="
        color:#64748b;
        font-size:15px;
        line-height:1.6;
        margin-bottom:28px;
      ">
        Welcome to AduLearn! Use the verification code below
        to complete your registration.
      </p>

      <!-- OTP -->
      <div style="
        display:inline-block;
        background:#f1f5ff;
        border:2px dashed #6366f1;
        border-radius:14px;
        padding:18px 35px;
        margin:10px 0 25px;
      ">

        <span style="
          font-family:monospace;
          font-size:38px;
          font-weight:800;
          letter-spacing:8px;
          color:#4338ca;
        ">
          ${otpCode}
        </span>

      </div>

      <p style="
        color:#64748b;
        font-size:13px;
        line-height:1.5;
      ">
        This verification code expires in
        <strong>10 minutes</strong>.
      </p>

      <p style="
        color:#94a3b8;
        font-size:12px;
        margin-top:25px;
      ">
        If you did not create an AduLearn account,
        you can safely ignore this email.
      </p>

    </div>

    <!-- Footer -->
    <div style="
      background:#f8fafc;
      padding:20px;
      text-align:center;
      border-top:1px solid #e2e8f0;
    ">

      <p style="
        margin:0;
        color:#64748b;
        font-size:12px;
      ">
        © ${new Date().getFullYear()} AduLearn
      </p>

      <p style="
        margin:6px 0 0;
        color:#94a3b8;
        font-size:11px;
      ">
        Secure student learning platform
      </p>

    </div>

  </div>

</body>
</html>
`;

      const fromAddress = `"AduLearn" <${smtpUser}>`;

      try {
        await otpTransporter.sendMail({
          from: fromAddress,
          to: email,
          subject: "Your AduLearn Verification Code",
          text: `Your AduLearn verification code is ${otpCode}. It expires in 10 minutes.`,
          html: emailHtml,
        });

        console.log(`✅ OTP email sent to ${email}`);
        if (!hasSmtpConfigured && process.env.NODE_ENV !== 'production') console.log(`[DEV ONLY] OTP for ${email}: ${otpCode}`);
      } catch (mailErr: any) {
        console.warn(`[OTP Mail Service] Notice while sending to ${email}:`, mailErr.message);
      }

      // NEVER return the OTP to frontend
      return res.json({
        success: true,
        message: "Verification code sent to your email.",
      });

    } catch (error: any) {
      console.error("❌ OTP email error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to send verification email.",
      });
    }
  });


  // -------------------------------------------------------------
  // VERIFY OTP
  // -------------------------------------------------------------
  app.post("/api/auth/verify-otp", otpVerifyLimiter, async (req, res) => {
    try {
      const email = String(req.body.email || "")
        .trim()
        .toLowerCase();

      const otp = String(req.body.otp || "").trim();

      if (!email || !otp) {
        return res.status(400).json({
          success: false,
          message: "Email and OTP are required.",
        });
      }

      if (!/^\d{6}$/.test(otp)) {
        return res.status(400).json({
          success: false,
          message: "OTP must contain 6 digits.",
        });
      }

      const record = activeOtps[email];

      if (!record) {
        return res.status(400).json({
          success: false,
          message: "No active verification code. Please request a new one.",
        });
      }

      // Expired
      if (Date.now() > record.expiresAt) {
        delete activeOtps[email];

        return res.status(400).json({
          success: false,
          message: "Verification code expired. Please request a new one.",
        });
      }

      // Limit attempts
      record.attempts++;

      if (record.attempts > 5) {
        delete activeOtps[email];

        return res.status(429).json({
          success: false,
          message: "Too many incorrect attempts. Please request a new code.",
        });
      }

      // Wrong OTP
      if (record.code !== otp) {
        return res.status(400).json({
          success: false,
          message: "Incorrect verification code.",
        });
      }

      // Correct OTP
      delete activeOtps[email];

      console.log(`✅ Email verified: ${email}`);

      verifiedEmails[email] = Date.now() + 30 * 60 * 1000;
      return res.json({
        success: true,
        verified: true,
        message: "Email verified successfully.",
      });

    } catch (error: any) {
      console.error("❌ OTP verification error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to verify email.",
      });
    }
  });

  /* ------------------------------------------
     ROUTE B: Upload Telebirr or CBE Receipt Screenshot (targeted to Course Adder)
     ------------------------------------------ */
  app.post('/api/payments/upload-receipt', requireAuth, imageUpload.single('receiptScreenshot'), async (req: any, res) => {
    try {
      const { 
        plan, 
        amount, 
        transactionId, 
        targetInstructorId,
        targetInstructorName,
        paymentMethod
      } = req.body;
      const receiptPath = req.file ? `/uploads/${req.file.filename}` : '';
      // Identity comes from the session, not from the form.
      const studentId = req.auth.uid;
      const studentEmail = req.auth.email;
      if (!transactionId || !String(transactionId).trim()) {
        return res.status(400).json({ success: false, message: 'Transaction ID is required.' });
      }
      if (pendingPayments.some(p => String(p.transactionId).trim().toLowerCase() === String(transactionId).trim().toLowerCase() && p.status !== 'rejected')) {
        if (req.file) fs.unlink(req.file.path, () => {});
        return res.status(409).json({ success: false, message: 'This transaction ID was already submitted.' });
      }

      // Price is decided by the server, never by the client.
      const numericAmount = String(plan).toLowerCase().includes('year') ? 500 : (Number(memoryInstructors.find(i => i.id === targetInstructorId)?.fee) || 200);
      const payableFallback = memoryInstructors.find(i => !i.isSuperAdmin && i.email?.toLowerCase() !== 'ibrahim7mohammdd@gmail.com' && i.isPayableCourseAdder !== false) || memoryInstructors.find(i => i.isSuperAdmin);
      const targetInstructorIdFinal = targetInstructorId || payableFallback?.id || 'inst-ibrahim';
      const targetInstructorNameFinal = targetInstructorName || payableFallback?.name || 'AduLearn';

      const paymentRecord: PaymentRecord = {
        _id: 'PAY-' + Date.now() + '-' + Math.floor(1000 + Math.random() * 9000),
        studentId: studentId || 'STU' + Math.floor(10000 + Math.random() * 90000),
        studentEmail: studentEmail || 'student@example.com',
        plan: plan || 'Semester',
        amount: numericAmount,
        transactionId: transactionId || 'TXN' + Math.floor(100000000 + Math.random() * 900000000),
        receiptUrl: receiptPath,
        status: 'pending',
        createdAt: new Date().toISOString(),
        targetInstructorId: targetInstructorIdFinal,
        targetInstructorName: targetInstructorNameFinal,
        paymentMethod: paymentMethod || 'telebirr'
      };

      pendingPayments.unshift(paymentRecord);
      savePaymentsToFile();

      // Sync receipt into PostgreSQL if available
      if (isPgAvailable) {
        try {
          await db.insert(paymentReceipts).values({
            id: paymentRecord._id,
            studentId: paymentRecord.studentId,
            studentEmail: paymentRecord.studentEmail,
            plan: paymentRecord.plan,
            amount: String(paymentRecord.amount),
            transactionId: paymentRecord.transactionId,
            receiptUrl: paymentRecord.receiptUrl,
            status: 'pending',
            paymentMethod: paymentRecord.paymentMethod || 'telebirr',
            targetInstructorId: paymentRecord.targetInstructorId || 'inst-ibrahim',
            targetInstructorName: paymentRecord.targetInstructorName || 'AduLearn'
          }).onConflictDoNothing();
        } catch (dbErr: any) {
          console.warn("PostgreSQL insert receipt error:", dbErr.message);
        }
      }

      // Create a notification for student
      memoryNotifications.unshift({
        id: Math.floor(Date.now() + Math.random() * 100),
        title: '🧾 Payment Receipt Submitted',
        message: `Your payment of ${numericAmount} ETB for ${paymentRecord.plan} Plan (Ref: ${paymentRecord.transactionId}) sent to course adder ${paymentRecord.targetInstructorName} has been submitted for verification.`,
        type: 'info',
        time: 'Just now',
        userId: studentId || '',
        read: false
      });

      console.log(`[Payments] Receipt uploaded for ${studentEmail}: ${paymentRecord._id}, Ref: ${paymentRecord.transactionId}, Instructor: ${paymentRecord.targetInstructorName}`);
      return res.status(200).json({ success: true, message: 'Receipt submitted for verification.', payment: paymentRecord });
    } catch (error: any) {
      console.error("[Payments] Upload error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  });

  // Get instructors directory (public & admin)
  // Never expose password hashes. The public directory also hides login emails.
  const withoutSecrets = (inst: any) => {
    const { password, ...rest } = inst || {};
    return rest;
  };
  const publicInstructor = (inst: any) => {
    const { email, ...rest } = withoutSecrets(inst);
    return rest;
  };

  app.get('/api/instructors', async (_req, res) => {
    return res.json({ success: true, instructors: memoryInstructors.map(publicInstructor) });
  });

  app.get('/api/admin/instructors', requireRole('admin', 'superadmin'), async (_req, res) => {
    return res.json({ success: true, instructors: memoryInstructors.map(withoutSecrets) });
  });

  // Super Admin & Lecturer: Update instructor profile (fee, CBE, Telebirr, avatar, password, etc.)
  app.post('/api/admin/instructors/update', requireRole('superadmin'), async (req, res) => {
    try {
      const { id, fee, cbeAccount, cbeAccountName, telebirrAccount, telebirrAccountName, name, roleTitle, password, avatar } = req.body;
      const instructor = memoryInstructors.find(inst => inst.id === id);
      if (!instructor) {
        return res.status(404).json({ success: false, message: 'Instructor not found.' });
      }
      if (fee !== undefined) instructor.fee = Number(fee);
      if (cbeAccount !== undefined) instructor.cbeAccount = cbeAccount;
      if (cbeAccountName !== undefined) instructor.cbeAccountName = cbeAccountName;
      if (telebirrAccount !== undefined) instructor.telebirrAccount = telebirrAccount;
      if (telebirrAccountName !== undefined) instructor.telebirrAccountName = telebirrAccountName;
      if (name !== undefined) instructor.name = name;
      if (roleTitle !== undefined) instructor.roleTitle = roleTitle;
      if (password !== undefined && String(password).trim().length >= 6) instructor.password = hashPassword(String(password).trim());
      if (avatar !== undefined) instructor.avatar = avatar;

      saveInstructorsToFile();
      return res.json({ success: true, message: 'Instructor profile updated successfully.', instructor: withoutSecrets(instructor) });
    } catch (err: any) {
      return res.status(500).json({ success: false, message: err.message });
    }
  });

  // Upload Profile Picture for Lecturers & Super Admin
  app.post('/api/admin/instructors/upload-avatar', requireRole('superadmin'), imageUpload.single('avatar'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ success: false, message: 'No image file uploaded.' });
      }
      const instructorId = req.body.instructorId;
      const avatarUrl = `/uploads/${req.file.filename}`;

      if (instructorId) {
        const instructor = memoryInstructors.find(inst => inst.id === instructorId);
        if (instructor) {
          instructor.avatar = avatarUrl;
          saveInstructorsToFile();
        }
      }

      return res.json({
        success: true,
        avatarUrl,
        message: 'Profile picture uploaded and saved successfully.'
      });
    } catch (err: any) {
      console.error('[Avatar] Upload error:', err);
      return res.status(500).json({ success: false, message: err.message || 'Failed to upload profile picture.' });
    }
  });

  // Super Admin: Create new Course Adder / Admin
  app.post('/api/admin/instructors/create', requireRole('superadmin'), async (req, res) => {
    try {
      const { name, email, roleTitle, fee, cbeAccount, cbeAccountName, telebirrAccount, telebirrAccountName, bio, password } = req.body;
      const newInst = {
        id: 'inst-' + Date.now(),
        name: name || 'New Instructor',
        email: (email || 'instructor@adulearn.edu.et').trim().toLowerCase(),
        password: hashPassword(password && String(password).trim().length >= 6 ? String(password).trim() : newSessionId().slice(0, 12)),
        roleTitle: roleTitle || 'Course Adder • Subject Specialist',
        avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(name || 'Admin')}`,
        fee: Number(fee) || 200,
        telebirrAccount: telebirrAccount || '0900 000 000',
        telebirrAccountName: telebirrAccountName || name || 'Instructor',
        cbeAccount: cbeAccount || '1000 0000 0000 0',
        cbeAccountName: cbeAccountName || name || 'Instructor',
        coursesAddedCount: 0,
        coursesList: [],
        bio: bio || 'Course creator on AduLearn platform.',
        isSuperAdmin: false,
      };
      memoryInstructors.push(newInst);
      saveInstructorsToFile();
      return res.json({ success: true, message: 'Course Adder created successfully.', instructor: withoutSecrets(newInst) });
    } catch (err: any) {
      return res.status(500).json({ success: false, message: err.message });
    }
  });

  // Super Admin Only: Remove / Delete Course Adder / Admin
  app.post('/api/admin/instructors/delete', requireRole('superadmin'), async (req, res) => {
    try {
      const { id } = req.body;
      if (!id) {
        return res.status(400).json({ success: false, message: 'Instructor ID is required.' });
      }
      const target = memoryInstructors.find(inst => inst.id === id);
      if (!target) {
        return res.status(404).json({ success: false, message: 'Admin not found.' });
      }
      if (target.isSuperAdmin || target.email.toLowerCase() === SUPERADMIN_EMAIL) {
        return res.status(403).json({ success: false, message: 'Cannot remove the primary Super Admin account.' });
      }
      const idx = memoryInstructors.findIndex(inst => inst.id === id);
      if (idx !== -1) {
        memoryInstructors.splice(idx, 1);
        saveInstructorsToFile();
      }
      return res.json({ success: true, message: 'Administrator removed successfully.' });
    } catch (err: any) {
      return res.status(500).json({ success: false, message: err.message });
    }
  });

  // -------------------------------------------------------------
  // SECURE AUTHENTICATION & SINGLE-DEVICE SESSION MANAGEMENT
  // -------------------------------------------------------------

  // Single Device Session Validation Ping
  app.get('/api/auth/validate-session', (req, res) => {
    const a = authenticate(req);
    if (a) return res.json({ valid: true });
    return res.json({
      valid: false,
      message: 'You have been logged out because this account was logged into from another device or your session expired. Only one device is allowed at a time.'
    });
  });

  // User Login: Super Admin, Course Adder / Admin, and Students
  app.post('/api/auth/login', loginLimiter, loginEmailLimiter, async (req, res) => {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        return res.status(400).json({ success: false, message: 'Please provide both email address and password.' });
      }

      const cleanEmail = String(email).trim().toLowerCase();
      const cleanPass = String(password).trim();
      const GENERIC_FAIL = 'Incorrect email or password.';

      // 1. Super Admin (credentials come from environment variables only)
      if (cleanEmail === SUPERADMIN_EMAIL) {
        if (!safeEqual(cleanPass, SUPERADMIN_PASSWORD)) {
          return res.status(401).json({ success: false, message: GENERIC_FAIL });
        }
        const token = issueSession({ email: cleanEmail, record: null });
        const superAdminUser = {
          id: 'super-admin-ibrahim',
          name: 'Ibrahim Mohammed',
          email: SUPERADMIN_EMAIL,
          avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200&auto=format&fit=crop&q=80',
          role: 'superadmin',
          joinedDate: '2026-01-01',
          enrolledCourseIds: [],
          courseProgress: {},
          gpaCourses: [],
          sessionToken: token
        };
        return res.json({ success: true, user: superAdminUser, sessionToken: token });
      }

      // 2. Course Adders / Admins
      const matchedInst = memoryInstructors.find(i => i.email && i.email.toLowerCase() === cleanEmail);
      if (matchedInst) {
        if (!matchedInst.password || !verifyPassword(cleanPass, matchedInst.password)) {
          return res.status(401).json({ success: false, message: GENERIC_FAIL });
        }
        if (!isHashed(matchedInst.password)) matchedInst.password = hashPassword(cleanPass);
        const token = issueSession({ email: cleanEmail, record: matchedInst });
        saveInstructorsToFile();

        const adminUser = {
          id: matchedInst.id,
          name: matchedInst.name,
          email: matchedInst.email,
          avatar: matchedInst.avatar,
          role: 'admin',
          joinedDate: '2026-02-15',
          enrolledCourseIds: [],
          courseProgress: {},
          gpaCourses: [],
          sessionToken: token
        };
        return res.json({ success: true, user: adminUser, sessionToken: token });
      }

      // 3. Students
      const matchedStudent = memoryUsers.find(u => (u.email && u.email.toLowerCase() === cleanEmail));
      if (matchedStudent) {
        if (!matchedStudent.password || !verifyPassword(cleanPass, matchedStudent.password)) {
          return res.status(401).json({ success: false, message: GENERIC_FAIL });
        }
        if (!isHashed(matchedStudent.password)) matchedStudent.password = hashPassword(cleanPass);
        const token = issueSession({ email: cleanEmail, record: matchedStudent });
        saveUsersToFile();

        return res.json({ success: true, user: { ...sanitizeUser(matchedStudent), sessionToken: token }, sessionToken: token });
      }

      return res.status(401).json({ success: false, message: GENERIC_FAIL + ' Students must click "Create student account" to register.' });
    } catch (err: any) {
      console.error('Login error:', err);
      return res.status(500).json({ success: false, message: 'Login failed. Please try again.' });
    }
  });

  // User Register: new students (email must have passed OTP) or staff creating a student
  app.post('/api/auth/register', loginLimiter, async (req, res) => {
    try {
      const { email, password, fullName, uniId, age, phone, plan, instructorId, instructorName } = req.body;
      if (!email) {
        return res.status(400).json({ success: false, message: 'Email is required.' });
      }

      const cleanEmail = String(email).trim().toLowerCase();
      const staff = authenticate(req);
      const byStaff = isStaff(staff);

      if (!byStaff) {
        if (!password || String(password).trim().length < 6) {
          return res.status(400).json({ success: false, message: 'Password must be at least 6 characters long.' });
        }
        const okUntil = verifiedEmails[cleanEmail];
        if (!okUntil || okUntil < Date.now()) {
          return res.status(403).json({ success: false, message: 'Please verify your email with the 6-digit code first.' });
        }
      }
      if (cleanEmail === SUPERADMIN_EMAIL || memoryInstructors.some(i => i.email && i.email.toLowerCase() === cleanEmail)) {
        return res.status(400).json({ success: false, message: 'An account with this email address already exists. Please sign in.' });
      }

      // Check if already registered
      const exists = memoryUsers.some(u => u.email && u.email.toLowerCase() === cleanEmail);
      if (exists) {
        return res.status(400).json({ success: false, message: 'An account with this email address already exists. Please sign in.' });
      }
      const cleanUniId = uniId ? String(uniId).trim().toUpperCase() : '';
      if (cleanUniId && memoryUsers.some(u => u.uniId && String(u.uniId).toUpperCase() === cleanUniId)) {
        return res.status(400).json({ success: false, message: 'This university ID is already registered.' });
      }

      const userId = `student-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
      const selectedPlan = plan === 'yearly' ? 'yearly' : 'semester';
      const paidAmt = selectedPlan === 'yearly' ? 500 : 200;
      const passwordHash = hashPassword(password && String(password).trim().length >= 6 ? String(password).trim() : newSessionId().slice(0, 16));

      const newUser: any = {
        id: userId,
        uid: userId,
        uniId: cleanUniId || `ETS-${Math.floor(1000 + Math.random() * 9000)}/16`,
        name: fullName ? String(fullName).trim().slice(0, 120) : cleanEmail.split('@')[0],
        email: cleanEmail,
        password: passwordHash,
        age: age ? Number(age) || String(age) : 21,
        phone: phone ? String(phone).trim() : '+251 911 000000',
        avatar: (fullName || 'Student').split(' ')[0],
        role: 'student',
        joinedDate: new Date().toISOString().split('T')[0],
        enrolledCourseIds: [],
        courseProgress: {},
        gpaCourses: [],
        plan: selectedPlan,
        instructorId: selectedPlan === 'semester' ? (instructorId || memoryInstructors.find(i => !i.isSuperAdmin && i.isPayableCourseAdder !== false)?.id || 'inst-ace-uni') : undefined,
        instructorName: selectedPlan === 'semester' ? (instructorName || memoryInstructors.find(i => !i.isSuperAdmin && i.isPayableCourseAdder !== false)?.name || 'AduLearn') : undefined,
        paidAmount: paidAmt,
        isPremium: false,
        paymentStatus: 'pending' // waits for payment receipt confirmation
      };

      delete verifiedEmails[cleanEmail];
      memoryUsers.push(newUser);
      // Staff creating an account must not be logged in as the new student
      const token = byStaff ? '' : issueSession({ email: cleanEmail, record: newUser });
      saveUsersToFile();

      // Sync registered student into PostgreSQL if available
      if (isPgAvailable) {
        try {
          await db.insert(users).values({
            id: newUser.id,
            uid: newUser.uid,
            uniId: newUser.uniId,
            name: newUser.name,
            email: newUser.email,
            password: newUser.password,
            age: Number(newUser.age) || 21,
            phone: newUser.phone,
            avatar: newUser.avatar,
            role: newUser.role,
            joinedDate: newUser.joinedDate,
            enrolledCourseIds: [],
            courseProgress: {},
            gpaCourses: [],
            plan: newUser.plan,
            instructorId: newUser.instructorId,
            instructorName: newUser.instructorName,
            paidAmount: String(newUser.paidAmount),
            isPremium: newUser.isPremium,
            paymentStatus: newUser.paymentStatus,
            activeSessionToken: ''
          }).onConflictDoNothing();
        } catch (dbErr: any) {
          console.warn("PostgreSQL insert user error:", dbErr.message);
        }
      }

      return res.status(201).json({ success: true, user: { ...sanitizeUser(newUser), ...(token ? { sessionToken: token } : {}) }, sessionToken: token });
    } catch (err: any) {
      console.error('Register error:', err);
      return res.status(500).json({ success: false, message: 'Registration failed. Please try again.' });
    }
  });

  // -------------------------------------------------------------
  // FORGOT PASSWORD & 4-DIGIT VERIFICATION FLOW
  // -------------------------------------------------------------

  // Step 1: Check if registered and send 4-digit code via HTML email
  app.post('/api/auth/forgot-password', otpSendLimiter, async (req, res) => {
    try {
      const email = String(req.body.email || '').trim().toLowerCase();
      if (!email) {
        return res.status(400).json({ success: false, message: 'Please enter your email address.' });
      }

      // Cross-check whether email exists in the system or not
      const isSuperAdmin = false; // super admin password is managed via SUPERADMIN_PASSWORD, not email reset
      const isInstructor = memoryInstructors.some(i => i.email && i.email.toLowerCase() === email);
      const isStudent = memoryUsers.some(u => u.email && u.email.toLowerCase() === email);

      if (!isSuperAdmin && !isInstructor && !isStudent) {
        // Same response as success so the endpoint can't be used to discover registered emails.
        return res.json({ success: true, message: 'If this email is registered, a 4-digit verification code has been sent to it.' });
      }

      // Generate secure 4-digit code
      const code4 = randomCode(4);
      otpAttemptsReset[email] = 0;
      activePasswordResets[email] = {
        code: code4,
        expiresAt: Date.now() + 15 * 60 * 1000 // 15 mins expiry
      };

      const emailHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>AduLearn Password Reset Code</title>
</head>
<body style="margin:0;padding:0;background:#0b0f19;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f1f5f9;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#0b0f19;padding:30px 10px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width:540px;background:#131b2e;border:1px solid #1e293b;border-radius:20px;overflow:hidden;box-shadow:0 25px 50px -12px rgba(0,0,0,0.6);">
          <!-- Header Banner -->
          <tr>
            <td style="background:linear-gradient(135deg,#4f46e5,#7c3aed);padding:36px 24px;text-align:center;">
              <h1 style="margin:0;font-size:26px;font-weight:800;color:#ffffff;letter-spacing:-0.5px;">AduLearn Platform</h1>
              <p style="margin:6px 0 0;font-size:14px;color:#c7d2fe;font-weight:500;">Single-Device Verified Security</p>
            </td>
          </tr>
          <!-- Main Content -->
          <tr>
            <td style="padding:36px 30px;text-align:center;">
              <h2 style="margin:0 0 12px;font-size:22px;color:#ffffff;font-weight:700;">Password Reset Authorization</h2>
              <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#94a3b8;">
                We received a request to update the password for your account associated with <strong style="color:#e2e8f0;">${email}</strong>.
              </p>

              <!-- 4-Digit Code Box -->
              <div style="display:inline-block;background:#0b0f19;border:2px dashed #6366f1;border-radius:14px;padding:18px 40px;margin:10px 0 26px;">
                <p style="margin:0 0 4px;font-size:11px;text-transform:uppercase;letter-spacing:1.5px;color:#818cf8;font-weight:700;">4-Digit Reset Code</p>
                <span style="font-family:'Courier New',Courier,monospace;font-size:42px;font-weight:900;letter-spacing:10px;color:#ffffff;">
                  ${code4}
                </span>
              </div>

              <p style="margin:0 0 8px;font-size:13px;color:#cbd5e1;">
                Enter this 4-digit code in the app to set your new password. This code will expire in <strong style="color:#f43f5e;">15 minutes</strong>.
              </p>
              <p style="margin:16px 0 0;font-size:12px;color:#64748b;line-height:1.5;">
                If you did not initiate this request, someone else may have entered your email by mistake. Your account remains completely secure.
              </p>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="background:#0f172a;padding:20px;text-align:center;border-top:1px solid #1e293b;">
              <p style="margin:0;font-size:12px;color:#64748b;">
                © ${new Date().getFullYear()} AduLearn Higher Education LMS • Strict 1-Device Policy
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
      `;

      try {
        await otpTransporter.sendMail({
          from: `"AduLearn Security" <${smtpUser}>`,
          to: email,
          subject: `Your AduLearn 4-Digit Password Reset Code`,
          text: `Your AduLearn 4-digit password reset code is: ${code4}. It is valid for 15 minutes.`,
          html: emailHtml,
        });
        console.log(`✅ [Password Reset] 4-digit code dispatched to ${email}`);
        if (!hasSmtpConfigured && process.env.NODE_ENV !== 'production') console.log(`[DEV ONLY] Reset code for ${email}: ${code4}`);
      } catch (mailErr: any) {
        console.warn(`[Password Reset Mail Notice] for ${email}:`, mailErr.message);
      }

      return res.json({
        success: true,
        message: 'A 4-digit verification code has been sent to your email.'
      });
    } catch (err: any) {
      console.error("Forgot password error:", err);
      return res.status(500).json({ success: false, message: err.message || 'Failed to process forgot password request.' });
    }
  });

  // Step 2: Verify 4-digit code and update the password
  app.post('/api/auth/reset-password', otpVerifyLimiter, async (req, res) => {
    try {
      const email = String(req.body.email || '').trim().toLowerCase();
      const code = String(req.body.code || '').trim();
      const newPassword = String(req.body.newPassword || '').trim();

      if (!email || !code || !newPassword) {
        return res.status(400).json({ success: false, message: 'Email, 4-digit code, and new password are required.' });
      }

      if (newPassword.length < 6) {
        return res.status(400).json({ success: false, message: 'Password must be at least 6 characters long.' });
      }

      const record = activePasswordResets[email];
      if (!record) {
        return res.status(400).json({ success: false, message: 'No active password reset request found for this email. Please request a new code.' });
      }

      if (Date.now() > record.expiresAt) {
        delete activePasswordResets[email];
        return res.status(400).json({ success: false, message: 'The 4-digit code has expired. Please request a new code.' });
      }

      otpAttemptsReset[email] = (otpAttemptsReset[email] || 0) + 1;
      if (otpAttemptsReset[email] > 5) {
        delete activePasswordResets[email];
        return res.status(429).json({ success: false, message: 'Too many incorrect attempts. Please request a new code.' });
      }
      if (!safeEqual(record.code, code)) {
        return res.status(400).json({ success: false, message: 'Invalid 4-digit code. Please enter the exact code sent to your email.' });
      }

      // Valid! Update password in respective record
      let updated = false;

      const student = memoryUsers.find(u => u.email && u.email.toLowerCase() === email);
      if (student) {
        student.password = hashPassword(newPassword);
        saveUsersToFile();
        updated = true;
      }

      const inst = memoryInstructors.find(i => i.email && i.email.toLowerCase() === email);
      if (inst) {
        inst.password = hashPassword(newPassword);
        saveInstructorsToFile();
        updated = true;
      }


      // Cleanup reset code and terminate any prior device sessions so user signs in cleanly
      delete activePasswordResets[email];
      delete activeSessions[email];

      return res.json({
        success: true,
        message: 'Your password has been successfully updated! You can now sign in with your new password.'
      });
    } catch (err: any) {
      console.error("Reset password error:", err);
      return res.status(500).json({ success: false, message: err.message || 'Failed to reset password.' });
    }
  });

  // Google Cloud Run & PostgreSQL 18 Liveness Probe
  app.get('/healthz', async (_req, res) => {
    try {
      const health = await checkPostgres18Health();
      return res.status(200).json({
        status: health.healthy ? 'HEALTHY' : 'STANDALONE_READY',
        service: 'AduLearn LMS Backend (Node.js + PostgreSQL 18)',
        concurrencyTarget: '5,000 Active Students',
        containerRevision: process.env.K_REVISION || 'local-dev',
        postgres18: health
      });
    } catch (err: any) {
      return res.status(200).json({
        status: 'STANDALONE_READY',
        service: 'AduLearn LMS Backend',
        message: err.message
      });
    }
  });

  // PostgreSQL 18 Schema and Guide API for Super Admin Inspection
  app.get('/api/db/postgres18-info', requireRole('superadmin'), async (_req, res) => {
    try {
      const schemaPath = path.join(process.cwd(), 'postgres18-schema.sql');
      const guidePath = path.join(process.cwd(), 'POSTGRESQL_18_INTEGRATION_GUIDE.md');
      const clientCodePath = path.join(process.cwd(), 'src', 'db', 'postgres18.ts');

      const schema = fs.existsSync(schemaPath) ? fs.readFileSync(schemaPath, 'utf8') : '';
      const guide = fs.existsSync(guidePath) ? fs.readFileSync(guidePath, 'utf8') : '';
      const clientCode = fs.existsSync(clientCodePath) ? fs.readFileSync(clientCodePath, 'utf8') : '';

      return res.json({
        success: true,
        schema,
        guide,
        clientCode,
        recommendedPoolLimit: 3,
        targetConcurrency: 5000,
        cloudRunRegion: 'europe-west1'
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, message: err.message });
    }
  });

  // High Capacity Admin Users List (> 2,000 users support with pagination and search)
  app.get('/api/admin/users', requireRole('admin', 'superadmin'), async (req, res) => {
    try {
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
      const search = String(req.query.search || '').toLowerCase().trim();
      const roleFilter = String(req.query.role || '');
      const statusFilter = String(req.query.status || '');

      let filtered = [...memoryUsers];
      if (search) {
        filtered = filtered.filter(u =>
          (u.name && u.name.toLowerCase().includes(search)) ||
          (u.email && u.email.toLowerCase().includes(search)) ||
          (u.uniId && u.uniId.toLowerCase().includes(search)) ||
          (u.phone && u.phone.toLowerCase().includes(search)) ||
          (u.instructorName && u.instructorName.toLowerCase().includes(search)) ||
          (u.id && String(u.id).toLowerCase().includes(search))
        );
      }
      if (roleFilter && roleFilter !== 'all') {
        filtered = filtered.filter(u => u.role === roleFilter);
      }
      if (statusFilter && statusFilter !== 'all') {
        filtered = filtered.filter(u => u.paymentStatus === statusFilter);
      }

      const total = filtered.length;
      const startIndex = (page - 1) * limit;
      const pageUsers = filtered.slice(startIndex, startIndex + limit);

      return res.json({
        success: true,
        users: pageUsers.map(sanitizeUser),
        total,
        page,
        totalPages: Math.ceil(total / limit) || 1,
        totalAllUsers: memoryUsers.length
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, message: err.message });
    }
  });

  // Super Admin: Update user role (promote to admin or superadmin)
  app.post('/api/admin/users/update-role', requireRole('superadmin'), async (req, res) => {
    try {
      const { userId, role } = req.body;
      if (!['student', 'admin', 'superadmin'].includes(String(role))) return res.status(400).json({ success: false, message: 'Invalid role.' });
      const user = memoryUsers.find(u => u.uid === userId || u.id === userId || String(u.id) === String(userId));
      if (user) {
        user.role = role;
        saveUsersToFile();
      }
      return res.json({ success: true, message: `User role changed to ${role}` });
    } catch (err: any) {
      return res.status(500).json({ success: false, message: err.message });
    }
  });

  // Admin / Super Admin: Delete user from cohort
  app.post('/api/admin/users/delete', requireRole('admin', 'superadmin'), async (req, res) => {
    try {
      const { userId } = req.body;
      const index = memoryUsers.findIndex(u => u.uid === userId || u.id === userId || String(u.id) === String(userId));
      if (index !== -1) {
        memoryUsers.splice(index, 1);
        saveUsersToFile();
      }
      return res.json({ success: true, message: 'User removed from cohort registry' });
    } catch (err: any) {
      return res.status(500).json({ success: false, message: err.message });
    }
  });

  // -------------------------------------------------------------
  // STUDENT TESTIMONIALS (Ratings 0 to 5 Stars on Landing Page)
  // -------------------------------------------------------------
  app.get('/api/testimonials', async (_req, res) => {
    // Public landing-page data: do not expose students' email addresses.
    return res.json({
      success: true,
      testimonials: memoryTestimonials.map(({ studentEmail, ...t }: any) => t),
    });
  });

  app.post('/api/testimonials', requireAuth, async (req: any, res) => {
    try {
      const { rating, content, university, major } = req.body;
      const content_ = String(content || '').trim();
      if (!content_) {
        return res.status(400).json({ success: false, message: 'Please provide your testimonial feedback.' });
      }
      if (content_.length > 1000) {
        return res.status(400).json({ success: false, message: 'Please keep your testimonial under 1000 characters.' });
      }

      // Reviews must come from a real student account whose payment was approved.
      const student = memoryUsers.find(u => String(u.uid) === req.auth.uid || String(u.id) === req.auth.id || (u.email && u.email.toLowerCase() === String(req.auth.email || '').toLowerCase()));
      if (!student || student.role !== 'student') {
        return res.status(403).json({ success: false, message: 'Only registered students can leave a testimonial.' });
      }
      if (student.paymentStatus !== 'paid') {
        return res.status(403).json({ success: false, message: 'You can leave a testimonial once your membership payment has been approved.' });
      }

      const numRating = Math.max(0, Math.min(5, Number.isFinite(Number(rating)) ? Math.round(Number(rating)) : 5));
      const safeAvatar = typeof student.avatar === 'string' && /^(https?:\/\/|\/uploads\/)/.test(student.avatar) ? student.avatar : '';
      const newTestimonial = {
        id: 't-' + Date.now(),
        studentId: student.uid || student.id,
        // Identity comes from the account, never from the request body.
        studentName: String(student.name || 'AduLearn Student').slice(0, 120),
        studentEmail: student.email || '',
        avatar: safeAvatar,
        rating: numRating,
        content: content_,
        university: university ? String(university).trim().slice(0, 120) : '',
        major: major ? String(major).trim().slice(0, 120) : '',
        date: new Date().toISOString().split('T')[0],
        verified: true
      };

      // One review per student: a new submission replaces the previous one.
      memoryTestimonials = memoryTestimonials.filter(t => String(t.studentId) !== String(newTestimonial.studentId));
      memoryTestimonials.unshift(newTestimonial);
      saveTestimonialsToFile();

      return res.status(201).json({ success: true, message: 'Testimonial successfully shared!', testimonial: newTestimonial });
    } catch (err: any) {
      return res.status(500).json({ success: false, message: err.message });
    }
  });

  // Super Admin: Platform Statistics
  app.get('/api/admin/stats', requireRole('admin', 'superadmin'), async (_req, res) => {
    const totalApproved = pendingPayments.filter(p => p.status === 'approved');
    const totalRevenue = totalApproved.reduce((sum, p) => sum + (p.amount || 200), 0);
    return res.json({
      success: true,
      stats: {
        totalRevenue,
        totalPaymentsCount: pendingPayments.length,
        approvedPaymentsCount: totalApproved.length,
        pendingPaymentsCount: pendingPayments.filter(p => p.status === 'pending').length,
        totalInstructors: memoryInstructors.length,
        totalCourses: memoryCourses.length,
      }
    });
  });

  // Get all payments or pending payments for Admin Portal
  app.get('/api/payments/all', requireRole('admin', 'superadmin'), async (req: any, res) => {
    const list = req.auth.role === 'superadmin' ? pendingPayments : pendingPayments.filter(p => p.targetInstructorId === req.auth.id);
    return res.json({ success: true, payments: list });
  });

  app.get('/api/payments/pending', requireRole('admin', 'superadmin'), async (req: any, res) => {
    const { instructorId } = req.query;
    let pending = pendingPayments.filter(p => p.status === 'pending');
    if (req.auth.role !== 'superadmin') {
      pending = pending.filter(p => p.targetInstructorId === req.auth.id);
    } else if (instructorId && instructorId !== 'all') {
      pending = pending.filter(p => p.targetInstructorId === instructorId);
    }
    return res.json({ success: true, payments: pending });
  });

  /* ------------------------------------------
     ROUTE C: Admin Payment Approval & Confirmation Email
     ------------------------------------------ */
  app.post('/api/admin/approve-payment', requireRole('admin', 'superadmin'), async (req: any, res) => {
    try {
      const { paymentId, status } = req.body; // status: 'approved' or 'rejected'
      if (status !== 'approved' && status !== 'rejected') return res.status(400).json({ success: false, message: 'Invalid status.' });

      const payment = pendingPayments.find(p => p._id === paymentId || String(p._id) === String(paymentId));

      if (!payment) return res.status(404).json({ success: false, message: 'Payment record not found.' });
      if (req.auth.role !== 'superadmin' && payment.targetInstructorId !== req.auth.id) {
        return res.status(403).json({ success: false, message: 'This payment is assigned to another course adder.' });
      }
      if (payment.status !== 'pending') {
        return res.status(409).json({ success: false, message: `This payment was already ${payment.status}.` });
      }

      if (status === 'approved') {
        payment.status = 'approved';

        // Upgrade student in database and memory store
        const planNormalized = payment.plan.toLowerCase().includes('year') ? 'yearly' : 'semester';

        // Update in memory users
        const memUser = memoryUsers.find(u =>
          u.uid === payment.studentId ||
          u.id === payment.studentId ||
          (u.email && payment.studentEmail && u.email.toLowerCase() === payment.studentEmail.toLowerCase())
        );
        if (memUser) {
          memUser.plan = planNormalized;
          memUser.paymentStatus = 'paid';
          memUser.paidAmount = payment.amount || (planNormalized === 'yearly' ? 500 : 200);
          memUser.telebirrTxnId = payment.transactionId;
          if (planNormalized === 'yearly') {
            memUser.isPremium = true;
          }
          saveUsersToFile();
        }
        savePaymentsToFile();

        // Update in postgres if available
        if (isPgAvailable) {
          try {
            await db.update(paymentReceipts).set({
              status: 'approved',
              reviewedAt: new Date().toISOString()
            }).where(eq(paymentReceipts.id, payment._id));

            await db.update(users).set({
              plan: planNormalized,
              paymentStatus: 'paid',
              paidAmount: String(payment.amount || (planNormalized === 'yearly' ? 500 : 200)),
              isPremium: planNormalized === 'yearly',
              instructorId: payment.targetInstructorId,
              instructorName: payment.targetInstructorName,
              telebirrTxnId: payment.transactionId
            }).where(
              or(
                eq(users.uid, payment.studentId),
                eq(users.email, payment.studentEmail.toLowerCase())
              )
            );
          } catch (dbErr: any) {
            console.warn("DB update failed on payment approval:", dbErr.message);
          }
        }

        // Seed congratulatory notification
        memoryNotifications.unshift({
          id: Math.floor(Date.now() + Math.random() * 100),
          title: '🎉 Payment Approved & Access Granted',
          message: `Your payment of ${payment.amount} ETB (${payment.plan} Plan) has been verified and approved! Full portal access is now enabled.`,
          type: 'success',
          time: 'Just now',
          userId: payment.studentId || '',
          read: false
        });

        const confirmationEmailTemplate = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: 'Helvetica Neue', Arial, sans-serif; background-color: #f4f6f9; margin: 0; padding: 0; }
            .container { max-width: 550px; margin: 40px auto; background: #ffffff; border-radius: 8px; padding: 30px; box-shadow: 0 4px 10px rgba(0,0,0,0.05); }
            .header { text-align: center; border-bottom: 2px solid #38a169; padding-bottom: 15px; }
            .header h2 { color: #2f855a; margin: 0; font-size: 22px; }
            .content { padding: 20px 0; color: #2d3748; line-height: 1.6; }
            .receipt-table { width: 100%; border-collapse: collapse; margin: 20px 0; background: #f7fafc; border-radius: 6px; overflow: hidden; }
            .receipt-table td { padding: 12px 15px; border-bottom: 1px solid #edf2f7; font-size: 14px; }
            .receipt-table td.label { font-weight: bold; color: #4a5568; width: 40%; }
            .badge { background: #c6f6d5; color: #22543d; padding: 4px 12px; border-radius: 12px; font-weight: bold; font-size: 12px; text-transform: uppercase; }
            .footer { text-align: center; font-size: 12px; color: #a0aec0; border-top: 1px solid #eeeeee; padding-top: 15px; margin-top: 10px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h2>Payment Confirmed!</h2>
            </div>
            <div class="content">
              <p>Dear Student,</p>
              <p>Your payment via Telebirr has been verified and approved. Below are your transaction details:</p>

              <table class="receipt-table">
                <tr>
                  <td class="label">Plan Purchased</td>
                  <td><strong>${payment.plan} Plan</strong></td>
                </tr>
                <tr>
                  <td class="label">Amount Paid</td>
                  <td>${payment.amount} ETB</td>
                </tr>
                <tr>
                  <td class="label">Transaction ID</td>
                  <td>${payment.transactionId}</td>
                </tr>
                <tr>
                  <td class="label">Account Status</td>
                  <td><span class="badge">PAID</span></td>
                </tr>
              </table>

              <p>Full access to the portal has been enabled on your account.</p>
            </div>
            <div class="footer">
              <p>&copy; Portal Administration &bull; Sent via official portal service.</p>
            </div>
          </div>
        </body>
        </html>
      `;

        if (process.env.GMAIL_APP_PASSWORD || process.env.SMTP_PASS || process.env.EMAIL_PASS) {
          try {
            await transporter.sendMail({
              from: `"Portal Admin" <${mailUser}>`,
              to: payment.studentEmail,
              subject: 'Payment Confirmation - Access Granted',
              html: confirmationEmailTemplate,
            });
            console.log(`[Admin Payments] Approval confirmation email sent to ${payment.studentEmail}`);
          } catch (mailErr: any) {
            console.warn("[Admin Payments] Approval email dispatch notice:", mailErr.message);
          }
        }
      } else {
        payment.status = 'rejected';
        savePaymentsToFile();
        memoryNotifications.unshift({
          id: Math.floor(Date.now() + Math.random() * 100),
          title: '❌ Telebirr Payment Rejected',
          message: `Your payment submission for ${payment.plan} (Ref: ${payment.transactionId}) could not be verified. Please check your transaction ID/receipt and submit again.`,
          type: 'warning',
          time: 'Just now',
          userId: payment.studentId || '',
          read: false
        });
      }

      return res.status(200).json({ success: true, message: `Payment ${status}.`, payment });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  });

  // -------------------------------------------------------------
  // EMAIL OTP VERIFICATION DISPATCH ROUTE (Legacy wrapper)
  // -------------------------------------------------------------
  app.post("/api/email/send-otp", requireRole("superadmin"), async (req, res) => {
    try {
      const { email, otpCode } = req.body;

      if (!email || !otpCode) {
        return res.status(400).json({ error: "Email and OTP Code are required." });
      }

      const emailHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>AduLearn Verification Code</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 0;">
  <div style="max-width: 500px; margin: 40px auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.03);">

    <div style="background: linear-gradient(135deg, #4f46e5 0%, #3730a3 100%); color: #ffffff; padding: 30px; text-align: center;">
      <h1 style="margin: 0; font-size: 20px; font-weight: 800; letter-spacing: -0.01em;">AduLearn Security Access</h1>
      <p style="margin: 5px 0 0; font-size: 13px; color: #e0e7ff;">Your secure verification code is below</p>
    </div>

    <div style="padding: 30px; text-align: center;">
      <p style="font-size: 14px; color: #64748b; margin-bottom: 20px;">Use this 4-digit code to complete your Secure Multi-Factor Authentication: </p>

      <div style="display: inline-block; background-color: #f1f5f9; border: 2px dashed #cbd5e1; border-radius: 12px; padding: 15px 40px; font-size: 36px; font-weight: 800; color: #4f46e5; font-family: monospace; letter-spacing: 6px; margin-bottom: 20px;">
        ${otpCode}
      </div>

      <p style="font-size: 11px; color: #94a3b8;">This code was generated instantly. If you did not request this, you can safely ignore this email.</p>
    </div>

    <div style="background-color: #f8fafc; padding: 20px; text-align: center; border-top: 1px solid #e2e8f0; font-size: 11px; color: #64748b;">
      <b>AduLearn Student Platform</b> • Secure Verification Channel
    </div>

  </div>
</body>
</html>
`;

      const smtpUser = process.env.SMTP_USER || process.env.GMAIL_USER || "";
      const smtpPass = process.env.SMTP_PASS || "";
      const targetRecipient = String(email);

      let emailSentSuccessfully = false;
      let infoString = "";

      if (smtpUser && smtpPass) {
        console.log(`Nodemailer configured. Attempting real OTP code dispatch to ${targetRecipient}...`);
        const transporter = nodemailer.createTransport({
          service: 'gmail',
          auth: {
            user: smtpUser,
            pass: smtpPass
          }
        });

        await transporter.sendMail({
          from: `"AduLearn Academic Office" <${smtpUser}>`,
          to: targetRecipient,
          subject: `Your AduLearn Verification Code [${otpCode}]`,
          html: emailHtml
        });
        emailSentSuccessfully = true;
        infoString = `Real Email dispatched via nodemailer Gmail service to ${targetRecipient} successfully.`;
      } else {
        console.log(`Simulator sending OTP [${otpCode}] to ${targetRecipient} fallback active.`);
        infoString = `Simulator mode active: Verification code sent successfully on sandbox (Simulated target: ${targetRecipient}).`;
      }

      return res.json({
        success: true,
        sent: emailSentSuccessfully,
        info: infoString,
        recipient: targetRecipient,
        html: emailHtml
      });

    } catch (err: any) {
      console.error("Outbound otp email dispatch exception:", err);
      return res.status(500).json({ error: err.message || "Failed to dispatch OTP verification email." });
    }
  });


  // -------------------------------------------------------------
  // TRANSCRIPT & GPA DISPATCH ROUTE
  // -------------------------------------------------------------
  app.post("/api/email/send-gpa", requireAuth, rateLimit("gpa-mail", 5, 60 * 60 * 1000, (r) => (r as any).auth?.email || r.ip), async (req: any, res) => {
    try {
      const { studentName, gpa, gradeReport, xpValue } = req.body;
      const email = req.auth.email; // always the signed-in user, never an arbitrary address

      if (!email) {
        return res.status(400).json({ error: "Student email is required." });
      }

      const coursesRowsHtml = gradeReport && gradeReport.length > 0
        ? gradeReport.map((c: any) => `
            <tr>
              <td style="padding: 12px 10px; border-bottom: 1px solid #f1f5f9; font-weight: 500; color: #1e293b;">${escapeHtml(c.name)}</td>
              <td style="padding: 12px 10px; border-bottom: 1px solid #f1f5f9; text-align: center; font-weight: 600; color: #64748b;">${escapeHtml(c.credits)}</td>
              <td style="padding: 12px 10px; border-bottom: 1px solid #f1f5f9; text-align: right; font-weight: bold; color: #4f46e5; font-family: monospace;">${escapeHtml(c.grade)}</td>
            </tr>
          `).join("")
        : `<tr><td colspan="3" style="text-align: center; color: #94a3b8; padding: 20px;">No registered module grade records found.</td></tr>`;

      const emailHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>AduLearn Course Transcript & GPA Progress Report</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 0;">
  <div style="max-width: 600px; margin: 30px auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.03);">

    <div style="background: linear-gradient(135deg, #4f46e5 0%, #3730a3 100%); color: #ffffff; padding: 36px; text-align: center;">
      <div style="display: inline-block; background-color: rgba(255, 255, 255, 0.15); border-radius: 10px; padding: 6px 12px; font-size: 11px; font-weight: bold; letter-spacing: 0.1em; text-transform: uppercase; margin-bottom: 12px;">
        AduLearn Academic System Status
      </div>
      <h1 style="margin: 0; font-size: 24px; font-weight: 800; tracking-tight: -0.025em; letter-spacing: -0.01em;">Official Transcript Standings</h1>
      <p style="margin: 8px 0 0; font-size: 14px; color: #e0e7ff; font-weight: 400;">Personalized progress dispatch for Student <b>${escapeHtml(studentName)}</b></p>
    </div>

    <div style="padding: 32px;">

      <div style="background-color: #f0fdf4; border: 1px solid #dcfce7; border-radius: 12px; padding: 22px; text-align: center; margin-bottom: 28px;">
        <p style="text-transform: uppercase; font-size: 11px; color: #15803d; font-weight: bold; letter-spacing: 0.05em; margin: 0 0 4px 0;">Calculated Cumulative GPA</p>
        <h2 style="font-size: 48px; font-weight: 800; color: #166534; margin: 0; font-family: monospace;">${gpa}</h2>
        <div style="background-color: #15803d; color: #ffffff; padding: 4px 14px; border-radius: 9999px; font-size: 11px; font-weight: bold; display: inline-block; margin-top: 8px; text-transform: uppercase; letter-spacing: 0.02em;">
          Current Standing: Excellent
        </div>
        <p style="font-size: 11px; color: #166534; font-weight: 500; margin: 10px 0 0 0;">✨ Authorized with <b>${xpValue} Leaderboard XP</b> in overall Cohorts</p>
      </div>

      <h2 style="font-size: 13px; font-weight: 800; color: #4f46e5; border-bottom: 2px solid #e0e7ff; padding-bottom: 8px; margin: 24px 0 16px 0; text-transform: uppercase; letter-spacing: 0.06em;">
        Academic Grade Records
      </h2>
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 12px; font-size: 12px;">
        <thead>
          <tr>
            <th style="text-align: left; padding-bottom: 8px; border-bottom: 2px solid #e2e8f0; color: #64748b; font-size: 11px; text-transform: uppercase;">Subject Code / Module</th>
            <th style="text-align: center; padding-bottom: 8px; border-bottom: 2px solid #e2e8f0; color: #64748b; font-size: 11px; text-transform: uppercase; width: 80px;">Weight</th>
            <th style="text-align: right; padding-bottom: 8px; border-bottom: 2px solid #e2e8f0; color: #64748b; font-size: 11px; text-transform: uppercase; width: 60px;">Grade</th>
          </tr>
        </thead>
        <tbody>
          ${coursesRowsHtml}
        </tbody>
      </table>

      <div style="text-align: center; margin-top: 36px; margin-bottom: 12px;">
        <button style="background-color: #4f46e5; color: #ffffff; border: none; padding: 14px 28px; border-radius: 10px; font-weight: bold; font-size: 13px; display: inline-block; cursor: pointer; box-shadow: 0 4px 6px -1px rgba(79, 70, 229, 0.2);">
          Open AduLearn Student Workspace
        </button>
      </div>

    </div>

    <div style="background-color: #f8fafc; padding: 24px; text-align: center; border-top: 1px solid #e2e8f0; font-size: 11px; color: #64748b; line-height: 1.6;">
      This transcript evaluation was dispatched automatically by request.<br>
      <b>AduLearn Student Platform</b> • Secure Verification Channel
    </div>

  </div>
</body>
</html>
`;

      const smtpUser = process.env.SMTP_USER || process.env.GMAIL_USER || "";
      const smtpPass = process.env.SMTP_PASS || "";
      const targetRecipient = String(email);

      let emailSentSuccessfully = false;
      let infoString = "";

      if (smtpUser && smtpPass) {
        console.log(`Nodemailer configured. Attempting real GPA report outbound dispatch to ${targetRecipient}...`);
        const transporter = nodemailer.createTransport({
          service: 'gmail',
          auth: {
            user: smtpUser,
            pass: smtpPass
          }
        });

        await transporter.sendMail({
          from: `"AduLearn Academic Office" <${smtpUser}>`,
          to: targetRecipient,
          subject: `AduLearn Grade Progress Report & GPA Transcript for ${studentName}`,
          html: emailHtml
        });
        emailSentSuccessfully = true;
        infoString = `Real Email dispatched via nodemailer Gmail service to ${targetRecipient} successfully.`;
      } else {
        console.log("------------------- OUTBOUND EMAIL SIMULATOR -------------------");
        console.log(`TO: ${targetRecipient}`);
        console.log(`SUBJECT: AduLearn GPA Progress Report & Transcript (GPA: ${gpa})`);
        console.log("----------------------------------------------------------------");
        infoString = `Simulator mode active: Beautiful transcript HTML generated successfully (Simulated target: ${targetRecipient}).`;
      }

      return res.json({
         success: true,
         sent: emailSentSuccessfully,
         info: infoString,
         recipient: targetRecipient,
         html: emailHtml
      });

    } catch (err: any) {
      console.error("Outbound email dispatch exception:", err);
      return res.status(500).json({ error: err.message || "Failed to dispatch GPA report." });
    }
  });

  // Helper mapping from grade letters to points
  const GRADE_POINTS: Record<string, number> = {
    'A+': 4.0,
    'A': 4.0,
    'A-': 3.7,
    'B+': 3.3,
    'B': 3.0,
    'B-': 2.7,
    'C+': 2.3,
    'C': 2.0,
    'C-': 1.7,
    'D+': 1.3,
    'D': 1.0,
    'F': 0.0,
  };

  // Helper to build a styled GPA reminder email
  function buildGpaReminderEmail(studentName: string, email: string, gpaGoal: string, userGpaCourses: any[]) {
    // Calculate current GPA
    let sumGradepoints = 0;
    let sumCredits = 0;
    let sumRemainingCredits = 0;
    const completedCourses: any[] = [];
    const remainingCourses: any[] = [];

    userGpaCourses.forEach((c: any) => {
      if (c.grade && c.grade !== 'IP') {
        const pt = GRADE_POINTS[c.grade] ?? 0.0;
        sumGradepoints += pt * c.credits;
        sumCredits += c.credits;
        completedCourses.push(c);
      } else {
        sumRemainingCredits += c.credits;
        remainingCourses.push(c);
      }
    });

    const currentGPA = sumCredits > 0 ? (sumGradepoints / sumCredits).toFixed(2) : '4.00';
    const targetGPAVal = parseFloat(gpaGoal || '3.5');
    const totalCredits = sumCredits + sumRemainingCredits;

    let requiredGrade = "A";
    let requiredRemainingAvg = 0.0;
    let impossible = false;
    let statusText = "On Track";
    let statusColor = "#16a34a"; // green
    let progressPct = Math.min(100, Math.round((parseFloat(currentGPA) / targetGPAVal) * 100));

    if (sumRemainingCredits > 0) {
      const requiredTotalGP = targetGPAVal * totalCredits;
      const requiredRemainingGP = requiredTotalGP - sumGradepoints;
      requiredRemainingAvg = requiredRemainingGP / sumRemainingCredits;

      if (requiredRemainingAvg > 4.0) {
        impossible = true;
        statusText = "Needs Revision";
        statusColor = "#e11d48"; // rose
      } else if (requiredRemainingAvg <= 0.0) {
        requiredGrade = "F or higher";
      } else {
        const sortedGrades = [
          { grade: 'F', pts: 0.0 },
          { grade: 'D', pts: 1.0 },
          { grade: 'D+', pts: 1.3 },
          { grade: 'C-', pts: 1.7 },
          { grade: 'C', pts: 2.0 },
          { grade: 'C+', pts: 2.3 },
          { grade: 'B-', pts: 2.7 },
          { grade: 'B', pts: 3.0 },
          { grade: 'B+', pts: 3.3 },
          { grade: 'A-', pts: 3.7 },
          { grade: 'A', pts: 4.0 },
        ];
        const match = sortedGrades.find(g => g.pts >= requiredRemainingAvg);
        requiredGrade = match ? `${match.grade} or higher` : "A";

        if (requiredRemainingAvg > 3.0) {
          statusText = "Challenging Goal";
          statusColor = "#d97706"; // amber
        }
      }
    }

    const maxAchievableGPA = (sumGradepoints + (4.0 * sumRemainingCredits)) / (totalCredits || 1);

    // Generate encouraging summary advice
    let adviceLine = "";
    if (impossible) {
      adviceLine = `Your semester target of <b>${targetGPAVal.toFixed(2)}</b> is currently mathematically out of reach. The highest possible GPA you can secure with your remaining <b>${sumRemainingCredits} credits</b> is <b>${maxAchievableGPA.toFixed(2)}</b>. Consider adjusting your goal in the planner.`;
    } else if (sumRemainingCredits === 0) {
      if (parseFloat(currentGPA) >= targetGPAVal) {
        adviceLine = `Congratulations! You have successfully completed all your semester courses and met your target GPA goal of <b>${targetGPAVal.toFixed(2)}</b>! Outstanding academic work!`;
      } else {
        adviceLine = `Your classes have all been completed and graded. Your final semester GPA is <b>${currentGPA}</b>, which is slightly below your target of <b>${targetGPAVal.toFixed(2)}</b>. Let's aim even higher next semester!`;
      }
    } else {
      adviceLine = `To successfully secure your GPA target of <b>${targetGPAVal.toFixed(2)}</b>, you need to maintain an average of at least a <b>${requiredGrade}</b> (<b>${requiredRemainingAvg.toFixed(2)} grade points</b>) across your remaining <b>${sumRemainingCredits} course credits</b>. You've got this!`;
    }

    // Generate remaining courses rows
    const remainingCoursesHtml = remainingCourses.map(c => `
      <div style="background-color: #f8fafc; border-left: 4px solid #4f46e5; border-radius: 8px; padding: 14px 16px; margin-bottom: 12px; font-size: 13px;">
        <div style="font-weight: bold; color: #1e293b;">
          <span>${escapeHtml(c.name)}</span>
          <span style="color: #4f46e5; font-family: monospace; float: right;">Target: ${impossible ? 'Impossible' : requiredGrade}</span>
        </div>
        <div style="color: #64748b; font-size: 11px; margin-top: 4px;">
          ${escapeHtml(c.credits)} Credits • Class Status: In Progress
        </div>
      </div>
    `).join("");

    const completedCoursesHtml = completedCourses.map(c => `
      <tr>
        <td style="padding: 10px 8px; border-bottom: 1px solid #f1f5f9; color: #1e293b; font-weight: 500;">${escapeHtml(c.name)}</td>
        <td style="padding: 10px 8px; border-bottom: 1px solid #f1f5f9; text-align: center; color: #64748b;">${escapeHtml(c.credits)}</td>
        <td style="padding: 10px 8px; border-bottom: 1px solid #f1f5f9; text-align: right; font-weight: bold; color: #16a34a; font-family: monospace;">${escapeHtml(c.grade)}</td>
      </tr>
    `).join("");

    const subject = `AduLearn Academic GPA Goal Tracker Reminder [Target: ${targetGPAVal.toFixed(2)}]`;

    const html = `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="utf-8">
    <title>AduLearn Weekly GPA Tracker Reminder</title>
  </head>
  <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f4f6f9; color: #334155; margin: 0; padding: 0;">
    <div style="max-width: 600px; margin: 30px auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.04);">

      <!-- Top Indigo Header -->
      <div style="background: linear-gradient(135deg, #312e81 0%, #1e1b4b 100%); color: #ffffff; padding: 36px 30px; text-align: center;">
        <div style="display: inline-block; background-color: rgba(255, 255, 255, 0.1); border: 1px solid rgba(255,255,255,0.2); border-radius: 9999px; padding: 4px 14px; font-size: 11px; font-weight: bold; letter-spacing: 0.05em; text-transform: uppercase; margin-bottom: 12px; font-family: monospace;">
          🎯 GPA Goal Reminder
        </div>
        <h1 style="margin: 0; font-size: 22px; font-weight: 800; letter-spacing: -0.01em;">Your Academic Semester Roadmap</h1>
        <p style="margin: 6px 0 0; font-size: 13px; color: #c7d2fe;">Weekly milestone updates for <b>${escapeHtml(studentName)}</b></p>
      </div>

      <div style="padding: 30px;">

        <!-- Target vs Current GPA Grid -->
        <div style="display: flex; gap: 16px; margin-bottom: 24px;">
          <div style="flex: 1; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px; text-align: center;">
            <p style="text-transform: uppercase; font-size: 10px; color: #64748b; font-weight: bold; margin: 0 0 6px 0; letter-spacing: 0.05em;">Semester Goal</p>
            <h2 style="font-size: 32px; font-weight: 800; color: #4f46e5; margin: 0; font-family: monospace;">${targetGPAVal.toFixed(2)}</h2>
          </div>
          <div style="flex: 1; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px; text-align: center;">
            <p style="text-transform: uppercase; font-size: 10px; color: #64748b; font-weight: bold; margin: 0 0 6px 0; letter-spacing: 0.05em;">Current GPA</p>
            <h2 style="font-size: 32px; font-weight: 800; color: #1e293b; margin: 0; font-family: monospace;">${currentGPA}</h2>
          </div>
        </div>

        <!-- Progress bar -->
        <div style="margin-bottom: 28px;">
          <div style="display: flex; justify-content: space-between; font-size: 11px; font-weight: bold; color: #64748b; margin-bottom: 6px;">
            <span>Goal Progress: ${progressPct}%</span>
            <span style="color: ${statusColor}; font-family: monospace;">${statusText}</span>
          </div>
          <div style="background-color: #e2e8f0; height: 10px; border-radius: 9999px; overflow: hidden;">
            <div style="background-color: #4f46e5; height: 100%; width: ${progressPct}%; border-radius: 9999px;"></div>
          </div>
        </div>

        <!-- Encouraging Advice box -->
        <div style="background-color: #e0e7ff; border-left: 5px solid #4f46e5; border-radius: 12px; padding: 20px; font-size: 13px; line-height: 1.6; color: #312e81; margin-bottom: 28px;">
          💡 <b>Roadmap Strategy:</b> ${adviceLine}
        </div>

        <!-- In Progress Courses -->
        ${remainingCourses.length > 0 ? `
          <h3 style="font-size: 12px; font-weight: 800; color: #4f46e5; border-bottom: 2px solid #e0e7ff; padding-bottom: 6px; margin: 0 0 14px 0; text-transform: uppercase; letter-spacing: 0.05em;">
            In-Progress Modules & Grades Needed
          </h3>
          <div style="margin-bottom: 28px;">
            ${remainingCoursesHtml}
          </div>
        ` : ''}

        <!-- Graded Modules -->
        ${completedCourses.length > 0 ? `
          <h3 style="font-size: 12px; font-weight: 800; color: #64748b; border-bottom: 2px solid #f1f5f9; padding-bottom: 6px; margin: 0 0 12px 0; text-transform: uppercase; letter-spacing: 0.05em;">
            Syllabus Completed Grades
          </h3>
          <table style="width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 12px;">
            <thead>
              <tr>
                <th style="text-align: left; padding-bottom: 6px; border-bottom: 1px solid #cbd5e1; color: #64748b; font-size: 10px; text-transform: uppercase;">Course Name</th>
                <th style="text-align: center; padding-bottom: 6px; border-bottom: 1px solid #cbd5e1; color: #64748b; font-size: 10px; text-transform: uppercase; width: 60px;">Credits</th>
                <th style="text-align: right; padding-bottom: 6px; border-bottom: 1px solid #cbd5e1; color: #64748b; font-size: 10px; text-transform: uppercase; width: 60px;">Grade</th>
              </tr>
            </thead>
            <tbody>
              ${completedCoursesHtml}
            </tbody>
          </table>
        ` : ''}

        <div style="text-align: center; margin-top: 36px;">
          <a href="${process.env.APP_URL || 'http://localhost:3000'}" style="background-color: #4f46e5; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 10px; font-weight: bold; font-size: 13px; display: inline-block; box-shadow: 0 4px 6px rgba(79, 70, 229, 0.15);">
            Adjust Your GPA Planner
          </a>
        </div>

      </div>

      <!-- Footer with Unsubscribe Option -->
      <div style="background-color: #f8fafc; padding: 24px; text-align: center; border-top: 1px solid #e2e8f0; font-size: 11px; color: #64748b; line-height: 1.6;">
        This email was dispatched automatically based on your weekly study tracker scheduler preferences.<br>
        To modify notification preferences or stop reminders, open the <b>GPA Planner</b> tab and toggle Email Settings, or <a href="${process.env.APP_URL || 'http://localhost:3000'}/api/email/unsubscribe?email=${encodeURIComponent(email)}&t=${encodeURIComponent(signToken(String(email).toLowerCase(), 'unsub', 365 * 24 * 3600 * 1000))}" style="color: #4f46e5; font-weight: bold; text-decoration: underline;">unsubscribe instantly</a>.
      </div>

    </div>
  </body>
  </html>
    `;

    return { subject, html };
  }

  // 13. GPA Goal Progress Email dispatch
  app.post("/api/email/send-gpa-reminder", requireAuth, rateLimit("gpa-rem", 5, 60 * 60 * 1000, (r) => (r as any).auth?.email || r.ip), async (req: any, res) => {
    try {
      const { studentName, gpaGoal, gpaCourses: coursesList } = req.body;
      const email = req.auth.email;
      if (!email) {
        return res.status(400).json({ error: "Missing email address for dispatch target." });
      }

      const { subject, html } = buildGpaReminderEmail(studentName || "James Carter", email, gpaGoal || "3.5", coursesList || []);

      const smtpUser = process.env.SMTP_USER || process.env.GMAIL_USER || "";
      const smtpPass = process.env.SMTP_PASS || "";
      const targetRecipient = String(email);

      let emailSentSuccessfully = false;
      let infoString = "";

      if (smtpUser && smtpPass) {
        const transporter = nodemailer.createTransport({
          service: 'gmail',
          auth: {
            user: smtpUser,
            pass: smtpPass
          }
        });

        await transporter.sendMail({
          from: `"AduLearn Academic Office" <${smtpUser}>`,
          to: targetRecipient,
          subject,
          html
        });
        emailSentSuccessfully = true;
        infoString = `Real GPA Reminder Email dispatched via nodemailer Gmail service to ${targetRecipient} successfully.`;
      } else {
        console.log("------------------- OUTBOUND REMINDER EMAIL SIMULATOR -------------------");
        console.log(`TO: ${targetRecipient}`);
        console.log(`SUBJECT: ${subject}`);
        console.log("-------------------------------------------------------------------------");
        infoString = `Simulator mode active: GPA reminder email generated successfully on sandbox (Simulated target: ${targetRecipient}).`;
      }

      return res.json({
        success: true,
        sent: emailSentSuccessfully,
        info: infoString,
        recipient: targetRecipient,
        html
      });
    } catch (err: any) {
      console.error("Outbound email reminder error:", err);
      return res.status(500).json({ error: err.message || "Failed to dispatch reminder." });
    }
  });

  // 14. GPA Unsubscribe Option link
  app.get("/api/email/unsubscribe", async (req, res) => {
    try {
      const email = String(req.query.email || '').trim().toLowerCase();
      const unsubTok = verifyToken(String(req.query.t || ''));
      if (email && (!unsubTok || unsubTok.sid !== 'unsub' || unsubTok.email !== email)) {
        return res.status(403).send('<p style="font-family:sans-serif;text-align:center;margin-top:100px">This unsubscribe link is invalid or has expired.</p>');
      }
      if (!email) {
        return res.status(400).send(`
          <div style="font-family: sans-serif; max-width: 500px; margin: 100px auto; text-align: center; border: 1px solid #fecaca; background-color: #fef2f2; padding: 40px; border-radius: 16px; color: #991b1b;">
            <h1>Error</h1>
            <p>Missing student email query parameter.</p>
          </div>
        `);
      }

      // Update database preference to 'none'
      if (isPgAvailable) {
        try {
          await db.update(users).set({
            emailReminderPreference: 'none'
          }).where(eq(users.email, String(email)));
        } catch (dbErr: any) {
          const u = memoryUsers.find(user => user.email === String(email));
          if (u) u.emailReminderPreference = "none";
        }
      } else {
        const u = memoryUsers.find(user => user.email === String(email));
        if (u) u.emailReminderPreference = "none";
      }

      return res.send(`
        <div style="font-family: sans-serif; max-width: 500px; margin: 100px auto; text-align: center; border: 1px solid #e2e8f0; padding: 40px; border-radius: 16px; box-shadow: 0 4px 12px rgba(0,0,0,0.05); background-color: #ffffff;">
          <h1 style="color: #4f46e5; margin-bottom: 10px;">✓ Unsubscribed Successfully</h1>
          <p style="color: #64748b; font-size: 14px; line-height: 1.5;">You have been successfully unsubscribed from scheduled GPA Goal reminders for <b>${escapeHtml(email)}</b>.</p>
          <p style="color: #94a3b8; font-size: 11px; margin-top: 20px;">You can always re-enable reminders inside your AduLearn GPA Planner panel at any time.</p>
          <a href="/" style="display: inline-block; background-color: #4f46e5; color: white; text-decoration: none; padding: 10px 20px; font-size: 13px; font-weight: bold; border-radius: 8px; margin-top: 20px; transition: background-color 0.2s;">Return to Portal</a>
        </div>
      `);
    } catch (err: any) {
      console.error("Unsubscribe error:", err);
      return res.status(500).send(`<h1>Error unsubscribing</h1><p>${err.message}</p>`);
    }
  });

  // -------------------------------------------------------------
  // BACKGROUND PERIODIC GPA EMAIL REMINDERS SCHEDULER (1hr Check)
  // -------------------------------------------------------------
  const sendScheduledGpaReminders = async () => {
    try {
      console.log("[LMS Scheduler] Checking for scheduled GPA email reminders...");
      let allUsers = [];
      if (isPgAvailable) {
        try {
          allUsers = await db.select().from(users).where(
            or(
              eq(users.emailReminderPreference, "weekly"),
              eq(users.emailReminderPreference, "monthly")
            )
          );
        } catch (dbErr: any) {
          allUsers = memoryUsers.filter(u => u.emailReminderPreference === "weekly" || u.emailReminderPreference === "monthly");
        }
      } else {
        allUsers = memoryUsers.filter(u => u.emailReminderPreference === "weekly" || u.emailReminderPreference === "monthly");
      }

      const now = Date.now();
      const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;
      const ONE_MONTH_MS = 30 * 24 * 60 * 60 * 1000;

      const smtpUser = process.env.SMTP_USER || process.env.GMAIL_USER || "";
      const smtpPass = process.env.SMTP_PASS || "";
      let targetRecipient = "";

      for (const u of allUsers) {
        targetRecipient = String(u.email || "");
        if (!targetRecipient) continue;
        let lastSent = u.lastGpaEmailSentAt ? parseInt(u.lastGpaEmailSentAt) : 0;
        const intervalMs = u.emailReminderPreference === 'weekly' ? ONE_WEEK_MS : ONE_MONTH_MS;

        if (now - lastSent >= intervalMs) {
          console.log(`[LMS Scheduler] Sending scheduled reminder to ${targetRecipient}...`);

          const userGpaCourses = u.gpaCourses || [];
          if (userGpaCourses.length === 0) continue;

          const { subject, html } = buildGpaReminderEmail(u.name || "James Carter", u.email, u.gpaGoal || "3.5", userGpaCourses);

          if (smtpUser && smtpPass) {
            const transporter = nodemailer.createTransport({
              service: 'gmail',
              auth: {
                user: smtpUser,
                pass: smtpPass
              }
            });

            await transporter.sendMail({
              from: `"AduLearn Academic Office" <${smtpUser}>`,
              to: targetRecipient,
              subject,
              html
            });
            console.log(`[LMS Scheduler] Scheduled email dispatched successfully via nodemailer Gmail to ${targetRecipient}`);
          } else {
            console.log(`[LMS Scheduler] [Simulator Mode] Scheduled GPA email generated for ${targetRecipient}: ${subject}`);
          }

          // Update lastGpaEmailSentAt
          if (isPgAvailable) {
            try {
              await db.update(users).set({
                lastGpaEmailSentAt: String(now)
              }).where(eq(users.id, u.id));
            } catch (dbErr: any) {
              const uIdx = memoryUsers.findIndex(user => user.id === u.id || user.uid === u.uid);
              if (uIdx !== -1) {
                memoryUsers[uIdx].lastGpaEmailSentAt = String(now);
              }
            }
          } else {
            const uIdx = memoryUsers.findIndex(user => user.id === u.id || user.uid === u.uid);
            if (uIdx !== -1) {
              memoryUsers[uIdx].lastGpaEmailSentAt = String(now);
            }
          }
        }
      }
    } catch (err: any) {
      console.error("[LMS Scheduler] Error processing scheduled reminders:", err);
    }
  };

  // Run scheduler check on server boot and then every 1 hour (3600000ms)
  setTimeout(() => {
    sendScheduledGpaReminders().catch(console.error);
    setInterval(sendScheduledGpaReminders, 60 * 60 * 1000);
  }, 12000);

  // -------------------------------------------------------------
  // VITE DEV MIDDLEWARE OR PRODUCTION STATIC FILE HANDLER
  // -------------------------------------------------------------
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite dev server middleware integrated for live reload.");
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
    console.log("Serving static production files from dist directory.");
  }

  // JSON error responses (upload rejections, bad JSON, oversize bodies) instead of HTML stack traces
  app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const status = err?.status || (err instanceof multer.MulterError ? 400 : 400);
    const message = err?.type === 'entity.too.large' ? 'Request is too large.' : (err?.message || 'Bad request.');
    if (!res.headersSent) res.status(status).json({ success: false, error: message, message });
  });

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Express custom server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start the Express full-stack server:", err);
});
