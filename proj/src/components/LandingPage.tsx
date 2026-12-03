/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  BookOpen, 
  ShieldCheck, 
  Award, 
  Clock, 
  LineChart, 
  Users, 
  ArrowRight, 
  Sparkles, 
  Layers, 
  Laptop, 
  FolderGit, 
  BellRing,
  BookmarkCheck,
  UserCheck,
  Mail,
  Send,
  BookMarked,
  Sun,
  Moon,
  Star,
  Quote,
  Crown,
  Smartphone,
  Building2,
  Copy,
  Check,
  CheckCircle2
} from 'lucide-react';
import { useTheme } from './ThemeContext';
import { INITIAL_INSTRUCTORS } from '../data/mockData';
import { Testimonial, InstructorProfile } from '../types';

interface LandingPageProps {
  onGetStarted: (mode: 'login' | 'register') => void;
}

export default function LandingPage({ onGetStarted }: LandingPageProps) {
  const { darkMode, toggleDarkMode } = useTheme();
  const [demoGrade1, setDemoGrade1] = useState('A');
  const [demoGrade2, setDemoGrade2] = useState('B+');
  const [demoGrade3, setDemoGrade3] = useState('A-');

  // Dynamic Testimonials (0-5 stars) and Course Adders
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [instructors, setInstructors] = useState<InstructorProfile[]>(INITIAL_INSTRUCTORS);

  useEffect(() => {
    // Load student testimonials live from server
    fetch('/api/testimonials')
      .then(res => res.json())
      .then(data => {
        if (data.success && Array.isArray(data.testimonials)) {
          setTestimonials(data.testimonials);
        }
      })
      .catch(err => console.warn("Notice loading testimonials:", err));

    // Load active instructors / course adders live from server
    fetch('/api/instructors')
      .then(res => res.json())
      .then(data => {
        if (data.success && Array.isArray(data.instructors) && data.instructors.length > 0) {
          setInstructors(data.instructors);
        }
      })
      .catch(err => console.warn("Notice loading instructors:", err));
  }, []);

  const POINTS: { [key: string]: number } = {
    'A': 4.0, 'A-': 3.7, 'B+': 3.3, 'B': 3.0, 'C+': 2.3, 'C': 2.0
  };

  const calculateDemoGPA = () => {
    const g1 = POINTS[demoGrade1] ?? 4.0;
    const g2 = POINTS[demoGrade2] ?? 3.3;
    const g3 = POINTS[demoGrade3] ?? 3.7;
    const sumPoints = (g1 * 4) + (g2 * 3) + (g3 * 3);
    return (sumPoints / 10).toFixed(2);
  };

  const getDemoRecommendation = () => {
    const gpaVal = parseFloat(calculateDemoGPA());
    if (gpaVal >= 3.8) {
      return {
        book: "📘 'Distributed Systems Architecture v3'",
        action: "High profile syllabus. Optional reading for honors class track."
      };
    } else if (gpaVal >= 3.3) {
      return {
        book: "📙 'Compiler Construction Handbooks'",
        action: "Urgent syllabus reading requested by Prof. Johnson to improve weight standing."
      };
    } else {
      return {
        book: "📕 'Introduction to Logic & Computation'",
        action: "Mandatory core reading. Read immediately to prevent credit gaps!"
      };
    }
  };

  const demoRec = getDemoRecommendation();

  return (
    <div className="min-h-screen relative bg-slate-50/50 dark:bg-zinc-950 text-slate-800 dark:text-zinc-100 transition-colors duration-300 auth-gradient overflow-x-hidden">
      
      {/* Visual decorative grids & gradient blobs */}
      <div className="absolute top-[-100px] left-1/4 h-[500px] w-[500px] rounded-full bg-indigo-500/10 dark:bg-indigo-500/20 blur-[120px] saturate-150 pointer-events-none select-none z-0" />
      <div className="absolute top-[250px] right-1/4 h-[400px] w-[400px] rounded-full bg-purple-500/10 dark:bg-purple-600/15 blur-[100px] saturate-150 pointer-events-none select-none z-0" />
      <div className="absolute top-[800px] left-1/3 h-[450px] w-[450px] rounded-full bg-emerald-500/[0.04] dark:bg-emerald-600/[0.06] blur-[120px] saturate-150 pointer-events-none select-none z-0" />

      {/* Navigation Header */}
      <header className="sticky top-0 z-50 glass-panel border-b border-slate-150 dark:border-zinc-900 bg-white/70 dark:bg-zinc-950/70 backdrop-blur-md px-6 py-4 transition-all">
        <div className="max-w-7xl mx-auto flex items-center justify-between relative z-10">
          <div className="flex items-center gap-3">
            <img 
              src="/logo.png" 
              alt="AduLearn" 
              className="h-10 w-10 rounded-xl object-contain shadow-lg shadow-indigo-500/20" 
            />
            <span className="font-display font-bold text-xl tracking-tight text-slate-900 dark:text-white">
              Adu<span className="text-indigo-600 dark:text-indigo-400">Learn</span>
            </span>
          </div>
          
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            <a href="#features" className="text-slate-600 dark:text-zinc-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">Features</a>
            <a href="#curriculum" className="text-slate-600 dark:text-zinc-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">Courses</a>
            <a href="#testimonial" className="text-slate-600 dark:text-zinc-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">Student Stories</a>
            <a href="#course-adders" className="text-slate-600 dark:text-zinc-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">Course Adders</a>
            <a href="#pricing" className="text-slate-600 dark:text-zinc-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">Pricing</a>
          </nav>

          <div className="flex items-center gap-2">
            <button 
              onClick={() => onGetStarted('login')}
              className="px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold rounded-xl text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-900 transition-all cursor-pointer"
            >
              Sign In
            </button>
            <button 
              onClick={() => onGetStarted('register')}
              className="px-3 sm:px-5 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 shadow-md shadow-indigo-600/15 dark:shadow-indigo-500/10 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <span className="hidden sm:inline">Create Account</span>
              <span className="sm:hidden">Register</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="px-6 pt-16 pb-24 md:pt-24 md:pb-32 max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-7 flex flex-col gap-6 select-none">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-150/40 dark:border-indigo-900/30 text-xs font-semibold w-fit tracking-wide animate-pulse">
            <Sparkles className="h-3.5 w-3.5" /> RE-DEFINING THE HIGHER EDUCATION LMS
          </div>
          
          <h1 className="font-display font-medium text-4xl md:text-5xl lg:text-6xl text-slate-950 dark:text-white leading-[1.1] tracking-tight">
            Comprehensive Learning, <br />
            <span className="font-semibold bg-gradient-to-r from-indigo-600 to-purple-600 dark:from-indigo-400 dark:to-purple-400 bg-clip-text text-transparent">
              Zero Efficiency Losses.
            </span>
          </h1>

          <p className="text-slate-600 dark:text-zinc-400 text-base md:text-lg max-w-2xl leading-relaxed">
            AduLearn is a fully integrated Student Learning Management platform. Designed for modern multi-device access with state tracking, active security OTP locks, dynamic GPA planning, interactive Pomodoro controllers, and active instructor broadcasting.
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 mt-4">
            <button 
              onClick={() => onGetStarted('register')}
              className="px-8 py-3.5 rounded-xl bg-indigo-600 dark:bg-indigo-500 hover:bg-indigo-700 dark:hover:bg-indigo-600 text-white font-medium shadow-lg shadow-indigo-600/15 dark:shadow-indigo-500/10 transition-all text-center flex items-center justify-center gap-2 group"
            >
              Get Started Now 
              <ArrowRight className="h-5 w-5 group-hover:translate-x-1 transition-transform" />
            </button>
            <button 
              onClick={() => onGetStarted('login')}
              className="px-8 py-3.5 rounded-xl border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-950/80 font-medium transition-all text-center"
            >
              Sign In to Your Workspace
            </button>
          </div>

          {/* Quick Metrics */}
          <div className="grid grid-cols-3 gap-6 pt-8 mt-4 border-t border-slate-200/60 dark:border-zinc-800/60 font-display">
            <div>
              <div className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-white">12.5K</div>
              <div className="text-xs text-slate-500 dark:text-zinc-400 mt-1 flex items-center gap-1">
                <Users className="h-3 w-3 text-indigo-500" /> Students Connected
              </div>
            </div>
            <div>
              <div className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-white">250+</div>
              <div className="text-xs text-slate-500 dark:text-zinc-400 mt-1 flex items-center gap-1">
                <BookOpen className="h-3 w-3 text-emerald-500" /> Syllabus Catalogs
              </div>
            </div>
            <div>
              <div className="text-2xl md:text-3xl font-bold text-indigo-600 dark:text-indigo-400">98.4%</div>
              <div className="text-xs text-slate-500 dark:text-zinc-400 mt-1 flex items-center gap-1">
                <Award className="h-3 w-3 text-amber-500" /> Course Progress Completion
              </div>
            </div>
          </div>
        </div>

        {/* Interactive GPA & Readings Showcase Card */}
        <div className="lg:col-span-5 relative w-full flex justify-center">
          <div className="relative w-full max-w-md glass-panel p-6.5 rounded-3xl border border-slate-200/90 dark:border-zinc-800 shadow-2xl relative z-10 bg-white dark:bg-zinc-900 flex flex-col gap-5">
            
            {/* Header */}
            <div className="flex items-center justify-between pb-3.5 border-b border-indigo-50 dark:border-zinc-800/80">
              <div className="flex items-center gap-2">
                <div className="h-3 w-3 rounded-full bg-red-400" />
                <div className="h-3 w-3 rounded-full bg-amber-400" />
                <div className="h-3 w-3 rounded-full bg-green-400" />
              </div>
              <span className="font-mono text-[9px] text-indigo-600 dark:text-indigo-400 font-bold tracking-widest uppercase">INTERACTIVE TRIAL DIAGNOSTIC</span>
            </div>

            {/* GPA Score circle overlay display */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-indigo-900 to-indigo-950 text-white flex items-center justify-between gap-4 border border-indigo-950/80 shadow">
              <div className="flex flex-col gap-1">
                <span className="text-[10px] uppercase font-bold tracking-widest text-indigo-200 font-mono">Simulated GPA Score</span>
                <span className="text-3xl font-extrabold font-display">{calculateDemoGPA()} / 4.00</span>
              </div>
              <div className="h-14 w-14 shrink-0 bg-indigo-850/85 rounded-full border border-indigo-700/60 flex flex-col items-center justify-center">
                <span className="text-[9px] font-bold text-indigo-200 font-mono">GRADE</span>
                <span className="text-sm font-extrabold text-white">
                  {parseFloat(calculateDemoGPA()) >= 3.8 ? 'A' : parseFloat(calculateDemoGPA()) >= 3.3 ? 'B+' : 'C'}
                </span>
              </div>
            </div>

            {/* Selector list */}
            <div className="space-y-3 font-sans">
              <div className="text-[10px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-widest">
                Configure Subjects grade weights
              </div>
              
              {/* Row 1 */}
              <div className="p-2 bg-slate-50 dark:bg-zinc-950 border border-slate-100 dark:border-zinc-850 rounded-xl flex items-center justify-between gap-4 text-xs">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">Web Engineering</div>
                  <div className="text-[9px] text-zinc-400">4 Credits</div>
                </div>
                <select 
                  className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 px-2.5 py-1 rounded-md font-bold text-indigo-600 dark:text-indigo-400 outline-none text-[11px] cursor-pointer"
                  value={demoGrade1}
                  onChange={(e) => setDemoGrade1(e.target.value)}
                >
                  <option value="A">Grade: A</option>
                  <option value="A-">Grade: A-</option>
                  <option value="B+">Grade: B+</option>
                  <option value="B">Grade: B</option>
                  <option value="C+">Grade: C+</option>
                  <option value="C">Grade: C</option>
                </select>
              </div>

              {/* Row 2 */}
              <div className="p-2 bg-slate-50 dark:bg-zinc-950 border border-slate-100 dark:border-zinc-850 rounded-xl flex items-center justify-between gap-4 text-xs">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">Data Analysis Models</div>
                  <div className="text-[9px] text-zinc-400">3 Credits</div>
                </div>
                <select 
                  className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 px-2.5 py-1 rounded-md font-bold text-indigo-600 dark:text-indigo-400 outline-none text-[11px] cursor-pointer"
                  value={demoGrade2}
                  onChange={(e) => setDemoGrade2(e.target.value)}
                >
                  <option value="A">Grade: A</option>
                  <option value="A-">Grade: A-</option>
                  <option value="B+">Grade: B+</option>
                  <option value="B">Grade: B</option>
                  <option value="C+">Grade: C+</option>
                  <option value="C">Grade: C</option>
                </select>
              </div>

              {/* Row 3 */}
              <div className="p-2 bg-slate-50 dark:bg-zinc-950 border border-slate-100 dark:border-zinc-850 rounded-xl flex items-center justify-between gap-4 text-xs">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">Design Prototypes</div>
                  <div className="text-[9px] text-zinc-400">3 Credits</div>
                </div>
                <select 
                  className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 px-2.5 py-1 rounded-md font-bold text-indigo-600 dark:text-indigo-400 outline-none text-[11px] cursor-pointer"
                  value={demoGrade3}
                  onChange={(e) => setDemoGrade3(e.target.value)}
                >
                  <option value="A">Grade: A</option>
                  <option value="A-">Grade: A-</option>
                  <option value="B+">Grade: B+</option>
                  <option value="B">Grade: B</option>
                  <option value="C+">Grade: C+</option>
                  <option value="C">Grade: C</option>
                </select>
              </div>
            </div>

            {/* Dynamic Advice Segment */}
            <div className="border-t border-indigo-50 dark:border-zinc-850 pt-3.5 space-y-2 text-left">
              <div className="text-[9.5px] font-bold text-amber-600 dark:text-amber-500 uppercase tracking-widest font-mono flex items-center gap-1.5 animate-pulse">
                <BookMarked className="h-3.5 w-3.5" /> Prof johnson's reading directive
              </div>
              <div className="p-3 bg-amber-50/40 dark:bg-zinc-850/40 border border-amber-100 dark:border-amber-900/40 rounded-xl text-xs space-y-1">
                <div className="font-bold text-amber-900 dark:text-amber-400">{demoRec.book}</div>
                <div className="text-slate-600 dark:text-zinc-400 text-[11px] leading-relaxed">{demoRec.action}</div>
              </div>
            </div>

            {/* Get started trigger CTA */}
            <button
              type="button"
              onClick={() => onGetStarted('register')}
              className="w-full py-2.5 bg-indigo-600 hover:bg-slate-900 dark:hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow transition-all duration-300 transform hover:scale-[1.01] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <UserCheck className="h-4 w-4" /> Sign Up & Dispatch Actual GPA Report
            </button>

          </div>
        </div>
      </section>

      {/* Feature Bento Grid */}
      <section id="features" className="bg-slate-100/30 dark:bg-zinc-950/40 py-24 px-6 border-t border-b border-slate-100 dark:border-zinc-900/40">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto flex flex-col gap-4 mb-16 select-none">
            <h2 className="font-display font-semibold text-3xl md:text-4xl text-slate-950 dark:text-white">
              Engineered for Ultimate Success
            </h2>
            <p className="text-slate-600 dark:text-zinc-400 text-sm md:text-base leading-relaxed">
              Every feature of AduLearn traces back to specific instructional design mandates. We build zero-friction mechanics for students and comprehensive administrative structures for planners.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            
            {/* Card 1 */}
            <div className="p-6.5 rounded-2xl border border-slate-100 dark:border-zinc-900 bg-white dark:bg-zinc-900 flex flex-col gap-4.5 hover:shadow-xl hover:scale-[1.01] transition-all">
              <div className="h-10 w-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <ShieldCheck className="h-5.5 w-5.5" />
              </div>
              <h3 className="font-display font-semibold text-slate-900 dark:text-white text-base">Two-Factor OTP Authentication</h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">
                Secure 4-digit MFA verified delivery generated server-side or simulated beautifully from <code className="text-[10px] text-indigo-500 font-mono">ibrahim7mohammdd@gmail.com</code>.
              </p>
            </div>

            {/* Card 2 */}
            <div className="p-6.5 rounded-2xl border border-slate-100 dark:border-zinc-900 bg-white dark:bg-zinc-900 flex flex-col gap-4.5 hover:shadow-xl hover:scale-[1.01] transition-all">
              <div className="h-10 w-10 rounded-xl bg-orange-50 dark:bg-amber-950/40 text-orange-600 dark:text-amber-500 flex items-center justify-center">
                <Laptop className="h-5.5 w-5.5" />
              </div>
              <h3 className="font-display font-semibold text-slate-900 dark:text-white text-base">Offline Videos & Lessons</h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">
                Seamless stream control of on-demand high-quality video formats and fully trackable completed milestones for offline studying.
              </p>
            </div>

            {/* Card 3 */}
            <div className="p-6.5 rounded-2xl border border-slate-100 dark:border-zinc-900 bg-white dark:bg-zinc-900 flex flex-col gap-4.5 hover:shadow-xl hover:scale-[1.01] transition-all">
              <div className="h-10 w-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-500 flex items-center justify-center">
                <Clock className="h-5.5 w-5.5" />
              </div>
              <h3 className="font-display font-semibold text-slate-900 dark:text-white text-base font-medium">Focused Pomodoro Engine</h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">
                Integrated study timers directly synchronized to the system metrics, driving spatial attention and intervals of learning productivity.
              </p>
            </div>

            {/* Card 4 */}
            <div className="p-6.5 rounded-2xl border border-slate-100 dark:border-zinc-900 bg-white dark:bg-zinc-900 flex flex-col gap-4.5 hover:shadow-xl hover:scale-[1.01] transition-all">
              <div className="h-10 w-10 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                <LineChart className="h-5.5 w-5.5" />
              </div>
              <h3 className="font-display font-semibold text-slate-900 dark:text-white text-base">Academic GPA Planner</h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">
                Manage terms, select modules, calculate multi-credit GPA points, and analyze transcript standings instantly in real-time.
              </p>
            </div>

          </div>
        </div>
      </section>

      {/* Real Student Testimonial Section */}
      <section id="testimonial" className="px-6 py-20 max-w-7xl mx-auto">
        <div className="rounded-3xl border border-indigo-500/20 bg-gradient-to-br from-indigo-50/50 via-white to-purple-50/30 dark:from-zinc-900/90 dark:via-zinc-900 dark:to-indigo-950/20 p-8 md:p-12 shadow-xl relative overflow-hidden">
          
          {/* Subtle background glow */}
          <div className="absolute top-0 right-0 h-64 w-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

          {/* Dynamic Student Testimonials & Ratings (0 to 5 Stars) */}
          {(
            <div className="relative z-10">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
                <div>
                  <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white flex items-center gap-2">
                    <Star className="h-4.5 w-4.5 text-amber-500 fill-amber-500" />
                    <span>Student Reviews & Ratings</span>
                    {testimonials.length > 0 && (
                      <span className="text-xs bg-amber-500/15 text-amber-700 dark:text-amber-400 font-mono px-2 py-0.5 rounded-full font-bold">
                        {testimonials.length} Verified
                      </span>
                    )}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Reviews written by AduLearn students with an approved membership (rated 0 to 5 stars).
                  </p>
                </div>

                <button
                  onClick={() => onGetStarted('login')}
                  className="self-start sm:self-auto text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>Leave your testimonial after login</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              {testimonials.length === 0 && (
                <div className="rounded-2xl border border-dashed border-slate-300 dark:border-zinc-700 p-8 text-center text-sm text-slate-500 dark:text-zinc-400">
                  No student reviews yet. Reviews appear here once members share their experience.
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {testimonials.map((t) => {
                  const stars = Math.max(0, Math.min(5, Math.round(t.rating)));
                  return (
                    <div 
                      key={t.id}
                      className="p-4.5 rounded-2xl border border-slate-200/70 dark:border-zinc-800 bg-white/70 dark:bg-zinc-900/60 flex flex-col justify-between shadow-xs hover:border-indigo-500/30 transition-all"
                    >
                      <div className="space-y-3">
                        {/* Rating Stars Bar (0 to 5 stars) */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map((starNum) => (
                              <Star 
                                key={starNum} 
                                className={`h-4 w-4 ${
                                  starNum <= stars 
                                    ? 'text-amber-400 fill-amber-400' 
                                    : 'text-slate-300 dark:text-zinc-700'
                                }`} 
                              />
                            ))}
                          </div>
                          <span className={`text-[11px] font-bold font-mono px-2 py-0.5 rounded-md ${
                            t.rating >= 4 ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' :
                            t.rating >= 2 ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400' :
                            'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400'
                          }`}>
                            {t.rating}.0 / 5.0
                          </span>
                        </div>

                        {/* Content */}
                        <p className="text-xs text-slate-700 dark:text-zinc-300 leading-relaxed italic line-clamp-4">
                          "{t.content}"
                        </p>
                      </div>

                      {/* Author Details */}
                      <div className="flex items-center gap-3 pt-3 mt-3 border-t border-slate-100 dark:border-zinc-800/80">
                        <img 
                          src={t.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(t.studentName)}`}
                          alt={t.studentName}
                          className="h-8 w-8 rounded-full object-cover border border-indigo-400/30 shrink-0"
                        />
                        <div className="min-w-0">
                          <h4 className="font-bold text-xs text-slate-900 dark:text-white truncate">
                            {t.studentName}
                          </h4>
                          <p className="text-[10px] text-slate-400 truncate">
                            {t.major || 'University Student'} {t.university ? `• ${t.university}` : ''}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

        </div>
      </section>

      {/* Course Adders Circle Profile Showcase */}
      <section id="course-adders" className="px-6 py-16 max-w-7xl mx-auto">
        <div className="text-center space-y-3 max-w-2xl mx-auto mb-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950 border border-indigo-150 dark:border-indigo-900/60 text-indigo-600 dark:text-indigo-400 text-xs font-semibold uppercase tracking-wider">
            👥 Verified Course Creators & Adders
          </div>
          <h2 className="font-display font-black text-2xl md:text-3xl text-slate-900 dark:text-white tracking-tight">
            Meet Our Instructors & Course Adders
          </h2>
          <p className="text-xs md:text-sm text-slate-500 dark:text-zinc-400 leading-relaxed">
            Leading academic curriculum creators from Ethiopian universities. During semester registration, you will choose your course adder to complete your enrollment.
          </p>
        </div>

        {/* Clean Circle Profile Avatars & Names Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 md:gap-8 max-w-4xl mx-auto">
          {instructors
            .filter((inst) => !inst.isSuperAdmin && inst.email?.toLowerCase() !== 'ibrahim7mohammdd@gmail.com' && inst.isPayableCourseAdder !== false)
            .map((inst) => (
            <div 
              key={inst.id}
              onClick={() => onGetStarted('register')}
              className="flex flex-col items-center text-center p-5 rounded-2xl border border-slate-200/80 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/80 hover:border-indigo-500/50 dark:hover:border-indigo-500/40 hover:shadow-lg hover:-translate-y-1 transition-all cursor-pointer group"
            >
              {/* Circle Avatar */}
              <div className="relative mb-3">
                <img 
                  src={inst.avatar} 
                  alt={inst.name} 
                  className="h-20 w-20 md:h-24 md:w-24 rounded-full object-cover border-3 border-indigo-500/80 group-hover:border-indigo-600 shadow-md group-hover:scale-105 transition-all"
                />
                <span className="absolute bottom-1 right-1 h-3.5 w-3.5 rounded-full bg-emerald-500 border-2 border-white dark:border-zinc-900 shadow-xs" title="Active Verified Lecturer" />
              </div>

              {/* Name Only */}
              <h3 className="font-display font-bold text-sm md:text-base text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                {inst.name}
              </h3>

              {/* Role Title subtitle */}
              <span className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5 line-clamp-1">
                {inst.roleTitle || 'Lecturer • Course Adder'}
              </span>

              <span className="mt-3 text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-2.5 py-0.5 rounded-full opacity-80 group-hover:opacity-100 transition-opacity">
                Select in Registration →
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing / Access Plans Section with Beautiful Animations */}
      <section id="pricing" className="px-6 py-28 max-w-7xl mx-auto flex flex-col gap-12 select-none">
        <div className="text-center space-y-4 max-w-xl mx-auto">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950 border border-indigo-150 dark:border-indigo-900/60 text-indigo-600 dark:text-indigo-400 text-xs font-semibold uppercase tracking-wider">
            💳 Flex Academic Pricing
          </div>
          <h2 className="font-display font-black text-3xl md:text-4xl text-slate-900 dark:text-white tracking-tight">
            Select Your Learning Plan
          </h2>
          <p className="text-sm md:text-base text-slate-500 dark:text-zinc-400 leading-relaxed">
            Gain full access to the AduLearn LMS portal, including real-time video lectures, study materials, and direct communication with instructors.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-3xl mx-auto w-full">
          {/* Semester Plan */}
          <div className="p-8 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm flex flex-col justify-between hover:border-indigo-400 dark:hover:border-indigo-500 hover:shadow-xl transition-all duration-300 relative group overflow-hidden">
            <div className="space-y-6">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white font-display">Semester Plan</h3>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">Excellent for quick syllabus review</p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-650 dark:text-zinc-300 text-[10px] font-bold font-mono tracking-wider">
                  1 SEMESTER
                </span>
              </div>

              <div className="flex items-baseline gap-1 py-2">
                <span className="text-4xl font-extrabold font-display text-indigo-600 dark:text-indigo-400">200 ETB</span>
                <span className="text-xs text-slate-400 dark:text-zinc-500 font-semibold uppercase font-mono">/ Semester</span>
              </div>

              <div className="border-t border-slate-100 dark:border-zinc-850 pt-6">
                <ul className="space-y-3.5 text-xs text-slate-600 dark:text-zinc-305">
                  <li className="flex items-center gap-2.5">
                    <span className="h-2 w-2 rounded-full bg-indigo-500" />
                    <span>Access all designated courses & syllabus</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="h-2 w-2 rounded-full bg-indigo-500" />
                    <span>Watch lessons offline & save resource files</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="h-2 w-2 rounded-full bg-indigo-500" />
                    <span>Standard student dashboard metrics</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="h-2 w-2 rounded-full bg-indigo-500 opacity-40" />
                    <span className="text-slate-405 dark:text-zinc-600 line-through">24/7 AI tutor chatbot assistance</span>
                  </li>
                </ul>
              </div>
            </div>

            <button
              onClick={() => onGetStarted('register')}
              className="w-full mt-8 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-850 dark:hover:bg-zinc-800 text-indigo-600 dark:text-indigo-455 font-bold text-xs transition-colors cursor-pointer text-center border border-slate-200 dark:border-zinc-800"
            >
              Get Started with Semester Pass
            </button>
          </div>

          {/* Yearly Plan */}
          <div className="p-8 rounded-2xl bg-slate-900 dark:bg-[#0c0c0e] border border-indigo-500/30 shadow-indigo-600/5 shadow-2xl flex flex-col justify-between hover:border-indigo-500 hover:shadow-indigo-500/10 transition-all duration-300 relative group overflow-hidden">
            <div className="absolute top-0 right-0 py-1 px-4 bg-gradient-to-r from-amber-500 to-amber-650 text-white text-[9px] font-black uppercase font-mono tracking-widest rounded-bl-xl shadow-lg z-10">
              POPULAR CHOICE
            </div>

            <div className="space-y-6">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="text-lg font-bold text-white font-display">Yearly Plan</h3>
                  <p className="text-xs text-indigo-305 mt-1">Direct unconstrained access</p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-indigo-550/20 border border-indigo-500/40 text-indigo-300 text-[10px] font-bold font-mono tracking-wider">
                  YEARLY PASS
                </span>
              </div>

              <div className="flex items-baseline gap-1 py-2">
                <span className="text-4xl font-extrabold font-display text-amber-450">500 ETB</span>
                <span className="text-xs text-indigo-300 font-semibold uppercase font-mono">/ Year</span>
              </div>

              <div className="border-t border-indigo-950 dark:border-[#1c1c22] pt-6">
                <ul className="space-y-3.5 text-xs text-indigo-250 dark:text-zinc-350">
                  <li className="flex items-center gap-2.5">
                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                    <span>Everything in Semester Plan</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                    <span>**24/7 Priority AI Tutor Chatbot Assistance**</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                    <span>Advanced GPA tracking & forecast builder</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                    <span>Verified transcript certification on completion</span>
                  </li>
                </ul>
              </div>
            </div>

            <button
              onClick={() => onGetStarted('register')}
              className="w-full mt-8 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition-transform hover:scale-[1.02] shadow-lg shadow-indigo-600/20 cursor-pointer text-center border border-indigo-500/20"
            >
              Get Started with Yearly Pass
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-zinc-900 px-6 py-12 bg-white dark:bg-black/40">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2.5">
            <img 
              src="/logo.png" 
              alt="AduLearn" 
              className="h-8 w-8 rounded-lg object-contain" 
            />
            <span className="font-display font-medium text-slate-900 dark:text-white">AduLearn</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            &copy; 2026 AduLearn Student LMS. Created for high-fidelity interactive academic tracking.
          </p>
          <div className="flex items-center gap-6 text-xs text-slate-500 dark:text-zinc-400">
            <a href="#features" className="hover:underline">Privacy Policy</a>
            <a href="#infrastructure" className="hover:underline">Terms of Service</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
