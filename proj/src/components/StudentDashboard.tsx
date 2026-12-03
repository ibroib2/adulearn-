/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  BookOpen, 
  Award, 
  Clock, 
  LineChart, 
  Calendar, 
  MessageSquare, 
  Settings as SettingsIcon, 
  User, 
  LogOut, 
  Bell, 
  Search, 
  Video, 
  FileText, 
  CheckCircle, 
  Moon, 
  Sun, 
  Play, 
  Pause, 
  RotateCcw, 
  Plus, 
  Trash, 
  Download, 
  BookMarked, 
  Menu, 
  X, 
  Flame, 
  Send,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  GraduationCap,
  Repeat,
  ShieldCheck,
  CreditCard,
  AlertCircle,
  TrendingUp,
  Mail,
  Lock,
  CheckCircle2,
  Activity,
  RefreshCw,
  Info,
  Crown,
  Star,
  Quote
} from 'lucide-react';

import { Course, Lesson, Material, Notification, Message, User as UserType, InstructorProfile } from '../types';
import { INITIAL_INSTRUCTORS } from '../data/mockData';
import { useTheme } from './ThemeContext';
import { TelebirrPayment } from './TelebirrPayment';
import {
  ResponsiveContainer,
  LineChart as RechartsLineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';

interface StudentDashboardProps {
  currentUser: UserType;
  courses: Course[];
  notifications: Notification[];
  messages: Message[];
  categories?: string[];
  onLogout: () => void;
  onUpdateUser: (updated: UserType) => void;
  onUpdateNotifications: (notiList: Notification[]) => void;
  onUpdateCourses: (courseList: Course[]) => void;
}

export default function StudentDashboard({
  currentUser,
  courses,
  notifications,
  messages,
  categories = [],
  onLogout,
  onUpdateUser,
  onUpdateNotifications,
  onUpdateCourses
}: StudentDashboardProps) {

  const { darkMode, toggleDarkMode } = useTheme();
  
  // Navigation states
  const [activeTab, setActiveTab] = useState<'home' | 'courses' | 'messages' | 'timer' | 'gpa' | 'settings' | 'billing' | 'testimonial'>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Dynamic Course Adders / Lecturers list
  const [instructorsList, setInstructorsList] = useState<InstructorProfile[]>(INITIAL_INSTRUCTORS);

  useEffect(() => {
    const fetchLiveInstructors = async () => {
      try {
        const res = await fetch('/api/instructors');
        const data = await res.json();
        if (res.ok && data.success && Array.isArray(data.instructors) && data.instructors.length > 0) {
          setInstructorsList(data.instructors);
        }
      } catch (err) {
        console.warn("Using fallback instructors in StudentDashboard:", err);
      }
    };
    fetchLiveInstructors();
  }, []);

  const getInstructorInfo = (instructorName?: string, instructorId?: string) => {
    if (!instructorName && !instructorId) return null;
    const cleanName = instructorName ? instructorName.trim().toLowerCase() : '';
    return instructorsList.find(i => 
      (instructorId && i.id === instructorId) ||
      (cleanName && i.name.trim().toLowerCase() === cleanName)
    );
  };

  const getInstructorAvatar = (instructorName?: string, instructorId?: string, courseAvatar?: string) => {
    const match = getInstructorInfo(instructorName, instructorId);
    if (match?.avatar && match.avatar.trim().length > 0) {
      return match.avatar;
    }
    if (courseAvatar && courseAvatar.trim().length > 0) {
      return courseAvatar;
    }
    return `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(instructorName || 'Lecturer')}`;
  };
  
  // Testimonial submission state (0-5 stars)
  const [testimonialRating, setTestimonialRating] = useState<number>(5);
  const [testimonialHoverRating, setTestimonialHoverRating] = useState<number | null>(null);
  const [testimonialContent, setTestimonialContent] = useState('');
  const [testimonialUniversity, setTestimonialUniversity] = useState('');
  const [testimonialMajor, setTestimonialMajor] = useState('');
  const [testimonialSuccess, setTestimonialSuccess] = useState('');
  const [testimonialError, setTestimonialError] = useState('');
  const [isSubmittingTestimonial, setIsSubmittingTestimonial] = useState(false);
  const [mySubmittedTestimonial, setMySubmittedTestimonial] = useState<any>(null);

  // Tab lock check
  const handleTabClick = (tab: 'home' | 'courses' | 'messages' | 'timer' | 'gpa' | 'settings' | 'billing' | 'testimonial') => {
    if (timerIsActive) {
      const warningNoti: Notification = {
        id: Date.now(),
        title: '🔒 Navigation Locked',
        message: 'Pomodoro study session is active. Switch off or pause the Pomodoro timer countdown to unlock navigation tabs.',
        type: 'warning',
        time: 'Just now',
        read: false
      };
      onUpdateNotifications([warningNoti, ...notifications]);
      return;
    }
    setActiveTab(tab);
    setSelectedCourse(null);
    setMobileMenuOpen(false);
  };

  const handleSubmitTestimonial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testimonialContent.trim()) {
      setTestimonialError("Please write your testimonial story or feedback.");
      return;
    }

    setIsSubmittingTestimonial(true);
    setTestimonialError('');
    setTestimonialSuccess('');

    try {
      const res = await fetch('/api/testimonials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: currentUser.id,
          studentName: currentUser.name,
          studentEmail: currentUser.email,
          rating: testimonialRating,
          content: testimonialContent.trim(),
          university: testimonialUniversity.trim(),
          major: testimonialMajor.trim(),
          avatar: currentUser.avatar
        })
      });
      const data = await res.json();
      setIsSubmittingTestimonial(false);

      if (res.ok && data.success) {
        setMySubmittedTestimonial(data.testimonial);
        setTestimonialSuccess(`🎉 Thank you ${currentUser.name}! Your ${testimonialRating}-star testimonial has been published live to the AduLearn Landing Page.`);
        setTestimonialContent('');
      } else {
        setTestimonialError(data.message || 'Failed to submit testimonial.');
      }
    } catch (err: any) {
      setIsSubmittingTestimonial(false);
      setTestimonialError('Unable to connect to server. Please check your network connection.');
    }
  };

  // Courses filters & search
  const [courseFilter, setCourseFilter] = useState<string>('all');
  const [courseSearch, setCourseSearch] = useState('');
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [activeCourseTab, setActiveCourseTab] = useState<'content' | 'materials'>('content');

  // Video Streaming control
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [isPlayingVideo, setIsPlayingVideo] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);

  // Messages separate threads flow
  const [selectedChannel, setSelectedChannel] = useState<'admin' | 'ai' | 'notices'>('admin');
  const [isAiLoading, setIsAiLoading] = useState(false);

  const [messagesAdmin, setMessagesAdmin] = useState<Message[]>(() => {
    const saved = localStorage.getItem(`messages_admin_${currentUser.id}`);
    return saved ? JSON.parse(saved) : [
      {
        id: 1,
        sender: 'Admin',
        text: "Welcome to the Academic Help Desk. Ask me anything. As the course administrator, I am here to review grade profiles, clear syllabus books, or answer registration questions. Your inquiries will be submitted to the Admin portal.",
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        senderAvatar: 'admin',
        isMe: false
      }
    ];
  });

  const [messagesAi, setMessagesAi] = useState<Message[]>(() => {
    const saved = localStorage.getItem(`messages_ai_${currentUser.id}`);
    return saved ? JSON.parse(saved) : [
      {
        id: 1,
        sender: 'AI Chatbot',
        text: "Hello! I am your AI Chatbot. If you get stuck in your studying, have questions about coding patterns, UI design concepts, or need guidance on any course topic, just ask me and I will guide you!",
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        senderAvatar: 'ai-tutor',
        isMe: false
      }
    ];
  });

  const [messagesNotices, setMessagesNotices] = useState<Message[]>(() => {
    const saved = localStorage.getItem(`messages_notices_${currentUser.id}`);
    return saved ? JSON.parse(saved) : [
      {
        id: 1,
        sender: 'Instructor Broadcast',
        text: "Important: The mid-semester syllabus evaluation starts next Monday. Please review UI/UX Design fundamentals and Web Engineering principles. Recommended reference slidebooks have been dispatched to your GPA Planner portal.",
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        senderAvatar: 'broadcast',
        isMe: false
      },
      {
        id: 2,
        sender: 'Dept Head',
        text: "Announcement: Annual subscription passes are now activated for all students registered inside our secure PostgreSQL database cohort groups.",
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        senderAvatar: 'dept-head',
        isMe: false
      }
    ];
  });

  const [messageText, setMessageText] = useState('');
  const chatEndRef = useRef<HTMLDivElement>(null);

  // GPA calculator local state
  const [gpaCourses, setGpaCourses] = useState(() => {
    return currentUser.gpaCourses || [];
  });
  const [gpaNewName, setGpaNewName] = useState('');
  const [gpaNewCredits, setGpaNewCredits] = useState('3');
  const [gpaNewGrade, setGpaNewGrade] = useState('A');

  // GPA report dispatch and preview local states
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [emailSentResult, setEmailSentResult] = useState<any>(null);
  const [showEmailModal, setShowEmailModal] = useState(false);

  // New GPA target, email reminder settings states
  const [gpaGoal, setGpaGoal] = useState<string>(() => {
    return currentUser.gpaGoal || "3.5";
  });
  const [gpaGoalError, setGpaGoalError] = useState<string>('');
  const [emailReminderPreference, setEmailReminderPreference] = useState<'none' | 'weekly' | 'monthly'>(() => {
    return currentUser.emailReminderPreference || 'none';
  });
  const [isSavingGpaGoal, setIsSavingGpaGoal] = useState(false);
  const [isSendingTestReminder, setIsSendingTestReminder] = useState(false);
  const [testReminderResult, setTestReminderResult] = useState<any>(null);
  const [showTestReminderModal, setShowTestReminderModal] = useState(false);

  // Pomodoro timer states
  const [timerTime, setTimerTime] = useState(25 * 60);
  const [timerMode, setTimerMode] = useState<'pomodoro' | 'short' | 'long'>('pomodoro');
  const [timerIsActive, setTimerIsActive] = useState(false);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const [pomodoroStats, setPomodoroStats] = useState<{ sessionsToday: number | null, totalMinutes: number | null }>({
    sessionsToday: null,
    totalMinutes: null
  });

  // Telebirr secure payment integration states
  const [selectedBillingPlan, setSelectedBillingPlan] = useState<'semester' | 'yearly'>('semester');
  const [paymentMode, setPaymentMode] = useState<'upload' | 'express'>('upload');
  const [billingPhone, setBillingPhone] = useState('+251 9');
  const [billingPin, setBillingPin] = useState('');
  const [billingStatus, setBillingStatus] = useState<'idle' | 'linking' | 'authorizing' | 'success' | 'error'>('idle');
  const [billingTxnId, setBillingTxnId] = useState('');
  const [billingError, setBillingError] = useState('');

  // Notifications modal check
  const [showNotificationsDropdown, setShowNotificationsDropdown] = useState(false);

  // Interactive Material Reader with TTS states
  const [activeReadMaterial, setActiveReadMaterial] = useState<Material | null>(null);
  const [showReaderModal, setShowReaderModal] = useState(false);
  const [isSpeakingText, setIsSpeakingText] = useState(false);
  const [isSpeakPaused, setIsSpeakPaused] = useState(false);
  const [ttsRate, setTtsRate] = useState<number>(1.0);
  const [videoLoopMode, setVideoLoopMode] = useState<boolean>(true);
  const [speakingParagraphIndex, setSpeakingParagraphIndex] = useState<number | null>(null);

  // Sync messaging threads to storage
  useEffect(() => {
    localStorage.setItem(`messages_admin_${currentUser.id}`, JSON.stringify(messagesAdmin));
  }, [messagesAdmin, currentUser.id]);

  useEffect(() => {
    localStorage.setItem(`messages_ai_${currentUser.id}`, JSON.stringify(messagesAi));
  }, [messagesAi, currentUser.id]);

  useEffect(() => {
    localStorage.setItem(`messages_notices_${currentUser.id}`, JSON.stringify(messagesNotices));
  }, [messagesNotices, currentUser.id]);

  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messagesAdmin, messagesAi, messagesNotices, selectedChannel]);

  // Sync selectedCourse and activeLesson with latest courses from props (from localStorage admin actions)
  useEffect(() => {
    if (selectedCourse) {
      const currentLatest = courses.find(c => String(c.id) === String(selectedCourse.id));
      if (currentLatest) {
        setSelectedCourse(currentLatest);
        if (activeLesson) {
          const freshLesson = (currentLatest.lessons || []).find(l => String(l.id) === String(activeLesson.id));
          if (freshLesson) {
            setActiveLesson(freshLesson);
          }
        }
      }
    }
  }, [courses]);

  // Pomodoro interval timing
  useEffect(() => {
    if (timerIsActive) {
      timerIntervalRef.current = setInterval(() => {
        setTimerTime((prev) => {
          if (prev <= 1) {
            setTimerIsActive(false);
            if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
            
            // Increment statistics when timer finishes
            const minutes = timerMode === 'pomodoro' ? 25 : timerMode === 'short' ? 5 : 15;
            setPomodoroStats(prevStats => ({
              sessionsToday: (prevStats.sessionsToday ?? 0) + (timerMode === 'pomodoro' ? 1 : 0),
              totalMinutes: (prevStats.totalMinutes ?? 0) + minutes
            }));
            
            // Add a visual notification alert sound or toast!
            const newNoti: Notification = {
              id: Date.now(),
              title: 'Study Session Finished!',
              message: `Congratulations! Your ${timerMode === 'pomodoro' ? '25-minute PomodoroFocus Session' : 'break duration'} has elapsed successfully. Great pacing! +100 XP awarded to your user leaderboard score.`,
              type: 'success',
              time: 'Just now',
              read: false
            };
            onUpdateNotifications([newNoti, ...notifications]);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    }
    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    };
  }, [timerIsActive, timerMode]);

  // Dynamic Gamification score calculation
  const getMaterialContent = (matName: string, matObj?: Material | null): { title: string; paragraphs: string[] } => {
    if (matObj && matObj.content) {
      const pars = matObj.content
        .split(/\n\s*\n/)
        .map(p => p.trim())
        .filter(p => p.length > 0);
      return {
        title: matName,
        paragraphs: pars.length > 0 ? pars : [matObj.content]
      };
    }

    const lowerName = matName.toLowerCase();
    
    if (lowerName.includes('compeliers') || lowerName.includes('compilers') || lowerName.includes('lecture') || lowerName.includes('theory')) {
      return {
        title: matName,
        paragraphs: [
          "Section 1.1: Foundations of Lexical Analysis & Tokenization. In traditional compiler pipelines, scanning or lexical analysis is the initial phase where the compiler reads the stream of characters from source code and constructs meaningful tokens representing variables, keywords, and punctuation.",
          "Section 1.2: Context-Free Grammars and AST Parse Trees. Once token sequences are produced, the parser checks their syntactic layout against formal language grammar specs. An Abstract Syntax Tree (AST) is generated to map expressions into program hierarchy tree branches recursively.",
          "Section 1.3: Intermediate Representation and Optimizations. Compilers rarely generate machine binaries directly from trees. Instead, they transform structures into a simplified intermediate representation (IR) to optimize registers, strip dead loads, inline tail-recursive jumps, and maximize runtime loop efficiency."
        ]
      };
    }
    
    if (lowerName.includes('syllab') || lowerName.includes('guide') || lowerName.includes('sheet') || lowerName.includes('book')) {
      return {
        title: matName,
        paragraphs: [
          "Welcome to the Academic Master Curriculum. In this syllabus guide, we map the entire semester schedule starting with foundation structures up to full expert-level design patterns and algorithmic modeling.",
          "Primary Grading Schema: Classroom attendance counts for 10% of final cohort weight. Study Interval Pomodoro logs and leaderboard rankings yield an extra 20% bonus points. Compilers mid-term test accounts for 30%, and the final team project covers the remaining 40%.",
          "Required Reading and Resources: Ensure all students complete weekly readings prior to live office hours, download the provided asset packs, watch uploaded MP4 offline streams, and post questions inside the Administrative support channel."
        ]
      };
    }

    if (lowerName.includes('react') || lowerName.includes('web') || lowerName.includes('design') || lowerName.includes('figma')) {
      return {
        title: matName,
        paragraphs: [
          "Chapter 1: Modern Component Lifecycles and Virtual DOM. React abstracts the heavy work of direct browser window document tree updates through memory diffs. Render passes reconcile state discrepancies incrementally to trigger precise layout redraws.",
          "Chapter 2: Managing Shared Variables with High Contrast States. State represents contextual data stored over a component's lifecycle. Lifting state up to a shared ancestor root keeps child components in sync while maintaining granular modular code structures.",
          "Chapter 3: Custom hooks and Responsive Media Breakpoints. By custom hook extraction, developers containerize business logic separate from layout code. Pairing hooks with standard viewport sizes enables fluid CSS flex-grid changes for smartphones up to ultra-wide displays."
        ]
      };
    }

    // Default fallback content
    return {
      title: matName,
      paragraphs: [
        "Unit 1 Overview: High-Impact Independent Study Core. When reviewing academic materials, we recommend reading sequentially while keeping high-level study notes. This guide has been compiled by System Administration to speed up student onboarding.",
        "Unit 2 Concept Breakdown: Practical application of terminology. For computer science and software development tracks, we recommend running concurrent workspace compilers alongside reading text. Implement each concept individually to secure optimal retention.",
        "Unit 3 Self-Assessment: Check quiz milestones. Complete the optional peer review assignments listed at the end of this syllabus guide. Your completion log will submit to the administration rank database upon completion."
      ]
    };
  };

  const handleStartTTS = (textToRead: string, paragraphIdx: number | null = null) => {
    if (!textToRead) return;
    
    setSpeakingParagraphIndex(paragraphIdx);
    
    if (!window.speechSynthesis) {
      setIsSpeakingText(true);
      setIsSpeakPaused(false);
      return;
    }

    window.speechSynthesis.cancel();
    
    const utterance = new SpeechSynthesisUtterance(textToRead);
    utterance.rate = ttsRate;
    
    utterance.onend = () => {
      setIsSpeakingText(false);
      setIsSpeakPaused(false);
      setSpeakingParagraphIndex(null);
    };
    
    utterance.onerror = () => {
      setIsSpeakingText(false);
      setIsSpeakPaused(false);
      setSpeakingParagraphIndex(null);
    };
    
    setIsSpeakingText(true);
    setIsSpeakPaused(false);
    
    window.speechSynthesis.speak(utterance);
  };

  const handlePauseTTS = () => {
    if (!window.speechSynthesis) {
      setIsSpeakPaused(!isSpeakPaused);
      return;
    }

    if (window.speechSynthesis.speaking) {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
        setIsSpeakPaused(false);
      } else {
        window.speechSynthesis.pause();
        setIsSpeakPaused(true);
      }
    }
  };

  const handleStopTTS = () => {
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setIsSpeakingText(false);
    setIsSpeakPaused(false);
    setSpeakingParagraphIndex(null);
  };

  const calculateXP = () => {
    let xp = 1000;
    
    // Lessons completed: +150 XP each
    const completedLessonCount = courses.reduce((sum, course) => {
      const progressRecord = currentUser.courseProgress[course.id];
      return sum + (progressRecord ? progressRecord.completedLessonIds.length : 0);
    }, 0);
    xp += completedLessonCount * 150;

    // Materials/Books read: +75 XP each
    const completedMaterials = currentUser.completedMaterialIds || [];
    xp += completedMaterials.length * 75;

    // Pomodoro extra logs today: +100 XP each
    const sessionsToday = pomodoroStats.sessionsToday ?? 0;
    if (sessionsToday > 3) {
      xp += (sessionsToday - 3) * 100;
    }

    return xp;
  };

  // Toggle material completed
  const handleToggleMaterialCompleted = (materialId: number) => {
    const completedMatIds = currentUser.completedMaterialIds || [];
    let updated: number[];
    if (completedMatIds.includes(materialId)) {
      updated = completedMatIds.filter(id => id !== materialId);
    } else {
      updated = [...completedMatIds, materialId];
      // Display elegant system announcement
      const checkNoti: Notification = {
        id: Date.now(),
        title: '📚 Syllabus Material Checked',
        message: 'You reviewed custom syllabus materials/books. +75 XP has been awarded and loaded onto cohort rankings.',
        type: 'success',
        time: 'Just now',
        read: false
      };
      onUpdateNotifications([checkNoti, ...notifications]);
    }

    const updatedUser: UserType = {
      ...currentUser,
      completedMaterialIds: updated
    };
    onUpdateUser(updatedUser);
  };

  // Avatar string resolver base64 or seed
  const getAvatarUrl = (avatarStr: string) => {
    if (avatarStr && avatarStr.startsWith('data:image')) {
      return avatarStr;
    }
    return `https://api.dicebear.com/7.x/avataaars/svg?seed=${avatarStr || currentUser.name}`;
  };

  // Handle student profile edit settings submit
  const [profileName, setProfileName] = useState(currentUser.name);
  const [profileEmail, setProfileEmail] = useState(currentUser.email);
  const [profilePhone, setProfilePhone] = useState(currentUser.phone || '+1 (555) 381-4821');
  const [profileLocation, setProfileLocation] = useState(currentUser.location || 'Austin, TX');
  const [profileAvatar, setProfileAvatar] = useState(currentUser.avatar || currentUser.name);
  
  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const updatedUser: UserType = {
      ...currentUser,
      name: profileName,
      email: profileEmail,
      phone: profilePhone,
      location: profileLocation,
      avatar: profileAvatar,
      gpaCourses: gpaCourses
    };
    onUpdateUser(updatedUser);
    
    const newNoti: Notification = {
      id: Date.now(),
      title: 'Profile Updated',
      message: 'Your student contact number, location, and customizable avatar image render was synchronized successfully.',
      type: 'success',
      time: 'Just now',
      read: false
    };
    onUpdateNotifications([newNoti, ...notifications]);
  };

  // GPA grading lookup table
  const GRADE_POINTS: { [key: string]: number } = {
    'A': 4.0, 'A-': 3.7,
    'B+': 3.3, 'B': 3.0, 'B-': 2.7,
    'C+': 2.3, 'C': 2.0, 'C-': 1.7,
    'D+': 1.3, 'D': 1.0, 'F': 0.0
  };

  const calculateGPA = () => {
    let sumGradepoints = 0;
    let sumCredits = 0;
    gpaCourses.forEach(c => {
      if (c.grade && c.grade !== 'IP') {
        const pt = GRADE_POINTS[c.grade] ?? 0.0;
        sumGradepoints += pt * c.credits;
        sumCredits += c.credits;
      }
    });
    return sumCredits > 0 ? (sumGradepoints / sumCredits).toFixed(2) : '4.00';
  };

  const handleAddGPACourse = () => {
    if (!gpaNewName) return;
    const item = {
      id: Date.now(),
      name: gpaNewName,
      credits: parseInt(gpaNewCredits) || 3,
      grade: gpaNewGrade
    };
    const fresh = [...gpaCourses, item];
    setGpaCourses(fresh);
    setGpaNewName('');
    
    // Sync to user profile as well
    const updatedUser = {
      ...currentUser,
      gpaCourses: fresh
    };
    onUpdateUser(updatedUser);

    // Sync with Postgres database
    fetch("/api/users/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        uid: currentUser.id,
        gpaCourses: fresh
      })
    }).catch(err => console.warn("Offline GPA sync:", err));
  };

  const handleRemoveGPACourse = (id: number) => {
    const fresh = gpaCourses.filter(c => c.id !== id);
    setGpaCourses(fresh);
    
    // Sync to user profile
    const updatedUser = {
      ...currentUser,
      gpaCourses: fresh
    };
    onUpdateUser(updatedUser);

    // Sync with Postgres database
    fetch("/api/users/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        uid: currentUser.id,
        gpaCourses: fresh
      })
    }).catch(err => console.warn("Offline GPA sync:", err));
  };

  // Update specific course's grade in-place
  const handleUpdateCourseGrade = (courseId: number, newGrade: string) => {
    const fresh = gpaCourses.map(c => c.id === courseId ? { ...c, grade: newGrade } : c);
    setGpaCourses(fresh);
    
    // Sync to user profile
    const updatedUser = {
      ...currentUser,
      gpaCourses: fresh
    };
    onUpdateUser(updatedUser);

    // Sync with Postgres database
    fetch("/api/users/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        uid: currentUser.id,
        gpaCourses: fresh
      })
    }).catch(err => console.warn("Offline GPA sync:", err));
  };

  // Save student GPA Goal and reminder alerts settings
  const handleSaveGpaGoalAndPreferences = async (newGoal: string, pref: 'none' | 'weekly' | 'monthly') => {
    const val = parseFloat(newGoal);
    if (isNaN(val) || val < 0.0 || val > 4.0) {
      setGpaGoalError("Target GPA must be a number between 0.0 and 4.0");
      return;
    }
    setGpaGoalError("");
    setIsSavingGpaGoal(true);
    try {
      const updatedUser = {
        ...currentUser,
        gpaGoal: newGoal,
        emailReminderPreference: pref
      };

      // Sync with Postgres DB
      try {
        await fetch("/api/users/update", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            uid: currentUser.id,
            gpaGoal: newGoal,
            emailReminderPreference: pref,
            gpaCourses: gpaCourses
          })
        });
      } catch (err) {
        console.warn("Postgres update failed, relying on offline storage sync:", err);
      }

      onUpdateUser(updatedUser);

      // Trigger standard in-app notification success alert
      const noti: Notification = {
        id: Date.now(),
        title: "🎯 GPA Goal & Preferences Saved",
        message: `Your semester target is now locked at ${val.toFixed(2)} and email alerts are set to: ${pref === 'none' ? 'Disabled' : pref === 'weekly' ? 'Weekly Reminders' : 'Monthly Reminders'}.`,
        type: "success",
        time: "Just now",
        read: false
      };
      onUpdateNotifications([noti, ...notifications]);
    } catch (err) {
      console.error("Save GPA goals exception:", err);
    } finally {
      setIsSavingGpaGoal(false);
    }
  };

  // Send real-time/simulated GPA Progress Email immediately
  const handleSendTestReminder = async () => {
    if (isSendingTestReminder) return;
    setIsSendingTestReminder(true);
    setTestReminderResult(null);
    try {
      const payload = {
        email: currentUser.email,
        studentName: currentUser.name,
        gpaGoal: gpaGoal,
        gpaCourses: gpaCourses
      };

      const res = await fetch("/api/email/send-gpa-reminder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      
      const data = await res.json();
      if (res.ok && data.success) {
        setTestReminderResult(data);
        setShowTestReminderModal(true);
        
        const noti: Notification = {
          id: Date.now(),
          title: "📧 GPA Progress Email Sent",
          message: `A test academic progress reminder email was dispatched to ${currentUser.email}. Check your inbox or click 'View Simulated Mail'!`,
          type: "success",
          time: "Just now",
          read: false
        };
        onUpdateNotifications([noti, ...notifications]);
      } else {
        throw new Error(data.error || "Failed to dispatch test reminder.");
      }
    } catch (err: any) {
      console.error(err);
      const errNoti: Notification = {
        id: Date.now(),
        title: "❌ Reminder Failed",
        message: err.message || "Failed to dispatch test reminder email.",
        type: "error",
        time: "Just now",
        read: false
      };
      onUpdateNotifications([errNoti, ...notifications]);
    } finally {
      setIsSendingTestReminder(false);
    }
  };

  // Find all uncompleted materials for enrolled courses
  const getUnreadSyllabusBooks = () => {
    const isPremium = Boolean(currentUser.plan === 'yearly' || (currentUser as any).plan === 'premium' || currentUser.isPremium);
    const enrolledList = isPremium ? courses : courses.filter(c => (currentUser.enrolledCourseIds || []).includes(c.id));
    const unread: Array<{ id: number; name: string; courseTitle: string }> = [];
    
    enrolledList.forEach(course => {
      course.materials.forEach(mat => {
        const isCompleted = (currentUser.completedMaterialIds || []).includes(mat.id);
        if (!isCompleted) {
          unread.push({
            id: mat.id,
            name: mat.name,
            courseTitle: course.title
          });
        }
      });
    });
    
    return unread;
  };

  const handleSendGpaEmail = async () => {
    if (isSendingEmail) return;
    setIsSendingEmail(true);
    try {
      const payload = {
        email: currentUser.email,
        studentName: currentUser.name,
        gpa: calculateGPA(),
        gradeReport: gpaCourses.map(c => ({ name: c.name, credits: c.credits, grade: c.grade })),
        xpValue: calculateXP()
      };

      const res = await fetch("/api/email/send-gpa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      
      const data = await res.json();
      if (res.ok && data.success) {
        setEmailSentResult(data);
        setShowEmailModal(true);
        
        // Add a beautiful in-app study notification about the sent email
        const noti: Notification = {
          id: Date.now(),
          title: "📧 GPA Evaluation Sent",
          message: `Academic report dispatched to registered student email ${currentUser.email}. Check your inbox or click 'View Simulated Mail' to inspect draft!`,
          type: "success",
          time: "Just now",
          read: false
        };
        onUpdateNotifications([noti, ...notifications]);
      } else {
        throw new Error(data.error || "Failed registration deliverability.");
      }
    } catch (err: any) {
      console.error(err);
      const errNoti: Notification = {
        id: Date.now(),
        title: "❌ Report Outbox Failed",
        message: err.message || "Unable to reach LMS mailer server. Make sure server is alive and ports are clear.",
        type: "success",
        time: "Just now",
        read: false
      };
      onUpdateNotifications([errNoti, ...notifications]);
    } finally {
      setIsSendingEmail(false);
    }
  };

  // Message dispatch handle
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageText.trim()) return;
    
    const textToSend = messageText;
    const studentMessage: Message = {
      id: Date.now(),
      sender: 'You',
      text: textToSend,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      senderAvatar: 'student',
      isMe: true
    };
    
    setMessageText('');

    if (selectedChannel === 'admin') {
      setMessagesAdmin(prev => [...prev, studentMessage]);
    } else if (selectedChannel === 'ai') {
      const currentHistory = [...messagesAi];
      setMessagesAi(prev => [...prev, studentMessage]);
      setIsAiLoading(true);

      try {
        const formattedHistory = currentHistory.map(m => ({
          role: m.senderAvatar === 'ai-tutor' ? 'model' : 'user',
          parts: [{ text: m.text }]
        }));

        const res = await fetch("/api/gemini/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: textToSend,
            history: formattedHistory
          })
        });
        const data = await res.json();
        const aiResponse: Message = {
          id: Date.now() + 2,
          sender: 'AI Chatbot',
          text: data.text || "I was unable to retrieve a response from our AI system.",
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          senderAvatar: 'ai-tutor',
          isMe: false
        };
        setMessagesAi(prev => [...prev, aiResponse]);
      } catch (err) {
        console.error("AI chat call error:", err);
        const errorMsg: Message = {
          id: Date.now() + 3,
          sender: 'AI Chatbot',
          text: "⚠️ Network connecting exception. Ensure process.env.GEMINI_API_KEY is correctly configured inside local secrets settings.",
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          senderAvatar: 'ai-tutor',
          isMe: false
        };
        setMessagesAi(prev => [...prev, errorMsg]);
      } finally {
        setIsAiLoading(false);
      }
    }
  };

  // Course Booking System
  const handleBookCourse = (courseId: number) => {
    const enrolledIds = currentUser.enrolledCourseIds || [];
    if (enrolledIds.includes(courseId)) return;

    const updatedUser: UserType = {
      ...currentUser,
      enrolledCourseIds: [...enrolledIds, courseId]
    };
    onUpdateUser(updatedUser);

    const c = courses.find(item => item.id === courseId);
    const newNoti: Notification = {
      id: Date.now(),
      title: 'Course Enrolled Successfully',
      message: `You booked your seat in "${c?.title ?? 'Specialist Series'}"! View videos and download materials.`,
      type: 'success',
      time: 'Just now',
      read: false
    };
    onUpdateNotifications([newNoti, ...notifications]);
  };

  // Lesson checkbox / progress updates
  const handleToggleLessonCompleted = (courseId: number, lessonId: number) => {
    const progress = currentUser.courseProgress || {};
    const courseProgressRecord = progress[courseId] || { completedLessonIds: [] };
    
    let updatedCompletedIds = [...courseProgressRecord.completedLessonIds];
    if (updatedCompletedIds.includes(lessonId)) {
      updatedCompletedIds = updatedCompletedIds.filter(id => id !== lessonId);
    } else {
      updatedCompletedIds.push(lessonId);
    }

    const updatedUser: UserType = {
      ...currentUser,
      courseProgress: {
        ...progress,
        [courseId]: { completedLessonIds: updatedCompletedIds }
      }
    };
    onUpdateUser(updatedUser);
  };

  // Mark all notifications read
  const handleMarkAllNotificationsRead = () => {
    const update = notifications.map(n => ({ ...n, read: true }));
    onUpdateNotifications(update);
  };

  const isPremiumUser = Boolean(
    currentUser.role === 'admin' ||
    currentUser.role === 'superadmin' ||
    currentUser.plan === 'yearly' || 
    (currentUser as any).plan === 'premium' || 
    currentUser.isPremium
  );

  // Check if a course belongs to the student's designated semester lecturer
  const isCourseBelongingToStudentInstructor = (course: Course): boolean => {
    const studentInstId = (currentUser.instructorId || '').trim().toLowerCase();
    const studentInstName = (currentUser.instructorName || '').trim().toLowerCase();

    const courseInstId = (course.instructorId || '').trim().toLowerCase();
    const courseInstName = (course.instructor || '').trim().toLowerCase();

    // 1. Direct ID match
    if (studentInstId && courseInstId && studentInstId === courseInstId) {
      return true;
    }

    // 2. Direct name or partial name match (e.g. "Ace Uni" vs "Ace Uni Course Lecturer")
    if (studentInstName && courseInstName) {
      if (studentInstName === courseInstName) return true;
      if (studentInstName.includes(courseInstName) || courseInstName.includes(studentInstName)) return true;

      const studentWords = studentInstName.split(/[\s•,_-]+/).filter(w => w.length > 2);
      const courseWords = courseInstName.split(/[\s•,_-]+/).filter(w => w.length > 2);
      if (studentWords.some(sw => courseWords.includes(sw))) {
        return true;
      }
    }

    // 3. Match via dynamic instructorsList
    if (studentInstId || studentInstName) {
      const matched = instructorsList.find(i => 
        (studentInstId && i.id.toLowerCase() === studentInstId) ||
        (studentInstName && i.name.toLowerCase() === studentInstName) ||
        (studentInstName && (i.name.toLowerCase().includes(studentInstName) || studentInstName.includes(i.name.toLowerCase())))
      );
      if (matched) {
        if (courseInstId && matched.id.toLowerCase() === courseInstId) return true;
        if (courseInstName && matched.name.toLowerCase() === courseInstName) return true;
        if (courseInstName && (matched.name.toLowerCase().includes(courseInstName) || courseInstName.includes(matched.name.toLowerCase()))) return true;
        if (Array.isArray(matched.coursesList) && matched.coursesList.some(title => title.toLowerCase() === course.title.toLowerCase())) {
          return true;
        }
      }
    }

    return false;
  };

  // Determine if a course is fully unlocked for student:
  // - Admins/Superadmins: Unrestricted
  // - Annual Premium Pass: Unlocks ALL courses & videos once paid
  // - Semester Pass: ONLY unlocks courses instructed by the student's selected lecturer
  const isCourseUnlockedForStudent = (course: Course): boolean => {
    if (currentUser.role === 'admin' || currentUser.role === 'superadmin') {
      return true;
    }

    if (isPremiumUser && currentUser.paymentStatus === 'paid') {
      return true;
    }

    if (currentUser.plan === 'semester' && currentUser.paymentStatus === 'paid') {
      return isCourseBelongingToStudentInstructor(course);
    }

    return false;
  };

  const isPaidMember = currentUser.role === 'admin' || currentUser.role === 'superadmin' || currentUser.paymentStatus === 'paid' || isPremiumUser;

  // Filter courses based on selections
  const filteredCourses = courses.filter(c => {
    const isUnlocked = isCourseUnlockedForStudent(c);
    const isEnrolled = isPremiumUser || (currentUser.enrolledCourseIds || []).includes(c.id);
    const matchesTab = 
      courseFilter === 'all' ? true :
      courseFilter === 'my' ? (isEnrolled || isUnlocked) :
      c.category.toLowerCase() === courseFilter.toLowerCase();
    
    const matchesSearch = c.title.toLowerCase().includes(courseSearch.toLowerCase()) || 
                          c.instructor.toLowerCase().includes(courseSearch.toLowerCase());
    return matchesTab && matchesSearch;
  });

  // Calculate stats for home dashboard panel
  const enrolledCoursesList = isPremiumUser ? courses : courses.filter(c => (currentUser.enrolledCourseIds || []).includes(c.id));
  
  const totalCompletedLessons = enrolledCoursesList.reduce((sum, course) => {
    const progressRecord = currentUser.courseProgress[course.id];
    return sum + (progressRecord ? progressRecord.completedLessonIds.length : 0);
  }, 0);

  const totalPossibleLessons = enrolledCoursesList.reduce((sum, course) => sum + course.lessons.length, 0);
  const overallCompletionPercentage = totalPossibleLessons > 0 
    ? Math.round((totalCompletedLessons / totalPossibleLessons) * 100) 
    : 0;

  const unreadNotiCount = notifications.filter(n => !n.read).length;

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50/20 dark:bg-neutral-950 text-slate-800 dark:text-zinc-100 transition-colors select-none font-sans">
      
      {/* Fullscreen Pomodoro Screen Lock overlay */}
      {timerIsActive && (
        <div 
          className="fixed inset-0 z-[9999] bg-slate-950/95 backdrop-blur-3xl flex flex-col items-center justify-center p-6 text-white overflow-hidden animate-fade-in"
          id="fullscreen-pomodoro-lock"
        >
          {/* Circular tech background pulse */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none z-0">
            <div className="h-[500px] w-[500px] rounded-full bg-indigo-500/10 dark:bg-indigo-500/15 blur-[120px] animate-pulse" />
            <div className="h-[300px] w-[300px] rounded-full bg-violet-500/10 dark:bg-violet-600/10 blur-[80px]" />
          </div>

          <div className="max-w-md w-full text-center space-y-8 relative z-10">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-500/10 border border-red-500/30 text-red-000 dark:text-red-400 text-xs font-mono font-bold uppercase tracking-wider animate-pulse">
                🔒 FULL SCREEN STUDY LOCK ACTIVE
              </div>
              <h1 className="text-3xl font-black font-display tracking-tight text-white">Adu<span className="text-indigo-400">Learn</span> Focus Locker</h1>
              <p className="text-xs text-zinc-400 leading-relaxed max-w-sm mx-auto">
                All app features and secondary student dashboard links are safely frozen to keep your attention in the current zone.
              </p>
            </div>

            {/* Pulsating Countdown Clock Cylinder */}
            <div className="relative flex items-center justify-center py-6">
              <div className="absolute h-64 w-64 rounded-full border-4 border-dashed border-indigo-500/20 animate-spin" style={{ animationDuration: '40s' }} />
              <div className="absolute h-56 w-56 rounded-full border border-indigo-500/30 animate-pulse" />
              <div className="h-48 w-48 rounded-full bg-slate-900/85 border-2 border-indigo-500/50 flex flex-col items-center justify-center shadow-2xl shadow-indigo-550/20">
                <span className="text-4xl font-extrabold font-mono tracking-tight text-white mb-1">
                  {Math.floor(timerTime / 60).toString().padStart(2, '0')}:
                  {(timerTime % 60).toString().padStart(2, '0')}
                </span>
                <span className="text-[9px] font-mono font-bold uppercase text-indigo-400 tracking-widest px-2 py-0.5 rounded bg-indigo-950/40 border border-indigo-900/30">
                  {timerMode === 'pomodoro' ? 'Focus Interval' : timerMode === 'short' ? 'Short Break' : 'Long Break'}
                </span>
              </div>
            </div>

            {/* In zone supportive tip */}
            <div className="p-4 rounded-2xl bg-slate-900/60 border border-zinc-800/80 leading-normal text-left max-w-sm mx-auto space-y-2 select-none">
              <div className="text-[10px] font-mono font-semibold uppercase tracking-wider text-zinc-500">
                Deep Zone Instruction:
              </div>
              <p className="text-xs text-zinc-300">
                "Keep this tab maximized and minimize other desktop applications. Deep study sessions build cohort leaderboard XP."
              </p>
            </div>

            {/* Action lock release button */}
            <div className="relative z-20">
              <button
                type="button"
                onClick={() => setTimerIsActive(false)}
                className="px-8 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-lg shadow-indigo-600/25 dark:shadow-indigo-500/10 transition-all transform hover:scale-105 active:scale-95 cursor-pointer"
              >
                ⏸ Pause Timer & Unlock Screen
              </button>
            </div>
            
          </div>
        </div>
      )}

      {/* Sidebar navigation section */}
      <aside className={`w-full md:w-64 flex flex-col justify-between shrink-0 h-screen geom-sidebar ${mobileMenuOpen ? 'fixed inset-0 z-40 flex' : 'hidden md:flex'}`}>
        
        <div>
          {/* Sidebar Top Profile Card */}
          <div className="p-6 pb-4 border-b border-slate-200/50 dark:border-zinc-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <img 
                src="/logo.png" 
                alt="AduLearn" 
                className="h-8 w-8 rounded-lg object-contain shadow-md" 
              />
              <span className="font-display font-bold text-xl tracking-tight text-slate-850 dark:text-white">AduLearn</span>
            </div>
            <button 
              onClick={() => setMobileMenuOpen(false)}
              className="md:hidden text-slate-400 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="p-4 mx-3 my-2 bg-slate-50 dark:bg-zinc-900/50 rounded-xl border border-slate-200/50 dark:border-zinc-800/80">
            <div className="flex items-center gap-3">
              <img 
                src={getAvatarUrl(currentUser.avatar)}
                alt="Avatar"
                className="h-8 w-8 rounded-full bg-indigo-50/20 ring-2 ring-indigo-500/30 shrink-0 object-cover"
              />
              <div className="min-w-0">
                <div className="font-semibold text-xs text-slate-800 dark:text-white overflow-hidden max-w-full truncate">{currentUser.name}</div>
                <div className="text-[10px] text-zinc-400 dark:text-zinc-500 font-mono tracking-wider">STUDENT PROFILE</div>
              </div>
            </div>
          </div>

          {/* Nav List */}
          <nav className="p-3.5 space-y-1 text-sm font-medium">
            <button 
              onClick={() => handleTabClick('home')}
              className={activeTab === 'home' ? 'geom-nav-active' : 'geom-nav-inactive'}
            >
              <span className="flex items-center gap-3">
                <LineChart className="h-4.5 w-4.5" /> Learning Hub {timerIsActive && activeTab !== 'home' && '🔒'}
              </span>
            </button>

            <button 
              onClick={() => handleTabClick('courses')}
              className={activeTab === 'courses' ? 'geom-nav-active' : 'geom-nav-inactive'}
            >
              <span className="flex items-center gap-3">
                <BookOpen className="h-4.5 w-4.5" /> Courses & Syllabus {timerIsActive && activeTab !== 'courses' && '🔒'}
              </span>
              <span className="font-mono text-[9px] px-1.5 py-0.5 bg-indigo-500/20 border border-indigo-500/35 rounded text-indigo-400 font-bold">
                {enrolledCoursesList.length}
              </span>
            </button>

            <button 
              onClick={() => handleTabClick('messages')}
              className={activeTab === 'messages' ? 'geom-nav-active' : 'geom-nav-inactive'}
            >
              <span className="flex items-center gap-3">
                <MessageSquare className="h-4.5 w-4.5" /> Messages {timerIsActive && activeTab !== 'messages' && '🔒'}
              </span>
              <span className="h-2 w-2 rounded-full bg-indigo-500 animate-ping" />
            </button>

            <button 
              onClick={() => handleTabClick('timer')}
              className={activeTab === 'timer' ? 'geom-nav-active' : 'geom-nav-inactive'}
            >
              <span className="flex items-center gap-3">
                <Clock className="h-4.5 w-4.5" /> Pomodoro Timer
              </span>
            </button>

            <button 
              onClick={() => handleTabClick('gpa')}
              className={activeTab === 'gpa' ? 'geom-nav-active' : 'geom-nav-inactive'}
            >
              <span className="flex items-center gap-3">
                <GraduationCap className="h-4.5 w-4.5" /> GPA Planner {timerIsActive && activeTab !== 'gpa' && '🔒'}
              </span>
              <span className="font-bold text-[10px] text-emerald-400 font-mono">
                {calculateGPA()}
              </span>
            </button>

            <button 
              onClick={() => handleTabClick('settings')}
              className={activeTab === 'settings' ? 'geom-nav-active' : 'geom-nav-inactive'}
            >
              <span className="flex items-center gap-3">
                <SettingsIcon className="h-4.5 w-4.5" /> Settings {timerIsActive && activeTab !== 'settings' && '🔒'}
              </span>
            </button>

            <button 
              onClick={() => handleTabClick('billing')}
              className={activeTab === 'billing' ? 'geom-nav-active' : 'geom-nav-inactive'}
            >
              <span className="flex items-center gap-3">
                <BookMarked className="h-4.5 w-4.5" /> Membership Pass {timerIsActive && activeTab !== 'billing' && '🔒'}
              </span>
              <span className={`font-mono text-[9px] px-1.5 py-0.5 rounded uppercase font-bold tracking-wider ${currentUser.paymentStatus === 'paid' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-rose-500/10 text-rose-450 dark:text-rose-400 border border-rose-500/25'}`}>
                {currentUser.paymentStatus === 'paid' 
                  ? (currentUser.paidAmount ? `${currentUser.paidAmount} ETB` : (currentUser.plan === 'yearly' ? '500 ETB' : '200 ETB')) 
                  : 'Unpaid'}
              </span>
            </button>

            <button 
              onClick={() => handleTabClick('testimonial')}
              className={activeTab === 'testimonial' ? 'geom-nav-active' : 'geom-nav-inactive'}
            >
              <span className="flex items-center gap-3">
                <Star className="h-4.5 w-4.5 text-amber-500" /> Share Testimonial {timerIsActive && activeTab !== 'testimonial' && '🔒'}
              </span>
              <span className="font-mono text-[9px] px-1.5 py-0.5 rounded font-bold tracking-wider bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25">
                0-5 ★
              </span>
            </button>
          </nav>
        </div>

        {/* Sidebar Bottom sign out */}
        <div className="p-4 border-t border-slate-200/50 dark:border-zinc-800">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-950/40 mb-3 text-[10px] text-slate-500 dark:text-zinc-400 font-mono leading-relaxed select-none border border-slate-200/50 dark:border-zinc-800/40 truncate">
            🌱 STUDENT ID: {currentUser.email}
          </div>
          <button 
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-red-650 dark:text-red-400 font-bold hover:bg-rose-50 dark:hover:bg-rose-950/20 text-sm transition-all cursor-pointer font-sans"
          >
            <LogOut className="h-4.5 w-4.5" /> Exit Portal
          </button>
        </div>

      </aside>

      {/* Main Core Viewport area */}
      <main className="flex-1 min-w-0 flex flex-col relative">
        
        {/* Header Block with mobile triggers */}
        <header className="sticky top-0 z-20 glass-panel border-b border-slate-100 dark:border-zinc-800/80 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <button 
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden text-slate-600 dark:text-zinc-300 p-1.5 border border-slate-200 dark:border-zinc-800 rounded-lg"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h2 className="font-display font-bold text-lg text-slate-950 dark:text-white flex items-center gap-2">
              <span className="text-indigo-600 dark:text-indigo-400 uppercase font-mono text-xs tracking-widest bg-indigo-50 dark:bg-indigo-950 px-2.5 py-0.5 rounded-lg border border-indigo-100 dark:border-indigo-900/60 font-semibold select-none">AduLearn</span>
              <span className="text-zinc-400">/</span> 
              <span className="text-sm">Student Workspace</span>
            </h2>
          </div>

          {/* Top Actions: Noti Bell dropdown */}
          <div className="flex items-center gap-3 relative">
            
            {/* Notification bell dropdown button */}
            <div className="relative">
              <button 
                onClick={() => setShowNotificationsDropdown(!showNotificationsDropdown)}
                className="h-10 w-10 border border-slate-200/80 dark:border-zinc-800 rounded-xl flex items-center justify-center text-slate-500 hover:text-indigo-600 dark:text-zinc-400 dark:hover:text-indigo-400 transition-colors bg-white/50 dark:bg-zinc-900/40 relative cursor-pointer"
              >
                <Bell className="h-4.5 w-4.5" />
                {unreadNotiCount > 0 && (
                  <span className="absolute top-2 right-2 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-white dark:ring-zinc-900 animate-pulse" />
                )}
              </button>

              {/* Notifications Dropdown menu */}
              {showNotificationsDropdown && (
                <div className="absolute right-0 mt-2.5 w-80 max-w-[calc(100vw-32px)] glass-panel bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 shadow-2xl z-50 overflow-hidden text-xs">
                  
                  {/* Dropdown Header */}
                  <div className="bg-slate-100/50 dark:bg-neutral-900 p-4 border-b border-slate-150/40 dark:border-zinc-800 flex justify-between items-center font-semibold">
                    <span>Notifications ({unreadNotiCount} Unread)</span>
                    <button 
                      type="button"
                      onClick={handleMarkAllNotificationsRead}
                      className="text-[10px] text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                    >
                      Mark All Read
                    </button>
                  </div>

                  {/* Dropdown list */}
                  <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-zinc-800 p-2">
                    {notifications.length === 0 ? (
                      <div className="py-8 text-center text-zinc-400 dark:text-zinc-500 italic">
                        No notifications found.
                      </div>
                    ) : (
                      notifications.map(n => (
                        <div key={n.id} className={`p-3 rounded-xl flex gap-3 transition-colors ${!n.read ? 'bg-indigo-50/40 dark:bg-indigo-950/15' : 'hover:bg-slate-50 dark:hover:bg-zinc-850'}`}>
                          <div className={`h-2.5 w-2.5 rounded-full mt-1.5 shrink-0 ${!n.read ? 'bg-indigo-600' : 'bg-transparent'}`} />
                          <div className="flex-1 min-w-0">
                            <h4 className="font-bold text-slate-850 dark:text-white">{n.title}</h4>
                            <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5 leading-relaxed">{n.message}</p>
                            <span className="text-[9px] text-indigo-500 font-mono tracking-wider block mt-1">{n.time}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="p-3.5 bg-slate-50 dark:bg-zinc-900 border-t border-slate-100 dark:border-zinc-800 text-center">
                    <span className="text-[10px] text-zinc-400 font-medium">OTP dispatched securely on workspace session.</span>
                  </div>

                </div>
              )}
            </div>

          </div>
        </header>

        {/* View content panels */}
        <div className="flex-1 p-6 md:p-8 overflow-y-auto max-w-7xl w-full mx-auto space-y-8">
          
          {/* HOME COMPONENT TAB VIEW */}
          {activeTab === 'home' && !selectedCourse && (
            <div className="space-y-8 animate-fade-in select-none">
              
              {/* Dynamic Welcome Banner */}
              <div className="p-8 rounded-3xl bg-indigo-900 text-white border border-indigo-950 dark:border-zinc-850 relative overflow-hidden flex flex-col md:flex-row items-center gap-8 shadow-xl shadow-indigo-950/10">
                <div className="absolute top-0 right-0 h-64 w-64 rounded-full bg-indigo-600/20 blur-3xl" />
                <div className="z-10 flex-1 flex flex-col gap-3">
                  <div className="px-3 py-1 rounded-full bg-indigo-800 text-indigo-200 text-[10px] uppercase font-bold tracking-wider w-fit">
                    🔥 study streak: 15 days active
                  </div>
                  <h1 className="font-display font-medium text-3xl md:text-4xl leading-tight">
                    Welcome back, <br/>
                    <span className="font-bold text-amber-300">{currentUser.name}</span>!
                  </h1>
                  <p className="text-indigo-200 text-xs md:text-sm max-w-lg leading-relaxed mt-1">
                    Your current cumulative GPA calculation sits at <span className="font-bold text-white underline">{calculateGPA()}</span>. You completed <span className="font-bold text-white">{totalCompletedLessons} lessons</span> out of your bookable course libraries. Keep thriving!
                  </p>
                  <button 
                    onClick={() => setActiveTab('courses')}
                    className="mt-3 px-5 py-2.5 rounded-xl bg-white text-indigo-900 font-bold text-xs hover:bg-slate-100 transition-colors w-fit shadow-md flex items-center gap-1.5"
                  >
                    View Class Catalog <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
                
                {/* Visual study vector illustration placeholder */}
                <div className="shrink-0 z-10 hidden md:block select-none animate-float">
                  <div className="h-40 w-40 rounded-full bg-gradient-to-tr from-indigo-500/20 to-purple-500/10 flex items-center justify-center border border-indigo-400/20">
                    <GraduationCap className="h-20 w-20 text-indigo-100" />
                  </div>
                </div>
              </div>

              {/* Unpaid Pass Warning Banner */}
              {currentUser.paymentStatus !== 'paid' && (
                <div className="p-4.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex flex-col sm:flex-row items-center justify-between gap-4 text-amber-900 dark:text-amber-400">
                  <div className="flex gap-3 items-start sm:items-center">
                    <ShieldCheck className="h-5 w-5 mt-0.5 sm:mt-0 text-amber-500 shrink-0" />
                    <div className="text-xs">
                      <span className="font-bold">Syllabus Access Restricted</span> — You are currently on the free unpaid tier. Please upgrade your credentials using the telebirr secure checkout tab to unlock full lesson syllabuses.
                    </div>
                  </div>
                  <button 
                    onClick={() => setActiveTab('billing')}
                    className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs rounded-xl shrink-0 transition-colors shadow shadow-amber-500/10 cursor-pointer"
                  >
                    Pay & Activate Pass
                  </button>
                </div>
              )}

              {/* Testimonial & Review prompt banner */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/10 via-purple-500/10 to-indigo-500/10 border border-amber-500/25 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex gap-3 items-center">
                  <div className="h-9 w-9 rounded-xl bg-amber-500/20 text-amber-500 flex items-center justify-center shrink-0">
                    <Star className="h-5 w-5 fill-amber-500 text-amber-500" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <span>Rate Your AduLearn Learning Experience</span>
                      <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-600 dark:text-amber-400 font-bold">0 - 5 Stars</span>
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                      Share your review & star rating to inspire fellow university students on the landing page!
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('testimonial')}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs shadow-sm transition-all shrink-0 cursor-pointer flex items-center gap-1.5"
                >
                  <Star className="h-3.5 w-3.5 fill-slate-950" />
                  <span>Give Testimonial</span>
                </button>
              </div>

              {/* Stats ticker cards grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                
                <div className="p-5.5 rounded-2xl border border-slate-150/40 dark:border-zinc-900 bg-white dark:bg-zinc-900 flex flex-col gap-3 shadow-sm hover:shadow-md transition-shadow">
                  <div className="h-9 w-9 bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 rounded-xl flex items-center justify-center shrink-0">
                    <BookMarked className="h-4.5 w-4.5" />
                  </div>
                  <div className="text-zinc-400 dark:text-zinc-500 text-xs font-semibold uppercase tracking-wider">Booked Courses</div>
                  <div className="text-3xl font-extrabold font-display leading-tight">{enrolledCoursesList.length}</div>
                  <div className="text-[10px] text-zinc-400">{courses.length - enrolledCoursesList.length} Syllabus Modules available</div>
                </div>

                <div className="p-5.5 rounded-2xl border border-slate-150/40 dark:border-zinc-900 bg-white dark:bg-zinc-900 flex flex-col gap-3 shadow-sm hover:shadow-md transition-shadow">
                  <div className="h-9 w-9 bg-orange-50 dark:bg-amber-950/40 text-orange-600 dark:text-amber-500 rounded-xl flex items-center justify-center shrink-0">
                    <CheckCircle className="h-4.5 w-4.5" />
                  </div>
                  <div className="text-zinc-400 dark:text-zinc-500 text-xs font-semibold uppercase tracking-wider">Lessons Finished</div>
                  <div className="text-3xl font-extrabold font-display leading-tight">{totalCompletedLessons}</div>
                  <div className="text-[10px] text-zinc-400">{totalPossibleLessons - totalCompletedLessons} lectures remaining</div>
                </div>

                <div className="p-5.5 rounded-2xl border border-slate-150/40 dark:border-zinc-900 bg-white dark:bg-zinc-900 flex flex-col gap-3 shadow-sm hover:shadow-md transition-shadow">
                  <div className="h-9 w-9 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-500 rounded-xl flex items-center justify-center shrink-0">
                    <LineChart className="h-4.5 w-4.5" />
                  </div>
                  <div className="text-zinc-400 dark:text-zinc-500 text-xs font-semibold uppercase tracking-wider">Academic GPA</div>
                  <div className="text-3xl font-extrabold font-display leading-tight text-emerald-600 dark:text-emerald-500">{calculateGPA()}</div>
                  <div className="text-[10px] text-zinc-400">{gpaCourses.length} subjects registered in ledger</div>
                </div>

                <div className="p-5.5 rounded-2xl border border-slate-150/40 dark:border-zinc-900 bg-white dark:bg-zinc-900 flex flex-col gap-3 shadow-sm hover:shadow-md transition-shadow">
                  <div className="h-9 w-9 bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 rounded-xl flex items-center justify-center shrink-0">
                    <Clock className="h-4.5 w-4.5" />
                  </div>
                  <div className="text-zinc-400 dark:text-zinc-500 text-xs font-semibold uppercase tracking-wider">Session Minutes</div>
                  <div className="text-3xl font-extrabold font-display leading-tight">{pomodoroStats.totalMinutes !== null ? `${pomodoroStats.totalMinutes}m` : '0m'}</div>
                  <div className="text-[10px] text-zinc-400">{pomodoroStats.sessionsToday !== null ? `${pomodoroStats.sessionsToday} completions logged today` : 'No study sessions started today'}</div>
                </div>

              </div>

              {/* Middle Section: My booked courses progress + Leaderboard Panel */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                
                {/* Enrolled course row */}
                <div className="lg:col-span-8 p-6.5 rounded-2xl border border-slate-150/40 dark:border-zinc-900 bg-white dark:bg-zinc-900 flex flex-col gap-6">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 pb-4">
                    <div className="flex flex-col gap-1">
                      <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">Active Syllabus Trackers</h3>
                      <p className="text-[11px] text-slate-500">Your currently booked modules and completion percentages.</p>
                    </div>
                    <button 
                      onClick={() => setActiveTab('courses')}
                      className="text-indigo-600 dark:text-indigo-400 text-xs font-semibold hover:underline"
                    >
                      View All
                    </button>
                  </div>

                  {enrolledCoursesList.length === 0 ? (
                    <div className="py-12 text-center text-zinc-400">
                      <BookMarked className="h-10 w-10 mx-auto text-zinc-350 dark:text-zinc-800 mb-3" />
                      <p className="text-sm">You have not booked any course libraries yet.</p>
                      <button 
                        onClick={() => setActiveTab('courses')}
                        className="mt-3.5 px-4.5 py-2 rounded-xl bg-indigo-600 text-white font-semibold text-xs transition-transform hover:scale-105"
                      >
                        Explore Catalyst Catalog
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {enrolledCoursesList.map(c => {
                        const progressRecord = currentUser.courseProgress[c.id] || { completedLessonIds: [] };
                        const count = progressRecord.completedLessonIds.length;
                        const pct = Math.round((count / c.lessons.length) * 100);
                        
                        return (
                          <div 
                            key={c.id} 
                            onClick={() => setSelectedCourse(c)}
                            className="p-4 rounded-xl border border-slate-100 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-950 hover:border-indigo-500/40 dark:hover:border-indigo-500/20 cursor-pointer transition-all flex flex-col gap-3 group"
                          >
                            <div className="flex justify-between items-start gap-4">
                              <div className="min-w-0">
                                <span className="text-[9px] uppercase font-bold text-indigo-600 dark:text-indigo-400 font-mono bg-indigo-50 dark:bg-indigo-950 px-2 py-0.5 rounded">
                                  {c.category}
                                </span>
                                <h4 className="font-semibold text-xs md:text-sm text-slate-900 dark:text-white mt-1.5 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                                  {c.title}
                                </h4>
                              </div>
                              <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 font-mono shrink-0">
                                {pct}% Done
                              </span>
                            </div>

                            {/* Progress bar line */}
                            <div>
                              <div className="w-full bg-slate-200 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                                <div 
                                  className="h-full bg-indigo-650 dark:bg-indigo-500 rounded-full transition-all duration-500"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <div className="flex justify-between text-[10px] text-zinc-400 mt-1.5">
                                <span>Completed Lessons: {count} of {c.lessons.length}</span>
                                <span className="font-semibold text-slate-600 dark:text-zinc-300">STREAM LESSONS →</span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                </div>

                {/* Right Leaderboard widget panel */}
                <div className="lg:col-span-4 p-6 rounded-2xl border border-slate-150/40 dark:border-zinc-900 bg-white dark:bg-zinc-900 flex flex-col gap-4">
                  <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">🏆 Cohort Leaderboard</h3>
                  <p className="text-[11px] text-slate-500 leading-relaxed">Weekly academic XP accumulated via watching lessons, books completed, and study timer sessions.</p>
                  
                  <div className="space-y-3.5 mt-2 font-sans">
                    {(() => {
                      const userXp = calculateXP();
                      
                      // Load other real students from localStorage dynamically
                      let realStudents: any[] = [];
                      try {
                        const savedUsers = localStorage.getItem('users');
                        if (savedUsers) {
                          const parsed = JSON.parse(savedUsers);
                          realStudents = parsed
                            .filter((u: any) => u.role !== 'admin' && u.id !== currentUser.id)
                            .map((u: any) => {
                              let compLessonsCount = 0;
                              if (u.courseProgress) {
                                Object.values(u.courseProgress).forEach((rec: any) => {
                                  if (rec && rec.completedLessonIds) {
                                    compLessonsCount += rec.completedLessonIds.length;
                                  }
                                });
                              }
                              const score = (u.gpaCourses ? u.gpaCourses.length * 150 : 0) + (compLessonsCount * 120);
                              return {
                                name: u.name,
                                score: score || 100,
                                avatar: u.avatar || u.name,
                                isCurrent: false
                              };
                            });
                        }
                      } catch (err) {
                        console.error("Leaderboard loading error:", err);
                      }

                      const rawLeaderboard = [
                        ...realStudents,
                        { name: `${currentUser.name} (You)`, score: userXp, avatar: currentUser.avatar || currentUser.name, isCurrent: true },
                      ];
                      
                      // Sort by score descending
                      const sortedLeaderboards = [...rawLeaderboard].sort((a, b) => b.score - a.score);
                      
                      return sortedLeaderboards.map((leader, index) => {
                        const rank = index + 1;
                        return (
                          <div 
                            key={leader.name} 
                            className={`p-2.5 rounded-xl border flex items-center justify-between transition-all ${leader.isCurrent ? 'bg-indigo-50/50 dark:bg-indigo-950/20 border-indigo-200/50 ring-2 ring-indigo-500/10' : 'bg-slate-50/30 dark:bg-zinc-950/40 border-slate-100 dark:border-zinc-800/80'}`}
                          >
                            <div className="flex items-center gap-2.5">
                              <span className={`h-6 w-6 rounded-full text-xs font-extrabold flex items-center justify-center font-mono ${rank === 1 ? 'bg-amber-100 text-amber-800' : rank === 2 ? 'bg-slate-200 text-slate-800' : rank === 3 ? 'bg-orange-100 text-orange-850' : 'bg-indigo-50 dark:bg-indigo-950 text-indigo-700'}`}>
                                {rank}
                              </span>
                              <img 
                                src={getAvatarUrl(leader.avatar)}
                                alt="" 
                                className="h-7 w-7 rounded-full bg-slate-100 shrink-0 object-cover"
                              />
                              <span className="text-xs font-semibold text-slate-800 dark:text-zinc-200 truncate max-w-[115px]">{leader.name}</span>
                            </div>
                            <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">{leader.score} XP</span>
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>

              </div>

            </div>
          )}

          {/* DYNAMIC CATALOGUE / DETAIL SCREEN FOR COURSES */}
          {(activeTab === 'courses' || selectedCourse) && (
            <div className="space-y-6 animate-fade-in select-none">
              
              {!selectedCourse ? (
                // VIEW COURSE CATALOG CONTROLLER
                <>
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-150/40 dark:border-zinc-900 pb-5">
                    <div className="flex flex-col gap-1">
                      <h1 className="text-2xl font-bold font-display tracking-tight text-slate-900 dark:text-white">
                        Syllabus Catalog & Bookings
                      </h1>
                      <p className="text-xs text-slate-500">
                        Explore and book specialized courses, watch offline videos, download study sheets, and trigger course completions.
                      </p>
                    </div>

                    {/* Filter Tabs */}
                    <div className="flex flex-wrap gap-2">
                      {[
                        { id: 'all', label: 'All Catalog' },
                        { id: 'my', label: 'Booked Courses' },
                        ...(categories || []).map(cat => ({
                          id: cat.toLowerCase(),
                          label: cat.charAt(0).toUpperCase() + cat.slice(1)
                        }))
                      ].map(tab => (
                        <button 
                          key={tab.id}
                          onClick={() => setCourseFilter(tab.id)}
                          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold select-none transition-colors border cursor-pointer ${courseFilter === tab.id ? 'bg-indigo-600 text-white border-indigo-600 dark:bg-indigo-500' : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border-slate-200 dark:border-zinc-800 hover:bg-slate-50'}`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Search Bar */}
                  <div className="relative max-w-md">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-slate-400" />
                    <input 
                      type="text"
                      className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-zinc-900 border border-slate-250 dark:border-zinc-800 rounded-xl text-xs outline-none focus:border-indigo-500 dark:text-white"
                      placeholder="Search courses or instructor names..."
                      value={courseSearch}
                      onChange={(e) => setCourseSearch(e.target.value)}
                    />
                  </div>

                  {/* Grid Listing */}
                  {filteredCourses.length === 0 ? (
                    <div className="py-16 text-center text-zinc-400 glass-panel rounded-2xl">
                      <BookOpen className="h-10 w-10 mx-auto text-zinc-350 dark:text-zinc-800 mb-3" />
                      <p className="text-xs">No courses matched your query parameters. Try widening filters!</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {filteredCourses.map(c => {
                        const isBooked = isPremiumUser || (currentUser.enrolledCourseIds || []).some(id => String(id) === String(c.id));
                        const lessonCount = (c.lessons || []).length;
                        const materialCount = (c.materials || []).length;
                        
                        return (
                          <div 
                            key={c.id}
                            onClick={() => setSelectedCourse(c)}
                            className="rounded-2xl border border-slate-200/60 dark:border-zinc-900 bg-white dark:bg-zinc-900 overflow-hidden flex flex-col justify-between hover:shadow-xl hover:translate-y-[-2px] transition-all cursor-pointer group"
                          >
                            <div>
                              {/* Top card block with visual seed colors */}
                              <div className="p-4 bg-slate-50 dark:bg-zinc-950 flex flex-col gap-2 relative border-b border-slate-100 dark:border-zinc-850/60">
                                <div className="flex justify-between items-center text-[10px] font-mono font-bold">
                                  <span className="uppercase text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950 px-2.5 py-0.5 rounded">
                                    {c.category}
                                  </span>
                                  {isPremiumUser && (
                                    <span className="bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 px-2 py-0.5 rounded font-bold flex items-center gap-1">
                                      <Crown className="h-3 w-3" /> Premium Pass
                                    </span>
                                  )}
                                  {!isPremiumUser && currentUser.plan === 'semester' && currentUser.paymentStatus === 'paid' && (
                                    isCourseUnlockedForStudent(c) ? (
                                      <span className="bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 px-2 py-0.5 rounded font-bold flex items-center gap-1 text-[10px]">
                                        <CheckCircle className="h-3 w-3" /> Semester Pass Unlocked
                                      </span>
                                    ) : (
                                      <span className="bg-slate-200/80 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400 px-2 py-0.5 rounded font-bold flex items-center gap-1 text-[10px]" title={`Taught by ${c.instructor}. Requires Premium Pass.`}>
                                        <Lock className="h-3 w-3" /> Other Lecturer
                                      </span>
                                    )
                                  )}
                                  <span className="text-zinc-400">★ {c.rating} rating</span>
                                </div>
                                <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 mt-2 transition-colors">
                                  {c.title}
                                </h3>
                                <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed mt-1 line-clamp-2">
                                  {c.description}
                                </p>
                              </div>

                              <div className="p-4 space-y-3.5 text-xs text-slate-600 dark:text-zinc-400">
                                <div className="flex items-center gap-2.5">
                                  <div className="relative shrink-0">
                                    <img 
                                      src={getInstructorAvatar(c.instructor, c.instructorId, c.instructorAvatar)}
                                      alt={c.instructor} 
                                      className="h-8 w-8 rounded-full object-cover border border-slate-200 dark:border-zinc-700 bg-slate-100 shadow-xs"
                                      onError={(e) => {
                                        (e.currentTarget as HTMLImageElement).src = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(c.instructor || 'Lecturer')}`;
                                      }}
                                    />
                                    <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 border border-white dark:border-zinc-900" />
                                  </div>
                                  <div className="min-w-0">
                                    <span className="font-semibold text-slate-800 dark:text-zinc-200 block text-xs truncate">
                                      {c.instructor}
                                    </span>
                                    <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-medium block truncate">
                                      {getInstructorInfo(c.instructor, c.instructorId)?.roleTitle || 'University Lecturer'}
                                    </span>
                                  </div>
                                </div>
                                <div className="flex justify-between text-[11px] text-zinc-500 dark:text-zinc-400 font-mono">
                                  <span className="flex items-center gap-1">🎬 {lessonCount} Offline Videos</span>
                                  <span className="flex items-center gap-1">📄 {materialCount} Materials</span>
                                </div>
                              </div>
                            </div>

                            <div className="p-4 pt-0 border-t border-slate-50 dark:border-zinc-850/40 flex items-center justify-end">
                              <div className="flex gap-2 flex-wrap justify-end">
                                {(() => {
                                  const isCourseUnlocked = isCourseUnlockedForStudent(c);

                                  if (!isCourseUnlocked) {
                                    // If student has paid semester pass, but for a different lecturer
                                    if (currentUser.plan === 'semester' && currentUser.paymentStatus === 'paid') {
                                      return (
                                        <button 
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setSelectedCourse(c);
                                          }}
                                          className="px-3.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-400 font-bold text-xs transition-colors hover:bg-amber-500/25 cursor-pointer flex items-center gap-1.5 shadow-sm"
                                          title={`Taught by ${c.instructor}. Your Semester Pass unlocks ${currentUser.instructorName || 'your assigned lecturer'}.`}
                                        >
                                          <Lock className="h-3 w-3 text-amber-500" />
                                          <span>Locked • Other Lecturer</span>
                                        </button>
                                      );
                                    }

                                    // Otherwise pending or unpaid
                                    return (
                                      <button 
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setActiveTab('billing');
                                        }}
                                        className="px-3.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-400 font-extrabold text-xs transition-colors hover:bg-amber-500/25 cursor-pointer flex items-center gap-1.5 shadow-sm"
                                      >
                                        <Lock className="h-3 w-3 text-amber-500" />
                                        <span>Locked • Requires Approval</span>
                                      </button>
                                    );
                                  }

                                  // Unlocked course: full access
                                  return (
                                    <>
                                      <button 
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setSelectedCourse(c);
                                        }}
                                        className="px-3.5 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-extrabold text-xs transition-colors hover:bg-indigo-100 dark:hover:bg-indigo-900/40 cursor-pointer flex items-center gap-1.5"
                                      >
                                        <Play className="h-3 w-3" />
                                        <span>{isBooked ? 'Enter Course' : 'View Lectures & Materials'}</span>
                                      </button>
                                      {!isBooked ? (
                                        <button 
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleBookCourse(c.id);
                                          }}
                                          className="px-3.5 py-1.5 rounded-lg bg-indigo-600 text-white font-extrabold text-xs transition-colors hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 cursor-pointer flex items-center gap-1.5 shadow-sm"
                                        >
                                          <BookMarked className="h-3.5 w-3.5" />
                                          <span>Book Course</span>
                                        </button>
                                      ) : (
                                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 font-bold text-xs border border-emerald-500/20">
                                          <CheckCircle className="h-3.5 w-3.5" /> Booked
                                        </span>
                                      )}
                                    </>
                                  );
                                })()}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              ) : (
                // DETAIL SCREEN VIEW FOR SPECIALIZED COURSE
                <>
                  {/* Detail Header block */}
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-150/40 dark:border-zinc-900 pb-5">
                    <div className="flex flex-col gap-1.5">
                      <button 
                        onClick={() => { setSelectedCourse(null); setActiveLesson(null); }}
                        className="text-xs font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1 select-none hover:underline cursor-pointer mb-1.5"
                      >
                        ← Back to Catalog list
                      </button>
                      <h1 className="text-xl md:text-2xl font-bold font-display tracking-tight text-slate-900 dark:text-white">
                        {selectedCourse.title}
                      </h1>
                      <div className="text-xs text-zinc-400 flex flex-wrap items-center gap-3">
                        <span className="px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950 text-indigo-700 uppercase font-bold font-mono text-[9px]">
                          {selectedCourse.category}
                        </span>
                        <div className="flex items-center gap-2">
                          <img 
                            src={getInstructorAvatar(selectedCourse.instructor, selectedCourse.instructorId, selectedCourse.instructorAvatar)}
                            alt={selectedCourse.instructor}
                            className="h-6 w-6 rounded-full object-cover border border-slate-200 dark:border-zinc-700 bg-slate-100 shadow-xs"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(selectedCourse.instructor || 'Lecturer')}`;
                            }}
                          />
                          <span>Instructor: <span className="font-semibold text-slate-800 dark:text-zinc-200">{selectedCourse.instructor}</span></span>
                        </div>
                        <span>★ {selectedCourse.rating} star course</span>
                      </div>
                    </div>

                    <div className="flex gap-2 font-mono text-xs">
                      {/* Enrolled banner */}
                      <span className="px-3.5 py-1.5 rounded-xl bg-emerald-100 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-400 font-bold border border-emerald-200/30">
                        ✓ Enrolled Scholar seat
                      </span>
                    </div>
                  </div>

                  {/* ACCESS RESTRICTION BANNER FOR UNPAID / OTHER LECTURER COURSES */}
                  {!isCourseUnlockedForStudent(selectedCourse) ? (
                    currentUser.plan === 'semester' && currentUser.paymentStatus === 'paid' ? (
                      /* SEMESTER PASS: OTHER LECTURER LOCK SCREEN */
                      <div className="p-8 rounded-2xl border-2 border-amber-500/40 bg-gradient-to-b from-amber-500/10 via-amber-500/5 to-transparent text-center max-w-2xl mx-auto my-8 space-y-5 shadow-sm">
                        <div className="h-16 w-16 rounded-2xl bg-amber-500/20 text-amber-600 dark:text-amber-400 mx-auto flex items-center justify-center shadow-xs">
                          <Lock className="h-8 w-8" />
                        </div>
                        <div className="space-y-1.5">
                          <span className="px-3 py-1 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300 font-mono text-[11px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5">
                            <Lock className="h-3.5 w-3.5" /> Semester Pass Boundary
                          </span>
                          <h3 className="text-xl font-bold font-display text-slate-900 dark:text-white">
                            Course Videos & Syllabus Locked
                          </h3>
                          <p className="text-xs text-slate-600 dark:text-zinc-400 max-w-lg mx-auto leading-relaxed">
                            Your approved <strong>Semester Pass</strong> grants access exclusively to courses created by your chosen lecturer: <strong className="text-indigo-600 dark:text-indigo-400">{currentUser.instructorName || 'your designated course adder'}</strong>.
                          </p>
                          <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-md mx-auto">
                            This course is taught by <strong className="text-slate-800 dark:text-zinc-200">{selectedCourse.instructor}</strong>. To access lectures, slides, and offline videos across <em>all</em> instructors, upgrade to the <strong>Annual Premium Pass</strong>.
                          </p>
                        </div>

                        <div className="p-3.5 rounded-xl bg-white/90 dark:bg-zinc-900/90 border border-amber-500/30 text-xs font-mono max-w-md mx-auto text-left space-y-1">
                          <div className="flex justify-between items-center text-slate-600 dark:text-zinc-400">
                            <span>Your Assigned Lecturer:</span>
                            <span className="font-bold text-indigo-600 dark:text-indigo-400">{currentUser.instructorName || 'Your Selected Lecturer'}</span>
                          </div>
                          <div className="flex justify-between items-center text-slate-600 dark:text-zinc-400">
                            <span>This Course Lecturer:</span>
                            <span className="font-bold text-amber-600 dark:text-amber-400">{selectedCourse.instructor}</span>
                          </div>
                          <div className="flex justify-between items-center text-slate-600 dark:text-zinc-400 pt-1 border-t border-slate-200 dark:border-zinc-800">
                            <span>Pass Type:</span>
                            <span className="font-bold uppercase text-emerald-600">Semester Pass (Approved)</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap justify-center gap-3 pt-2">
                          <button
                            onClick={() => {
                              setSelectedCourse(null);
                              setActiveTab('billing');
                            }}
                            className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs shadow-md flex items-center gap-2 cursor-pointer transition-colors"
                          >
                            <Crown className="h-4 w-4" />
                            <span>Upgrade to Annual Premium Pass (Unlock All)</span>
                          </button>
                          <button
                            onClick={() => {
                              setSelectedCourse(null);
                              setCourseFilter('all');
                              setCourseSearch(currentUser.instructorName || '');
                            }}
                            className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 font-bold text-xs hover:bg-slate-100 dark:hover:bg-zinc-800 flex items-center gap-2 cursor-pointer transition-colors"
                          >
                            <BookOpen className="h-4 w-4" />
                            <span>View My {currentUser.instructorName || 'Lecturer'} Courses</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      /* UNPAID / PENDING APPROVAL LOCK SCREEN */
                      <div className="p-8 rounded-2xl border-2 border-amber-500/30 bg-amber-500/5 dark:bg-amber-950/20 text-center max-w-2xl mx-auto my-8 space-y-4">
                        <div className="h-14 w-14 rounded-2xl bg-amber-500/20 text-amber-600 dark:text-amber-400 mx-auto flex items-center justify-center">
                          <Lock className="h-7 w-7" />
                        </div>
                        <div className="space-y-1">
                          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                            Lecture Videos & Syllabus Locked
                          </h3>
                          <p className="text-xs text-slate-600 dark:text-zinc-400 max-w-md mx-auto leading-relaxed">
                            Your account requires manual verification by your assigned Course Adder. Once your 200 ETB Telebirr or CBE receipt screenshot is reviewed and approved, your assigned lecturer's videos and materials will unlock immediately.
                          </p>
                        </div>
                        <div className="p-3 rounded-xl bg-white/80 dark:bg-zinc-900/80 border border-amber-500/30 text-xs font-mono text-amber-700 dark:text-amber-300 max-w-md mx-auto">
                          Status: <span className="font-bold uppercase">{currentUser.paymentStatus || 'unpaid'}</span> &bull; Telebirr manual approval required
                        </div>
                        <div className="flex justify-center gap-3 pt-2">
                          <button
                            onClick={() => {
                              setSelectedCourse(null);
                              setActiveTab('timer');
                            }}
                            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-sm flex items-center gap-2 cursor-pointer"
                          >
                            <Clock className="h-4 w-4" />
                            <span>Open Pomodoro Timer</span>
                          </button>
                          <button
                            onClick={() => {
                              setSelectedCourse(null);
                              setActiveTab('billing');
                            }}
                            className="px-4 py-2 rounded-xl border border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300 font-bold text-xs hover:bg-amber-500/20 flex items-center gap-2 cursor-pointer"
                          >
                            <CreditCard className="h-4 w-4" />
                            <span>Submit / Check Screenshot</span>
                          </button>
                        </div>
                      </div>
                    )
                  ) : (
                    /* TWO-COLUMN WORKSPACE: LEFT CONTENT, RIGHT STREAMER */
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                    
                    {/* Left Column: syllabus tabs list */}
                    <div className="lg:col-span-8 flex flex-col gap-6">
                      
                      {/* Course specific descriptive block */}
                      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-950 border border-slate-150/40 dark:border-zinc-850 text-xs">
                        <div className="font-semibold text-slate-900 dark:text-white mb-1.5">Module Syllabus Overview:</div>
                        <p className="leading-relaxed text-slate-500">{selectedCourse.description}</p>
                      </div>

                      {/* Lesson checklist items container */}
                      <div className="p-6.5 rounded-2xl border border-slate-150/40 dark:border-zinc-900 bg-white dark:bg-zinc-900">
                        <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800/80 pb-3 mb-4 font-semibold text-sm">
                          <span>Syllabus Progress Completion Tracker</span>
                          <span className="font-mono text-xs text-indigo-600 dark:text-indigo-400">
                            {selectedCourse.lessons.length} Offline lessons
                          </span>
                        </div>

                        <div className="space-y-3">
                          {selectedCourse.lessons.map(lesson => {
                            const completedRecord = currentUser.courseProgress[selectedCourse.id] || { completedLessonIds: [] };
                            const isDone = completedRecord.completedLessonIds.includes(lesson.id);
                            
                            return (
                              <div 
                                key={lesson.id}
                                className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${activeLesson?.id === lesson.id ? 'bg-indigo-50/40 border-indigo-200 dark:bg-indigo-950/20 dark:border-indigo-900' : 'bg-slate-55/30 border-slate-100 dark:bg-zinc-950/40 dark:border-zinc-850 hover:bg-slate-50'}`}
                              >
                                <div className="flex gap-3 items-center">
                                  <button 
                                    type="button"
                                    onClick={() => handleToggleLessonCompleted(selectedCourse.id, lesson.id)}
                                    className={`h-5 w-5 rounded-md border flex items-center justify-center cursor-pointer transition-colors ${isDone ? 'bg-emerald-500 border-emerald-550 text-white' : 'border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900'}`}
                                  >
                                    {isDone && '✓'}
                                  </button>
                                  
                                  <div className="min-w-0">
                                    <h5 className="font-semibold text-xs text-slate-850 dark:text-white truncate">
                                      {lesson.title}
                                    </h5>
                                    <div className="text-[10px] text-zinc-400 flex items-center gap-2 mt-0.5">
                                      <span className="font-mono">⌛ {lesson.duration} duration</span>
                                      <span>|</span>
                                      <span className="text-indigo-500 font-semibold font-mono uppercase tracking-wider text-[9px]">
                                        {lesson.isOfflineVideo ? 'Offline MP4 Stream' : 'Lecture stream'}
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                <button 
                                  onClick={() => {
                                    setActiveLesson(lesson);
                                    setIsPlayingVideo(true);
                                    setVideoProgress(0);
                                  }}
                                  className="px-3.5 py-1 bg-indigo-600 text-white text-xs font-semibold rounded-lg hover:bg-indigo-700 dark:bg-indigo-500 cursor-pointer flex items-center gap-1 w-fit self-start sm:self-auto"
                                >
                                  <Play className="h-3 w-3" /> Watch Lecture
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                    </div>

                    {/* Right Column: active video streamer box + materials download */}
                    <div className="lg:col-span-4 space-y-6">
                      
                      {/* Active streaming widget console */}
                      <div className="p-5 rounded-2xl border border-slate-200/80 dark:border-zinc-900 bg-white dark:bg-zinc-900">
                        <div className="border-b border-slate-100 dark:border-zinc-800 pb-3 mb-4 font-semibold text-xs text-zinc-400 font-mono tracking-widest uppercase">
                          Syllabus Player Console
                        </div>

                        {activeLesson ? (
                          <div className="space-y-4">
                            {/* Real HTML5 playable video element (protected, no downloading allowed) */}
                            <div className="w-full aspect-video bg-zinc-950 rounded-xl relative overflow-hidden border border-zinc-900 flex flex-col items-center justify-center text-white">
                              <video 
                                key={activeLesson.id + (activeLesson.videoUrl || '')}
                                src={
                                  activeLesson.videoUrl && (
                                    activeLesson.videoUrl.startsWith('/uploads/') ||
                                    activeLesson.videoUrl.startsWith('http://') || 
                                    activeLesson.videoUrl.startsWith('https://') || 
                                    activeLesson.videoUrl.startsWith('data:') ||
                                    activeLesson.videoUrl.startsWith('blob:')
                                  )
                                    ? activeLesson.videoUrl
                                    : (activeLesson.videoUrl && activeLesson.videoUrl.includes('.')
                                        ? `/uploads/${activeLesson.videoUrl}`
                                        : activeLesson.videoUrl
                                      )
                                }
                                controls
                                controlsList="nodownload"
                                onContextMenu={(e) => e.preventDefault()}
                                loop={videoLoopMode}
                                autoPlay={isPlayingVideo}
                                className="w-full h-full rounded-xl bg-black object-cover"
                                onPlay={() => setIsPlayingVideo(true)}
                                onPause={() => setIsPlayingVideo(false)}
                              />
                              <div className="absolute top-3 left-3 px-2 py-0.5 rounded bg-black/75 text-[9px] uppercase font-bold tracking-widest font-mono text-indigo-300 pointer-events-none">
                                {videoLoopMode ? '🔁 Repeat ON' : '🔴 Single Play'}
                              </div>
                            </div>

                            <div className="text-xs space-y-2">
                              <h4 className="font-bold text-slate-900 dark:text-white">{activeLesson.title}</h4>
                              <p className="text-[10px] text-zinc-450 leading-relaxed">
                                Offline streaming enabled. Watch video lectures directly in your browser. Completed lectures contribute to your syllabus grade.
                              </p>
                            </div>

                            <div className="flex flex-col gap-2">
                              {/* Short caption / instructions */}
                              <div className="flex items-center justify-between text-[11px] text-zinc-400 bg-slate-50 dark:bg-zinc-950 p-2 rounded-lg border border-slate-100 dark:border-zinc-850">
                                <span className="font-semibold text-indigo-500 font-mono truncate max-w-[150px]">LESSON: {activeLesson.title}</span>
                                <button 
                                  onClick={() => setVideoLoopMode(!videoLoopMode)}
                                  className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-[10px] transition-all font-bold ${videoLoopMode ? 'bg-indigo-600 text-white' : 'bg-slate-200 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400'}`}
                                  title="Toggle Repeat Video mode"
                                >
                                  <Repeat className="h-3 w-3" /> {videoLoopMode ? 'Auto-Repeat ON' : 'Repeat OFF'}
                                </button>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <button 
                                  onClick={() => setIsPlayingVideo(!isPlayingVideo)}
                                  className={`px-3 py-1.5 rounded-lg font-bold text-xs select-none flex items-center gap-1 cursor-pointer justify-center ${isPlayingVideo ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/20 dark:text-amber-500' : 'bg-indigo-600 text-white hover:bg-indigo-700'}`}
                                >
                                  {isPlayingVideo ? <><Pause className="h-3 w-3" /> Pause</> : <><Play className="h-3 w-3" /> Play</>}
                                </button>
                                
                                <button 
                                  onClick={() => handleToggleLessonCompleted(selectedCourse.id, activeLesson.id)}
                                  className="px-3 py-1.5 border border-slate-200 dark:border-zinc-805 hover:bg-slate-50 rounded-lg text-xs font-semibold text-center cursor-pointer flex items-center justify-center gap-1.5"
                                >
                                  Mark Finished
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="py-12 text-center text-zinc-400 italic text-xs">
                            Select an offline lecture video left to initialize player console.
                          </div>
                        )}
                      </div>

                      {/* Course Materials downloads lists card */}
                      <div className="p-5 rounded-2xl border border-slate-200/80 dark:border-zinc-900 bg-white dark:bg-zinc-900">
                        <div className="border-b border-slate-100 dark:border-zinc-800 pb-3 mb-4 font-semibold text-xs text-zinc-400 font-mono tracking-widest uppercase">
                          Material download attachments
                        </div>

                        <div className="space-y-2.5">
                          {selectedCourse.materials.map(mat => {
                            const isMatDone = (currentUser.completedMaterialIds || []).includes(mat.id);
                            return (
                              <div 
                                key={mat.id}
                                className="p-3 rounded-xl border border-slate-100 dark:border-zinc-850 bg-slate-50/40 dark:bg-zinc-950 text-xs flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0 flex items-center gap-2">
                                  <FileText className={`h-4 w-4 shrink-0 ${isMatDone ? 'text-emerald-500' : 'text-slate-400'}`} />
                                  <div className="truncate">
                                    <div className={`font-bold truncate ${isMatDone ? 'text-slate-500 dark:text-zinc-400 line-through' : 'text-slate-800 dark:text-zinc-200'}`}>
                                      {mat.name}
                                    </div>
                                    <div className="text-[10px] text-zinc-400 font-mono leading-none mt-0.5">
                                      {mat.size || '3.4 MB'} • {isMatDone ? '📚 Complete (+75 XP)' : 'Syllabus Book'}
                                    </div>
                                  </div>
                                </div>
                                
                                <div className="flex gap-1.5 shrink-0">
                                  <button 
                                    onClick={() => {
                                      setActiveReadMaterial(mat);
                                      setShowReaderModal(true);
                                    }}
                                    className={`h-7 px-2.5 rounded-lg border text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer ${isMatDone ? 'bg-emerald-50 border-emerald-250 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400' : 'border-indigo-600 bg-indigo-50/20 dark:bg-indigo-950/20 border-indigo-500 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100'}`}
                                  >
                                    📖 Read & Listen
                                  </button>

                                  <button 
                                    onClick={() => {
                                      let downloadUrl = mat.downloadUrl;
                                      let filename = mat.name;

                                      if (downloadUrl && downloadUrl.startsWith('/uploads/')) {
                                        // Use native backend download stream with attachment headers
                                        const downloadEndpoint = `/api/courses/download?file=${encodeURIComponent(downloadUrl)}&name=${encodeURIComponent(filename)}`;
                                        const downloadLink = document.createElement('a');
                                        downloadLink.href = downloadEndpoint;
                                        downloadLink.download = filename;
                                        document.body.appendChild(downloadLink);
                                        downloadLink.click();
                                        document.body.removeChild(downloadLink);
                                      } else if (downloadUrl && (downloadUrl.startsWith('http://') || downloadUrl.startsWith('https://') || downloadUrl.startsWith('data:') || downloadUrl.startsWith('blob:'))) {
                                        const downloadLink = document.createElement('a');
                                        downloadLink.href = downloadUrl;
                                        downloadLink.download = filename;
                                        downloadLink.target = '_blank';
                                        document.body.appendChild(downloadLink);
                                        downloadLink.click();
                                        document.body.removeChild(downloadLink);
                                      } else {
                                        // Generate plain UTF-8 text file blob
                                        const rawTxt = mat.content || `Course Study Resource: ${mat.name}\nSize: ${mat.size || 'Unknown'}\nType: ${mat.type || 'Document'}`;
                                        const fileBlob = new Blob([rawTxt], { type: 'text/plain;charset=utf-8' });
                                        const blobUrl = URL.createObjectURL(fileBlob);
                                        if (!filename.includes('.')) {
                                          filename = `${filename}.txt`;
                                        }
                                        const downloadLink = document.createElement('a');
                                        downloadLink.href = blobUrl;
                                        downloadLink.download = filename;
                                        document.body.appendChild(downloadLink);
                                        downloadLink.click();
                                        document.body.removeChild(downloadLink);
                                        setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
                                      }

                                      const systemNotification: Notification = {
                                        id: Date.now(),
                                        title: 'File Downloaded Successfully',
                                        message: `Syllabus document file "${mat.name}" downloaded onto active directory storage.`,
                                        type: 'success',
                                        time: 'Just now',
                                        read: false
                                      };
                                      onUpdateNotifications([systemNotification, ...notifications]);
                                    }}
                                    className="h-7 w-7 border border-slate-200 dark:border-zinc-850 hover:bg-slate-100 rounded-lg flex items-center justify-center text-slate-500 hover:text-indigo-600 transition-colors cursor-pointer shrink-0"
                                    title="Download Material file"
                                  >
                                    <Download className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                    </div>

                  </div>
                )}
              </>
            )}

            </div>
          )}

          {/* DYNAMIC MESSAGING TAB AREA */}
          {activeTab === 'messages' && (
            <div className="space-y-6 animate-fade-in select-none">
              <div className="flex flex-col gap-1 border-b border-slate-150/40 dark:border-zinc-900 pb-5">
                <h1 className="text-2xl font-bold font-display tracking-tight text-slate-900 dark:text-white">
                  Messages & Office Hours
                </h1>
                <p className="text-xs text-slate-500">
                  Secure instant workspace discussions with designated cohort instructors and our AI Academic Smart Tutor.
                </p>
              </div>

              {/* Chat timeline canvas */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                
                {/* Contact list side */}
                <div className="lg:col-span-4 p-4 rounded-2xl border border-slate-200/80 dark:border-zinc-900 bg-white dark:bg-zinc-900 space-y-4">
                  <div className="font-semibold text-xs text-zinc-400 uppercase tracking-widest font-mono border-b border-slate-100 dark:border-zinc-800/80 pb-3">
                    Active Channels
                  </div>
                  
                  <div className="space-y-2">
                    <button 
                      onClick={() => setSelectedChannel('notices')}
                      className={`w-full p-3 rounded-xl border text-left flex items-center gap-3 transition-colors ${selectedChannel === 'notices' ? 'bg-indigo-50/50 dark:bg-indigo-950/20 border-indigo-200/50 dark:border-indigo-900/60' : 'border-slate-100 dark:border-zinc-850 hover:bg-slate-50 dark:hover:bg-zinc-850/40'}`}
                    >
                      <div className="h-8 w-8 rounded-full bg-rose-550 dark:bg-rose-650 text-white font-extrabold text-[10px] flex items-center justify-center shrink-0 shadow">
                        NTC
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-xs text-slate-900 dark:text-white truncate">Dept Notices (Announcements)</div>
                        <span className="text-[10px] text-rose-650 dark:text-rose-400 font-bold">● Broadcast Channel</span>
                      </div>
                    </button>

                    <button 
                      onClick={() => setSelectedChannel('admin')}
                      className={`w-full p-3 rounded-xl border text-left flex items-center gap-3 transition-colors ${selectedChannel === 'admin' ? 'bg-indigo-50/50 dark:bg-indigo-950/20 border-indigo-200/50 dark:border-indigo-900/60' : 'border-slate-100 dark:border-zinc-850 hover:bg-slate-50 dark:hover:bg-zinc-850/40'}`}
                    >
                      <div className="h-8 w-8 rounded-full bg-amber-500 font-extrabold text-white text-xs flex items-center justify-center shrink-0 shadow">
                        ADM
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-xs text-slate-900 dark:text-white truncate">Admin Office</div>
                        <span className="text-[10px] text-indigo-650 dark:text-indigo-400 font-bold">● Academic Help Desk</span>
                      </div>
                    </button>

                    <button 
                      onClick={() => setSelectedChannel('ai')}
                      className={`w-full p-3 rounded-xl border text-left flex items-center gap-3 transition-colors ${selectedChannel === 'ai' ? 'bg-indigo-50/50 dark:bg-indigo-950/20 border-indigo-200/50' : 'border-slate-100 dark:border-zinc-850 hover:bg-slate-50 dark:hover:bg-zinc-850/40'}`}
                    >
                      <div className="h-8 w-8 rounded-full bg-indigo-600 text-white text-[10px] uppercase font-bold flex items-center justify-center shrink-0 shadow">
                        BOT
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-xs text-indigo-750 dark:text-indigo-400 truncate">AI Chatbot</div>
                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">✨ Instant Smart replies</span>
                      </div>
                    </button>
                  </div>
                </div>

                {/* Main conversation column */}
                <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-zinc-900 bg-white dark:bg-zinc-900 overflow-hidden flex flex-col justify-between h-[480px]">
                  
                  {/* Top Thread bar */}
                  <div className="p-4 bg-slate-50 dark:bg-zinc-950 border-b border-slate-100 dark:border-zinc-850 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      {selectedChannel === 'notices' ? (
                        <div className="h-8 w-8 rounded-full bg-rose-500 font-extrabold text-white text-[9px] flex items-center justify-center shrink-0">
                          NTC
                        </div>
                      ) : selectedChannel === 'admin' ? (
                        <div className="h-8 w-8 rounded-full bg-amber-500 font-extrabold text-white text-xs flex items-center justify-center shrink-0">
                          ADM
                        </div>
                      ) : (
                        <div className="h-8 w-8 rounded-full bg-indigo-650 text-white text-[10px] uppercase font-bold flex items-center justify-center shrink-0">
                          BOT
                        </div>
                      )}
                      <div>
                        <div className="font-bold text-xs text-slate-900 dark:text-white">
                          {selectedChannel === 'notices' ? 'Broadcast notices' : selectedChannel === 'admin' ? 'System Admin' : 'AI Chatbot'}
                        </div>
                        <span className="text-[9px] text-zinc-400">
                          {selectedChannel === 'notices' ? 'Official Course Announcements' : selectedChannel === 'admin' ? 'University Help Desk' : 'Gemini 3.5 Assistant'}
                        </span>
                      </div>
                    </div>
                    <span className="text-[9px] px-2 py-0.5 rounded bg-emerald-105 dark:bg-emerald-950 text-emerald-850 dark:text-emerald-350 uppercase font-bold tracking-wider font-mono">
                      {selectedChannel === 'ai' ? '🤖 AI ACTIVE' : selectedChannel === 'notices' ? '📢 SYSTEM BROADCAST' : '✉️ SUBMIT TO ADMIN'}
                    </span>
                  </div>

                  {/* Message rows list */}
                  <div className="flex-1 overflow-y-auto p-4.5 space-y-4 select-text">
                    {(() => {
                      const activeMessages = 
                        selectedChannel === 'notices' ? messagesNotices : (selectedChannel === 'admin' ? messagesAdmin : messagesAi);
                      
                      return activeMessages.map(m => {
                        const isSystemOrAdmin = !m.isMe && selectedChannel === 'admin';
                        const isSystemOrNotices = !m.isMe && selectedChannel === 'notices';
                        
                        return (
                          <div key={m.id} className={`flex gap-3 max-w-[85%] ${m.isMe ? 'ml-auto flex-row-reverse' : 'mr-auto'}`}>
                            {m.isMe ? (
                              <img 
                                src={getAvatarUrl(currentUser.avatar)}
                                alt="" 
                                className="h-7 w-7 rounded-full bg-slate-100 shrink-0 self-end object-cover"
                              />
                            ) : isSystemOrNotices ? (
                              <div className="h-7 w-7 rounded-full bg-rose-500 font-extrabold text-white text-[9px] flex items-center justify-center shrink-0 self-end">
                                NTC
                              </div>
                            ) : isSystemOrAdmin ? (
                              <div className="h-7 w-7 rounded-full bg-amber-500 font-extrabold text-white text-[9px] flex items-center justify-center shrink-0 self-end">
                                ADM
                              </div>
                            ) : (
                              <div className="h-7 w-7 rounded-full bg-indigo-650 text-white text-[8px] font-bold flex items-center justify-center shrink-0 self-end">
                                BOT
                              </div>
                            )}
                            <div className="flex flex-col gap-0.5 select-text">
                              <div className={`p-3 rounded-2xl text-xs leading-relaxed select-text ${m.isMe ? 'bg-indigo-650 text-white rounded-br-none' : 'bg-slate-100 dark:bg-zinc-800 text-slate-800 dark:text-zinc-200 rounded-bl-none'}`}>
                                {m.text}
                              </div>
                              <span className="text-[8px] text-zinc-400 font-mono text-right block mt-0.5 pr-1 select-none">
                                {m.time}
                              </span>
                            </div>
                          </div>
                        );
                      });
                    })()}
                    
                    {/* Live AI Thinking Indicator */}
                    {isAiLoading && (
                      <div className="flex gap-3 max-w-[85%] mr-auto">
                        <div className="h-7 w-7 rounded-full bg-indigo-650 text-white text-[8px] font-bold flex items-center justify-center shrink-0 self-end">
                          BOT
                        </div>
                        <div className="flex flex-col gap-0.5 select-none">
                          <div className="p-3 rounded-2xl rounded-bl-none text-xs leading-relaxed bg-indigo-50/50 dark:bg-indigo-950/20 text-indigo-600 dark:text-indigo-400 flex items-center gap-2">
                            <span className="relative flex h-2 w-2">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
                            </span>
                            AI Chatbot is response mapping...
                          </div>
                        </div>
                      </div>
                    )}
                    
                    <div ref={chatEndRef} />
                  </div>

                  {/* Typing input */}
                  <form onSubmit={handleSendMessage} className="p-3 bg-slate-50 dark:bg-zinc-950 border-t border-slate-100 dark:border-zinc-850 flex gap-2">
                    <input 
                      type="text"
                      disabled={selectedChannel === 'notices'}
                      className="w-full px-4 py-2.5 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl text-xs outline-none focus:border-indigo-500 dark:text-white disabled:bg-slate-100 dark:disabled:bg-zinc-900/50 dark:disabled:text-zinc-550"
                      placeholder={
                        selectedChannel === 'ai' 
                          ? "Ask our AI Chatbot anything..." 
                          : selectedChannel === 'notices'
                          ? "Notice board channel is read-only."
                          : "Type a message to Admin... (will only be visible in Admin panel)"
                      }
                      value={messageText}
                      onChange={(e) => setMessageText(e.target.value)}
                    />
                    <button 
                      type="submit"
                      disabled={isAiLoading}
                      className="h-9 w-9 bg-indigo-600 hover:bg-indigo-700 text-white dark:bg-indigo-500 dark:hover:bg-indigo-600 rounded-xl flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  </form>

                </div>

              </div>

            </div>
          )}

          {/* DYNAMIC POMODORO STUDY TIMER COMPONENT TAB VIEW */}
          {activeTab === 'timer' && (
            <div className="space-y-6 animate-fade-in select-none">
              <div className="flex flex-col gap-1 border-b border-slate-150/40 dark:border-zinc-900 pb-5">
                <h1 className="text-2xl font-bold font-display tracking-tight text-slate-900 dark:text-white">
                  Focus Pomodoro Timer
                </h1>
                <p className="text-xs text-slate-500">
                  Reinforce deep learning intervals. Complete sessions accrue cohort performance XP automatically on finishing.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                
                {/* Central Circle Clock core */}
                <div className="lg:col-span-8 p-8 rounded-2xl border border-slate-200/80 dark:border-zinc-900 bg-white dark:bg-zinc-900 flex flex-col items-center gap-6">
                  
                  {/* Select Mode row */}
                  <div className="flex flex-wrap justify-center gap-2">
                    {[
                      { id: 'pomodoro', timer: 25 * 60, label: 'Pomodoro (25m)' },
                      { id: 'short', timer: 5 * 60, label: 'Short Break (5m)' },
                      { id: 'long', timer: 15 * 60, label: 'Long Break (15m)' }
                    ].map(modeOpt => (
                      <button
                        key={modeOpt.id}
                        type="button"
                        onClick={() => {
                          setTimerMode(modeOpt.id as any);
                          setTimerIsActive(false);
                          setTimerTime(modeOpt.timer);
                        }}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${timerMode === modeOpt.id ? 'bg-indigo-600 text-white dark:bg-indigo-500 shadow-md' : 'bg-slate-100 hover:bg-slate-150 text-slate-600 dark:bg-zinc-950 dark:text-zinc-400'}`}
                      >
                        {modeOpt.label}
                      </button>
                    ))}
                  </div>

                  {/* Circular visual timer representation */}
                  <div className="relative my-8 select-none">
                    
                    {/* Raw format clock */}
                    <div className="h-48 w-48 rounded-full border-4 border-slate-100 dark:border-zinc-800 flex flex-col items-center justify-center font-display shadow-inner">
                      <div className="text-3xl md:text-4xl font-extrabold text-slate-900 dark:text-white font-mono tracking-tight leading-none">
                        {Math.floor(timerTime / 60).toString().padStart(2, '0')}:
                        {(timerTime % 60).toString().padStart(2, '0')}
                      </div>
                      <span className="text-[9px] uppercase font-bold tracking-widest text-zinc-400 mt-2 block">
                        {timerIsActive ? 'Focus active' : 'timer paused'}
                      </span>
                    </div>

                  </div>

                  {/* Controller Action Row */}
                  <div className="flex gap-3">
                    <button 
                      type="button"
                      onClick={() => setTimerIsActive(!timerIsActive)}
                      className={`px-6 py-2.5 rounded-xl font-bold text-xs shadow-md cursor-pointer transition-transform hover:scale-105 ${timerIsActive ? 'bg-amber-500 text-white hover:bg-amber-500/90' : 'bg-indigo-650 text-white hover:bg-indigo-700 dark:bg-indigo-500'}`}
                    >
                      {timerIsActive ? '⏸ Pause timer' : '▶ Start Study Interval'}
                    </button>

                    <button 
                      type="button"
                      onClick={() => {
                        setTimerIsActive(false);
                        setTimerTime(timerMode === 'pomodoro' ? 25 * 60 : timerMode === 'short' ? 5 * 60 : 15 * 60);
                      }}
                      className="px-5 py-2.5 border border-slate-200 dark:border-zinc-800 hover:bg-slate-50/50 dark:hover:bg-zinc-850 dark:text-zinc-300 rounded-xl font-semibold text-xs text-slate-600 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  </div>

                </div>

                {/* Right sidebar pomodoro tasks ledger */}
                <div className="lg:col-span-4 p-5 rounded-2xl border border-slate-200/80 dark:border-zinc-900 bg-white dark:bg-zinc-900 space-y-4">
                  <h3 className="font-display font-medium text-sm text-slate-900 dark:text-white">🎯 Study Session Stats Today:</h3>
                  <div className="grid grid-cols-2 gap-3 text-center">
                    <div className="p-3 bg-slate-50 dark:bg-zinc-950 rounded-xl border border-slate-100 dark:border-zinc-850">
                      <div className="text-xl font-extrabold text-indigo-600 dark:text-indigo-400 leading-none">{pomodoroStats.sessionsToday !== null ? pomodoroStats.sessionsToday : 0}</div>
                      <span className="text-[10px] text-zinc-400 block mt-1">Sessions Completed</span>
                    </div>
                    <div className="p-3 bg-slate-50 dark:bg-zinc-950 rounded-xl border border-slate-100 dark:border-zinc-850">
                      <div className="text-xl font-extrabold text-indigo-600 dark:text-indigo-400 leading-none">{pomodoroStats.totalMinutes !== null ? `${pomodoroStats.totalMinutes}m` : '0m'}</div>
                      <span className="text-[10px] text-zinc-400 block mt-1">Minutes Tracked</span>
                    </div>
                  </div>

                  <div className="p-3 bg-indigo-50/40 dark:bg-indigo-950/20 rounded-xl border border-indigo-100/40 dark:border-indigo-900/40 text-[11px] leading-relaxed text-slate-600 dark:text-zinc-400">
                    💡 <span className="font-bold text-indigo-700 dark:text-indigo-400">Active design mandate:</span> Completing focus clocks updates the leaderboard XP statistics in storage automatically.
                  </div>
                </div>

              </div>
            </div>
          )}

          {/* GPA PLANNER TRANSLATOR COMPONENT VIEW */}
          {activeTab === 'gpa' && (() => {
            // Calculate grades
            const gradedCourses = gpaCourses.filter(c => c.grade && c.grade !== 'IP');
            const inProgressCourses = gpaCourses.filter(c => c.grade === 'IP');
            
            const totalGradedCredits = gradedCourses.reduce((sum, c) => sum + c.credits, 0);
            const totalGradedPoints = gradedCourses.reduce((sum, c) => sum + (GRADE_POINTS[c.grade] ?? 0) * c.credits, 0);
            
            const totalInProgressCredits = inProgressCourses.reduce((sum, c) => sum + c.credits, 0);
            const overallCredits = totalGradedCredits + totalInProgressCredits;
            
            const currentGPA = parseFloat(calculateGPA());
            const targetGPANum = parseFloat(gpaGoal) || 3.5;
            
            const getHistoryData = () => {
              const targetVal = parseFloat(gpaGoal) || 3.5;
              const list: any[] = [];
              
              if (gradedCourses.length === 0) {
                return [
                  { name: 'Syllabus Lock', gpa: 3.0, target: targetVal },
                  { name: 'Midterm Target', gpa: 3.25, target: targetVal },
                  { name: 'Final Standings', gpa: 3.0, target: targetVal }
                ];
              }
              
              let cumulativeCredits = 0;
              let cumulativePoints = 0;
              
              const sortedGraded = [...gradedCourses].sort((a, b) => (a.id || 0) - (b.id || 0));
              
              list.push({
                name: 'Baseline',
                gpa: 3.0,
                target: targetVal
              });

              sortedGraded.forEach((course) => {
                const pts = GRADE_POINTS[course.grade] ?? 0.0;
                cumulativeCredits += course.credits;
                cumulativePoints += pts * course.credits;
                const runningGPA = cumulativePoints / cumulativeCredits;
                
                list.push({
                  name: course.name.length > 12 ? course.name.substring(0, 10) + '...' : course.name,
                  fullName: course.name,
                  gpa: parseFloat(runningGPA.toFixed(2)),
                  target: targetVal
                });
              });
              
              return list;
            };

            // Calculate required average for remaining courses
            let requiredAvg = 0;
            let maxPossibleGPA = 4.0;
            let isTargetAchievable = true;
            let statusVibe: 'green' | 'amber' | 'red' = 'green';
            let encouragingSummary = "";
            let recommendedAverageLetter = "A";

            if (overallCredits > 0) {
              // Best possible is when all In Progress courses receive A (4.00)
              maxPossibleGPA = (totalGradedPoints + (4.0 * totalInProgressCredits)) / overallCredits;
            } else {
              maxPossibleGPA = 4.0;
            }

            if (totalInProgressCredits > 0) {
              const neededPoints = (targetGPANum * overallCredits) - totalGradedPoints;
              requiredAvg = neededPoints / totalInProgressCredits;
              
              if (requiredAvg > 4.001) {
                isTargetAchievable = false;
                statusVibe = 'red';
                encouragingSummary = `Given your remaining ${totalInProgressCredits} credit hours, the maximum GPA you can mathematically achieve this semester is ${maxPossibleGPA.toFixed(2)}. Consider aiming for a closer, achievable milestone.`;
              } else if (requiredAvg <= 0) {
                statusVibe = 'green';
                encouragingSummary = `Outstanding! Your target GPA of ${targetGPANum.toFixed(2)} is already fully secured based on your completed graded modules. Keep up the amazing work!`;
              } else {
                // Determine grade needed
                const gradesOrder = [
                  { letter: 'F', pt: 0.0 },
                  { letter: 'D', pt: 1.0 },
                  { letter: 'D+', pt: 1.3 },
                  { letter: 'C-', pt: 1.7 },
                  { letter: 'C', pt: 2.0 },
                  { letter: 'C+', pt: 2.3 },
                  { letter: 'B-', pt: 2.7 },
                  { letter: 'B', pt: 3.0 },
                  { letter: 'B+', pt: 3.3 },
                  { letter: 'A-', pt: 3.7 },
                  { letter: 'A', pt: 4.0 }
                ];
                const matchedGrade = gradesOrder.find(g => g.pt >= requiredAvg) || { letter: 'A', pt: 4.0 };
                recommendedAverageLetter = matchedGrade.letter;
                
                if (requiredAvg > 3.3) {
                  statusVibe = 'amber';
                } else {
                  statusVibe = 'green';
                }
                encouragingSummary = `You need an average grade of at least ${recommendedAverageLetter} (${requiredAvg.toFixed(2)} pts) in your remaining ${totalInProgressCredits} credits to reach your target GPA of ${targetGPANum.toFixed(2)}.`;
              }
            } else {
              // No In Progress courses remaining
              if (currentGPA < targetGPANum) {
                isTargetAchievable = false;
                statusVibe = 'red';
                encouragingSummary = `You have completed all graded courses. Your current semester GPA is ${currentGPA.toFixed(2)}, which is below your target. Add new subject modules or plan future semesters to increase cumulative standings.`;
              } else {
                statusVibe = 'green';
                encouragingSummary = `Congratulations! You have successfully reached your target GPA of ${targetGPANum.toFixed(2)} with no remaining coursework left!`;
              }
            }

            return (
              <div className="space-y-6 animate-fade-in select-none">
                <div className="flex flex-col gap-1 border-b border-slate-150/40 dark:border-zinc-900 pb-5">
                  <h1 className="text-2xl font-bold font-display tracking-tight text-slate-900 dark:text-white">
                    Academic GPA Planner & Roadmap
                  </h1>
                  <p className="text-xs text-slate-500">
                    Define target GPA landmarks, structure progress maps, and receive automatic email progress audits.
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                  
                  {/* Left column: Scorecard, Target Setup & Email Reminders */}
                  <div className="lg:col-span-4 space-y-6">
                    
                    {/* Visual scorecard indicator badge */}
                    <div className="p-6 rounded-2xl bg-gradient-to-tr from-indigo-800 to-indigo-950 text-white border border-indigo-950 flex flex-col items-center justify-center gap-4 text-center select-none shadow-xl">
                      <span className="text-[10px] uppercase font-bold tracking-widest text-indigo-200 font-mono font-sans">CURRENT SEMESTER STANDING</span>
                      <div className="text-6xl font-extrabold font-display bg-gradient-to-r from-white to-indigo-100 bg-clip-text text-transparent leading-none">
                        {totalGradedCredits > 0 ? calculateGPA() : '—'}
                      </div>
                      <div className={`px-3 py-1 rounded-full text-xs font-semibold font-sans ${
                        totalGradedCredits === 0 ? 'bg-zinc-700/80 text-zinc-100' :
                        currentGPA >= 3.6 ? 'bg-emerald-600/80 text-emerald-100' :
                        currentGPA >= 3.0 ? 'bg-indigo-600/80 text-indigo-100' :
                        'bg-amber-600/80 text-amber-100'
                      }`}>
                        Standing: {totalGradedCredits === 0 ? 'No graded credits yet' : currentGPA >= 3.6 ? 'Class Excellent (First Honor)' : currentGPA >= 3.0 ? 'Class Good (Standing)' : 'Class Satisfactory'}
                      </div>
                      <p className="text-[10px] text-indigo-200 leading-relaxed max-w-xs font-sans">
                        {totalGradedCredits > 0 ? `Calculated from ${totalGradedCredits} completed credits. In Progress (IP) courses are excluded from current score but mapped to your roadmap.` : 'Enter your registered course credits and grades in the manager below to calculate standings.'}
                      </p>
                    </div>

                    {/* GPA Target Goal Input */}
                    <div className="p-5 rounded-2xl border border-slate-200/80 dark:border-zinc-900 bg-white dark:bg-zinc-900 space-y-4 shadow-sm">
                      <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-zinc-850">
                        <Award className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                        <h4 className="font-display font-bold text-xs text-slate-800 dark:text-white uppercase tracking-wider">Semester Target Goal</h4>
                      </div>
                      
                      <div className="space-y-3 font-sans">
                        <div className="flex flex-col gap-1.5">
                          <label className="text-[10px] font-bold text-slate-500 dark:text-zinc-400 uppercase">Target GPA (Scale: 0.0 - 4.0)</label>
                          <div className="flex gap-2">
                            <input 
                              type="number"
                              step="0.01"
                              min="0.00"
                              max="4.00"
                              className="flex-1 px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-850 rounded-xl outline-none focus:border-indigo-500 font-bold dark:text-white"
                              value={gpaGoal}
                              onChange={(e) => {
                                setGpaGoal(e.target.value);
                                if (gpaGoalError) setGpaGoalError('');
                              }}
                              placeholder="3.50"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveGpaGoalAndPreferences(gpaGoal, emailReminderPreference)}
                              disabled={isSavingGpaGoal}
                              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white dark:bg-indigo-500 dark:hover:bg-indigo-600 font-semibold text-xs rounded-xl cursor-pointer transition-colors flex items-center justify-center gap-1 shrink-0"
                            >
                              {isSavingGpaGoal ? (
                                <RefreshCw className="h-3 w-3 animate-spin" />
                              ) : (
                                <Lock className="h-3 w-3" />
                              )}
                              <span>Lock Target</span>
                            </button>
                          </div>
                          {gpaGoalError && (
                            <p className="text-[10px] font-medium text-rose-500 mt-1 flex items-center gap-1">
                              <AlertCircle className="h-3 w-3" /> {gpaGoalError}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                  </div>

                  {/* Right Column: Interactive Semester Roadmap & Course Lists */}
                  <div className="lg:col-span-8 space-y-6">

                    {/* Semester Roadmap Gauge Indicator */}
                    <div className="p-6 rounded-2xl border border-slate-200/80 dark:border-zinc-900 bg-white dark:bg-zinc-900 space-y-5 shadow-sm">
                      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-850">
                        <div className="flex items-center gap-2">
                          <TrendingUp className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                          <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">Active Roadmap Simulator</h4>
                        </div>
                        <span className="text-[10px] font-mono text-zinc-400 uppercase tracking-wider">{overallCredits} Total Semester Credits</span>
                      </div>

                      {/* Gauge / Progress Bar */}
                      <div className="space-y-3 font-sans">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="text-slate-500">Current GPA: <strong className="text-indigo-600 dark:text-indigo-400 font-bold">{currentGPA.toFixed(2)}</strong></span>
                          <span className="text-slate-500">Target GPA: <strong className="text-slate-900 dark:text-white font-bold">{targetGPANum.toFixed(2)}</strong></span>
                        </div>

                        {/* Visual Progress Slider bar */}
                        <div className="relative h-4 w-full bg-slate-100 dark:bg-zinc-950 rounded-full overflow-hidden border border-slate-200/40 dark:border-zinc-850">
                          {/* Current GPA fill */}
                          <div 
                            style={{ width: `${(currentGPA / 4.0) * 100}%` }}
                            className="absolute top-0 left-0 h-full bg-gradient-to-r from-indigo-500 to-indigo-600 rounded-full z-10"
                          />
                          {/* Target GPA Marker */}
                          <div 
                            style={{ left: `${(targetGPANum / 4.0) * 100}%` }}
                            className="absolute top-0 w-1 h-full bg-amber-500 z-20"
                            title={`Target GPA: ${targetGPANum}`}
                          />
                          {/* Maximum achievable marker */}
                          <div 
                            style={{ width: `${(maxPossibleGPA / 4.0) * 100}%` }}
                            className="absolute top-0 left-0 h-full border-r-2 border-dashed border-emerald-400 opacity-60 pointer-events-none"
                            title={`Maximum achievable GPA: ${maxPossibleGPA.toFixed(2)}`}
                          />
                        </div>

                        <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
                          <span>0.0 (Unsatisfactory)</span>
                          <span className="text-amber-500 font-semibold">Target ({targetGPANum.toFixed(2)})</span>
                          <span>Max Achievable: {maxPossibleGPA.toFixed(2)}</span>
                          <span>4.0 (Perfect A)</span>
                        </div>
                      </div>

                      {/* Status / Encouragement Banner */}
                      <div className={`p-4 rounded-xl border flex gap-3 items-start font-sans text-xs ${
                        statusVibe === 'green' ? 'bg-emerald-50/50 dark:bg-emerald-950/10 border-emerald-100/60 dark:border-emerald-900/40 text-emerald-850 dark:text-emerald-300' :
                        statusVibe === 'amber' ? 'bg-amber-50/50 dark:bg-amber-950/10 border-amber-100/60 dark:border-amber-900/40 text-amber-850 dark:text-amber-300' :
                        'bg-rose-50/50 dark:bg-rose-950/10 border-rose-100/60 dark:border-rose-900/40 text-rose-850 dark:text-rose-300'
                      }`}>
                        {statusVibe === 'green' ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        ) : statusVibe === 'amber' ? (
                          <Activity className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
                        ) : (
                          <AlertCircle className="h-5 w-5 text-rose-500 shrink-0 mt-0.5" />
                        )}
                        <div className="space-y-1">
                          <p className="font-bold uppercase tracking-wider text-[10px] leading-none mb-1">
                            {statusVibe === 'green' ? 'ROADMAP STABLE & ACHIEVABLE' : statusVibe === 'amber' ? 'CHALLENGING PATHWAY' : 'MATHEMATICALLY IMPOSSIBLE'}
                          </p>
                          <p className="leading-relaxed text-xs">
                            {encouragingSummary}
                          </p>
                          {!isTargetAchievable && maxPossibleGPA > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setGpaGoal(maxPossibleGPA.toFixed(2));
                                handleSaveGpaGoalAndPreferences(maxPossibleGPA.toFixed(2), emailReminderPreference);
                              }}
                              className="mt-2 text-[10px] font-bold text-rose-600 hover:text-rose-700 dark:text-rose-400 dark:hover:text-rose-300 underline cursor-pointer bg-transparent border-none p-0 inline-block text-left"
                            >
                              Auto-adjust target to closest achievable GPA ({maxPossibleGPA.toFixed(2)})
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Recharts GPA Progression Trend line graph */}
                      <div className="pt-4 border-t border-slate-100 dark:border-zinc-850/60">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-white mb-4">
                          <TrendingUp className="h-3.5 w-3.5 text-indigo-500" />
                          <span>Historical GPA Progression Trend:</span>
                        </div>
                        <div className="h-56 w-full font-sans bg-slate-50/10 dark:bg-zinc-950/30 rounded-xl p-3 border border-slate-100 dark:border-zinc-850/60">
                          <ResponsiveContainer width="100%" height="100%">
                            <RechartsLineChart data={getHistoryData()} margin={{ top: 10, right: 15, left: -25, bottom: 0 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                              <XAxis 
                                dataKey="name" 
                                stroke="#71717a" 
                                fontSize={10} 
                                tickLine={false} 
                                axisLine={false} 
                              />
                              <YAxis 
                                domain={[0, 4.0]} 
                                ticks={[0, 1.0, 2.0, 3.0, 4.0]} 
                                stroke="#71717a" 
                                fontSize={10} 
                                tickLine={false} 
                                axisLine={false} 
                              />
                              <Tooltip
                                contentStyle={{
                                  backgroundColor: '#09090b',
                                  borderColor: '#27272a',
                                  borderRadius: '8px',
                                  color: '#fff',
                                  fontSize: '11px',
                                  fontFamily: 'sans-serif'
                                }}
                              />
                              <Legend 
                                verticalAlign="top" 
                                height={32} 
                                iconType="circle" 
                                iconSize={6}
                                wrapperStyle={{ fontSize: '10px', color: '#71717a' }}
                              />
                              <Line 
                                type="monotone" 
                                dataKey="gpa" 
                                name="Cumulative GPA" 
                                stroke="#6366f1" 
                                strokeWidth={2.5} 
                                activeDot={{ r: 5 }} 
                                connectNulls 
                              />
                              <Line 
                                type="monotone" 
                                dataKey="target" 
                                name="Target Goal" 
                                stroke="#f59e0b" 
                                strokeDasharray="4 4" 
                                strokeWidth={1.5} 
                                dot={false} 
                              />
                            </RechartsLineChart>
                          </ResponsiveContainer>
                        </div>
                      </div>

                      {/* In Progress Courses detailed grade target list */}
                      {inProgressCourses.length > 0 && (
                        <div className="space-y-3 pt-2">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-white">
                            <Info className="h-3.5 w-3.5 text-indigo-500" />
                            <span>In-Progress Module Targets:</span>
                          </div>
                          
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 font-sans">
                            {inProgressCourses.map(course => {
                              return (
                                <div 
                                  key={course.id}
                                  className="p-3.5 rounded-xl border border-slate-100 dark:border-zinc-850 bg-slate-50/20 dark:bg-zinc-950/20 flex flex-col justify-between gap-3 text-xs"
                                >
                                  <div>
                                    <div className="flex justify-between items-start gap-2">
                                      <span className="font-bold text-slate-900 dark:text-white truncate block">{course.name}</span>
                                      <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-500 text-[9px] font-bold tracking-wider shrink-0 uppercase">In Progress</span>
                                    </div>
                                    <span className="text-[10px] text-zinc-400 font-mono mt-0.5 block">{course.credits} Credits weight</span>
                                  </div>

                                  <div className="flex items-center justify-between border-t border-slate-100 dark:border-zinc-850/60 pt-2.5 mt-1">
                                    <span className="text-[10px] text-slate-500">TENTATIVE GRADE:</span>
                                    
                                    <div className="flex items-center gap-2">
                                      <select
                                        className="px-2 py-1 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg text-xs font-bold dark:text-white cursor-pointer"
                                        value={course.grade}
                                        onChange={(e) => handleUpdateCourseGrade(course.id, e.target.value)}
                                      >
                                        <option value="IP">IP (In Progress)</option>
                                        {Object.keys(GRADE_POINTS).map(gr => (
                                          <option key={gr} value={gr}>{gr} ({GRADE_POINTS[gr].toFixed(1)} pts)</option>
                                        ))}
                                      </select>
                                    </div>
                                  </div>

                                  <div className="text-[10px] bg-indigo-50/30 dark:bg-indigo-950/10 p-2 rounded-lg text-indigo-700 dark:text-indigo-300 font-medium">
                                    🎯 Milestone target: Aim for <strong className="font-bold">{recommendedAverageLetter}</strong> or higher to secure {targetGPANum.toFixed(2)} goal.
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Subject Grade Records List */}
                    <div className="p-6 rounded-2xl border border-slate-200/80 dark:border-zinc-900 bg-white dark:bg-zinc-900 flex flex-col gap-4 shadow-sm">
                      <div className="flex justify-between items-center pb-2 border-b border-indigo-50 dark:border-zinc-800">
                        <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                          Subject Grade Records
                        </h3>
                        <span className="text-[10px] font-mono text-zinc-400">{gradedCourses.length} Graded Modules</span>
                      </div>

                      {gradedCourses.length === 0 ? (
                        <div className="py-8 text-center text-zinc-400 italic text-xs font-sans">
                          No completed/graded modules listed yet. Use the tool below to record your subject grades.
                        </div>
                      ) : (
                        <div className="space-y-2.5 font-sans">
                          {gradedCourses.map(course => (
                            <div 
                              key={course.id}
                              className="p-3.5 rounded-xl border border-slate-100 dark:border-zinc-850 bg-slate-50/30 dark:bg-zinc-950/30 flex items-center justify-between gap-4 text-xs"
                            >
                              <div className="min-w-0">
                                <span className="font-semibold text-slate-900 dark:text-white truncate block">{course.name}</span>
                                <span className="text-[10px] text-zinc-400 font-mono">{course.credits} Credits weight</span>
                              </div>
                              
                              <div className="flex items-center gap-3">
                                {/* In-place Grade changer dropdown */}
                                <select
                                  className="px-2 py-1 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg text-xs font-extrabold text-indigo-600 dark:text-indigo-400 cursor-pointer outline-none focus:border-indigo-500"
                                  value={course.grade}
                                  onChange={(e) => handleUpdateCourseGrade(course.id, e.target.value)}
                                >
                                  <option value="IP">IP (In Progress)</option>
                                  {Object.keys(GRADE_POINTS).map(gr => (
                                    <option key={gr} value={gr}>{gr} ({GRADE_POINTS[gr].toFixed(1)} pts)</option>
                                  ))}
                                </select>

                                <button 
                                  type="button"
                                  onClick={() => handleRemoveGPACourse(course.id)}
                                  className="h-8 w-8 rounded-lg border border-slate-200 dark:border-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-450 hover:text-red-500 transition-all flex items-center justify-center cursor-pointer shrink-0"
                                  title="Delete course"
                                >
                                  <Trash className="h-4 w-4" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Add Course inputs block */}
                      <div className="bg-slate-50/50 dark:bg-zinc-950/40 p-4 rounded-xl border border-slate-150/40 dark:border-zinc-850/60 mt-2 flex flex-col md:flex-row gap-3 items-end font-sans">
                        <div className="flex-1 w-full flex flex-col gap-1.5 font-sans">
                          <label className="text-[10px] font-bold text-slate-600 dark:text-zinc-300 uppercase">Subject Module Name</label>
                          <input 
                            type="text"
                            className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-slate-250 dark:border-zinc-850 rounded-lg text-xs outline-none focus:border-indigo-500 font-medium dark:text-white"
                            placeholder="e.g. Advanced Data Science"
                            value={gpaNewName}
                            onChange={(e) => setGpaNewName(e.target.value)}
                          />
                        </div>

                        <div className="w-full md:w-32 flex flex-col gap-1.5 shrink-0">
                          <label className="text-[10px] font-bold text-slate-600 dark:text-zinc-300 uppercase">Credits weight</label>
                          <select 
                            className="w-full px-2 py-2 bg-white dark:bg-zinc-900 border border-slate-250 dark:border-zinc-850 rounded-lg text-xs outline-none focus:border-indigo-500 font-medium dark:text-white cursor-pointer"
                            value={gpaNewCredits}
                            onChange={(e) => setGpaNewCredits(e.target.value)}
                          >
                            <option value="1">1 Credit</option>
                            <option value="2">2 Credits</option>
                            <option value="3">3 Credits</option>
                            <option value="4">4 Credits</option>
                            <option value="5">5 Credits</option>
                          </select>
                        </div>

                        <div className="w-full md:w-36 flex flex-col gap-1.5 shrink-0">
                          <label className="text-[10px] font-bold text-slate-600 dark:text-zinc-300 uppercase">Grade Grade</label>
                          <select 
                            className="w-full px-2 py-2 bg-white dark:bg-zinc-900 border border-slate-250 dark:border-zinc-850 rounded-lg text-xs outline-none focus:border-indigo-500 font-bold dark:text-white cursor-pointer"
                            value={gpaNewGrade}
                            onChange={(e) => setGpaNewGrade(e.target.value)}
                          >
                            <option value="IP">IP (In Progress)</option>
                            {Object.keys(GRADE_POINTS).map(gr => (
                              <option key={gr} value={gr}>{gr} ({GRADE_POINTS[gr].toFixed(1)} pts)</option>
                            ))}
                          </select>
                        </div>

                        <button 
                          type="button"
                          onClick={handleAddGPACourse}
                          className="px-4.5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white dark:bg-indigo-500 dark:hover:bg-indigo-600 font-semibold text-xs rounded-lg cursor-pointer shrink-0 w-full md:w-auto h-[38px] flex items-center justify-center gap-1.5"
                        >
                          <Plus className="h-4 w-4" /> Add Record
                        </button>
                      </div>

                    </div>

                  </div>

                </div>
              </div>
            );
          })()}

          {/* SYSTEM PREFERENCES / PROFILE SETTINGS VIEW */}
          {activeTab === 'settings' && (
            <div className="space-y-6 animate-fade-in select-none">
              <div className="flex flex-col gap-1 border-b border-slate-150/40 dark:border-zinc-900 pb-5">
                <h1 className="text-2xl font-bold font-display tracking-tight text-slate-900 dark:text-white">
                  Profile Settings & Preferences
                </h1>
                <p className="text-xs text-slate-500">
                  Update your contact details and toggle local interface features.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                
                {/* Left Column Settings block form */}
                <div className="lg:col-span-8 p-6.5 rounded-2xl border border-slate-200/80 dark:border-zinc-900 bg-white dark:bg-zinc-900">
                  
                  <form onSubmit={handleSaveProfile} className="space-y-5 font-sans">
                    <h3 className="font-display font-medium text-sm text-slate-900 dark:text-white pb-2 border-b border-indigo-50 dark:border-zinc-850">
                      Academic Contact Ledger
                    </h3>

                    {/* Profile Picture Personalization Block */}
                    <div className="flex flex-col sm:flex-row items-center gap-6 p-4 rounded-xl bg-slate-50/50 dark:bg-zinc-950/30 border border-slate-100 dark:border-zinc-855">
                      <img 
                        src={getAvatarUrl(profileAvatar)} 
                        alt="Avatar Preview" 
                        className="h-16 w-16 rounded-full bg-indigo-50/35 ring-4 ring-indigo-500/10 object-cover shrink-0"
                      />
                      
                      <div className="flex-1 w-full space-y-3 font-sans">
                        <div className="flex flex-col gap-1">
                          <label className="text-[9px] font-bold text-slate-500 dark:text-zinc-400 uppercase">Option A: Enter Custom Dicebear Seed name</label>
                          <input 
                            type="text"
                            className="w-full px-3 py-1.5 bg-white dark:bg-zinc-900 border border-slate-250 dark:border-zinc-850 rounded-lg text-xs outline-none focus:border-indigo-500 font-medium dark:text-white select-text"
                            placeholder="e.g. Luna, Arthur, Jack"
                            value={profileAvatar.startsWith('data:image') ? '' : profileAvatar}
                            onChange={(e) => setProfileAvatar(e.target.value || currentUser.name)}
                          />
                        </div>

                        <div className="flex flex-col gap-1 mt-1.5">
                          <label className="text-[9px] font-bold text-slate-500 dark:text-zinc-400 uppercase">Option B: Upload Custom PNG/JPEG image</label>
                          <input 
                            type="file"
                            accept="image/*"
                            className="text-xs text-zinc-500 dark:text-zinc-400 file:mr-3 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-[10px] file:font-bold file:bg-indigo-50 file:text-indigo-700 dark:file:bg-zinc-800 dark:file:text-indigo-400 cursor-pointer animate-fade-in"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                const reader = new FileReader();
                                reader.onloadend = () => {
                                  if (reader.result && typeof reader.result === 'string') {
                                    setProfileAvatar(reader.result);
                                  }
                                };
                                reader.readAsDataURL(file);
                              }
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[10px] font-bold text-slate-600 dark:text-zinc-300 uppercase">Student Full Name</label>
                        <input 
                          type="text"
                          required
                          className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-slate-250 dark:border-zinc-850 rounded-lg text-xs outline-none focus:border-indigo-500 font-semibold dark:text-white"
                          value={profileName}
                          onChange={(e) => setProfileName(e.target.value)}
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label className="text-[10px] font-bold text-slate-600 dark:text-zinc-300 uppercase">Registered Email</label>
                        <input 
                          type="email"
                          required
                          className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-slate-250 dark:border-zinc-850 rounded-lg text-xs outline-none focus:border-indigo-500 font-semibold dark:text-white"
                          value={profileEmail}
                          onChange={(e) => setProfileEmail(e.target.value)}
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label className="text-[10px] font-bold text-slate-600 dark:text-zinc-300 uppercase">Contact Number</label>
                        <input 
                          type="tel"
                          required
                          className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-slate-250 dark:border-zinc-850 rounded-lg text-xs outline-none focus:border-indigo-500 font-semibold dark:text-white"
                          value={profilePhone}
                          onChange={(e) => setProfilePhone(e.target.value)}
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label className="text-[10px] font-bold text-slate-600 dark:text-zinc-300 uppercase">Location Scope</label>
                        <input 
                          type="text"
                          required
                          className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-slate-250 dark:border-zinc-850 rounded-lg text-xs outline-none focus:border-indigo-500 font-semibold dark:text-white"
                          value={profileLocation}
                          onChange={(e) => setProfileLocation(e.target.value)}
                        />
                      </div>
                    </div>

                    <button 
                      type="submit"
                      className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white dark:bg-indigo-500 font-semibold text-xs rounded-xl cursor-pointer shadow transition-all hover:scale-[1.01]"
                    >
                      Save Profile Updates
                    </button>
                  </form>

                </div>

                {/* Right Column Preferences settings switches */}
                <div className="lg:col-span-4 p-5 rounded-2xl border border-slate-200/80 dark:border-zinc-900 bg-white dark:bg-zinc-900 space-y-5">
                  <h3 className="font-display font-medium text-sm text-slate-900 dark:text-white pb-2 border-b border-indigo-50 dark:border-zinc-850">
                    System Switches
                  </h3>

                  {/* Dark Mode switcher */}
                  <div className="flex items-center justify-between text-xs font-sans">
                    <div className="flex flex-col gap-0.5">
                      <span className="font-bold text-slate-200">Default Theme</span>
                      <span className="text-[10px] text-zinc-400">Focus Dark mode is permanently enforced for eye-comfort.</span>
                    </div>

                    <span className="px-2 py-0.5 rounded text-[10px] bg-indigo-950/40 text-indigo-400 border border-indigo-900/30 font-mono font-bold uppercase select-none">Enforced</span>
                  </div>

                  <div className="p-3 bg-slate-50 dark:bg-zinc-950 rounded-xl border border-slate-100 dark:border-zinc-850 text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">
                    🔒 Security OTP requirements are verified upon registration and login credentials checks to secure active sessions.
                  </div>
                </div>

              </div>
            </div>
          )}

          {/* BILLING COMPONENT TAB VIEW */}
          {activeTab === 'billing' && (
            <div className="space-y-8 animate-fade-in font-sans">
              {/* Header intro */}
              <div className="flex flex-col gap-1 select-none">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-150/40 dark:border-indigo-900/30 text-xs font-semibold w-fit">
                  <CreditCard className="h-3.5 w-3.5 animate-pulse" /> Telebirr Secure Payment Gateway Integration
                </div>
                <h1 className="text-2xl font-black font-display tracking-tight text-slate-900 dark:text-white mt-1.5">
                  Syllabus Membership Pass
                </h1>
                <p className="text-xs md:text-sm text-slate-505 dark:text-zinc-400 max-w-2xl leading-relaxed">
                  Unlock limitless learning modules, specialized syllabus books, real-time GPA tracking, and priority cohort leaderboard standing with our secure payment terminal.
                </p>
              </div>

              {/* Status and core plans grid bento layout */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                
                {/* Active pass summary details (Left) */}
                <div className="lg:col-span-4 p-6 rounded-2xl border border-slate-200/80 dark:border-zinc-900 bg-white dark:bg-zinc-900 flex flex-col gap-5 select-none shadow-sm">
                  <h3 className="font-display font-bold text-xs text-slate-550 uppercase tracking-widest pb-3 border-b border-indigo-50 dark:border-zinc-850">
                    Active Subscription Pass
                  </h3>

                  <div className={`p-4 rounded-xl flex flex-col gap-3 font-mono text-xs ${currentUser.paymentStatus === 'paid' ? 'bg-emerald-500/10 border border-emerald-500/35 text-emerald-800 dark:text-emerald-400' : 'bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-400'}`}>
                    <div className="flex items-center justify-between font-bold">
                      <span>PASS STATUS:</span>
                      <span className="uppercase text-[10px] bg-white/70 dark:bg-black/40 px-2 py-0.5 rounded shadow-sm">
                        {currentUser.paymentStatus === 'paid' ? 'ACTIVE (PAID)' : 'RESTRICTED (UNPAID)'}
                      </span>
                    </div>
                    
                    <div className="space-y-2 pt-2 border-t border-current/20 text-[11px]">
                      <div className="flex justify-between items-center">
                        <span>PLAN:</span>
                        <span className="font-bold uppercase">
                          {currentUser.plan === 'yearly' ? 'Annual Premium Pass' : (currentUser.plan === 'semester' ? 'Semester Pass' : (currentUser.plan || 'none'))}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span>MEMBERSHIP PAYMENT:</span>
                        <span className="font-extrabold font-mono text-xs px-2.5 py-1 rounded bg-white/90 dark:bg-zinc-800 text-slate-900 dark:text-white shadow-xs border border-current/20">
                          {currentUser.paidAmount ? `${currentUser.paidAmount} ETB` : (currentUser.plan === 'yearly' ? '500 ETB' : (currentUser.plan === 'semester' ? '200 ETB' : (currentUser.paymentStatus === 'paid' ? '200 ETB' : '0 ETB')))}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span>PASS PRIVILEGES:</span>
                        <span className="font-semibold text-slate-700 dark:text-zinc-300">
                          {currentUser.plan === 'yearly' || currentUser.paidAmount === 500 
                            ? 'All University Courses Unlocked' 
                            : (currentUser.plan === 'semester' || currentUser.paidAmount === 200 
                              ? 'Designated Semester Courses' 
                              : 'Standard Catalog')}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span>VALIDITY:</span>
                        <span className="font-bold">{currentUser.paymentStatus === 'paid' ? 'Active until Dec 23, 2026' : 'N/A'}</span>
                      </div>
                      {currentUser.telebirrTxnId && (
                        <div className="pt-2 border-t border-current/15 text-[10px] break-all leading-normal flex flex-col gap-0.5">
                          <span>REFERENCE ID:</span>
                          <span className="font-bold tracking-tight text-slate-700 dark:text-zinc-300">{currentUser.telebirrTxnId}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {currentUser.paymentStatus === 'paid' ? (
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-zinc-950 text-xs border border-slate-100 dark:border-zinc-850 leading-relaxed text-slate-500">
                      🏅 Your membership pass is active! You have untethered access to download course materials, compile real-time GPAs, and attend active video webinars. Thank you for studying with us.
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-400 text-xs leading-relaxed">
                      ⚠️ Upgrade your account subscription using the secure Telebirr API below to unlock full student lesson modules in the courses catalog.
                    </div>
                  )}
                </div>

                {/* Subscriptions upgrade widget (Right) */}
                <div className="lg:col-span-8 p-6.5 rounded-2xl border border-slate-200/80 dark:border-zinc-900 bg-white dark:bg-zinc-900 flex flex-col gap-6 shadow-sm">
                  <div className="flex flex-col gap-1 pb-4 border-b border-indigo-50 dark:border-zinc-850">
                    <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">Secure telebirr Express checkout</h3>
                    <p className="text-[11px] text-slate-500">Authorize secure electronic payment using Ethio Telecom telebirr API.</p>
                  </div>

                  {billingStatus === 'idle' && (
                    <div className="space-y-6">
                      {/* Subscription type choices */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        
                        <div 
                          onClick={() => setSelectedBillingPlan('semester')}
                          className={`p-5 rounded-2xl border cursor-pointer transition-all flex flex-col gap-3 relative overflow-hidden group select-none ${selectedBillingPlan === 'semester' ? 'border-indigo-600 bg-indigo-50/20 dark:border-indigo-500 dark:bg-indigo-950/20' : 'border-slate-200 hover:border-slate-350 dark:border-zinc-800 bg-slate-50/30 dark:bg-zinc-950/20'}`}
                        >
                          <div className="flex justify-between items-start">
                            <div>
                              <h4 className="font-bold text-sm text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">Semester Access</h4>
                              <p className="text-[11px] text-slate-500 mt-0.5">Renewed bi-annually (6 months access)</p>
                            </div>
                            <div className={`h-4 w-4 rounded-full border flex items-center justify-center shrink-0 ${selectedBillingPlan === 'semester' ? 'border-indigo-600 bg-indigo-605 text-white dark:border-indigo-400 dark:bg-indigo-500 animate-pulse' : 'border-slate-300'}`}>
                              {selectedBillingPlan === 'semester' && <div className="h-1.5 w-1.5 bg-white rounded-full" />}
                            </div>
                          </div>
                          <div className="font-mono text-2xl font-black text-slate-900 dark:text-white mt-1">
                            200.00 <span className="text-sm font-semibold text-zinc-500">ETB</span>
                          </div>
                        </div>

                        <div 
                          onClick={() => setSelectedBillingPlan('yearly')}
                          className={`p-5 rounded-2xl border cursor-pointer transition-all flex flex-col gap-3 relative overflow-hidden group select-none ${selectedBillingPlan === 'yearly' ? 'border-indigo-600 bg-indigo-50/20 dark:border-indigo-500 dark:bg-indigo-950/20' : 'border-slate-200 hover:border-slate-350 dark:border-zinc-800 bg-slate-50/30 dark:bg-zinc-950/20'}`}
                        >
                          <div className="absolute top-0 right-0 py-0.5 px-3.5 bg-indigo-600 dark:bg-indigo-500 text-[9px] font-bold text-white uppercase rounded-bl font-mono tracking-wider shadow">Most Popular</div>
                          <div className="flex justify-between items-start">
                            <div>
                              <h4 className="font-bold text-sm text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">Annual Premium</h4>
                              <p className="text-[11px] text-slate-500 mt-0.5">Unlimited key (12 months access)</p>
                            </div>
                            <div className={`h-4 w-4 rounded-full border flex items-center justify-center shrink-0 ${selectedBillingPlan === 'yearly' ? 'border-indigo-600 bg-indigo-605 text-white dark:border-indigo-400 dark:bg-indigo-500 animate-pulse' : 'border-slate-300'}`}>
                              {selectedBillingPlan === 'yearly' && <div className="h-1.5 w-1.5 bg-white rounded-full" />}
                            </div>
                          </div>
                          <div className="font-mono text-2xl font-black text-slate-900 dark:text-white mt-1">
                            500.00 <span className="text-sm font-semibold text-zinc-500">ETB</span>
                          </div>
                        </div>

                      </div>

                      {/* Direct Instant Telebirr Pass Authorization */}
                      <form 
                          onSubmit={async (e) => {
                            e.preventDefault();
                            setBillingError('');
                            
                            if (!billingPhone || billingPhone.length < 10) {
                              setBillingError('Specify your valid 10-digit registered telebirr mobile number.');
                              return;
                            }
                            if (!billingPin || billingPin.length < 4) {
                              setBillingError('Four-digit wallet authentication PIN code required.');
                              return;
                            }

                            setBillingStatus('linking');
                            
                            // Phase 1: Connect system node
                            setTimeout(() => {
                              setBillingStatus('authorizing');
                              
                              // Phase 2: Complete background payment
                              setTimeout(async () => {
                                try {
                                  const payRes = await fetch("/api/telebirr/pay", {
                                    method: "POST",
                                    headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({
                                      uid: currentUser.id,
                                      plan: selectedBillingPlan,
                                      phone: billingPhone,
                                      pin: billingPin
                                    })
                                  });
                                  
                                  const payData = await payRes.json();
                                  if (payData.success && payData.user) {
                                    setBillingStatus('success');
                                    setBillingTxnId(payData.txnId);
                                    
                                    // Update student state locally inside UI dashboard
                                    onUpdateUser(payData.user);
                                    
                                    // Seed notification
                                    const customSuccessNoti: Notification = {
                                      id: Date.now(),
                                      title: '💳 telebirr Payment Authorized',
                                      message: `Your account upgraded successfully to ${selectedBillingPlan === 'yearly' ? 'Annual Premium' : 'Semester'} Plan via reference transaction ID: ${payData.txnId}`,
                                      type: 'success',
                                      time: 'Just now',
                                      read: false
                                    };
                                    onUpdateNotifications([customSuccessNoti, ...notifications]);
                                  } else {
                                    setBillingError(payData.error || 'Payment gateway failed to authorize telebirr transaction.');
                                    setBillingStatus('error');
                                  }
                                } catch (err: any) {
                                  console.error('Telebirr payload failed:', err);
                                  setBillingError('Connection timeout or local network node unreachable.');
                                  setBillingStatus('error');
                                }
                              }, 1500);
                            }, 1200);
                          }}
                          className="flex flex-col gap-4 font-sans"
                        >
                          {billingError && (
                            <div className="p-3 bg-red-50 dark:bg-rose-950/20 text-red-650 dark:text-rose-400 rounded-xl border border-red-150/40 text-xs text-center font-bold">
                              ⚠️ {billingError}
                            </div>
                          )}

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="flex flex-col gap-1.5">
                              <label className="text-[10px] font-bold text-slate-650 dark:text-zinc-350 uppercase">telebirr Registered Mobile (+251)</label>
                              <input 
                                type="tel"
                                required
                                className="w-full px-3 py-2.5 bg-white dark:bg-zinc-900 border border-slate-250 dark:border-zinc-850 rounded-lg text-xs outline-none focus:border-indigo-500 font-semibold dark:text-white font-mono"
                                placeholder="+251 912 345 678"
                                value={billingPhone}
                                onChange={(e) => setBillingPhone(e.target.value)}
                              />
                            </div>

                            <div className="flex flex-col gap-1.5">
                              <label className="text-[10px] font-bold text-slate-650 dark:text-zinc-350 uppercase">Wallet Authorization PIN</label>
                              <input 
                                type="password"
                                maxLength={4}
                                required
                                className="w-full px-3 py-2.5 bg-white dark:bg-zinc-900 border border-slate-250 dark:border-zinc-850 rounded-lg text-xs outline-none focus:border-indigo-500 font-semibold dark:text-white font-mono tracking-widest text-center"
                                placeholder="••••"
                                value={billingPin}
                                onChange={(e) => setBillingPin(e.target.value.replace(/\D/g, ''))}
                              />
                            </div>
                          </div>

                          <div className="p-4 rounded-xl bg-slate-50 dark:bg-zinc-950 font-mono text-[10px] leading-relaxed text-zinc-500 flex flex-col gap-1 border border-slate-100 dark:border-zinc-900">
                            <div className="flex justify-between border-b border-dashed border-zinc-200 dark:border-zinc-850 pb-1.5">
                              <span>MERCHANT ACCOUNT:</span>
                              <span className="font-bold text-slate-800 dark:text-white">AduLearn Education PLC</span>
                            </div>
                            <div className="flex justify-between pt-1.5">
                              <span>PLATFORM COMMISSION:</span>
                              <span className="font-bold text-slate-800 dark:text-white">0.00 ETB (FREE)</span>
                            </div>
                          </div>

                          <button 
                            type="submit" 
                            className="w-full py-3 bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs rounded-xl transition-all shadow-md shadow-amber-500/10 cursor-pointer text-center select-none"
                          >
                            Authorize Payment via telebirr API
                          </button>
                        </form>
                      </div>
                  )}

                  {/* Processing checkout terminal states */}
                  {(billingStatus === 'linking' || billingStatus === 'authorizing') && (
                    <div className="py-12 flex flex-col items-center justify-center gap-4 text-center border border-indigo-150/40 dark:border-zinc-850 bg-slate-50/50 dark:bg-zinc-950/40 rounded-2xl animate-pulse">
                      <div className="h-8 w-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                      <div className="space-y-1">
                        <div className="text-xs font-bold text-slate-850 dark:text-zinc-200 uppercase font-mono tracking-wider">
                          {billingStatus === 'linking' ? 'INITIATING MERCHANT LINK...' : 'VERIFYING SECURITY PIN...'}
                        </div>
                        <div className="text-[10px] text-zinc-400">
                          {billingStatus === 'linking' ? 'Connecting securely to ethio telecom telebirr API terminal nodes' : 'Authorizing balance debit ledgers inside central banking systems'}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Success receipt billing status state */}
                  {billingStatus === 'success' && (
                    <div className="py-10 px-6 flex flex-col items-center justify-center gap-6 text-center border-2 border-dashed border-emerald-500/40 bg-emerald-500/[0.03] dark:bg-emerald-950/10 rounded-2xl">
                      <div className="h-12 w-12 rounded-full bg-emerald-500 text-white flex items-center justify-center text-lg shadow-lg shadow-emerald-500/20 animate-bounce">
                        ✓
                      </div>
                      
                      <div className="space-y-2">
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white font-mono tracking-wider uppercase">Receipt No: {billingTxnId || 'TXN-TLB-94301'}</h4>
                        <p className="text-xs text-slate-500 max-w-md mx-auto">
                          Excellent! Your security payload was successfully decoded by the telebirr API. Your premium student class pass has been assigned to your active workspace email address.
                        </p>
                      </div>

                      <div className="w-full max-w-sm p-4 bg-white dark:bg-zinc-900 rounded-xl border border-slate-150 dark:border-zinc-850 font-mono text-[11px] text-left space-y-1.5 shadow-sm">
                        <div className="flex justify-between">
                          <span className="text-zinc-400">BENEFICIARY:</span>
                          <span className="font-bold text-slate-850 dark:text-white">AduLearn PLC</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-zinc-400">CHOSEN PORTAL:</span>
                          <span className="font-bold text-indigo-500 uppercase">{selectedBillingPlan}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-zinc-400">CHARGED AMOUNT:</span>
                          <span className="font-bold text-emerald-500">{selectedBillingPlan === 'yearly' ? '500.00 ETB' : '200.00 ETB'}</span>
                        </div>
                        <div className="flex justify-between pt-1.5 border-t border-dashed border-zinc-200 dark:border-zinc-850 text-[10px]">
                          <span className="text-zinc-400">STATUS LOGGED:</span>
                          <span className="font-bold text-emerald-500 uppercase">Paid & Secured</span>
                        </div>
                      </div>

                      <div className="flex gap-3">
                        <button 
                          onClick={() => {
                            setBillingStatus('idle');
                          }}
                          className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-250 dark:border-zinc-800 text-slate-500 text-center hover:bg-slate-50 dark:hover:bg-zinc-850 transition-colors"
                        >
                          Modify Subscription
                        </button>

                        <button 
                          onClick={() => {
                            setActiveTab('home');
                            setBillingStatus('idle');
                          }}
                          className="px-6 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs rounded-xl shadow-md cursor-pointer select-none"
                        >
                          Proceed to Student Workspace
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Error recovery payment gateway state */}
                  {billingStatus === 'error' && (
                    <div className="py-10 text-center border border-red-500/30 bg-red-500/[0.02] rounded-2xl flex flex-col items-center gap-4">
                      <div className="h-10 w-10 bg-red-100 dark:bg-rose-950/40 text-red-650 dark:text-rose-400 rounded-full flex items-center justify-center font-bold">
                        !
                      </div>
                      <div className="space-y-1">
                        <h4 className="text-xs font-bold text-slate-850 dark:text-white uppercase font-mono tracking-wider">Transaction Authorization Refused</h4>
                        <p className="text-[11px] text-zinc-400 max-w-sm mx-auto leading-relaxed">
                          Your cellular wallet node reported error processing this charge. Double check your telebirr balance, wallet security pin, or try again in a few moments.
                        </p>
                      </div>

                      <button 
                        onClick={() => setBillingStatus('idle')}
                        className="mt-2 px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl"
                      >
                        Try Again
                      </button>
                    </div>
                  )}

                </div>

              </div>
            </div>
          )}

          {/* TAB 8: STUDENT TESTIMONIAL SUBMISSION (0 to 5 Stars on Landing Page) */}
          {activeTab === 'testimonial' && (
            <div className="space-y-8 animate-fade-in font-sans">
              <div className="flex flex-col gap-1 select-none">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-900/40 text-xs font-semibold w-fit">
                  <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" /> Landing Page Student Reviews (0 to 5 Stars)
                </div>
                <h1 className="text-2xl font-black font-display tracking-tight text-slate-900 dark:text-white mt-1.5">
                  Share Your Student Testimonial
                </h1>
                <p className="text-xs md:text-sm text-slate-500 dark:text-zinc-400 max-w-2xl leading-relaxed">
                  Rate AduLearn from 0 to 5 stars and share how our course adders, offline video lectures, and GPA tracking elevated your academic journey. Your verified review will be displayed directly on the AduLearn landing page for prospective Ethiopian university students.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                
                {/* Form Card (Left) */}
                <div className="lg:col-span-7 p-6 sm:p-8 rounded-3xl border border-slate-200 dark:border-zinc-900 bg-white dark:bg-zinc-900 shadow-sm space-y-6">
                  
                  {testimonialSuccess && (
                    <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/40 text-xs flex items-start gap-3">
                      <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-bold">{testimonialSuccess}</div>
                        <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-0.5">
                          Head back to the Landing Page to see your story alongside top university student ratings.
                        </div>
                      </div>
                    </div>
                  )}

                  {testimonialError && (
                    <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/40 text-xs flex items-center gap-2">
                      <AlertCircle className="h-4 w-4 text-rose-500 shrink-0" />
                      <span>{testimonialError}</span>
                    </div>
                  )}

                  <form onSubmit={handleSubmitTestimonial} className="space-y-5">
                    {/* Interactive Star Rating Selector (0 - 5 Stars) */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 uppercase font-mono tracking-wider mb-2">
                        Your Platform Rating (0 to 5 Stars) *
                      </label>
                      <div className="flex items-center gap-2 p-3.5 bg-slate-50 dark:bg-zinc-950 rounded-2xl border border-slate-200 dark:border-zinc-800 w-fit">
                        {[0, 1, 2, 3, 4, 5].map((starValue) => {
                          const currentHoverOrActive = testimonialHoverRating !== null ? testimonialHoverRating : testimonialRating;
                          const isFilled = starValue > 0 && starValue <= currentHoverOrActive;
                          
                          if (starValue === 0) {
                            return (
                              <button
                                key={0}
                                type="button"
                                onClick={() => setTestimonialRating(0)}
                                className={`px-2.5 py-1 text-[11px] font-mono font-bold rounded-lg border transition-all cursor-pointer mr-2 ${
                                  testimonialRating === 0
                                    ? 'bg-rose-500 text-white border-rose-600'
                                    : 'bg-white dark:bg-zinc-900 text-slate-500 dark:text-zinc-400 border-slate-200 dark:border-zinc-800 hover:border-slate-300'
                                }`}
                              >
                                0 Stars
                              </button>
                            );
                          }

                          return (
                            <button
                              key={starValue}
                              type="button"
                              onClick={() => setTestimonialRating(starValue)}
                              onMouseEnter={() => setTestimonialHoverRating(starValue)}
                              onMouseLeave={() => setTestimonialHoverRating(null)}
                              className="p-1 hover:scale-125 transition-transform cursor-pointer"
                              title={`${starValue} Star${starValue > 1 ? 's' : ''}`}
                            >
                              <Star
                                className={`h-6 w-6 transition-colors ${
                                  isFilled
                                    ? 'fill-amber-400 text-amber-400'
                                    : 'text-slate-300 dark:text-zinc-700 fill-transparent'
                                }`}
                              />
                            </button>
                          );
                        })}
                        <span className="ml-2 font-mono font-bold text-sm text-slate-900 dark:text-white">
                          {testimonialRating} / 5 Stars
                        </span>
                      </div>
                    </div>

                    {/* Testimonial Review Textarea */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 uppercase font-mono tracking-wider mb-2">
                        Your Review & Academic Story *
                      </label>
                      <textarea
                        required
                        rows={4}
                        placeholder="Tell other students how AduLearn helped your midterms, semester GPA, course adder support, or exam preparation..."
                        value={testimonialContent}
                        onChange={(e) => setTestimonialContent(e.target.value)}
                        className="w-full px-4 py-3 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 text-sm outline-none focus:border-indigo-500 text-slate-900 dark:text-white leading-relaxed resize-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 uppercase font-mono tracking-wider mb-1.5">
                          University / Campus
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Addis Ababa University (AAU)"
                          value={testimonialUniversity}
                          onChange={(e) => setTestimonialUniversity(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 text-xs outline-none focus:border-indigo-500 text-slate-900 dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 uppercase font-mono tracking-wider mb-1.5">
                          Field of Study / Major
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. 4th Year Computer Science"
                          value={testimonialMajor}
                          onChange={(e) => setTestimonialMajor(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 text-xs outline-none focus:border-indigo-500 text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    <div className="pt-2">
                      <button
                        type="submit"
                        disabled={isSubmittingTestimonial}
                        className="w-full sm:w-auto px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs shadow-md shadow-amber-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        {isSubmittingTestimonial ? (
                          <span>Publishing to Landing Page...</span>
                        ) : (
                          <>
                            <Star className="h-4 w-4 fill-slate-950" />
                            <span>Publish Testimonial to Landing Page</span>
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                </div>

                {/* Live Preview Card (Right) */}
                <div className="lg:col-span-5 p-6 rounded-3xl border border-indigo-500/20 bg-gradient-to-br from-indigo-50/50 via-white to-purple-50/30 dark:from-zinc-900/90 dark:via-zinc-900 dark:to-indigo-950/20 shadow-md space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 pb-3">
                    <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest flex items-center gap-1.5">
                      <Quote className="h-4 w-4" /> Landing Page Live Preview
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 font-mono">
                      Verified Student
                    </span>
                  </div>

                  {/* Previewing how it renders */}
                  <div className="p-4.5 rounded-2xl border border-slate-200/80 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/80 space-y-3">
                    <div className="flex items-center gap-1 text-amber-400">
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          className={`h-4 w-4 ${i < testimonialRating ? 'fill-amber-400' : 'text-slate-300 dark:text-zinc-700'}`}
                        />
                      ))}
                      <span className="text-xs font-mono font-bold text-slate-800 dark:text-zinc-200 ml-1.5">
                        {testimonialRating}.0 / 5
                      </span>
                    </div>

                    <p className="text-xs text-slate-700 dark:text-zinc-300 italic leading-relaxed">
                      "{testimonialContent.trim() || 'AduLearn changed my university midterm preparation with organized course videos and direct course adder support!'}"
                    </p>

                    <div className="flex items-center gap-3 pt-3 border-t border-slate-100 dark:border-zinc-800">
                      <div className="h-10 w-10 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center text-sm shadow-xs">
                        {currentUser.name ? currentUser.name.charAt(0) : 'S'}
                      </div>
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-slate-900 dark:text-white">
                          {currentUser.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                          {testimonialMajor} &bull; {testimonialUniversity}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="p-3 bg-amber-500/10 rounded-xl border border-amber-500/25 text-[11px] text-amber-800 dark:text-amber-400 leading-relaxed">
                    🌟 All submitted testimonials are added to the public AduLearn landing page under the student stories section.
                  </div>
                </div>

              </div>
            </div>
          )}

        </div>
      </main>

      {/* Simulated Email Client Modal Preview */}
      {showEmailModal && emailSentResult && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-850 rounded-2xl w-full max-w-3xl h-[85vh] flex flex-col shadow-2xl overflow-hidden font-sans text-slate-800 dark:text-zinc-200">
            
            {/* Header window control panel */}
            <div className="bg-slate-100 dark:bg-neutral-900 px-6 py-4 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                {/* 3 MacOS buttons */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <div className="h-3 w-3 rounded-full bg-red-400" />
                  <div className="h-3 w-3 rounded-full bg-amber-400" />
                  <div className="h-3 w-3 rounded-full bg-green-400" />
                </div>
                <div className="h-px bg-slate-300 dark:bg-zinc-800 w-4 hidden sm:block" />
                <span className="text-xs font-bold text-slate-800 dark:text-zinc-200 font-mono tracking-tight">
                  📬 LMS Academic Outbox Engine — Simulated Live Delivery
                </span>
              </div>
              
              <button
                type="button"
                onClick={() => setShowEmailModal(false)}
                className="h-8 w-8 rounded-lg border border-slate-250 dark:border-zinc-800 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-zinc-800 transition-colors text-slate-500 dark:text-zinc-350 font-bold cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Email headers metadata */}
            <div className="p-5 border-b border-slate-100 dark:border-zinc-850 bg-slate-50/50 dark:bg-zinc-950/20 text-xs space-y-2">
              <div className="flex items-start gap-2">
                <span className="font-bold text-slate-400 dark:text-zinc-500 w-16 shrink-0">From:</span>
                <span className="text-slate-850 dark:text-zinc-200">
                  <span className="font-semibold text-slate-900 dark:text-white">AduLearn Academic Office</span> &lt;ibrahim7mohammdd@gmail.com&gt;
                </span>
              </div>
              <div className="flex items-start gap-2">
                <span className="font-bold text-slate-400 dark:text-zinc-500 w-16 shrink-0">To:</span>
                <span className="text-slate-850 dark:text-indigo-300 font-semibold truncate bg-indigo-50 dark:bg-indigo-950/20 px-2 py-0.5 rounded border border-indigo-100 dark:border-indigo-900/40">
                  {currentUser.email}
                </span>
              </div>
              <div className="flex items-start gap-2">
                <span className="font-bold text-slate-400 dark:text-zinc-500 w-16 shrink-0">Subject:</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  AduLearn Grade Progress Report & GPA Transcript for {currentUser.name}
                </span>
              </div>
              <div className="flex items-start gap-2">
                <span className="font-bold text-slate-400 dark:text-zinc-500 w-16 shrink-0">Status:</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  {emailSentResult.sent ? "Real Nodemailer Delivery Active" : "In-App Simulated Outbound Packet (Sandbox Fallback)"}
                </span>
              </div>
            </div>

            {/* Email Body holding rendered iframe or scrollable container */}
            <div className="flex-1 overflow-y-auto bg-slate-100/50 p-6 flex justify-center text-left">
              <div className="w-full max-w-xl shadow-lg rounded-xl overflow-hidden bg-white border border-slate-200/60 font-sans" dangerouslySetInnerHTML={{ __html: emailSentResult.html }} />
            </div>

            {/* Footer containing hints */}
            <div className="bg-slate-50 dark:bg-zinc-950 p-4 border-t border-slate-100 dark:border-zinc-850 text-center font-mono text-[10px] text-zinc-500 select-none">
              💡 Tip: Configure <code className="bg-slate-200 dark:bg-zinc-900 px-1.5 py-0.5 rounded text-indigo-400 font-bold">SMTP_USER</code> and <code className="bg-slate-200 dark:bg-zinc-900 px-1.5 py-0.5 rounded text-indigo-400 font-bold font-mono">SMTP_PASS</code> (App Password) in developer secrets to dispatch actual outbound mail via Nodemailer Gmail Service.
            </div>

          </div>
        </div>
      )}

      {/* Simulated Email Reminder Modal Preview */}
      {showTestReminderModal && testReminderResult && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-850 rounded-2xl w-full max-w-3xl h-[85vh] flex flex-col shadow-2xl overflow-hidden font-sans text-slate-800 dark:text-zinc-200 animate-fade-in">
            
            {/* Header window control panel */}
            <div className="bg-slate-100 dark:bg-neutral-900 px-6 py-4 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                {/* 3 MacOS buttons */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <div className="h-3 w-3 rounded-full bg-red-400" />
                  <div className="h-3 w-3 rounded-full bg-amber-400" />
                  <div className="h-3 w-3 rounded-full bg-green-400" />
                </div>
                <div className="h-px bg-slate-300 dark:bg-zinc-800 w-4 hidden sm:block" />
                <span className="text-xs font-bold text-slate-800 dark:text-zinc-200 font-mono tracking-tight animate-pulse">
                  📬 LMS GPA Weekly Progress Tracker — Automated Delivery Sandbox
                </span>
              </div>
              
              <button
                type="button"
                onClick={() => setShowTestReminderModal(false)}
                className="h-8 w-8 rounded-lg border border-slate-250 dark:border-zinc-800 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-zinc-800 transition-colors text-slate-500 dark:text-zinc-350 font-bold cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Email headers metadata */}
            <div className="p-5 border-b border-slate-100 dark:border-zinc-850 bg-slate-50/50 dark:bg-zinc-950/20 text-xs space-y-2">
              <div className="flex items-start gap-2">
                <span className="font-bold text-slate-400 dark:text-zinc-500 w-16 shrink-0">From:</span>
                <span className="text-slate-850 dark:text-zinc-200 font-medium">
                  <span className="font-semibold text-slate-900 dark:text-white">AduLearn Automated Academic Advisor</span> &lt;ibrahim7mohammdd@gmail.com&gt;
                </span>
              </div>
              <div className="flex items-start gap-2">
                <span className="font-bold text-slate-400 dark:text-zinc-500 w-16 shrink-0">To:</span>
                <span className="text-slate-850 dark:text-indigo-300 font-semibold truncate bg-indigo-50 dark:bg-indigo-950/20 px-2 py-0.5 rounded border border-indigo-100 dark:border-indigo-900/40 font-mono">
                  {testReminderResult.recipient || currentUser.email}
                </span>
              </div>
              <div className="flex items-start gap-2">
                <span className="font-bold text-slate-400 dark:text-zinc-500 w-16 shrink-0">Subject:</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {testReminderResult.subject}
                </span>
              </div>
              <div className="flex items-start gap-2">
                <span className="font-bold text-slate-400 dark:text-zinc-500 w-16 shrink-0">Status:</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  {testReminderResult.sent ? "Real Nodemailer Outbound Active" : "Simulated Outbox Preview (Sandbox Fallback Mode)"}
                </span>
              </div>
            </div>

            {/* Email Body holding rendered container */}
            <div className="flex-1 overflow-y-auto bg-slate-100/50 p-6 flex justify-center text-left">
              <div className="w-full max-w-xl shadow-lg rounded-xl overflow-hidden bg-white border border-slate-200/60 font-sans" dangerouslySetInnerHTML={{ __html: testReminderResult.html }} />
            </div>

            {/* Footer containing hints */}
            <div className="bg-slate-50 dark:bg-zinc-950 p-4 border-t border-slate-100 dark:border-zinc-850 text-center font-mono text-[10px] text-zinc-500 select-none">
              💡 Tip: Weekly reminder alerts run automatically on the Express server based on your locked target GPA roadmap.
            </div>

          </div>
        </div>
      )}

      {/* Interactive Read & Listen Modal */}
      {showReaderModal && activeReadMaterial && (() => {
        const matContent = getMaterialContent(activeReadMaterial.name, activeReadMaterial);
        const isCompleted = (currentUser.completedMaterialIds || []).includes(activeReadMaterial.id);
        
        return (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-850 rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden font-sans text-slate-800 dark:text-zinc-200 animate-in fade-in zoom-in-95 duration-205">
              
              {/* Modal Header */}
              <div className="bg-slate-50 dark:bg-zinc-950 px-6 py-4 border-b border-slate-100 dark:border-zinc-850 flex items-center justify-between">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-mono text-[9px] uppercase font-bold tracking-widest">
                      Audio Book Core
                    </span>
                    <span className="text-[10px] text-zinc-400 font-mono">
                      {activeReadMaterial.size || '3.4 MB'}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate mt-1">
                    📖 Reading: {activeReadMaterial.name}
                  </h3>
                </div>
                
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      let downloadUrl = activeReadMaterial.downloadUrl;
                      let filename = activeReadMaterial.name;

                      if (downloadUrl && downloadUrl.startsWith('/uploads/')) {
                        const downloadEndpoint = `/api/courses/download?file=${encodeURIComponent(downloadUrl)}&name=${encodeURIComponent(filename)}`;
                        const downloadLink = document.createElement('a');
                        downloadLink.href = downloadEndpoint;
                        downloadLink.download = filename;
                        document.body.appendChild(downloadLink);
                        downloadLink.click();
                        document.body.removeChild(downloadLink);
                      } else if (downloadUrl && (downloadUrl.startsWith('http://') || downloadUrl.startsWith('https://') || downloadUrl.startsWith('data:') || downloadUrl.startsWith('blob:'))) {
                        const downloadLink = document.createElement('a');
                        downloadLink.href = downloadUrl;
                        downloadLink.download = filename;
                        downloadLink.target = '_blank';
                        document.body.appendChild(downloadLink);
                        downloadLink.click();
                        document.body.removeChild(downloadLink);
                      } else {
                        const rawTxt = activeReadMaterial.content || `Course Study Resource: ${activeReadMaterial.name}\nSize: ${activeReadMaterial.size || 'Unknown'}\nType: ${activeReadMaterial.type || 'Document'}`;
                        const fileBlob = new Blob([rawTxt], { type: 'text/plain;charset=utf-8' });
                        const blobUrl = URL.createObjectURL(fileBlob);
                        if (!filename.includes('.')) {
                          filename = `${filename}.txt`;
                        }
                        const downloadLink = document.createElement('a');
                        downloadLink.href = blobUrl;
                        downloadLink.download = filename;
                        document.body.appendChild(downloadLink);
                        downloadLink.click();
                        document.body.removeChild(downloadLink);
                        setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
                      }
                    }}
                    className="h-8 px-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer hover:bg-emerald-100 dark:hover:bg-emerald-900/30 shadow-sm"
                    title="Download and save this file"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download File</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      handleStopTTS();
                      setShowReaderModal(false);
                    }}
                    className="h-8 w-8 rounded-lg border border-slate-250 dark:border-zinc-800 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-zinc-800 transition-colors text-slate-500 dark:text-zinc-350 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Speech Controls Panel */}
              <div className="bg-slate-50/50 dark:bg-zinc-950/20 p-4 border-b border-slate-100 dark:border-zinc-850 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      if (isSpeakingText) {
                        handlePauseTTS();
                      } else {
                        // Join all paragraphs to read continuously
                        const fullText = matContent.paragraphs.join(' ');
                        handleStartTTS(fullText);
                      }
                    }}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer select-none ${
                      isSpeakingText && !isSpeakPaused
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/30 dark:text-amber-400 border border-amber-200 dark:border-amber-900/40'
                        : 'bg-indigo-600 text-white hover:bg-indigo-700'
                    }`}
                  >
                    {isSpeakingText && !isSpeakPaused ? (
                      <>
                        <Pause className="h-3.5 w-3.5" /> Pause Reading
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" /> Play Full Text
                      </>
                    )}
                  </button>

                  {isSpeakingText && (
                    <button
                      onClick={handleStopTTS}
                      className="px-3 py-2 border border-slate-250 dark:border-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-950 text-slate-650 dark:text-zinc-350 rounded-xl text-xs font-semibold cursor-pointer flex items-center gap-1"
                    >
                      Stop
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-[11px] text-zinc-400 font-mono">Speed rate:</span>
                  <div className="inline-flex rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-0.5">
                    {[0.75, 1.0, 1.25, 1.5, 2.0].map((rate) => (
                      <button
                        key={rate}
                        onClick={() => {
                          setTtsRate(rate);
                          // If actively reading, update speed rate on the fly by restarting
                          if (isSpeakingText) {
                            const fullText = matContent.paragraphs.join(' ');
                            handleStopTTS();
                            setTimeout(() => {
                              handleStartTTS(fullText);
                            }, 100);
                          }
                        }}
                        className={`px-2 py-1 rounded-md text-[10px] font-bold font-mono transition-colors ${
                          ttsRate === rate
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {rate}x
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Document Scrollable Content */}
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {/* Audio wave indicator */}
                {isSpeakingText && !isSpeakPaused && (
                  <div className="flex items-center gap-2 p-3 bg-indigo-50/40 dark:bg-indigo-950/10 border border-indigo-100/50 dark:border-indigo-900/20 rounded-xl">
                    <div className="flex items-end gap-1 h-3 shrink-0">
                      <div className="w-0.5 bg-indigo-500 animate-pulse h-3" style={{ animationDelay: '0ms' }} />
                      <div className="w-0.5 bg-indigo-500 animate-pulse h-2" style={{ animationDelay: '150ms' }} />
                      <div className="w-0.5 bg-indigo-500 animate-pulse h-3.5" style={{ animationDelay: '300ms' }} />
                      <div className="w-0.5 bg-indigo-500 animate-pulse h-1" style={{ animationDelay: '450ms' }} />
                    </div>
                    <span className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium animate-pulse">
                      Synthesizer reading aloud at {ttsRate}x rate...
                    </span>
                  </div>
                )}

                <div className="prose prose-slate dark:prose-invert">
                  <h4 className="text-sm font-bold text-slate-850 dark:text-zinc-200">
                    {matContent.title}
                  </h4>
                  <div className="space-y-4 mt-3 text-sm leading-relaxed text-slate-600 dark:text-zinc-350">
                    {matContent.paragraphs.map((par, idx) => (
                      <div 
                        key={idx} 
                        className={`p-3 rounded-xl border transition-all relative group ${
                          isSpeakingText && !isSpeakPaused && (speakingParagraphIndex === idx || (speakingParagraphIndex === null && idx === 0))
                            ? 'bg-indigo-50/20 dark:bg-indigo-950/10 border-indigo-200 dark:border-indigo-900/50 text-slate-900 dark:text-white font-medium'
                            : 'border-transparent hover:bg-slate-50 dark:hover:bg-zinc-950/40 pt-8 sm:pt-3'
                        }`}
                      >
                        <p>{par}</p>
                        
                        <button
                          type="button"
                          onClick={() => {
                            handleStopTTS();
                            setTimeout(() => {
                              handleStartTTS(par, idx);
                            }, 50);
                          }}
                          className="opacity-0 group-hover:opacity-100 focus:opacity-100 absolute top-2 right-2 p-1 rounded-md bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:text-indigo-500 transition-opacity cursor-pointer flex items-center gap-1 text-[10px] shadow"
                          title="Read this section only"
                        >
                          <Play className="h-2.5 w-2.5" /> Read chunk
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="bg-slate-50 dark:bg-zinc-950 px-6 py-4 border-t border-slate-100 dark:border-zinc-850 flex items-center justify-between">
                <span className="text-[10px] text-zinc-400 font-mono">
                  Read books to boost your Leaderboard Rank GPA (+75 XP)
                </span>
                
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      handleToggleMaterialCompleted(activeReadMaterial.id);
                    }}
                    className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      isCompleted 
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/20 dark:text-emerald-400' 
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }`}
                  >
                    {isCompleted ? '✓ Marked Completed' : '📚 Complete Material (+75 XP)'}
                  </button>
                </div>
              </div>

            </div>
          </div>
        );
      })()}

    </div>
  );
}
