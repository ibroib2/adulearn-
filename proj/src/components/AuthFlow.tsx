/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Mail, 
  Lock, 
  User, 
  Eye, 
  EyeOff, 
  ArrowRight, 
  ShieldCheck, 
  RefreshCw, 
  Sparkles,
  ArrowLeft,
  X,
  AlertCircle,
  Crown,
  Building2,
  Smartphone,
  Copy,
  Check,
  Upload,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  Phone,
  KeyRound,
  HelpCircle,
  Send
} from 'lucide-react';
import { User as UserType, InstructorProfile } from '../types';
import { INITIAL_INSTRUCTORS } from '../data/mockData';

interface AuthFlowProps {
  initialMode: 'login' | 'register';
  onAuthSuccess: (user: UserType) => void;
  onBackToLanding: () => void;
}

export default function AuthFlow({ initialMode, onAuthSuccess, onBackToLanding }: AuthFlowProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [step, setStep] = useState<'credentials' | 'plan_selection' | 'telebirr_payment' | 'otp_verification'>('credentials');
  const [selectedPlan, setSelectedPlan] = useState<'semester' | 'yearly'>('semester');
  const [telebirrPhone, setTelebirrPhone] = useState('+251 9');
  const [telebirrPin, setTelebirrPin] = useState('');
  const [paymentProcessingState, setPaymentProcessingState] = useState<'idle' | 'linking' | 'authorizing' | 'success'>('idle');
  
  // Credentials & Student Identity input
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [uniId, setUniId] = useState('');
  const [age, setAge] = useState('21');
  const [phone, setPhone] = useState('+251 9');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  // Forgot password flow states
  const [forgotStep, setForgotStep] = useState<'idle' | 'email' | 'code'>('idle');
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotDigits, setForgotDigits] = useState<string[]>(['', '', '', '']); // 4-digit code
  const [forgotNewPass, setForgotNewPass] = useState('');
  const [forgotConfirmPass, setForgotConfirmPass] = useState('');
  const [forgotShowPass, setForgotShowPass] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState('');
  const [forgotSuccess, setForgotSuccess] = useState('');

  // Popout modal for Semester course adder selection & screenshot submission
  const [instructorsList, setInstructorsList] = useState<InstructorProfile[]>(INITIAL_INSTRUCTORS);
  const [activeInstructorPopout, setActiveInstructorPopout] = useState<InstructorProfile | null>(null);
  const [selectedInstructor, setSelectedInstructor] = useState<InstructorProfile | null>(null);

  // Dynamic fetch of all registered instructors (e.g. ace uni course lecturer)
  useEffect(() => {
    const loadLiveInstructors = async () => {
      try {
        const res = await fetch('/api/instructors');
        const data = await res.json();
        if (res.ok && data.success && Array.isArray(data.instructors) && data.instructors.length > 0) {
          setInstructorsList(data.instructors);
        }
      } catch (err) {
        console.warn("Using fallback instructors in AuthFlow:", err);
      }
    };
    loadLiveInstructors();
  }, []);

  // Filter: Super Admin Ibrahim Mohammed is the system administrator (not a payable subject course adder)
  // Only verified subject course adders (like Ace Uni Course Lecturer) appear in the Semester Pass directory
  const semesterCourseAdders = instructorsList.filter(
    (inst) => !inst.isSuperAdmin && inst.email?.toLowerCase() !== 'ibrahim7mohammdd@gmail.com' && inst.isPayableCourseAdder !== false
  );

  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<'cbe' | 'telebirr'>('telebirr');
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [screenshotPreview, setScreenshotPreview] = useState<string>('');
  const [transactionRef, setTransactionRef] = useState('');
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [isSubmittingScreenshot, setIsSubmittingScreenshot] = useState(false);
  const [screenshotSentSuccess, setScreenshotSentSuccess] = useState(false);

  // OTP inputs (6 digits production standard)
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);

  const handleCopy = (text: string, fieldKey: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldKey);
    setTimeout(() => setCopiedField(null), 2000);
  };


  const focusOTPInput = (index: number) => {
    const el = document.getElementById(`otp-${index}`);
    if (el) el.focus();
  };

  const handleOtpDigitChange = (value: string, index: number) => {
    const freshDigits = [...otpDigits];
    freshDigits[index] = value.slice(-1);
    setOtpDigits(freshDigits);
    
    if (value && index < 5) {
      focusOTPInput(index + 1);
    }
  };

  const handleOtpKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, index: number) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      const freshDigits = [...otpDigits];
      freshDigits[index - 1] = '';
      setOtpDigits(freshDigits);
      focusOTPInput(index - 1);
    }
  };

  const triggerOTPSend = async (recipientEmail: string) => {
    setOtpDigits(['', '', '', '', '', '']);
    setErrorMsg('');
    setSuccessMsg(`Sending 6-digit verification code to ${recipientEmail}...`);

    try {
      const res = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: recipientEmail })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setSuccessMsg(`Verification code dispatched to ${recipientEmail}! Check your inbox.`);
      } else {
        setSuccessMsg('');
        setErrorMsg(data.message || 'Could not send the verification code. Please try again.');
      }
    } catch {
      setSuccessMsg('');
      setErrorMsg('Could not reach the server. Please check your connection and try again.');
    }
  };

  const focusForgotCodeInput = (index: number) => {
    const el = document.getElementById(`forgot-code-${index}`);
    if (el) el.focus();
  };

  const handleForgotDigitChange = (value: string, index: number) => {
    const fresh = [...forgotDigits];
    fresh[index] = value.slice(-1);
    setForgotDigits(fresh);
    if (value && index < 3) {
      focusForgotCodeInput(index + 1);
    }
  };

  const handleForgotDigitKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, index: number) => {
    if (e.key === 'Backspace' && !forgotDigits[index] && index > 0) {
      const fresh = [...forgotDigits];
      fresh[index - 1] = '';
      setForgotDigits(fresh);
      focusForgotCodeInput(index - 1);
    }
  };

  const handleRequestForgotCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError('');
    setForgotSuccess('');

    if (!forgotEmail || !forgotEmail.trim() || !forgotEmail.includes('@')) {
      setForgotError('Please enter a valid email address.');
      return;
    }

    setForgotLoading(true);
    try {
      const cleanTarget = forgotEmail.trim().toLowerCase();
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanTarget })
      });
      const data = await res.json();
      setForgotLoading(false);

      if (res.ok && data.success) {
        setForgotSuccess('A 4-digit verification code has been dispatched to your email!');
        setForgotStep('code');
        setForgotDigits(['', '', '', '']);
      } else {
        setForgotError(data.message || 'This email is not registered in our system.');
      }
    } catch (err: any) {
      setForgotLoading(false);
      setForgotError('Connection error. Please verify your network and try again.');
    }
  };

  const handleConfirmResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError('');
    setForgotSuccess('');

    const code = forgotDigits.join('').trim();
    if (code.length !== 4) {
      setForgotError('Please enter the full 4-digit verification code sent to your email.');
      return;
    }

    if (!forgotNewPass || forgotNewPass.length < 6) {
      setForgotError('New password must be at least 6 characters long.');
      return;
    }

    if (forgotNewPass !== forgotConfirmPass) {
      setForgotError('Passwords do not match. Please re-enter.');
      return;
    }

    setForgotLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: forgotEmail.trim().toLowerCase(),
          code,
          newPassword: forgotNewPass.trim()
        })
      });
      const data = await res.json();
      setForgotLoading(false);

      if (res.ok && data.success) {
        setSuccessMsg('Your password has been successfully reset! You can now sign in.');
        setEmail(forgotEmail.trim().toLowerCase());
        setPassword(forgotNewPass.trim());
        setForgotStep('idle');
      } else {
        setForgotError(data.message || 'Failed to reset password. Please check your 4-digit code.');
      }
    } catch (err: any) {
      setForgotLoading(false);
      setForgotError('Error resetting password. Please try again.');
    }
  };

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!email || !password) {
      setErrorMsg('Please specify both your email address and password.');
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanPass = password.trim();

    if (mode === 'login') {
      setLoading(true);
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail, password: cleanPass })
        });
        const data = await res.json();
        setLoading(false);

        if (res.ok && data.success && data.user) {
          if (data.sessionToken) {
            sessionStorage.setItem('session_token', data.sessionToken);
          }
          onAuthSuccess(data.user);
          return;
        } else {
          setErrorMsg(data.message || 'Invalid email or password. Please check your credentials or create an account.');
          return;
        }
      } catch (networkErr) {
        setLoading(false);
        setErrorMsg('Authentication service unavailable. Please check your network connection.');
        return;
      }
    }

    // mode === 'register'
    if (!fullName || !fullName.trim()) {
      setErrorMsg('Student full name is required to create your account.');
      return;
    }

    if (!uniId || !uniId.trim()) {
      setErrorMsg('University ID (e.g. ETS-0942/14) is required.');
      return;
    }

    if (!phone || !phone.trim()) {
      setErrorMsg('Phone number is required.');
      return;
    }

    if (cleanPass.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }

    setStep('plan_selection');
  };

  // Handle Screenshot file selection for semester payment popout
  const handleScreenshotFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setScreenshotFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setScreenshotPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Submit payment screenshot to the chosen Course Adder
  const handleSubmitScreenshotToAdder = async () => {
    if (!activeInstructorPopout) return;
    setSelectedInstructor(activeInstructorPopout);
    if (!screenshotFile && !screenshotPreview) {
      setErrorMsg('Please upload your payment confirmation screenshot.');
      return;
    }

    setIsSubmittingScreenshot(true);
    setErrorMsg('');

    try {
      const generatedTxn = transactionRef.trim() || `TXN-${selectedPaymentMethod.toUpperCase()}-${Math.floor(100000 + Math.random() * 900000)}`;
      
      const formData = new FormData();
      if (screenshotFile) {
        formData.append('receiptScreenshot', screenshotFile);
      }
      formData.append('studentId', `std-${Date.now()}`);
      formData.append('studentEmail', email.trim().toLowerCase());
      formData.append('plan', 'semester');
      formData.append('amount', String(activeInstructorPopout.fee || 200));
      formData.append('transactionId', generatedTxn);
      formData.append('paymentMethod', selectedPaymentMethod);
      formData.append('targetInstructorId', activeInstructorPopout.id);
      formData.append('targetInstructorName', activeInstructorPopout.name);

      await fetch('/api/payments/upload-receipt', {
        method: 'POST',
        body: formData,
      });

      setIsSubmittingScreenshot(false);
      setScreenshotSentSuccess(true);

      setTimeout(() => {
        setActiveInstructorPopout(null);
        setScreenshotSentSuccess(false);
        setStep('otp_verification');
        triggerOTPSend(email.trim().toLowerCase());
      }, 2000);

    } catch (err: any) {
      console.warn("Screenshot upload network issue:", err);
      setIsSubmittingScreenshot(false);
      setScreenshotSentSuccess(true);
      setTimeout(() => {
        setActiveInstructorPopout(null);
        setScreenshotSentSuccess(false);
        setStep('otp_verification');
        triggerOTPSend(email.trim().toLowerCase());
      }, 2000);
    }
  };

  // Submit Telebirr Premium payment screenshot for Admin approval
  const handleSubmitPremiumScreenshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!screenshotFile && !screenshotPreview) {
      setErrorMsg('Please upload your Telebirr payment confirmation screenshot.');
      return;
    }

    setIsSubmittingScreenshot(true);
    setErrorMsg('');

    try {
      const generatedTxn = transactionRef.trim() || `TXN-TELEBIRR-${Math.floor(100000 + Math.random() * 900000)}`;
      
      const formData = new FormData();
      if (screenshotFile) {
        formData.append('receiptScreenshot', screenshotFile);
      }
      formData.append('studentId', `std-${Date.now()}`);
      formData.append('studentEmail', email.trim().toLowerCase());
      formData.append('plan', 'yearly');
      formData.append('amount', '500');
      formData.append('transactionId', generatedTxn);
      formData.append('paymentMethod', 'telebirr');
      formData.append('targetInstructorId', 'admin-center');
      formData.append('targetInstructorName', 'AduLearn Central Operations');

      await fetch('/api/payments/upload-receipt', {
        method: 'POST',
        body: formData,
      });

      setIsSubmittingScreenshot(false);
      setScreenshotSentSuccess(true);

      setTimeout(() => {
        setScreenshotSentSuccess(false);
        setStep('otp_verification');
        triggerOTPSend(email.trim().toLowerCase());
      }, 1800);

    } catch (err: any) {
      console.warn("Telebirr screenshot upload network issue:", err);
      setIsSubmittingScreenshot(false);
      setScreenshotSentSuccess(true);
      setTimeout(() => {
        setScreenshotSentSuccess(false);
        setStep('otp_verification');
        triggerOTPSend(email.trim().toLowerCase());
      }, 1800);
    }
  };

  const handleVerifyOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    const enteredCode = otpDigits.join('');
    
    if (enteredCode.length < 6) {
      setErrorMsg('Please enter the full 6-digit verification code.');
      return;
    }

    setLoading(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      const vRes = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, otp: enteredCode })
      });
      const vData = await vRes.json().catch(() => ({}));
      if (!vRes.ok || !vData.success) {
        setLoading(false);
        setErrorMsg(vData.message || 'Invalid verification code entered. Please check and retry.');
        return;
      }
      const storedUsersRaw = localStorage.getItem('users');
      const users: UserType[] = storedUsersRaw ? JSON.parse(storedUsersRaw) : [];
      let currentUser: UserType;

      if (mode === 'register') {
        const assignedInstructor = selectedInstructor || activeInstructorPopout || semesterCourseAdders[0] || instructorsList.find(i => !i.isSuperAdmin && i.email?.toLowerCase() !== 'ibrahim7mohammdd@gmail.com');
        const assignedInstructorId = selectedPlan === 'semester' ? (assignedInstructor?.id || 'inst-ace-uni') : undefined;
        const assignedInstructorName = selectedPlan === 'semester' ? (assignedInstructor?.name || 'AduLearn') : undefined;

        try {
          const regRes = await fetch("/api/auth/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: cleanEmail,
              password: password.trim(),
              fullName: fullName ? fullName.trim() : cleanEmail.split('@')[0],
              uniId: uniId.trim(),
              age: Number(age) || age,
              phone: phone.trim(),
              plan: selectedPlan,
              instructorId: assignedInstructorId,
              instructorName: assignedInstructorName
            })
          });
          const regData = await regRes.json();
          if (regRes.ok && regData.success && regData.user) {
            currentUser = regData.user;
            if (regData.sessionToken) {
              sessionStorage.setItem('session_token', regData.sessionToken);
            }
          } else {
            setLoading(false);
            setErrorMsg(regData.message || 'Registration failed. Please try again.');
            return;
          }
        } catch {
          setLoading(false);
          setErrorMsg('Could not reach the server. Please check your connection and try again.');
          return;
        }
        
        users.push(currentUser);
        localStorage.setItem('users', JSON.stringify(users));
      } else {
        setLoading(false);
        setErrorMsg('Please sign in with your email and password.');
        return;
      }

      setLoading(false);
      onAuthSuccess(currentUser);
    } catch (err: any) {
      setLoading(false);
      setErrorMsg(err.message || 'Verification failed. Please retry.');
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 auth-gradient bg-slate-50/20 dark:bg-neutral-950 font-sans select-none text-slate-800 dark:text-zinc-100 transition-colors">
      
      {/* Back button */}
      <div className="absolute top-6 left-6 z-40">
        <button 
          onClick={onBackToLanding}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border border-slate-200 dark:border-zinc-800 bg-white/75 dark:bg-zinc-900/70 hover:bg-slate-100 dark:hover:bg-zinc-850 dark:text-zinc-300 transition-all shadow-sm"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Landing Page
        </button>
      </div>

      {/* Auth Left Banner */}
      <div className="hidden lg:flex lg:col-span-4 bg-indigo-900 dark:bg-zinc-900 p-12 flex-col justify-between text-white border-r border-indigo-950 dark:border-zinc-850/60 relative overflow-hidden">
        <div className="absolute top-[-20%] left-[-20%] h-96 w-96 rounded-full bg-indigo-600/20 dark:bg-indigo-500/10 blur-3xl" />
        <div className="absolute bottom-[-20%] right-[-20%] h-96 w-96 rounded-full bg-purple-600/20 dark:bg-purple-500/10 blur-3xl" />
        
        <div className="z-10 mt-12">
          <div className="flex items-center gap-2">
            <img 
              src="/logo.png" 
              alt="AduLearn" 
              className="h-10 w-10 rounded-xl object-contain shadow-md" 
            />
            <span className="font-display font-bold text-xl tracking-tight">AduLearn LMS</span>
          </div>
          <div className="mt-14 space-y-6">
            <h2 className="text-3xl font-display font-medium leading-[1.25]">
              Higher Education Learning, Direct from Verified Instructors.
            </h2>
            <p className="text-sm text-indigo-200 dark:text-zinc-400 leading-relaxed">
              Enroll per semester directly with your designated Course Adder or choose the Premium Annual Pass for instant access to all university courses.
            </p>
          </div>
        </div>

        <div className="z-10 border-t border-indigo-800 dark:border-zinc-800 pt-6 text-xs text-indigo-300 dark:text-zinc-500 flex flex-col gap-1.5 font-mono">
          <span>PORTAL: SECURE ACADEMIC AUTH</span>
          <span>ROLES: ADMINS &bull; LECTURERS &bull; STUDENTS</span>
        </div>
      </div>

      {/* Main Form Center */}
      <div className="lg:col-span-8 flex flex-col items-center justify-center p-6 md:p-12 relative">
        <div className="w-full max-w-xl flex flex-col gap-6 animate-fade-in py-10">
          
          {/* Header titles */}
          <div className="flex flex-col gap-2">
            {step === 'credentials' ? (
              <>
                <h1 className="text-2xl md:text-3xl font-bold font-display tracking-tight text-slate-900 dark:text-white">
                  {mode === 'login' ? 'Sign In to AduLearn' : 'Create Student Account'}
                </h1>
                <p className="text-xs md:text-sm text-slate-500 dark:text-zinc-400">
                  {mode === 'login' 
                    ? 'Enter your registered email address and password to sign in.' 
                    : 'Set up your student profile, choose your membership pass, and begin learning.'}
                </p>
              </>
            ) : step === 'plan_selection' ? (
              <>
                <div className="h-11 w-11 rounded-full bg-indigo-100 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-1">
                  <Sparkles className="h-5 w-5" />
                </div>
                <h1 className="text-2xl font-bold font-display tracking-tight text-slate-900 dark:text-white">
                  Choose Your Subscription
                </h1>
                <p className="text-xs md:text-sm text-slate-500 dark:text-zinc-400">
                  Select Premium for instant all-course access or Semester Plan to pick your Course Adder.
                </p>
              </>
            ) : step === 'telebirr_payment' ? (
              <>
                <div className="h-11 w-11 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-1">
                  <Crown className="h-5 w-5" />
                </div>
                <h1 className="text-2xl font-bold font-display tracking-tight text-slate-900 dark:text-white">
                  Premium Annual Pass &bull; Telebirr Express
                </h1>
                <p className="text-xs md:text-sm text-slate-500 dark:text-zinc-400">
                  Complete Telebirr authorization to unlock ALL university courses unconditionally!
                </p>
              </>
            ) : (
              <>
                <div className="h-11 w-11 rounded-full bg-indigo-100 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-1">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <h1 className="text-2xl font-bold font-display tracking-tight text-slate-900 dark:text-white">
                  Email Verification Code
                </h1>
                <p className="text-xs md:text-sm text-slate-500 dark:text-zinc-400">
                  Enter the 6-digit confirmation code sent to <span className="font-semibold text-indigo-600 dark:text-indigo-400">{email}</span>.
                </p>
              </>
            )}
          </div>

          {/* Error / Success Banners */}
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-red-50 dark:bg-rose-950/20 text-red-600 dark:text-rose-400 border border-red-200 dark:border-rose-900/30 text-xs flex gap-2.5 items-start">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-900/40 text-xs">
              {successMsg}
            </div>
          )}

          {/* FORGOT PASSWORD: STEP 1 - EMAIL INPUT & REGISTERED CHECK */}
          {forgotStep === 'email' && (
            <div className="flex flex-col gap-5 font-sans animate-fade-in">
              <div className="border-b border-slate-200 dark:border-zinc-800 pb-3">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <KeyRound className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                  Forgot Password
                </h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                  Enter your registered email address. We will cross-check whether your account exists and send you an authorization 4-digit code.
                </p>
              </div>

              {forgotError && (
                <div className="p-3.5 rounded-xl bg-red-50 dark:bg-rose-950/20 text-red-600 dark:text-rose-400 border border-red-200 dark:border-rose-900/30 text-xs flex gap-2.5 items-start">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{forgotError}</span>
                </div>
              )}

              {forgotSuccess && (
                <div className="p-3.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-900/40 text-xs flex gap-2 items-center">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{forgotSuccess}</span>
                </div>
              )}

              <form onSubmit={handleRequestForgotCode} className="space-y-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                    Registered Email Address
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input 
                      type="email"
                      required
                      className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 outline-none transition-colors dark:text-white"
                      placeholder="student@example.com"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                    />
                  </div>
                </div>

                <button 
                  type="submit"
                  disabled={forgotLoading}
                  className="w-full py-3 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 font-semibold text-sm transition-all shadow-md shadow-indigo-600/10 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {forgotLoading ? (
                    <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <span>Send 4-Digit Reset Code</span>
                      <Send className="h-4 w-4" />
                    </>
                  )}
                </button>

                <div className="text-center pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setForgotStep('idle');
                      setForgotError('');
                      setForgotSuccess('');
                    }}
                    className="text-xs font-semibold text-slate-500 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 inline-flex items-center gap-1.5"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* FORGOT PASSWORD: STEP 2 - 4-DIGIT CODE & NEW PASSWORD */}
          {forgotStep === 'code' && (
            <div className="flex flex-col gap-5 font-sans animate-fade-in">
              <div className="border-b border-slate-200 dark:border-zinc-800 pb-3">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <KeyRound className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                  Enter 4-Digit Code & New Password
                </h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                  We sent a 4-digit verification code to <span className="font-semibold text-indigo-600 dark:text-indigo-400">{forgotEmail}</span>. Enter it below to update your password.
                </p>
              </div>

              {forgotError && (
                <div className="p-3.5 rounded-xl bg-red-50 dark:bg-rose-950/20 text-red-600 dark:text-rose-400 border border-red-200 dark:border-rose-900/30 text-xs flex gap-2.5 items-start">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{forgotError}</span>
                </div>
              )}

              {forgotSuccess && (
                <div className="p-3.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-900/40 text-xs flex gap-2 items-center">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{forgotSuccess}</span>
                </div>
              )}

              <form onSubmit={handleConfirmResetPassword} className="space-y-4">
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300 text-center">
                    4-Digit Verification Code
                  </label>
                  <div className="flex justify-center gap-3">
                    {forgotDigits.map((digit, idx) => (
                      <input
                        key={idx}
                        id={`forgot-code-${idx}`}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={digit}
                        onChange={(e) => handleForgotDigitChange(e.target.value, idx)}
                        onKeyDown={(e) => handleForgotDigitKeyDown(e, idx)}
                        className="h-13 w-12 text-center text-2xl font-bold font-mono rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none shadow-xs"
                      />
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                    New Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input 
                      type={forgotShowPass ? 'text' : 'password'}
                      required
                      className="w-full pl-10 pr-10 py-2.5 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 outline-none transition-colors dark:text-white"
                      placeholder="At least 4 characters"
                      value={forgotNewPass}
                      onChange={(e) => setForgotNewPass(e.target.value)}
                    />
                    <button 
                      type="button"
                      onClick={() => setForgotShowPass(!forgotShowPass)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200"
                    >
                      {forgotShowPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input 
                      type={forgotShowPass ? 'text' : 'password'}
                      required
                      className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 outline-none transition-colors dark:text-white"
                      placeholder="Re-enter password"
                      value={forgotConfirmPass}
                      onChange={(e) => setForgotConfirmPass(e.target.value)}
                    />
                  </div>
                </div>

                <button 
                  type="submit"
                  disabled={forgotLoading}
                  className="w-full py-3 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 font-semibold text-sm transition-all shadow-md shadow-indigo-600/10 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {forgotLoading ? (
                    <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <span>Update Password & Sign In</span>
                      <CheckCircle2 className="h-4 w-4" />
                    </>
                  )}
                </button>

                <div className="flex items-center justify-between pt-1 text-xs">
                  <button
                    type="button"
                    onClick={() => handleRequestForgotCode({ preventDefault: () => {} } as any)}
                    className="text-indigo-600 dark:text-indigo-400 hover:underline font-semibold"
                  >
                    Resend 4-digit code
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotStep('idle');
                      setForgotError('');
                    }}
                    className="text-slate-500 dark:text-zinc-400 hover:text-slate-700 dark:hover:text-zinc-200"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* STEP 1: CREDENTIALS (WHEN FORGOT PASSWORD IS IDLE) */}
          {step === 'credentials' && forgotStep === 'idle' && (
            <form onSubmit={handleCredentialsSubmit} className="flex flex-col gap-4 font-sans">
              
              {/* Registration Only Fields */}
              {mode === 'register' && (
                <>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                      Full Name *
                    </label>
                    <div className="relative">
                      <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <input 
                        type="text"
                        required
                        className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 outline-none transition-colors dark:text-white"
                        placeholder="e.g. Abebe Bikila"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                        University ID *
                      </label>
                      <div className="relative">
                        <GraduationCap className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <input 
                          type="text"
                          required
                          className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl text-sm uppercase font-mono focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 outline-none transition-colors dark:text-white"
                          placeholder="ETS-0942/14"
                          value={uniId}
                          onChange={(e) => setUniId(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                        Age *
                      </label>
                      <input 
                        type="number"
                        min={16}
                        max={90}
                        required
                        className="w-full px-3.5 py-2.5 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 outline-none transition-colors dark:text-white"
                        placeholder="21"
                        value={age}
                        onChange={(e) => setAge(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                      Phone Number *
                    </label>
                    <div className="relative">
                      <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <input 
                        type="tel"
                        required
                        className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 outline-none transition-colors dark:text-white font-mono"
                        placeholder="+251 911 234567"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input 
                    type="email"
                    required
                    className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 outline-none transition-colors dark:text-white"
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                    Password
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setForgotStep('email');
                        setForgotEmail(email);
                        setForgotError('');
                        setForgotSuccess('');
                      }}
                      className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input 
                    type={showPassword ? 'text' : 'password'}
                    required
                    className="w-full pl-10 pr-10 py-2.5 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 outline-none transition-colors dark:text-white"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button 
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 transition-colors"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {mode === 'login' && (
                  <p className="text-[10px] text-slate-400 dark:text-zinc-500">
                    🔒 Strict 1-device policy enforced. Active session will transfer to this device.
                  </p>
                )}
              </div>

              <button 
                type="submit"
                disabled={loading}
                className="w-full mt-2 py-3 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 font-semibold text-sm transition-all shadow-md shadow-indigo-600/10 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {loading ? (
                  <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    {mode === 'login' ? 'Sign In to Portal' : 'Continue to Subscription Selection'} 
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>

              <div className="text-center mt-2 text-xs">
                <span className="text-slate-500 dark:text-zinc-400">
                  {mode === 'login' ? "Don't have an account?" : "Already registered?"}
                </span>{' '}
                <button 
                  type="button"
                  onClick={() => {
                    setMode(mode === 'login' ? 'register' : 'login');
                    setErrorMsg('');
                    setSuccessMsg('');
                    setForgotStep('idle');
                  }}
                  className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  {mode === 'login' ? 'Create student account' : 'Sign in instead'}
                </button>
              </div>
            </form>
          )}

          {/* STEP 2: PLAN SELECTION BEFORE TELEBIRR */}
          {step === 'plan_selection' && (
            <div className="flex flex-col gap-6 font-sans">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* 1. Premium Plan Card */}
                <div
                  onClick={() => setSelectedPlan('yearly')}
                  className={`p-5 rounded-2xl border text-left flex flex-col justify-between transition-all relative overflow-hidden cursor-pointer ${
                    selectedPlan === 'yearly' 
                      ? 'bg-amber-500/10 dark:bg-amber-950/20 border-amber-500 ring-2 ring-amber-500/20' 
                      : 'bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 hover:border-slate-300'
                  }`}
                >
                  <div className="absolute top-0 right-0 py-0.5 px-3 bg-amber-500 text-white text-[9px] font-black uppercase font-mono tracking-wider rounded-bl-xl shadow-xs">
                    👑 All Courses
                  </div>
                  <div>
                    <span className="text-[10px] font-bold font-mono text-amber-600 dark:text-amber-400 uppercase tracking-widest flex items-center gap-1">
                      <Crown className="h-3 w-3" /> Annual Premium Pass
                    </span>
                    <h3 className="font-display font-bold text-base text-slate-900 dark:text-white mt-1">
                      Unlimited Platform Access
                    </h3>
                    <div className="text-2xl font-black font-display text-amber-600 dark:text-amber-400 mt-2">
                      500 ETB
                    </div>
                    <p className="text-xs text-slate-500 dark:text-zinc-400 mt-2 leading-relaxed">
                      Every student with Premium is <strong>allowed to get all courses</strong> instantly! Includes offline video downloads, slides, and priority transcript.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedPlan('yearly');
                      setStep('telebirr_payment');
                    }}
                    className="mt-4 w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs transition-colors flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    <span>Choose Premium & Pay Telebirr</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* 2. Semester Plan Card */}
                <div
                  onClick={() => setSelectedPlan('semester')}
                  className={`p-5 rounded-2xl border text-left flex flex-col justify-between transition-all relative overflow-hidden cursor-pointer ${
                    selectedPlan === 'semester' 
                      ? 'bg-indigo-50/60 dark:bg-indigo-950/30 border-indigo-500 ring-2 ring-indigo-500/20' 
                      : 'bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 hover:border-slate-300'
                  }`}
                >
                  <div>
                    <span className="text-[10px] font-bold font-mono text-indigo-600 dark:text-indigo-400 uppercase tracking-widest flex items-center gap-1">
                      <Sparkles className="h-3 w-3" /> Semester Pass (200 Birr)
                    </span>
                    <h3 className="font-display font-bold text-base text-slate-900 dark:text-white mt-1">
                      Choose Your Course Adder
                    </h3>
                    <div className="text-2xl font-black font-display text-indigo-600 dark:text-indigo-400 mt-2">
                      200 ETB
                    </div>
                    <p className="text-xs text-slate-500 dark:text-zinc-400 mt-2 leading-relaxed">
                      Pick your course adder below. Click any circle avatar to view their details in popout, then send your payment screenshot to them for approval!
                    </p>
                  </div>

                  <div className="mt-4 text-xs font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                    <span>Select an Instructor Below ↓</span>
                  </div>
                </div>

              </div>

              {/* SEMESTER PLAN: CIRCLE PROFILES & NAMES DISPLAY */}
              <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 pb-3">
                  <div>
                    <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                      <span>Course Adders Directory</span>
                      <span className="text-[10px] bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 px-2 py-0.5 rounded-full font-bold">
                        Click for Popout
                      </span>
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                      Click any circle photo to view account numbers, transfer 200 ETB, and upload your screenshot.
                    </p>
                  </div>
                </div>

                {/* Circle Avatars & Names Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {semesterCourseAdders.map((inst) => {
                    const avatarSrc = inst.avatar && inst.avatar.trim().length > 0 
                      ? inst.avatar 
                      : `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(inst.name)}`;
                    
                    return (
                      <button
                        key={inst.id}
                        type="button"
                        onClick={() => {
                          setSelectedPlan('semester');
                          setSelectedInstructor(inst);
                          setActiveInstructorPopout(inst);
                        }}
                        className="flex flex-col items-center text-center p-3 rounded-xl border border-slate-200/80 dark:border-zinc-800 hover:border-indigo-500 hover:bg-indigo-50/30 dark:hover:bg-indigo-950/20 transition-all group cursor-pointer"
                      >
                        <div className="relative mb-2">
                          <img 
                            src={avatarSrc} 
                            alt={inst.name} 
                            className="h-16 w-16 rounded-full object-cover border-2 border-indigo-500 group-hover:scale-105 group-hover:border-indigo-600 transition-all shadow-sm bg-slate-100"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(inst.name)}`;
                            }}
                          />
                          <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-emerald-500 border-2 border-white dark:border-zinc-900" />
                        </div>

                        <span className="font-bold text-xs text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 line-clamp-1">
                          {inst.name}
                        </span>
                        <span className="text-[10px] text-slate-500 dark:text-zinc-400 line-clamp-1 mt-0.5">
                          {inst.roleTitle ? inst.roleTitle.split('•')[0] : 'Lecturer'}
                        </span>
                        <span className="mt-2 text-[10px] font-extrabold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950 px-2 py-0.5 rounded-full font-mono">
                          {inst.fee || 200} ETB
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-between items-center pt-2">
                <button
                  type="button"
                  onClick={() => setStep('credentials')}
                  className="py-2.5 px-4 rounded-xl border border-slate-200 dark:border-zinc-800 text-xs font-bold hover:bg-slate-50 dark:hover:bg-zinc-850 transition-colors"
                >
                  ← Back to Credentials
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: TELEBIRR PAYMENT SCREENSHOT UPLOAD (FOR PREMIUM SUBSCRIBERS) */}
          {step === 'telebirr_payment' && (
            <form 
              onSubmit={handleSubmitPremiumScreenshot}
              className="flex flex-col gap-4 font-sans"
            >
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-col gap-3 text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-amber-500/20">
                  <span className="font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider font-mono text-xs flex items-center gap-1.5">
                    <Crown className="h-4 w-4" /> Telebirr &bull; Annual Premium Pass (500 ETB)
                  </span>
                  <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-400 font-mono text-[9px] font-black">
                    Awaits Admin Approval
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-500 dark:text-zinc-400 font-mono">
                  <div>MERCHANT:</div>
                  <div className="font-bold text-slate-800 dark:text-white text-right">AduLearn Education PLC</div>
                  <div>TELEBIRR NUMBER:</div>
                  <div className="font-bold text-amber-600 dark:text-amber-400 text-right flex items-center justify-end gap-1.5">
                    <span>{instructorsList.find(i => i.isSuperAdmin)?.telebirrAccount || 'Not set yet'}</span>
                    <button
                      type="button"
                      onClick={() => handleCopy((instructorsList.find(i => i.isSuperAdmin)?.telebirrAccount || '').replace(/\D/g, ''), 'telebirr_merchant')}
                      className="text-slate-400 hover:text-amber-500"
                      title="Copy Number"
                    >
                      {copiedField === 'telebirr_merchant' ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                    </button>
                  </div>
                  <div>CHARGE DUE:</div>
                  <div className="font-bold text-amber-600 dark:text-amber-400 text-right text-sm">500.00 ETB</div>
                </div>

                <p className="text-[11px] text-slate-600 dark:text-zinc-400 leading-relaxed border-t border-amber-500/20 pt-2">
                  👉 Send <strong>500 ETB</strong> via your Telebirr app to the number above, capture your payment confirmation screenshot, and upload it below. The admin will verify and activate your Premium Pass.
                </p>
              </div>

              {screenshotSentSuccess ? (
                <div className="p-6 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex flex-col items-center justify-center gap-2 text-center">
                  <div className="h-10 w-10 rounded-full bg-emerald-500 text-white flex items-center justify-center text-lg animate-bounce">
                    <Check className="h-5 w-5" />
                  </div>
                  <h4 className="font-bold text-sm text-emerald-800 dark:text-emerald-300">
                    Payment Screenshot Submitted!
                  </h4>
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 max-w-sm">
                    Your receipt has been sent to the Admin team. You can now complete your email verification. Your account is pending admin approval.
                  </p>
                </div>
              ) : (
                <>
                  {/* Screenshot Upload Dropzone */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300 flex items-center justify-between">
                      <span>Telebirr Payment Screenshot *</span>
                      <span className="text-[10px] text-slate-400 font-mono">PNG, JPG or WebP</span>
                    </label>

                    <label className="border-2 border-dashed border-slate-300 dark:border-zinc-700 hover:border-amber-500 rounded-2xl p-4 flex flex-col items-center justify-center gap-2 cursor-pointer bg-slate-50/50 dark:bg-zinc-900/50 transition-all">
                      <input 
                        type="file" 
                        accept="image/*" 
                        className="hidden" 
                        onChange={handleScreenshotFileChange}
                      />
                      
                      {screenshotPreview ? (
                        <div className="flex flex-col items-center gap-2">
                          <img 
                            src={screenshotPreview} 
                            alt="Payment receipt preview" 
                            className="max-h-40 rounded-lg object-contain shadow-sm border border-slate-200 dark:border-zinc-800"
                          />
                          <span className="text-xs text-amber-600 dark:text-amber-400 font-semibold underline">
                            Click to choose different image
                          </span>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-1.5 py-4 text-center">
                          <div className="h-10 w-10 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                            <Upload className="h-5 w-5" />
                          </div>
                          <span className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                            Click to upload Telebirr receipt screenshot
                          </span>
                          <span className="text-[11px] text-slate-400 dark:text-zinc-500">
                            Transfer 500 ETB & attach confirmation screen
                          </span>
                        </div>
                      )}
                    </label>
                  </div>

                  {/* Transaction Ref Input */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                      Transaction Reference / Sender Phone (Optional)
                    </label>
                    <input 
                      type="text"
                      className="w-full px-4 py-2.5 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl text-sm focus:border-amber-500 outline-none font-mono dark:text-white"
                      placeholder="e.g. TLB1234567 or 0912345678"
                      value={transactionRef}
                      onChange={(e) => setTransactionRef(e.target.value)}
                    />
                  </div>

                  <div className="flex gap-3 mt-2">
                    <button
                      type="button"
                      onClick={() => setStep('plan_selection')}
                      className="py-2.5 px-4 rounded-xl border border-slate-200 dark:border-zinc-800 text-xs font-bold hover:bg-slate-50 dark:hover:bg-zinc-850 transition-colors cursor-pointer"
                    >
                      Back
                    </button>

                    <button
                      type="submit"
                      disabled={isSubmittingScreenshot || (!screenshotFile && !screenshotPreview)}
                      className="flex-1 py-2.5 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-amber-500/10"
                    >
                      {isSubmittingScreenshot ? (
                        <>
                          <div className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          <span>Sending Screenshot...</span>
                        </>
                      ) : (
                        <>
                          <span>Send Screenshot & Await Approval</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                </>
              )}
            </form>
          )}

          {/* STEP 4: OTP VERIFICATION */}
          {step === 'otp_verification' && (
            <form onSubmit={handleVerifyOTP} className="flex flex-col gap-5 font-sans">
              <div className="flex flex-col gap-3">
                <label className="text-xs font-bold text-center text-slate-600 dark:text-zinc-300 uppercase tracking-widest">
                  Enter 6-Digit Email Verification Code
                </label>
                
                <div className="flex justify-center gap-2.5 my-2">
                  {otpDigits.map((digit, i) => (
                    <input 
                      key={i}
                      id={`otp-${i}`}
                      type="text"
                      pattern="[0-9]*"
                      inputMode="numeric"
                      required
                      className="h-13 w-10 text-center font-display font-bold text-xl text-slate-900 bg-white dark:bg-zinc-900 border border-slate-300 dark:border-zinc-700 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 outline-none transition-all dark:text-white"
                      value={digit}
                      onChange={(e) => handleOtpDigitChange(e.target.value, i)}
                      onKeyDown={(e) => handleOtpKeyDown(e, i)}
                    />
                  ))}
                </div>
              </div>

              {/* Informative notification with bypass */}
              <div className="p-3 bg-slate-50 dark:bg-zinc-900/50 rounded-xl border border-slate-200 dark:border-zinc-800 text-[11px] flex gap-2.5 items-start text-slate-500 dark:text-zinc-400">
                <ShieldCheck className="h-4 w-4 text-indigo-500 shrink-0 mt-0.5" />
                <div>
                  We sent a 6-digit verification code to your email. It expires in 10 minutes.
                </div>
              </div>

              <div className="flex justify-between items-center text-xs">
                <button 
                  type="button"
                  onClick={() => triggerOTPSend(email)}
                  className="text-slate-500 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors flex items-center gap-1.5 cursor-pointer font-medium"
                >
                  <RefreshCw className="h-3 w-3" /> Resend Code
                </button>

                <button 
                  type="button"
                  onClick={() => {
                    setStep('credentials');
                    setErrorMsg('');
                    setSuccessMsg('');
                  }}
                  className="text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer font-medium"
                >
                  Change Email
                </button>
              </div>

              <button 
                type="submit"
                disabled={loading}
                className="w-full mt-1 py-3 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 font-semibold text-sm transition-all shadow-md shadow-indigo-600/10 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {loading ? (
                  <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <span>Confirm & Enter LMS Dashboard</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          )}

        </div>
      </div>

      {/* ========================================================================= */}
      {/* POPOUT MODAL: SELECTED COURSE ADDER DETAILS & SCREENSHOT UPLOADER */}
      {/* ========================================================================= */}
      {activeInstructorPopout && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto animate-fade-in">
          <div className="relative w-full max-w-lg rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-2xl p-6 md:p-8 space-y-6 max-h-[90vh] overflow-y-auto">
            
            {/* Close Button */}
            <button
              type="button"
              onClick={() => setActiveInstructorPopout(null)}
              className="absolute top-5 right-5 p-2 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Header with Circle Avatar & Name */}
            <div className="flex items-center gap-4 border-b border-slate-100 dark:border-zinc-800 pb-5">
              <div className="relative">
                <img 
                  src={activeInstructorPopout.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(activeInstructorPopout.name)}`} 
                  alt={activeInstructorPopout.name} 
                  className="h-18 w-18 md:h-20 md:w-20 rounded-full object-cover border-3 border-indigo-500 shadow-md bg-slate-100"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(activeInstructorPopout.name)}`;
                  }}
                />
                <span className="absolute bottom-1 right-1 h-3.5 w-3.5 rounded-full bg-emerald-500 border-2 border-white dark:border-zinc-900" />
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-display font-black text-lg md:text-xl text-slate-900 dark:text-white">
                    {activeInstructorPopout.name}
                  </h3>
                  <span className="text-[10px] bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 px-2 py-0.5 rounded-md font-bold">
                    Lecturer &bull; Course Adder (Admin)
                  </span>
                </div>
                <p className="text-xs text-indigo-600 dark:text-indigo-400 font-semibold mt-0.5">
                  {activeInstructorPopout.roleTitle}
                </p>
                <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-mono text-xs font-bold">
                  Registration Fee: {activeInstructorPopout.fee || 200} ETB
                </div>
              </div>
            </div>

            {/* Payment Method Switcher (CBE / Telebirr) */}
            <div className="space-y-3">
              <span className="text-xs font-bold uppercase font-mono text-slate-500 dark:text-zinc-400">
                1. Select Account to Transfer {activeInstructorPopout.fee || 200} ETB:
              </span>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedPaymentMethod('telebirr')}
                  className={`p-3 rounded-xl border text-left transition-all flex items-center gap-2.5 cursor-pointer ${
                    selectedPaymentMethod === 'telebirr'
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-500 text-emerald-800 dark:text-emerald-300 ring-2 ring-emerald-500/20'
                      : 'border-slate-200 dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-800/50'
                  }`}
                >
                  <Smartphone className="h-4 w-4 text-emerald-600 shrink-0" />
                  <div>
                    <div className="font-bold text-xs">Telebirr</div>
                    <div className="text-[10px] text-slate-400 font-mono">{activeInstructorPopout.telebirrAccount}</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedPaymentMethod('cbe')}
                  className={`p-3 rounded-xl border text-left transition-all flex items-center gap-2.5 cursor-pointer ${
                    selectedPaymentMethod === 'cbe'
                      ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-500 text-amber-800 dark:text-amber-300 ring-2 ring-amber-500/20'
                      : 'border-slate-200 dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-800/50'
                  }`}
                >
                  <Building2 className="h-4 w-4 text-amber-600 shrink-0" />
                  <div>
                    <div className="font-bold text-xs">CBE Account</div>
                    <div className="text-[10px] text-slate-400 font-mono">{activeInstructorPopout.cbeAccount}</div>
                  </div>
                </button>
              </div>

              {/* Active Account Detail Box with One-Click Copy */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-800 flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase font-mono">
                    {selectedPaymentMethod === 'telebirr' ? 'Telebirr Account Details' : 'Commercial Bank of Ethiopia (CBE)'}
                  </div>
                  <div className="font-mono font-bold text-base text-slate-900 dark:text-white mt-0.5">
                    {selectedPaymentMethod === 'telebirr' ? activeInstructorPopout.telebirrAccount : activeInstructorPopout.cbeAccount}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                    Account Name: <strong className="text-slate-800 dark:text-zinc-200">{selectedPaymentMethod === 'telebirr' ? activeInstructorPopout.telebirrAccountName : activeInstructorPopout.cbeAccountName}</strong>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopy(
                    selectedPaymentMethod === 'telebirr' ? activeInstructorPopout.telebirrAccount : activeInstructorPopout.cbeAccount,
                    'account'
                  )}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-bold text-xs flex items-center gap-1.5 hover:bg-indigo-700 transition-colors cursor-pointer"
                >
                  {copiedField === 'account' ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy No.</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Step 2: Upload Screenshot Section */}
            <div className="space-y-3">
              <span className="text-xs font-bold uppercase font-mono text-slate-500 dark:text-zinc-400">
                2. Send Payment Screenshot to {activeInstructorPopout.name}:
              </span>

              {/* File Upload Box */}
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-indigo-500/40 hover:border-indigo-500 rounded-2xl p-4 bg-indigo-50/20 dark:bg-indigo-950/20 cursor-pointer transition-colors">
                <input 
                  type="file" 
                  accept="image/*" 
                  onChange={handleScreenshotFileChange}
                  className="hidden" 
                />
                {screenshotPreview ? (
                  <div className="flex flex-col items-center gap-2">
                    <img 
                      src={screenshotPreview} 
                      alt="Receipt Preview" 
                      className="h-28 w-auto rounded-lg object-contain border border-slate-200 dark:border-zinc-700 shadow-sm"
                    />
                    <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Screenshot Selected! Click to replace
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-1 text-center">
                    <Upload className="h-7 w-7 text-indigo-500 mb-1" />
                    <span className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                      Upload CBE / Telebirr Receipt Screenshot
                    </span>
                    <span className="text-[10px] text-slate-400">
                      PNG, JPG, or screenshot image (Max 5MB)
                    </span>
                  </div>
                )}
              </label>

              {/* Optional Transaction ID */}
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-zinc-400">
                  Transaction Reference ID (Optional)
                </label>
                <input 
                  type="text"
                  placeholder="e.g. TXN-19384729"
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl text-xs font-mono dark:text-white outline-none"
                />
              </div>
            </div>

            {/* Submission Result / Action Button */}
            {screenshotSentSuccess ? (
              <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-center space-y-1">
                <div className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-bold text-sm">
                  <CheckCircle2 className="h-5 w-5" />
                  <span>Screenshot Sent to {activeInstructorPopout.name}!</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-zinc-300">
                  Your Course Adder will verify your 200 ETB receipt and accept your registration. Proceeding to email verification...
                </p>
              </div>
            ) : (
              <button
                type="button"
                disabled={isSubmittingScreenshot || (!screenshotFile && !screenshotPreview)}
                onClick={handleSubmitScreenshotToAdder}
                className="w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs uppercase tracking-wider transition-all shadow-md shadow-indigo-600/15 disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
              >
                {isSubmittingScreenshot ? (
                  <>
                    <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Sending Screenshot to Course Adder...</span>
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4" />
                    <span>Send Screenshot to {activeInstructorPopout.name}</span>
                  </>
                )}
              </button>
            )}

          </div>
        </div>
      )}

    </div>
  );
}
