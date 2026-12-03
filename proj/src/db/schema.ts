import { pgTable, serial, text, timestamp, boolean, integer, jsonb, numeric } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// 1. Instructors & Course Adders Table
export const instructors = pgTable('instructors', {
  id: text('id').primaryKey(), // 'inst-ibrahim', 'inst-ace-uni'
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  roleTitle: text('role_title').notNull().default('Course Adder • Subject Specialist'),
  avatar: text('avatar'),
  fee: numeric('fee', { precision: 10, scale: 2 }).notNull().default('200.00'),
  telebirrAccount: text('telebirr_account'),
  telebirrAccountName: text('telebirr_account_name'),
  cbeAccount: text('cbe_account'),
  cbeAccountName: text('cbe_account_name'),
  bio: text('bio'),
  isSuperAdmin: boolean('is_super_admin').notNull().default(false),
  isPayableCourseAdder: boolean('is_payable_course_adder').notNull().default(true),
  coursesAddedCount: integer('courses_added_count').notNull().default(0),
  coursesList: jsonb('courses_list').$type<string[]>().notNull().default([]),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// 2. Users Table (Students, Admins, Super Admin with 1-Device Session Lock)
export const users = pgTable('users', {
  id: text('id').primaryKey().$defaultFn(() => 'usr-' + Date.now() + '-' + Math.floor(Math.random() * 1000)),
  uid: text('uid').unique(), // Firebase Auth UID or student ID
  email: text('email').notNull().unique(),
  password: text('password').notNull().default(''),
  name: text('name').notNull(),
  uniId: text('uni_id'),
  age: integer('age').default(21),
  phone: text('phone'),
  avatar: text('avatar').notNull().default('0'),
  role: text('role').notNull().default('student'), // 'superadmin' | 'admin' | 'student'
  joinedDate: text('joined_date').notNull(),
  enrolledCourseIds: jsonb('enrolled_course_ids').$type<number[]>().notNull().default([]),
  courseProgress: jsonb('course_progress').$type<{ [courseId: number]: { completedLessonIds: number[] } }>().notNull().default({}),
  completedMaterialIds: jsonb('completed_material_ids').$type<number[]>().notNull().default([]),
  location: text('location'),
  plan: text('plan').notNull().default('none'), // 'none' | 'semester' | 'yearly'
  paymentStatus: text('payment_status').notNull().default('unpaid'), // 'unpaid' | 'pending' | 'paid'
  paidAmount: numeric('paid_amount', { precision: 10, scale: 2 }).default('0.00'),
  isPremium: boolean('is_premium').notNull().default(false),
  instructorId: text('instructor_id'),
  instructorName: text('instructor_name'),
  telebirrTxnId: text('telebirr_txn_id'),
  activeSessionToken: text('active_session_token'),
  gpaGoal: text('gpa_goal').default('3.5'),
  emailReminderPreference: text('email_reminder_preference').default('none'), // 'none' | 'weekly' | 'monthly'
  lastGpaEmailSentAt: text('last_gpa_email_sent_at'),
  gpaCourses: jsonb('gpa_courses').$type<any[]>().notNull().default([]),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// 3. Courses Table
export const courses = pgTable('courses', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  description: text('description').notNull(),
  instructor: text('instructor').notNull(),
  instructorId: text('instructor_id'),
  instructorBio: text('instructor_bio').notNull().default(''),
  instructorAvatar: text('instructor_avatar'),
  rating: text('rating').notNull().default('4.8'),
  students: integer('students').notNull().default(0),
  color: text('color').notNull().default('blue'),
  price: text('price').notNull().default('200 ETB'),
  numericPrice: numeric('numeric_price', { precision: 10, scale: 2 }).default('200.00'),
  isPublished: boolean('is_published').notNull().default(true),
  lessons: jsonb('lessons').$type<any[]>().notNull().default([]),
  materials: jsonb('materials').$type<any[]>().notNull().default([]),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// 4. Payment Receipts Table (Manual Telebirr & CBE Approval Workflow)
export const paymentReceipts = pgTable('payment_receipts', {
  id: text('id').primaryKey(), // 'PAY-...'
  studentId: text('student_id').notNull(),
  studentEmail: text('student_email').notNull(),
  plan: text('plan').notNull().default('Semester'),
  amount: numeric('amount', { precision: 10, scale: 2 }).notNull().default('200.00'),
  transactionId: text('transaction_id').notNull().unique(),
  receiptUrl: text('receipt_url').notNull(),
  status: text('status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected'
  paymentMethod: text('payment_method').notNull().default('telebirr'), // 'telebirr' | 'cbe'
  targetInstructorId: text('target_instructor_id').notNull(),
  targetInstructorName: text('target_instructor_name').notNull(),
  rejectionReason: text('rejection_reason'),
  reviewedBy: text('reviewed_by'),
  reviewedAt: text('reviewed_at'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// 5. Enrollments Table
export const enrollments = pgTable('enrollments', {
  id: serial('id').primaryKey(),
  userId: text('user_id').notNull(),
  courseId: integer('course_id').notNull(),
  instructorId: text('instructor_id'),
  planType: text('plan_type').notNull().default('semester'),
  isActive: boolean('is_active').notNull().default(true),
  enrolledAt: timestamp('enrolled_at').defaultNow(),
  expiresAt: timestamp('expires_at'),
});

// 6. Device Sessions (Enforcing 1-Device Policy)
export const deviceSessions = pgTable('device_sessions', {
  id: serial('id').primaryKey(),
  userId: text('user_id').notNull(),
  userEmail: text('user_email').notNull(),
  sessionToken: text('session_token').notNull().unique(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  isActive: boolean('is_active').notNull().default(true),
  lastActiveAt: timestamp('last_active_at').defaultNow(),
  createdAt: timestamp('created_at').defaultNow(),
});

// 7. Messages & Chat
export const messages = pgTable('messages', {
  id: serial('id').primaryKey(),
  sender: text('sender').notNull(),
  text: text('text').notNull(),
  time: text('time').notNull(),
  senderAvatar: text('sender_avatar').notNull(),
  isMe: boolean('is_me').notNull().default(false),
  channelId: text('channel_id').notNull().default('admin'), // 'admin' | 'ai' | 'announcements'
  userId: text('user_id'), // associated student/admin
  createdAt: timestamp('created_at').defaultNow(),
});

// 8. Notifications
export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  type: text('type').notNull().default('info'), // 'success' | 'info' | 'warning' | 'error'
  time: text('time').notNull(),
  read: boolean('read').notNull().default(false),
  userId: text('user_id'),
  createdAt: timestamp('created_at').defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  enrollments: many(enrollments),
  receipts: many(paymentReceipts),
}));

export const coursesRelations = relations(courses, ({ many }) => ({
  enrollments: many(enrollments),
}));
