/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, Suspense, lazy } from 'react';
import { ThemeProvider } from './components/ThemeContext';
const LandingPage = lazy(() => import('./components/LandingPage'));
const AuthFlow = lazy(() => import('./components/AuthFlow'));
const StudentDashboard = lazy(() => import('./components/StudentDashboard'));
const AdminPages = lazy(() => import('./components/AdminPages'));

import { ShieldAlert } from 'lucide-react';
import { PWAInstallButton, OfflineIndicator } from './components/PWAComponents';
import { Course, Notification, Message, User as UserType } from './types';
import { 
  INITIAL_COURSES, 
  INITIAL_NOTIFICATIONS, 
  INITIAL_MESSAGES 
} from './data/mockData';

// Setup clean storage in localStorage on boot (no demo data)
const initializeSandboxStorage = () => {
  // 1. Clean registered users (purge demo student)
  const existingUsers = localStorage.getItem('users');
  if (!existingUsers || existingUsers.includes('student-seed-1') || existingUsers.includes('student@example.com')) {
    localStorage.setItem('users', JSON.stringify([]));
  }

  // 2. Remove demo student messaging thread
  localStorage.removeItem('messages_admin_student@example.com');

  // 3. Purge stale demo course entries from cache if present
  const existingCourses = localStorage.getItem('adulearn_courses');
  if (existingCourses && (existingCourses.includes('BigBuckBunny') || existingCourses.includes('ElephantsDream'))) {
    localStorage.removeItem('adulearn_courses');
  }

  // 4. Setup clean notifications store
  if (!localStorage.getItem('adulearn_notifications')) {
    localStorage.setItem('adulearn_notifications', JSON.stringify(INITIAL_NOTIFICATIONS));
  }

  // 5. Setup dynamic categories list store
  if (!localStorage.getItem('adulearn_categories')) {
    localStorage.setItem('adulearn_categories', JSON.stringify(['development', 'health', 'engineering', 'business']));
  }
};

