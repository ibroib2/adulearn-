/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Course, Notification, Message, InstructorProfile } from '../types';

// No demo data ships with the app. Everything below is loaded live from the server
// (instructors, courses, students, payments are created through the admin panel).
export const INITIAL_INSTRUCTORS: InstructorProfile[] = [];

export const INITIAL_COURSES: Course[] = [];

export const INITIAL_NOTIFICATIONS: Notification[] = [];

export const INITIAL_MESSAGES: Message[] = [];
