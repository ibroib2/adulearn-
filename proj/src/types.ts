/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Lesson {
  id: number;
  title: string;
  duration: string;
  videoUrl?: string; // offline video indicator or mockup url
  completed?: boolean;
  isOfflineVideo?: boolean;
}

export interface Material {
  id: number;
  name: string;
  size: string;
  type: 'pdf' | 'doc' | 'zip' | 'figma';
  downloadUrl?: string;
  content?: string;
}

export interface Course {
  id: number;
  title: string;
  category: string;
  description: string;
  instructor: string;
  instructorBio: string;
  instructorId?: string;
  instructorAvatar?: string;
  rating: number;
  students: number;
  lessons: Lesson[];
  materials: Material[];
  progress?: number;
  color: string;
  price?: string;
  lessonsCompletedCount?: number;
}

export interface Notification {
  id: number;
  title: string;
  message: string;
  type: 'success' | 'info' | 'warning' | 'error';
  time: string;
  read: boolean;
  userId?: string; // custom notification for specific user or all if empty
}

export interface Message {
  id: number;
  sender: string;
  text: string;
  time: string;
  senderAvatar: string;
  isMe: boolean;
  channelId?: string;
}

export interface InstructorProfile {
  id: string;
  name: string;
  email: string;
  roleTitle: string;
  avatar: string; // circle logo image URL or seed
  fee: number; // e.g. 200 ETB
  telebirrAccount: string;
  telebirrAccountName: string;
  cbeAccount: string;
  cbeAccountName: string;
  coursesAddedCount?: number;
  coursesList?: string[];
  bio?: string;
  isSuperAdmin?: boolean;
  isPayableCourseAdder?: boolean;
}

export interface User {
  id: string;
  uid?: string;
  name: string;
  email: string;
  avatar: string;
  role: 'student' | 'admin' | 'superadmin';
  joinedDate: string;
  enrolledCourseIds: number[];
  courseProgress: { [courseId: number]: { completedLessonIds: number[] } };
  gpaCourses?: { id: number; name: string; credits: number; grade: string }[];
  gpaGoal?: string;
  emailReminderPreference?: 'none' | 'weekly' | 'monthly';
  lastGpaEmailSentAt?: string;
  completedMaterialIds?: number[];
  phone?: string;
  location?: string;
  plan?: 'semester' | 'yearly' | 'none';
  paymentStatus?: 'paid' | 'unpaid' | 'pending';
  telebirrTxnId?: string;
  isPremium?: boolean;
  instructorId?: string;
  paidAmount?: number;
  password?: string;
  uniId?: string;
  age?: number | string;
  instructorName?: string;
  sessionToken?: string;
  paymentScreenshotUrl?: string;
}

export interface Testimonial {
  id: string;
  studentId: string;
  studentName: string;
  studentEmail?: string;
  avatar?: string;
  rating: number; // 0 to 5 stars
  content: string;
  university?: string;
  major?: string;
  date: string;
  verified?: boolean;
}