export default function App() {
  
  // Dynamic User State
  const [currentUser, setCurrentUser] = useState<UserType | null>(null);
  const [authScreenActive, setAuthScreenActive] = useState<'landing' | 'login' | 'register'>('landing');

  // Unified global databases loaded from sandbox
  const [courses, setCourses] = useState<Course[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [messages, setMessages] = useState<Message[]>(INITIAL_MESSAGES);
  const [categories, setCategories] = useState<string[]>([]);

  // Initialize data on boot
  useEffect(() => {
    initializeSandboxStorage();

    // Fetch dynamic courses from live API (PostgreSQL and persistent storage)
    const loadDBCourses = async () => {
      try {
        const res = await fetch("/api/courses/all");
        const data = await res.json();
        if (data.success && data.courses) {
          setCourses(data.courses);
          localStorage.setItem('adulearn_courses', JSON.stringify(data.courses));
        } else {
          const loadedCourses = localStorage.getItem('adulearn_courses');
          setCourses(loadedCourses ? JSON.parse(loadedCourses) : INITIAL_COURSES);
        }
      } catch (err) {
        console.warn("API sync fallback, loading local storage:", err);
        const loadedCourses = localStorage.getItem('adulearn_courses');
        setCourses(loadedCourses ? JSON.parse(loadedCourses) : INITIAL_COURSES);
      }
    };
    loadDBCourses();

    // Load actual notifications
    const loadedNotifs = localStorage.getItem('adulearn_notifications');
    setNotifications(loadedNotifs ? JSON.parse(loadedNotifs) : INITIAL_NOTIFICATIONS);

    // Load actual categories list
    const loadedCategories = localStorage.getItem('adulearn_categories');
    setCategories(loadedCategories ? JSON.parse(loadedCategories) : []);

    // Sync current logged in user if active on storage
    const loggedIn = sessionStorage.getItem('active_student_user');
    if (loggedIn) {
      setCurrentUser(JSON.parse(loggedIn));
    }
  }, []);

  // Single Device Login Policy: Periodically validate session with server
  const [deviceKickAlert, setDeviceKickAlert] = useState(false);

  useEffect(() => {
    if (!currentUser || !currentUser.email) return;
    const token = currentUser.sessionToken || sessionStorage.getItem('session_token');
    if (!token) return;

    const checkSession = async () => {
      try {
        const res = await fetch(`/api/auth/validate-session?email=${encodeURIComponent(currentUser.email)}&token=${encodeURIComponent(token)}`);
        const data = await res.json();
        if (data && data.valid === false) {
          // Another device has logged in with this account!
          setDeviceKickAlert(true);
          setCurrentUser(null);
          sessionStorage.removeItem('active_student_user');
          sessionStorage.removeItem('session_token');
          setAuthScreenActive('landing');
        }
      } catch (err) {
        // Network blip, continue
      }
    };

    const interval = setInterval(checkSession, 7000);
    window.addEventListener('focus', checkSession);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', checkSession);
    };
  }, [currentUser]);

  // Sync state modifications to storage and live PostgreSQL ledger
  const handleUpdateCourses = async (updatedCourses: Course[]) => {
    setCourses(updatedCourses);
    localStorage.setItem('adulearn_courses', JSON.stringify(updatedCourses));

    // Only staff can change the shared course catalogue on the server.
    if (!currentUser || (currentUser.role !== 'admin' && currentUser.role !== 'superadmin')) return;
    try {
      await fetch("/api/courses/save-all", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ coursesList: updatedCourses })
      });
    } catch (err) {
      console.warn("Could not sync courses database to local PostgreSQL:", err);
    }
  };

  const handleUpdateNotifications = (updatedNotifs: Notification[]) => {
    setNotifications(updatedNotifs);
    localStorage.setItem('adulearn_notifications', JSON.stringify(updatedNotifs));
  };

  const handleUpdateCategories = (updatedCategories: string[]) => {
    setCategories(updatedCategories);
    localStorage.setItem('adulearn_categories', JSON.stringify(updatedCategories));
  };

  const handleUpdateUser = (updatedUser: UserType) => {
    setCurrentUser(updatedUser);
    sessionStorage.setItem('active_student_user', JSON.stringify(updatedUser));

    // Also update users register inside local DB mock
    const usersRaw = localStorage.getItem('users');
    if (usersRaw) {
      const users: UserType[] = JSON.parse(usersRaw);
      const updatedList = users.map(u => u.id === updatedUser.id ? updatedUser : u);
      localStorage.setItem('users', JSON.stringify(updatedList));
    }
  };

  const handleAuthSuccess = (user: UserType) => {
    setCurrentUser(user);
    sessionStorage.setItem('active_student_user', JSON.stringify(user));
  };

  const handleLogout = () => {
    setCurrentUser(null);
    sessionStorage.removeItem('active_student_user');
    setAuthScreenActive('landing');
  };

  // Screen routing decider
  const renderScreen = () => {
    if (currentUser) {
      if (currentUser.role === 'admin' || currentUser.role === 'superadmin') {
        return (
          <AdminPages
            currentUser={currentUser}
            courses={courses}
            notifications={notifications}
            categories={categories}
            onLogout={handleLogout}
            onUpdateCourses={handleUpdateCourses}
            onUpdateNotifications={handleUpdateNotifications}
            onUpdateCategories={handleUpdateCategories}
          />
        );
      } else {
        return (
          <StudentDashboard
            currentUser={currentUser}
            courses={courses}
            notifications={notifications}
            messages={messages}
            categories={categories}
            onLogout={handleLogout}
            onUpdateUser={handleUpdateUser}
            onUpdateCourses={handleUpdateCourses}
            onUpdateNotifications={handleUpdateNotifications}
          />
        );
      }
    }

    switch (authScreenActive) {
      case 'login':
        return (
          <AuthFlow 
            initialMode="login"
            onAuthSuccess={handleAuthSuccess}
            onBackToLanding={() => setAuthScreenActive('landing')}
          />
        );
      case 'register':
        return (
          <AuthFlow 
            initialMode="register"
            onAuthSuccess={handleAuthSuccess}
            onBackToLanding={() => setAuthScreenActive('landing')}
          />
        );
      case 'landing':
      default:
        return (
          <LandingPage 
            onGetStarted={(mode) => setAuthScreenActive(mode)}
          />
        );
    }
  };

  return (
    <ThemeProvider>
      <OfflineIndicator />
      {!currentUser && <div className="fixed bottom-3 right-3 z-40"><PWAInstallButton /></div>}
      <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-sm text-slate-500">Loading…</div>}>
        {renderScreen()}
      </Suspense>

      {/* Strict Single-Device Login Kickout Modal */}
      {deviceKickAlert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 animate-fade-in font-sans">
          <div className="bg-white dark:bg-zinc-900 border border-rose-300 dark:border-rose-900/60 rounded-3xl max-w-md w-full p-6 text-center shadow-2xl space-y-4">
            <div className="h-16 w-16 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto shadow-inner">
              <ShieldAlert className="h-9 w-9" />
            </div>
            <div>
              <div className="inline-block px-3 py-1 bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 rounded-full text-[10px] font-bold font-mono uppercase tracking-wider mb-2">
                Single-Device Protected
              </div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-white">Logged In on Another Device</h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-2.5 leading-relaxed">
                You have been logged out because this AduLearn account was logged in from another device or browser. Only <strong className="text-slate-800 dark:text-zinc-200">one device is permitted at a time</strong> to prevent credential sharing and maintain portal integrity.
              </p>
            </div>
            <button
              onClick={() => {
                setDeviceKickAlert(false);
                setAuthScreenActive('login');
              }}
              className="w-full py-3 rounded-xl bg-indigo-600 text-white font-semibold text-xs hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-600/20 cursor-pointer"
            >
              Understood — Sign In Again
            </button>
          </div>
        </div>
      )}
    </ThemeProvider>
  );
}
