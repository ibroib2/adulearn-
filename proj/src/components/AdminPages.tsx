/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, 
  Users, 
  BookOpen, 
  Bell, 
  Plus, 
  Video, 
  FilePlus, 
  LogOut, 
  Menu, 
  X,
  TrendingUp,
  Award,
  BookMarked,
  Layers,
  Sparkles,
  ShieldCheck,
  CheckCircle,
  Eye,
  Trash,
  MessageSquare,
  Send,
  Edit,
  Receipt,
  CreditCard,
  Crown,
  Smartphone,
  Building2,
  Save,
  Check,
  Camera,
  Upload,
  Clock,
  XCircle,
  GraduationCap,
  Phone,
  UserCheck,
  UserX,
  Database,
  Terminal,
  Copy,
  Code2,
  Server,
  Download,
  Activity,
  Play
} from 'lucide-react';

import { Course, Lesson, Material, Notification, User as UserType, InstructorProfile } from '../types';
import { AdminPaymentApprovals, PaymentItem } from './AdminPaymentApprovals';
import { INITIAL_INSTRUCTORS } from '../data/mockData';

interface AdminPagesProps {
  currentUser: UserType;
  courses: Course[];
  notifications: Notification[];
  categories: string[];
  onLogout: () => void;
  onUpdateNotifications: (notiList: Notification[]) => void;
  onUpdateCourses: (courseList: Course[]) => void;
  onUpdateCategories: (categoriesList: string[]) => void;
}

export default function AdminPages({
  currentUser,
  courses,
  notifications,
  categories = ['design', 'development', 'business'],
  onLogout,
  onUpdateNotifications,
  onUpdateCourses,
  onUpdateCategories
}: AdminPagesProps) {

  const isSuperAdmin = currentUser.role === 'superadmin' || currentUser.email?.toLowerCase() === 'ibrahim7mohammdd@gmail.com';

  // Navigation panel tab
  const [adminTab, setAdminTab] = useState<'dashboard' | 'courses' | 'notifications' | 'users' | 'messages' | 'payments' | 'instructors' | 'database'>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Instructors list & Super Admin state
  const [instructorsList, setInstructorsList] = useState<InstructorProfile[]>(INITIAL_INSTRUCTORS);
  const [editingInstructor, setEditingInstructor] = useState<{ [id: string]: Partial<InstructorProfile> }>({});
  const [saveSuccessMap, setSaveSuccessMap] = useState<{ [id: string]: boolean }>({});
  const [showAddInstructorModal, setShowAddInstructorModal] = useState(false);

  // PostgreSQL 18 & Node.js Architecture states
  const [dbInfo, setDbInfo] = useState<{ schema: string; guide: string; clientCode: string } | null>(null);
  const [dbSubTab, setDbSubTab] = useState<'schema' | 'client' | 'guide'>('schema');
  const [copiedDbCode, setCopiedDbCode] = useState<string | null>(null);
  const [dbHealthStatus, setDbHealthStatus] = useState<any>(null);
  const [dbTestingHealth, setDbTestingHealth] = useState(false);

  // Guard tab for Course Adders: Course Adders can ONLY access 'dashboard', 'courses', and 'payments'
  useEffect(() => {
    if (!isSuperAdmin && !['dashboard', 'courses', 'payments'].includes(adminTab)) {
      setAdminTab('dashboard');
    }
  }, [isSuperAdmin, adminTab]);

  // Load PostgreSQL 18 schema and guide when Super Admin opens database tab
  useEffect(() => {
    if (adminTab === 'database' && !dbInfo) {
      fetch('/api/db/postgres18-info')
        .then(res => res.json())
        .then(data => {
          if (data.success) {
            setDbInfo({
              schema: data.schema,
              guide: data.guide,
              clientCode: data.clientCode
            });
          }
        })
        .catch(err => console.warn('Failed to load DB info:', err));
    }
  }, [adminTab, dbInfo]);

  // Resolve current Course Adder profile
  const currentInstructor = instructorsList.find(i => 
    (currentUser.email && i.email?.trim().toLowerCase() === currentUser.email?.trim().toLowerCase()) ||
    (currentUser.name && i.name?.trim().toLowerCase() === currentUser.name?.trim().toLowerCase()) ||
    i.id === currentUser.id
  );

  const [newInstForm, setNewInstForm] = useState({
    name: '',
    email: '',
    roleTitle: 'Course Adder • University Specialist',
    fee: '200',
    password: '',
    avatar: '',
    cbeAccount: '',
    cbeAccountName: '',
    telebirrAccount: '',
    telebirrAccountName: '',
    bio: ''
  });

  const fetchInstructors = async () => {
    try {
      const res = await fetch('/api/admin/instructors');
      const data = await res.json();
      if (res.ok && data.success && data.instructors) {
        setInstructorsList(data.instructors);
      }
    } catch (e) {
      console.warn("Using local instructors list:", e);
    }
  };

  useEffect(() => {
    fetchInstructors();
  }, []);

  const handleUpdateInstructorField = (id: string, field: keyof InstructorProfile, value: any) => {
    setEditingInstructor(prev => ({
      ...prev,
      [id]: {
        ...(prev[id] || {}),
        [field]: value
      }
    }));
  };

  const handleSaveInstructor = async (id: string) => {
    const changes = editingInstructor[id];
    if (!changes) return;

    const target = instructorsList.find(i => i.id === id);
    if (!target) return;

    const updated = { ...target, ...changes };
    setInstructorsList(prev => prev.map(i => i.id === id ? updated : i));

    try {
      await fetch('/api/admin/instructors/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated)
      });
      setSaveSuccessMap(prev => ({ ...prev, [id]: true }));
      setTimeout(() => {
        setSaveSuccessMap(prev => ({ ...prev, [id]: false }));
      }, 2500);
    } catch (err) {
      console.error("Failed to save instructor updates:", err);
    }
  };

  const [uploadingAvatarId, setUploadingAvatarId] = useState<string | null>(null);

  const handleUploadInstructorAvatar = async (instructorId: string, file: File) => {
    if (!file) return;
    setUploadingAvatarId(instructorId);
    try {
      const formData = new FormData();
      formData.append('avatar', file);
      formData.append('instructorId', instructorId);

      const res = await fetch('/api/admin/instructors/upload-avatar', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (res.ok && data.success && data.avatarUrl) {
        setInstructorsList(prev => prev.map(inst => 
          inst.id === instructorId ? { ...inst, avatar: data.avatarUrl } : inst
        ));
        setEditingInstructor(prev => ({
          ...prev,
          [instructorId]: { ...(prev[instructorId] || {}), avatar: data.avatarUrl }
        }));
        setSaveSuccessMap(prev => ({ ...prev, [instructorId]: true }));
        setTimeout(() => {
          setSaveSuccessMap(prev => ({ ...prev, [instructorId]: false }));
        }, 2500);
      } else {
        alert(data.message || 'Failed to upload profile picture.');
      }
    } catch (err: any) {
      console.error('Error uploading instructor avatar:', err);
      alert('Error uploading profile picture: ' + err.message);
    } finally {
      setUploadingAvatarId(null);
    }
  };

  const handleCreateInstructor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newInstForm.name || !newInstForm.email) return;

    try {
      const res = await fetch('/api/admin/instructors/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newInstForm)
      });
      const data = await res.json();
      if (res.ok && data.success && data.instructor) {
        setInstructorsList(prev => [...prev, data.instructor]);
        setShowAddInstructorModal(false);
        setNewInstForm({
          name: '',
          email: '',
          roleTitle: 'Course Adder • University Specialist',
          fee: '200',
          password: '',
          avatar: '',
          cbeAccount: '',
          cbeAccountName: '',
          telebirrAccount: '',
          telebirrAccountName: '',
          bio: ''
        });
      }
    } catch (err) {
      console.error("Error creating instructor:", err);
    }
  };

  const handleDeleteInstructor = async (id: string, name: string) => {
    if (!isSuperAdmin) {
      alert("Only Super Admin is authorized to remove administrators and course adders.");
      return;
    }
    if (id === 'inst-ibrahim') {
      alert("Super Admin Ibrahim Mohammed cannot be removed.");
      return;
    }
    if (!window.confirm(`Are you sure you want to remove Course Adder "${name}"? This will revoke their administrative credentials.`)) {
      return;
    }

    try {
      const res = await fetch('/api/admin/instructors/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
      const data = await res.json();
      if (data.success) {
        setInstructorsList(prev => prev.filter(i => i.id !== id));
      }
    } catch (err) {
      console.error("Error deleting instructor:", err);
    }
  };

  const handlePromoteUserRole = async (targetUser: UserType, newRole: 'student' | 'admin' | 'superadmin') => {
    try {
      await fetch('/api/admin/users/update-role', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: targetUser.id, role: newRole })
      });

      const updatedUsers = storedUsers.map(u => u.id === targetUser.id ? { ...u, role: newRole } : u);
      setStoredUsers(updatedUsers);
      localStorage.setItem('users', JSON.stringify(updatedUsers));
    } catch (err) {
      console.error("Failed to promote user role:", err);
    }
  };

  // Telebirr Pending Payments state
  const [pendingPayments, setPendingPayments] = useState<PaymentItem[]>([]);
  const [loadingPayments, setLoadingPayments] = useState(false);

  // Filter payments: Course Adders only see and approve payments directed to their course adder account. Super Admin sees all.
  const visiblePayments = isSuperAdmin
    ? pendingPayments
    : pendingPayments.filter(p => {
        const matchId = currentInstructor && p.targetInstructorId === currentInstructor.id;
        const matchName = currentInstructor && p.targetInstructorName?.trim().toLowerCase() === currentInstructor.name.trim().toLowerCase();
        const matchUser = currentUser.name && p.targetInstructorName?.trim().toLowerCase() === currentUser.name.trim().toLowerCase();
        return matchId || matchName || matchUser;
      });

  const fetchPendingPayments = async () => {
    try {
      setLoadingPayments(true);
      const res = await fetch('/api/payments/pending');
      const data = await res.json();
      if (res.ok && data.success && data.payments) {
        setPendingPayments(data.payments);
      }
    } catch (err) {
      console.error("Error loading pending payments:", err);
    } finally {
      setLoadingPayments(false);
    }
  };

  useEffect(() => {
    fetchPendingPayments();
    // Poll for new payments every 10 seconds
    const interval = setInterval(fetchPendingPayments, 10000);
    return () => clearInterval(interval);
  }, []);

  const handlePaymentApproval = async (paymentId: string, status: 'approved' | 'rejected') => {
    try {
      const res = await fetch('/api/admin/approve-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentId, status })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setPendingPayments(prev => prev.filter(p => p._id !== paymentId));
        
        // Refresh local student users if approved
        if (status === 'approved') {
          const targetPayment = pendingPayments.find(p => p._id === paymentId);
          if (targetPayment) {
            const raw = localStorage.getItem('users');
            if (raw) {
              try {
                const uList = JSON.parse(raw);
                const updated = uList.map((u: any) => {
                  if (u.id === targetPayment.studentId || (u.email && u.email.toLowerCase() === targetPayment.studentEmail.toLowerCase())) {
                    const isYearly = targetPayment.plan.toLowerCase().includes('year');
                    return {
                      ...u,
                      plan: isYearly ? 'yearly' : 'semester',
                      isPremium: isYearly ? true : u.isPremium,
                      paymentStatus: 'paid',
                      telebirrTxnId: targetPayment.transactionId
                    };
                  }
                  return u;
                });
                setStoredUsers(updated);
                localStorage.setItem('users', JSON.stringify(updated));
              } catch (e) {
                console.error(e);
              }
            }
          }
        }
      }
    } catch (err) {
      console.error("Payment approval submission failed:", err);
    }
  };

  // Student Messaging Desk and helpdesk state
  interface StudentThread {
    studentId: string;
    studentName: string;
    messages: any[];
  }

  const [studentThreads, setStudentThreads] = useState<StudentThread[]>([]);
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');

  const loadStudentThreads = () => {
    const list: StudentThread[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('messages_admin_')) {
        const studentId = key.replace('messages_admin_', '');
        try {
          const raw = localStorage.getItem(key);
          const messagesParsed = raw ? JSON.parse(raw) : [];
          // Grab the student profile info if stored
          const studentProfile = localStorage.getItem('active_student_user') || sessionStorage.getItem('active_student_user');
          const usersRaw = localStorage.getItem('users');
          let studentName = `Student (${studentId})`;

          let dbUser: any = null;
          if (usersRaw) {
            try {
              const users = JSON.parse(usersRaw);
              dbUser = users.find((u: any) => u.id === studentId || u.email.toLowerCase() === studentId.toLowerCase());
            } catch (err) {
              console.error(err);
            }
          }

          if (dbUser) {
            studentName = dbUser.name;
          } else if (studentProfile) {
            try {
              const parsedName = JSON.parse(studentProfile);
              if (parsedName.id === studentId || parsedName.email === studentId) {
                studentName = parsedName.name;
              }
            } catch (err) {
              console.error(err);
            }
          }

          if (studentName.startsWith('Student ') && messagesParsed.length > 0) {
            const userMsg = messagesParsed.find((m: any) => m.isMe);
            if (userMsg && userMsg.sender && userMsg.sender !== 'You') {
              studentName = userMsg.sender;
            }
          }
          list.push({
            studentId,
            studentName,
            messages: messagesParsed
          });
        } catch (e) {
          console.error(e);
        }
      }
    }

    setStudentThreads(list);
    if (list.length > 0 && !selectedThreadId) {
      setSelectedThreadId(list[0].studentId);
    }
  };

  useEffect(() => {
    loadStudentThreads();
  }, [adminTab]);

  const handleSendAdminReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText || !selectedThreadId) return;

    const threadKey = `messages_admin_${selectedThreadId}`;
    const raw = localStorage.getItem(threadKey);
    let messagesList: any[] = raw ? JSON.parse(raw) : [];

    const newReply = {
      id: Date.now(),
      sender: 'Admin',
      text: replyText,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      senderAvatar: 'admin',
      isMe: false
    };

    messagesList.push(newReply);
    localStorage.setItem(threadKey, JSON.stringify(messagesList));
    setReplyText('');
    loadStudentThreads();
  };

  const appendNotificationToAdminMessages = (title: string, message: string) => {
    const keysToUpdate: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('messages_admin_')) {
        keysToUpdate.push(key);
      }
    }
    
    // Always include these keys so they are updated even if not stored yet
    const fallbackKeys = [
      'messages_admin_ibrahim2code@gmail.com'
    ];
    fallbackKeys.forEach(fk => {
      if (!keysToUpdate.includes(fk)) {
        keysToUpdate.push(fk);
      }
    });

    keysToUpdate.forEach(key => {
      try {
        const raw = localStorage.getItem(key);
        const list = raw ? JSON.parse(raw) : [
          {
            id: 1,
            sender: 'Admin',
            text: "Welcome to the Academic Help Desk. Ask me anything. As the course administrator, I am here to review grade profiles, clear syllabus books, or answer registration questions. Your inquiries will be submitted to the Admin portal.",
            time: '10:00 AM',
            senderAvatar: 'admin',
            isMe: false
          }
        ];
        
        list.push({
          id: Date.now() + Math.random(),
          sender: 'Admin',
          text: `📢 NOTICE: ${title}\n\n${message}`,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          senderAvatar: 'admin',
          isMe: false
        });
        
        localStorage.setItem(key, JSON.stringify(list));
      } catch (err) {
        console.error("Error appending notification to message thread:", err);
      }
    });

    loadStudentThreads();
  };

  // States to populate lists from localStorage and high-capacity server dynamically (>2,000 users)
  const [storedUsers, setStoredUsers] = useState<UserType[]>(() => {
    const saved = localStorage.getItem('users');
    return saved ? JSON.parse(saved) : [];
  });
  const [userPage, setUserPage] = useState(1);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState<'all' | 'paid' | 'pending' | 'unpaid'>('all');
  const [totalUsersCount, setTotalUsersCount] = useState(0);
  const [totalUserPages, setTotalUserPages] = useState(1);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);

  const fetchUsersList = async (page = 1, search = '', status = userStatusFilter) => {
    setIsLoadingUsers(true);
    try {
      const statusParam = status === 'all' ? '' : `&status=${status}`;
      const res = await fetch(`/api/admin/users?page=${page}&limit=15&search=${encodeURIComponent(search)}${statusParam}`);
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.users)) {
        setStoredUsers(data.users);
        setTotalUsersCount(data.total || 0);
        setTotalUserPages(data.totalPages || 1);
        setUserPage(data.page || 1);
      }
    } catch (err) {
      console.warn("Failed fetching users from server, falling back to local:", err);
    } finally {
      setIsLoadingUsers(false);
    }
  };

  useEffect(() => {
    if (adminTab === 'users') {
      fetchUsersList(userPage, userSearchQuery, userStatusFilter);
    }
  }, [adminTab, userPage, userStatusFilter]);

  // --- FORM STATES FOR ADMINISTRATIVE ACTION ---

  // 1. Broadcast Notification state
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');
  const [notifType, setNotifType] = useState<'success' | 'info' | 'warning' | 'error'>('info');
  const [notifSuccessBanner, setNotifSuccessBanner] = useState('');

  // Dynamic categories management states
  const [newCatInput, setNewCatInput] = useState('');
  const [catError, setCatError] = useState('');
  const [catSuccess, setCatSuccess] = useState('');
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [editCatValue, setEditCatValue] = useState('');

  // 2. Upload Offline Video state
  const [videoCourseId, setVideoCourseId] = useState<string>(courses[0]?.id?.toString() || '');
  const [videoTitle, setVideoTitle] = useState('');
  const [videoDuration, setVideoDuration] = useState('18:30');
  const [videoFilename, setVideoFilename] = useState('');
  const [videoSuccessBanner, setVideoSuccessBanner] = useState('');
  const [videoDataUrl, setVideoDataUrl] = useState('');
  const [videoUrlOverride, setVideoUrlOverride] = useState('');
  const [selectedVideoFile, setSelectedVideoFile] = useState<File | null>(null);
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);

  // 3. Upload Material Assets state
  const [matCourseId, setMatCourseId] = useState<string>(courses[0]?.id?.toString() || '');
  const [matName, setMatName] = useState('');
  const [matSize, setMatSize] = useState('3.4 MB');
  const [matType, setMatType] = useState<'pdf' | 'doc' | 'zip' | 'figma'>('pdf');
  const [matSuccessBanner, setMatSuccessBanner] = useState('');
  const [matContent, setMatContent] = useState('');
  const [uploadedFileUrl, setUploadedFileUrl] = useState('');
  const [selectedMaterialFile, setSelectedMaterialFile] = useState<File | null>(null);
  const [isUploadingMaterial, setIsUploadingMaterial] = useState(false);

  const [isDraggingVideo, setIsDraggingVideo] = useState(false);
  const [isDraggingMaterial, setIsDraggingMaterial] = useState(false);

  const handleVideoFileChange = (file: File | null) => {
    if (!file) return;
    setSelectedVideoFile(file);
    setVideoFilename(file.name);
    if (!videoTitle) {
      const cleanTitle = file.name
        .replace(/\.[^/.]+$/, "")
        .split(/[_-]+/)
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
      setVideoTitle(cleanTitle);
    }

    // Instant local object URL for instant preview
    try {
      const previewUrl = URL.createObjectURL(file);
      setVideoDataUrl(previewUrl);
    } catch (e) {
      // fallback
    }
  };

  const handleMaterialFileChange = (file: File | null) => {
    if (!file) return;
    setSelectedMaterialFile(file);
    setMatName(file.name);
    const sizeInMB = (file.size / (1024 * 1024)).toFixed(1);
    setMatSize(`${sizeInMB} MB`);
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (ext === 'pdf') setMatType('pdf');
    else if (ext === 'doc' || ext === 'docx') setMatType('doc');
    else if (ext === 'zip' || ext === 'rar') setMatType('zip');
    else if (ext === 'fig' || ext === 'sketch') setMatType('figma');
    else setMatType('pdf');

    // Instant local object URL for instant preview
    try {
      const previewUrl = URL.createObjectURL(file);
      setUploadedFileUrl(previewUrl);
    } catch (e) {
      // fallback
    }

    // 2. Read text contents for Read & Listen Speech Synthesizer if text format
    if (file.type.includes('text') || ext === 'txt' || ext === 'md' || ext === 'json' || ext === 'js' || ext === 'ts') {
      const textReader = new FileReader();
      textReader.onload = (e) => {
        const textResult = e.target?.result;
        if (typeof textResult === 'string') {
          setMatContent(textResult);
        }
      };
      textReader.readAsText(file);
    } else {
      const sansExtName = file.name.replace(/\.[^/.]+$/, "");
      setMatContent(`Course Resource: ${file.name} (Curriculum Study Guide)
This uploaded document contains the high-value curriculum syllabus chapter contents for studying "${sansExtName}".

Key Chapters and Practical Guides:
1. Architectural structure and system prerequisites.
2. Production methods, configuration parameters, and execution rules.
3. Troubleshooting common bottlenecks, performance profiling, and optimization tips.
4. Laboratory review exercises to reinforce mastery of course competencies.

Students should read through the full document section-by-section and register completed logs inside their Student Profile to earn full offline syllabus credit (+75 XP).`);
    }
  };

  // Course configuration creation states
  const [newCourseTitle, setNewCourseTitle] = useState('');
  const [newCourseCategory, setNewCourseCategory] = useState('development');
  const [newCourseDesc, setNewCourseDesc] = useState('');
  const [newCourseInstructor, setNewCourseInstructor] = useState('Sarah Johnson');
  const [newCoursePrice, setNewCoursePrice] = useState('$49.99');
  const [courseAddSuccess, setCourseAddSuccess] = useState('');

  // Student roster creation/mgmt states
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentEmail, setNewStudentEmail] = useState('');
  const [newStudentUniId, setNewStudentUniId] = useState('');
  const [newStudentAge, setNewStudentAge] = useState('21');
  const [newStudentPhone, setNewStudentPhone] = useState('+251 9');
  const [newStudentPlan, setNewStudentPlan] = useState<'yearly' | 'semester'>('yearly');
  const [newStudentInstructor, setNewStudentInstructor] = useState('Ibrahim Mohammed');
  const [newStudentStatus, setNewStudentStatus] = useState<'paid' | 'pending' | 'unpaid'>('paid');
  const [newStudentCourses, setNewStudentSelectedCourses] = useState<number[]>([]);
  const [studentAddSuccess, setStudentAddSuccess] = useState('');
  const [studentAddError, setStudentAddError] = useState('');
  const [studentToDelete, setStudentToDelete] = useState<{ id: string; name: string } | null>(null);

  const handleToggleApproveStudent = async (student: UserType) => {
    const nextStatus = student.paymentStatus === 'paid' ? 'unpaid' : 'paid';
    try {
      await fetch('/api/users/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid: student.uid || student.id,
          paymentStatus: nextStatus,
          plan: student.plan || (nextStatus === 'paid' ? 'yearly' : 'none')
        })
      });
      fetchUsersList(userPage, userSearchQuery);
    } catch (err) {
      console.error("Error toggling approval:", err);
    }
  };

  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    setStudentAddSuccess('');
    setStudentAddError('');

    if (!newStudentName.trim()) {
      setStudentAddError('Please enter a valid student name.');
      return;
    }
    if (!newStudentEmail.trim() || !newStudentEmail.includes('@')) {
      setStudentAddError('Please enter a valid student email address.');
      return;
    }

    const emailExists = storedUsers.some(u => u.email.toLowerCase() === newStudentEmail.toLowerCase().trim());
    if (emailExists) {
      setStudentAddError('A student with this email address is already registered.');
      return;
    }

    const newStudentId = `student-${Date.now()}`;
    const generatedUniId = newStudentUniId.trim() || `ETS-${Math.floor(1000 + Math.random() * 9000)}/16`;
    const newStudent: UserType = {
      id: newStudentId,
      uid: newStudentId,
      name: newStudentName.trim(),
      email: newStudentEmail.toLowerCase().trim(),
      uniId: generatedUniId,
      age: Number(newStudentAge) || 21,
      phone: newStudentPhone.trim() || '+251 911 000000',
      plan: newStudentPlan,
      instructorName: newStudentPlan === 'semester' ? newStudentInstructor : undefined,
      paymentStatus: newStudentStatus,
      paidAmount: newStudentPlan === 'yearly' ? 500 : 200,
      isPremium: newStudentPlan === 'yearly',
      avatar: newStudentName.trim(),
      role: 'student',
      joinedDate: new Date().toISOString().split('T')[0],
      enrolledCourseIds: newStudentCourses,
      courseProgress: newStudentCourses.reduce((acc, cid) => {
        acc[cid] = { completedLessonIds: [] };
        return acc;
      }, {} as { [courseId: number]: { completedLessonIds: number[] } }),
      gpaCourses: []
    };

    const updatedUsers = [...storedUsers, newStudent];
    localStorage.setItem('users', JSON.stringify(updatedUsers));
    setStoredUsers(updatedUsers);

    // Persist to server data/users.json
    fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: newStudentName.trim(),
        email: newStudentEmail.toLowerCase().trim(),
        uniId: generatedUniId,
        age: Number(newStudentAge) || 21,
        phone: newStudentPhone.trim() || '+251 911 000000',
        plan: newStudentPlan,
        instructorName: newStudentPlan === 'semester' ? newStudentInstructor : undefined
      })
    }).then(async () => {
      if (newStudentStatus === 'paid') {
        await fetch('/api/users/update', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            uid: newStudentId,
            paymentStatus: 'paid'
          })
        });
      }
      fetchUsersList(userPage, userSearchQuery);
    }).catch(e => console.warn("Sync error:", e));

    setNewStudentName('');
    setNewStudentEmail('');
    setNewStudentUniId('');
    setNewStudentPhone('+251 9');
    setNewStudentSelectedCourses([]);
    setStudentAddSuccess(`Student ${newStudent.name} (${generatedUniId}) successfully registered in roster cohort!`);

    setTimeout(() => {
      setStudentAddSuccess('');
    }, 4000);
  };

  const handleConfirmDeleteStudent = async () => {
    if (!studentToDelete) return;
    try {
      await fetch('/api/admin/users/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: studentToDelete.id })
      });
    } catch (err) {
      console.warn("Delete user server error:", err);
    }
    const updatedUsers = storedUsers.filter(u => u.id !== studentToDelete.id);
    localStorage.setItem('users', JSON.stringify(updatedUsers));
    setStoredUsers(updatedUsers);
    setStudentToDelete(null);
    fetchUsersList(userPage, userSearchQuery);
  };

  // Submit Broadcast notification
  const handleSendNotification = (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifTitle || !notifMessage) return;

    const newNoti: Notification = {
      id: Date.now(),
      title: notifTitle,
      message: notifMessage,
      type: notifType,
      time: 'Just now',
      read: false
    };

    const updatedNotifications = [newNoti, ...notifications];
    onUpdateNotifications(updatedNotifications);
    
    // Also append this notification to all student message threads
    appendNotificationToAdminMessages(notifTitle, notifMessage);

    // clear input
    setNotifTitle('');
    setNotifMessage('');
    setNotifSuccessBanner('Instant alert broadcasted and pushed to student views successfully!');
    setTimeout(() => setNotifSuccessBanner(''), 4000);
  };

  // Automatically sync videoCourseId and matCourseId with available courses
  useEffect(() => {
    if (courses && courses.length > 0) {
      if (!videoCourseId || !courses.some(c => String(c.id) === String(videoCourseId))) {
        setVideoCourseId(String(courses[0].id));
      }
      if (!matCourseId || !courses.some(c => String(c.id) === String(matCourseId))) {
        setMatCourseId(String(courses[0].id));
      }
    }
  }, [courses]);

  // Submit Upload offline video
  const handleUploadOfflineVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoTitle || (!videoFilename && !videoUrlOverride && !selectedVideoFile)) return;
    if (!courses || courses.length === 0) return;

    setIsUploadingVideo(true);

    try {
      const selectedId = videoCourseId || String(courses[0].id);
      const targetCourse = courses.find(c => String(c.id) === String(selectedId)) || courses[0];

      let finalVideoUrl = videoUrlOverride.trim();

      // If a physical video file was picked, upload it to the server disk
      if (!finalVideoUrl && selectedVideoFile) {
        try {
          const formData = new FormData();
          formData.append('file', selectedVideoFile);
          const uploadRes = await fetch('/api/courses/upload-asset', {
            method: 'POST',
            body: formData
          });
          const uploadData = await uploadRes.json();
          if (uploadData.success && uploadData.fileUrl) {
            finalVideoUrl = uploadData.fileUrl;
          }
        } catch (uploadErr) {
          console.warn('Could not upload physical video to server:', uploadErr);
        }
      }

      // If still no direct URL, use working fallback stream or custom URL
      if (!finalVideoUrl) {
        finalVideoUrl = videoDataUrl || 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4';
      }

      const newLesson: Lesson = {
        id: Date.now(),
        title: videoTitle.trim(),
        duration: videoDuration.trim() || '18:30',
        videoUrl: finalVideoUrl,
        completed: false,
        isOfflineVideo: true
      };

      const updatedCourses = courses.map(course => {
        if (String(course.id) === String(targetCourse.id)) {
          return {
            ...course,
            lessons: [...(course.lessons || []), newLesson]
          };
        }
        return course;
      });

      // Update state and write to courses ledger
      onUpdateCourses(updatedCourses);

      // Atomic call to backend persistence
      try {
        await fetch('/api/courses/add-lesson', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            courseId: targetCourse.id,
            lesson: newLesson
          })
        });
      } catch (err) {
        console.warn('Backend add-lesson sync fallback:', err);
      }

      // Also send an automated broadcast notifying students about this!
      const automatedNoti: Notification = {
        id: Date.now() + 1,
        title: '🛡️ Admin Dispatch: New Offline Lecture',
        message: `System Admin dispatched offline lecture "${videoTitle}" to course "${targetCourse.title}". Watch now!`,
        type: 'success',
        time: 'Just now',
        read: false
      };
      onUpdateNotifications([automatedNoti, ...notifications]);
      appendNotificationToAdminMessages(automatedNoti.title, automatedNoti.message);

      setVideoTitle('');
      setVideoFilename('');
      setVideoDataUrl('');
      setVideoUrlOverride('');
      setSelectedVideoFile(null);
      setVideoSuccessBanner(`Video Lecture "${videoTitle}" successfully uploaded & saved to "${targetCourse.title}"! Ready for students.`);
      setTimeout(() => setVideoSuccessBanner(''), 5000);
    } catch (err: any) {
      console.error('Error uploading video:', err);
      setVideoSuccessBanner('Error saving video. Please verify connection.');
    } finally {
      setIsUploadingVideo(false);
    }
  };

  // Submit Upload material asset
  const handleUploadMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matName && !selectedMaterialFile) return;
    if (!courses || courses.length === 0) return;

    setIsUploadingMaterial(true);

    try {
      const selectedId = matCourseId || String(courses[0].id);
      const targetCourse = courses.find(c => String(c.id) === String(selectedId)) || courses[0];

      let finalDownloadUrl = uploadedFileUrl;

      // Upload file to server disk if physical file selected
      if (selectedMaterialFile) {
        try {
          const formData = new FormData();
          formData.append('file', selectedMaterialFile);
          const uploadRes = await fetch('/api/courses/upload-asset', {
            method: 'POST',
            body: formData
          });
          const uploadData = await uploadRes.json();
          if (uploadData.success && uploadData.fileUrl) {
            finalDownloadUrl = uploadData.fileUrl;
          }
        } catch (uploadErr) {
          console.warn('Could not upload material asset to server:', uploadErr);
        }
      }

      const finalName = matName.trim() || selectedMaterialFile?.name || 'Curriculum_Resource.pdf';
      const sansExtName = finalName.replace(/\.[^/.]+$/, "");

      const finalContent = matContent.trim() || `Course Resource: ${finalName} (Curriculum Study Guide)
This uploaded document contains the high-value curriculum syllabus chapter contents for studying "${sansExtName}".

Key Chapters and Practical Guides:
1. Core fundamentals, terminology, and system architecture.
2. Step-by-step methodologies and practical exercises for offline study.
3. Industry-standard workflows designed to complement active course lectures.
4. Laboratory review exercises to reinforce mastery of "${targetCourse.title}".

Please read through the full document section-by-section and register completed logs inside your Student Profile to receive your dynamic game points score (+75 XP).`;

      const newMaterial: Material = {
        id: Date.now(),
        name: finalName,
        size: matSize || '3.5 MB',
        type: matType,
        content: finalContent,
        downloadUrl: finalDownloadUrl
      };

      const updatedCourses = courses.map(course => {
        if (String(course.id) === String(targetCourse.id)) {
          return {
            ...course,
            materials: [...(course.materials || []), newMaterial]
          };
        }
        return course;
      });

      onUpdateCourses(updatedCourses);

      // Atomic call to backend persistence
      try {
        await fetch('/api/courses/add-material', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            courseId: targetCourse.id,
            material: newMaterial
          })
        });
      } catch (err) {
        console.warn('Backend add-material sync fallback:', err);
      }

      const automatedNoti: Notification = {
        id: Date.now() + 1,
        title: '🛡️ Admin Dispatch: Course Assets Added',
        message: `System Admin uploaded resource asset file "${finalName}" to course "${targetCourse.title}".`,
        type: 'info',
        time: 'Just now',
        read: false
      };
      onUpdateNotifications([automatedNoti, ...notifications]);
      appendNotificationToAdminMessages(automatedNoti.title, automatedNoti.message);

      setMatName('');
      setMatContent('');
      setUploadedFileUrl('');
      setSelectedMaterialFile(null);
      setMatSuccessBanner(`Material file "${finalName}" successfully uploaded & saved to "${targetCourse.title}"! Students can download and read it.`);
      setTimeout(() => setMatSuccessBanner(''), 5000);
    } catch (err: any) {
      console.error('Error uploading material:', err);
      setMatSuccessBanner('Error saving material. Please verify connection.');
    } finally {
      setIsUploadingMaterial(false);
    }
  };

  // Sync and enforce course categories selection bounds
  useEffect(() => {
    if (categories && categories.length > 0 && !categories.includes(newCourseCategory)) {
      setNewCourseCategory(categories[0]);
    }
  }, [categories]);

  // 1. Add category tag
  const handleAddCategory = () => {
    const trimmed = newCatInput.trim().toLowerCase();
    if (!trimmed) return;

    if (categories.some(c => c.toLowerCase() === trimmed)) {
      setCatError('Category tag already exists!');
      setCatSuccess('');
      return;
    }

    const updated = [...categories, trimmed];
    onUpdateCategories(updated);
    setNewCatInput('');
    setCatError('');
    setCatSuccess('Category tag added successfully!');
    setTimeout(() => setCatSuccess(''), 3000);
  };

  // 2. Save edited category tag (rename) & migration for any currently connected courses
  const handleSaveEditCategory = (oldCat: string) => {
    const trimmed = editCatValue.trim().toLowerCase();
    if (!trimmed) {
      setEditingCategory(null);
      return;
    }

    if (trimmed === oldCat.toLowerCase()) {
      setEditingCategory(null);
      return;
    }

    if (categories.some(c => c.toLowerCase() === trimmed && c.toLowerCase() !== oldCat.toLowerCase())) {
      alert('A category tag with that name already exists!');
      return;
    }

    // Rename the tag in categories list
    const updatedCategories = categories.map(c => c.toLowerCase() === oldCat.toLowerCase() ? trimmed : c);
    onUpdateCategories(updatedCategories);

    // Update any courses currently carrying this category tag!
    const updatedCourses = courses.map(course => {
      if (course.category.toLowerCase() === oldCat.toLowerCase()) {
        return { ...course, category: trimmed };
      }
      return course;
    });
    
    onUpdateCourses(updatedCourses);
    setEditingCategory(null);
    setCatSuccess('Category tag renamed and courses compiled successfully!');
    setTimeout(() => setCatSuccess(''), 3000);
  };

  // 3. Delete category tag and safety re-assign or warning list
  const handleDeleteCategoryTag = (catToDelete: string) => {
    if (categories.length <= 1) {
      alert('You cannot delete the last remaining category tag!');
      return;
    }

    const linkedCourses = courses.filter(c => c.category.toLowerCase() === catToDelete.toLowerCase());
    if (linkedCourses.length > 0) {
      const confirmDelete = window.confirm(
        `Warning: There are ${linkedCourses.length} active courses linked with "${catToDelete}". If you proceed, these courses will be re-assigned to "${categories.find(c => c.toLowerCase() !== catToDelete.toLowerCase())}". Do you want to proceed?`
      );
      if (!confirmDelete) return;
    }

    // Filter categories list
    const remainingCats = categories.filter(c => c.toLowerCase() !== catToDelete.toLowerCase());
    onUpdateCategories(remainingCats);

    // Re-assign course categories to first available remaining category
    const fallbackCategory = remainingCats[0];
    const updatedCourses = courses.map(course => {
      if (course.category.toLowerCase() === catToDelete.toLowerCase()) {
        return { ...course, category: fallbackCategory };
      }
      return course;
    });

    onUpdateCourses(updatedCourses);
    setCatSuccess('Category tag successfully deleted and courses re-assigned!');
    setTimeout(() => setCatSuccess(''), 3000);
  };

  // Create new course catalog
  const handleCreateCourse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCourseTitle || !newCourseDesc) return;

    const freshCourse: Course = {
      id: Date.now(),
      title: newCourseTitle,
      category: newCourseCategory,
      description: newCourseDesc,
      instructor: newCourseInstructor,
      instructorBio: `Instructor of ${newCourseCategory} topics.`,
      rating: 4.8,
      students: 0,
      color: newCourseCategory === 'design' ? 'orange' : 'blue',
      price: newCoursePrice,
      lessons: [
        { id: Date.now() + 10, title: 'Course Overview & Introduction', duration: '12:15', videoUrl: 'intro.mp4', isOfflineVideo: true }
      ],
      materials: [
        { id: Date.now() + 20, name: 'Syllabus Guide sheet.pdf', size: '1.2 MB', type: 'pdf' }
      ]
    };

    onUpdateCourses([...courses, freshCourse]);
    setNewCourseTitle('');
    setNewCourseDesc('');
    setCourseAddSuccess(`Course catalog detail for "${newCourseTitle}" created successfully!`);
    setTimeout(() => setCourseAddSuccess(''), 4000);
  };

  // Delete course
  const handleDeleteCourse = (id: number) => {
    const updated = courses.filter(c => c.id !== id);
    onUpdateCourses(updated);
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-100/30 dark:bg-neutral-950 font-sans text-slate-950 dark:text-zinc-100 select-none">
      
      {/* Sidebar Navigation Panel for Admin */}
      <aside className={`w-full md:w-64 flex flex-col justify-between shrink-0 h-screen geom-sidebar ${mobileMenuOpen ? 'fixed inset-0 z-40 flex' : 'hidden md:flex'}`}>
        
        <div>
          {/* Brand header */}
          <div className="p-6 pb-4 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <img 
                src="/logo.png" 
                alt="AduLearn" 
                className="h-8 w-8 rounded-lg object-contain shadow-md" 
              />
              <span className="font-display font-bold text-xl tracking-tight text-white">Admin Hub</span>
            </div>
            
            <button 
              onClick={() => setMobileMenuOpen(false)}
              className="md:hidden text-slate-400 p-1 rounded-lg hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="p-4 mx-3 my-2 bg-slate-800/50 dark:bg-zinc-900/50 rounded-xl border border-slate-800/80">
            <div className="flex items-center gap-3">
              <div className={`h-8 w-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${isSuperAdmin ? 'bg-amber-500 text-slate-950 font-black' : 'bg-indigo-600 text-white'}`}>
                {isSuperAdmin ? 'SUP' : 'ADM'}
              </div>
              <div className="min-w-0">
                <span className="font-bold text-xs text-amber-400 block truncate">
                  {isSuperAdmin ? 'Super Administrator' : (currentInstructor?.name || currentUser.name || 'Course Adder')}
                </span>
                <span className="text-[9px] text-zinc-400 dark:text-zinc-500 font-mono tracking-wider">
                  {isSuperAdmin ? 'MASTER ALL-ACCESS' : 'COURSE ADDER • ASSIGNED ONLY'}
                </span>
              </div>
            </div>
          </div>

          {/* Admin Navigation Nav list */}
          <nav className="p-3.5 space-y-1 text-sm font-medium">
            <button 
              type="button"
              onClick={() => { setAdminTab('dashboard'); setMobileMenuOpen(false); }}
              className={adminTab === 'dashboard' ? 'w-full flex items-center gap-3 px-3.5 py-2.5 bg-amber-500/20 text-amber-400 rounded-lg font-semibold border border-amber-500/30 transition-all cursor-pointer' : 'geom-nav-inactive'}
            >
              <span className="flex items-center gap-3">
                <LayoutDashboard className="h-4.5 w-4.5" /> Dashboard Overview
              </span>
            </button>

            <button 
              type="button"
              onClick={() => { setAdminTab('courses'); setMobileMenuOpen(false); }}
              className={adminTab === 'courses' ? 'w-full flex items-center justify-between px-3.5 py-2.5 bg-amber-500/20 text-amber-400 rounded-lg font-semibold border border-amber-500/30 transition-all cursor-pointer' : 'geom-nav-inactive'}
            >
              <span className="flex items-center gap-3">
                <BookOpen className="h-4.5 w-4.5" /> Course Management
              </span> 
              <span className="font-mono text-[9px] font-bold px-1.5 py-0.5 bg-amber-550/20 border border-amber-500/35 rounded text-amber-400">
                {courses.length}
              </span>
            </button>

            <button 
              type="button"
              onClick={() => { setAdminTab('payments'); setMobileMenuOpen(false); }}
              className={adminTab === 'payments' ? 'w-full flex items-center justify-between px-3.5 py-2.5 bg-amber-500/20 text-amber-400 rounded-lg font-semibold border border-amber-500/30 transition-all cursor-pointer' : 'geom-nav-inactive'}
            >
              <span className="flex items-center gap-3">
                <Receipt className="h-4.5 w-4.5" /> {isSuperAdmin ? 'All Payment Approvals' : 'My Payment Approvals'}
              </span>
              {visiblePayments.length > 0 ? (
                <span className="font-mono text-[9px] font-bold px-1.5 py-0.5 bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded-full animate-pulse">
                  {visiblePayments.length}
                </span>
              ) : (
                <span className="font-mono text-[9px] font-medium px-1.5 py-0.5 bg-slate-800 text-slate-400 rounded">
                  0
                </span>
              )}
            </button>

            {/* SUPER ADMIN MASTER SECTIONS */}
            {isSuperAdmin && (
              <>
                <div className="pt-3 pb-1 px-3">
                  <span className="text-[10px] font-mono uppercase font-bold text-amber-500/80 tracking-wider">
                    Super Admin Master
                  </span>
                </div>

                <button 
                  type="button"
                  onClick={() => { setAdminTab('users'); setMobileMenuOpen(false); }}
                  className={adminTab === 'users' ? 'w-full flex items-center gap-3 px-3.5 py-2.5 bg-amber-500/20 text-amber-400 rounded-lg font-semibold border border-amber-500/30 transition-all cursor-pointer' : 'geom-nav-inactive'}
                >
                  <span className="flex items-center gap-3">
                    <Users className="h-4.5 w-4.5" /> Student Roster
                  </span>
                </button>

                <button 
                  type="button"
                  onClick={() => { setAdminTab('messages'); setMobileMenuOpen(false); }}
                  className={adminTab === 'messages' ? 'w-full flex items-center justify-between px-3.5 py-2.5 bg-amber-500/20 text-amber-400 rounded-lg font-semibold border border-amber-500/30 transition-all cursor-pointer' : 'geom-nav-inactive'}
                >
                  <span className="flex items-center gap-3">
                    <MessageSquare className="h-4.5 w-4.5" /> Student Inquiries
                  </span>
                  <span className="font-mono text-[9px] font-bold px-1.5 py-0.5 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded">
                    Active
                  </span>
                </button>

                <button 
                  type="button"
                  onClick={() => { setAdminTab('instructors'); setMobileMenuOpen(false); }}
                  className={adminTab === 'instructors' ? 'w-full flex items-center justify-between px-3.5 py-2.5 bg-amber-500/20 text-amber-400 rounded-lg font-semibold border border-amber-500/30 transition-all cursor-pointer' : 'geom-nav-inactive'}
                >
                  <span className="flex items-center gap-3">
                    <Crown className="h-4.5 w-4.5 text-amber-400" />
                    <span>Lecturers & Admins</span>
                  </span>
                  <span className="font-mono text-[9px] font-bold px-1.5 py-0.5 bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 rounded">
                    {instructorsList.length}
                  </span>
                </button>

                <button 
                  type="button"
                  onClick={() => { setAdminTab('database'); setMobileMenuOpen(false); }}
                  className={adminTab === 'database' ? 'w-full flex items-center justify-between px-3.5 py-2.5 bg-cyan-500/20 text-cyan-400 rounded-lg font-semibold border border-cyan-500/30 transition-all cursor-pointer' : 'geom-nav-inactive'}
                >
                  <span className="flex items-center gap-3">
                    <Database className="h-4.5 w-4.5 text-cyan-400" />
                    <span>PostgreSQL 18</span>
                  </span>
                  <span className="font-mono text-[9px] font-bold px-1.5 py-0.5 bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 rounded">
                    PG 18
                  </span>
                </button>
              </>
            )}
          </nav>
        </div>

        {/* Admin Logout button */}
        <div className="p-4 border-t border-slate-800">
          <div className="p-3 bg-slate-950/40 border border-slate-800/40 text-[9px] text-zinc-400 font-mono tracking-tight leading-normal mb-3 rounded-xl select-none">
            🔒 SESSION STATUS: {isSuperAdmin ? 'SUPER_ADMIN_ROOT' : 'COURSE_ADDER_ADM'} <br />
            🌱 AUTHORITY: {isSuperAdmin ? 'ALL_ADMINS_MASTER' : 'ASSIGNED_MODULES'}
          </div>
          <button 
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-red-400 font-bold hover:bg-rose-950/20 text-sm transition-all cursor-pointer"
          >
            <LogOut className="h-4.5 w-4.5" /> Exit Organizer
          </button>
        </div>

      </aside>

      {/* Main Administrative Action Screen Viewport */}
      <main className="flex-1 min-w-0 flex flex-col relative">
        
        {/* Header toolbar */}
        <header className="sticky top-0 z-20 glass-panel border-b border-slate-250 dark:border-zinc-850 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden text-slate-600 dark:text-zinc-300 p-1.5 border border-slate-200 dark:border-zinc-800 rounded-lg"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="font-display font-medium text-lg text-slate-900 dark:text-white flex items-center gap-2">
              <span className="text-amber-600 dark:text-amber-500 uppercase font-mono text-xs tracking-widest bg-amber-500/15 px-2.5 py-0.5 rounded-lg border border-amber-500/30 font-semibold select-none">Admin Area</span>
              <span className="text-zinc-400">/</span>
              <span className="text-sm font-semibold text-slate-700 dark:text-zinc-300">
                {adminTab === 'instructors' ? 'Course Adders & Super Admin' : 'Management Panel'}
              </span>
            </h1>
          </div>

          <div className="flex items-center gap-3 font-mono text-xs">
            {isSuperAdmin && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-gradient-to-r from-amber-500 to-indigo-600 text-white font-bold text-[10px] shadow-sm select-none">
                <Crown className="h-3 w-3" />
                <span>SUPER ADMIN</span>
              </span>
            )}
            <span className="px-3 py-1 rounded-xl bg-amber-500 text-white font-bold tracking-wider text-[9px] sm:text-[10px] shadow-sm select-none">
              <span className="hidden sm:inline">● CONTROLLER BROADCAST ONLINE</span>
              <span className="sm:hidden">● ONLINE</span>
            </span>
          </div>
        </header>

        {/* View content panel sheets */}
        <div className="flex-1 p-6 md:p-8 overflow-y-auto max-w-7xl w-full mx-auto space-y-8 select-none">
          
          {/* TAB 1: ADMINISTRATIVE DASHBOARD */}
          {adminTab === 'dashboard' && (
            <div className="space-y-8 animate-fade-in font-sans">
              
              {/* Stats metric dashboard cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                
                <div className="p-5.5 rounded-2xl border border-slate-200 dark:border-zinc-900 bg-white dark:bg-zinc-900 flex flex-col gap-3 shadow-sm select-none">
                  <div className="h-9 w-9 bg-blue-50 dark:bg-blue-950/20 text-blue-600 rounded-xl flex items-center justify-center shrink-0">
                    <Users className="h-4.5 w-4.5" />
                  </div>
                  <div className="text-zinc-400 dark:text-zinc-500 text-[11px] font-bold uppercase tracking-wider">Connected Accounts</div>
                  <div className="text-3xl font-extrabold font-display leading-none text-slate-900 dark:text-white">
                    {storedUsers.length + 1}
                  </div>
                  <div className="text-[10px] text-zinc-400 font-mono">Student users and 1 Administrator</div>
                </div>

                <div className="p-5.5 rounded-2xl border border-slate-200 dark:border-zinc-900 bg-white dark:bg-zinc-900 flex flex-col gap-3 shadow-sm select-none">
                  <div className="h-9 w-9 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center shrink-0">
                    <BookOpen className="h-4.5 w-4.5" />
                  </div>
                  <div className="text-zinc-400 dark:text-zinc-500 text-[11px] font-bold uppercase tracking-wider">Platform Syllabus Catalog</div>
                  <div className="text-3xl font-extrabold font-display leading-none text-slate-900 dark:text-white">
                    {courses.length}
                  </div>
                  <div className="text-[10px] text-zinc-400 font-mono">Managed catalog modules</div>
                </div>

                <div className="p-5.5 rounded-2xl border border-slate-200 dark:border-zinc-900 bg-white dark:bg-zinc-900 flex flex-col gap-3 shadow-sm select-none">
                  <div className="h-9 w-9 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center shrink-0">
                    <TrendingUp className="h-4.5 w-4.5" />
                  </div>
                  <div className="text-zinc-400 dark:text-zinc-500 text-[11px] font-bold uppercase tracking-wider">Broadcasted Alerts</div>
                  <div className="text-3xl font-extrabold font-display leading-none text-slate-900 dark:text-white">
                    {notifications.length}
                  </div>
                  <div className="text-[10px] text-zinc-400 font-mono">Banners deployed on notifications list</div>
                </div>

                <div className="p-5.5 rounded-2xl border border-slate-200 dark:border-zinc-900 bg-white dark:bg-zinc-900 flex flex-col gap-3 shadow-sm select-none">
                  <div className="h-9 w-9 bg-purple-50 text-purple-650 rounded-xl flex items-center justify-center shrink-0">
                    <Video className="h-4.5 w-4.5" />
                  </div>
                  <div className="text-zinc-400 dark:text-zinc-500 text-[11px] font-bold uppercase tracking-wider">Offline Video Lectures</div>
                  <div className="text-3xl font-extrabold font-display leading-none text-slate-900 dark:text-white">
                    {courses.reduce((acc, c) => acc + c.lessons.filter(l => l.isOfflineVideo).length, 0)}
                  </div>
                  <div className="text-[10px] text-zinc-400 font-mono">Dispatched MP4 lessons on ledger</div>
                </div>

              </div>

              {/* THREE MAIN WORKSPACE UPLOAD AND BROADCAST FORMS */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* 1. Send Notification / Broadcast alerts box */}
                <div className="p-6.5 rounded-2xl border border-slate-200 dark:border-zinc-900 bg-white dark:bg-zinc-900 flex flex-col justify-between">
                  <form onSubmit={handleSendNotification} className="space-y-4">
                    <div className="flex items-center gap-2 border-b border-slate-100 dark:border-zinc-800 pb-3 mb-2">
                      <Bell className="h-4.5 w-4.5 text-indigo-500" />
                      <span className="font-display font-bold text-xs uppercase tracking-wide">Deploy Banners & Broadcasts</span>
                    </div>

                    {notifSuccessBanner && (
                      <div className="p-3 rounded-lg bg-indigo-50 text-indigo-700 text-[10px] border border-indigo-150/40 font-bold leading-normal">
                        {notifSuccessBanner}
                      </div>
                    )}

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-zinc-300">Alert Title</label>
                      <input 
                        type="text"
                        required
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-950 border border-slate-250 dark:border-zinc-850 rounded-lg text-xs outline-none focus:border-indigo-500 font-semibold dark:text-white"
                        placeholder="e.g. Server maintenance scheduled"
                        value={notifTitle}
                        onChange={(e) => setNotifTitle(e.target.value)}
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-zinc-300">Cohort Message Dialog</label>
                      <textarea 
                        required
                        rows={3}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-950 border border-slate-250 dark:border-zinc-850 rounded-lg text-xs outline-none focus:border-indigo-500 dark:text-white"
                        placeholder="Write dynamic message alert for all student dashboards..."
                        value={notifMessage}
                        onChange={(e) => setNotifMessage(e.target.value)}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="flex flex-col gap-1">
                        <label className="text-[10px] font-bold text-slate-600 dark:text-zinc-300">Alert Type</label>
                        <select 
                          className="px-2 py-2 bg-slate-50 dark:bg-zinc-950 border border-slate-250 dark:border-zinc-850 rounded-lg text-xs outline-none dark:text-white"
                          value={notifType}
                          onChange={(e: any) => setNotifType(e.target.value)}
                        >
                          <option value="success">Success (Green)</option>
                          <option value="info">Info (Blue)</option>
                          <option value="warning">Warning (Orange)</option>
                          <option value="error">Critical (Red)</option>
                        </select>
                      </div>

                      <div className="flex flex-col gap-1">
                        <label className="text-[10px] font-bold text-slate-600 dark:text-zinc-300">Audiences</label>
                        <select className="px-2 py-2 bg-slate-50 dark:bg-zinc-950 border border-slate-250 dark:border-zinc-850 rounded-lg text-xs outline-none dark:text-white">
                          <option>All Enrolled Students</option>
                        </select>
                      </div>
                    </div>

                    <button 
                      type="submit"
                      className="w-full py-2 bg-indigo-600 dark:bg-indigo-500 text-white hover:bg-indigo-700 text-xs font-bold rounded-lg transition-colors cursor-pointer"
                    >
                      Broadcast System alert
                    </button>
                  </form>
                </div>

                {/* 2. Upload Video form box */}
                <div className="p-6.5 rounded-2xl border border-slate-200 dark:border-zinc-900 bg-white dark:bg-zinc-900 flex flex-col justify-between">
                  <form onSubmit={handleUploadOfflineVideo} className="space-y-4">
                    <div className="flex items-center gap-2 border-b border-slate-100 dark:border-zinc-800 pb-3 mb-2">
                      <Video className="h-4.5 w-4.5 text-amber-500" />
                      <span className="font-display font-bold text-xs uppercase tracking-wide">Compile & Dispatch MP4 Lessons</span>
                    </div>

                    {videoSuccessBanner && (
                      <div className="p-3 rounded-lg bg-orange-50 text-orange-700 text-[10px] border border-orange-150/40 font-bold leading-normal">
                        {videoSuccessBanner}
                      </div>
                    )}

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-zinc-300">Choose syllabus track</label>
                      <select 
                        className="w-full px-2 py-2 bg-slate-50 dark:bg-zinc-950 border border-slate-250 dark:border-zinc-850 rounded-lg text-xs outline-none font-bold dark:text-white cursor-pointer"
                        value={videoCourseId}
                        onChange={(e) => setVideoCourseId(e.target.value)}
                      >
                        {courses.map(course => (
                          <option key={course.id} value={course.id}>{course.title}</option>
                        ))}
                      </select>
                    </div>

                    {/* Drag-and-drop file uploader area for MP4 */}
                    <div 
                      onDragOver={(e) => { e.preventDefault(); setIsDraggingVideo(true); }}
                      onDragLeave={() => setIsDraggingVideo(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDraggingVideo(false);
                        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                          handleVideoFileChange(e.dataTransfer.files[0]);
                        }
                      }}
                      className={`p-4 border-2 border-dashed rounded-xl flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-all ${isDraggingVideo ? 'border-amber-500 bg-amber-500/5' : 'border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-950/45 hover:bg-slate-50 dark:hover:bg-zinc-950'}`}
                      onClick={() => {
                        const fileInput = document.getElementById('videoFileInput');
                        if (fileInput) fileInput.click();
                      }}
                    >
                      <input 
                        type="file"
                        id="videoFileInput"
                        accept="video/mp4"
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files && e.target.files[0]) {
                            handleVideoFileChange(e.target.files[0]);
                          }
                        }}
                      />
                      <Video className="h-6 w-6 text-amber-500 animate-pulse" />
                      <span className="text-[10px] font-bold text-slate-700 dark:text-zinc-200 text-center">
                        {videoFilename ? `✓ Selected: ${videoFilename}` : 'Drag & Drop or click to upload MP4 lesson file'}
                      </span>
                      <span className="text-[8px] text-zinc-400 font-mono">Supports local video (.mp4) format</span>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-zinc-300">Offline Video Title</label>
                      <input 
                        type="text"
                        required
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-950 border border-slate-250 dark:border-zinc-850 rounded-lg text-xs outline-none focus:border-indigo-500 font-semibold dark:text-white"
                        placeholder="e.g. Advanced State Synchronizers"
                        value={videoTitle}
                        onChange={(e) => setVideoTitle(e.target.value)}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="flex flex-col gap-1">
                        <label className="text-[10px] font-bold text-slate-600 dark:text-zinc-300">Duration (m:s)</label>
                        <input 
                          type="text"
                          required
                          className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-950 border border-slate-250 dark:border-zinc-800 rounded-lg text-xs outline-none focus:border-indigo-500 dark:text-white"
                          value={videoDuration}
                          onChange={(e) => setVideoDuration(e.target.value)}
                        />
                      </div>

                      <div className="flex flex-col gap-1">
                        <label className="text-[10px] font-bold text-slate-600 dark:text-zinc-300">MP4 File Name</label>
                        <input 
                          type="text"
                          required
                          className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-950 border border-slate-250 dark:border-zinc-800 rounded-lg text-xs outline-none focus:border-indigo-500 font-mono dark:text-white"
                          placeholder="lecture_state.mp4"
                          value={videoFilename}
                          onChange={(e) => setVideoFilename(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-zinc-300">
                        Video URL / Link Override (Optional)
                      </label>
                      <input 
                        type="text"
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-950 border border-slate-250 dark:border-zinc-800 rounded-lg text-xs outline-none focus:border-indigo-500 font-medium dark:text-white"
                        placeholder="e.g. https://domain.com/movie.mp4"
                        value={videoUrlOverride}
                        onChange={(e) => setVideoUrlOverride(e.target.value)}
                      />
                      <span className="text-[8.5px] text-zinc-400 font-mono">
                        Paste a direct mp4 link here to play an actual video instead of dragging a local file.
                      </span>
                    </div>

                    <button 
                      type="submit"
                      disabled={isUploadingVideo}
                      className="w-full py-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-2"
                    >
                      {isUploadingVideo ? (
                        <>
                          <div className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          <span>Uploading & Compiling MP4...</span>
                        </>
                      ) : (
                        <span>Upload and compile Video</span>
                      )}
                    </button>
                  </form>
                </div>

                {/* 3. Upload Materials form box */}
                <div className="p-6.5 rounded-2xl border border-slate-200 dark:border-zinc-900 bg-white dark:bg-zinc-900 flex flex-col justify-between">
                  <form onSubmit={handleUploadMaterial} className="space-y-4">
                    <div className="flex items-center gap-2 border-b border-slate-100 dark:border-zinc-800 pb-3 mb-2">
                      <FilePlus className="h-4.5 w-4.5 text-emerald-500" />
                      <span className="font-display font-bold text-xs uppercase tracking-wide">Categorize Syllabus Materials</span>
                    </div>

                    {matSuccessBanner && (
                      <div className="p-3 rounded-lg bg-emerald-50 text-emerald-700 text-[10px] border border-emerald-150/40 font-bold leading-normal">
                        {matSuccessBanner}
                      </div>
                    )}

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-zinc-300">Choose syllabus target</label>
                      <select 
                        className="w-full px-2 py-2 bg-slate-50 dark:bg-zinc-950 border border-slate-250 dark:border-zinc-850 rounded-lg text-xs outline-none font-bold dark:text-white cursor-pointer"
                        value={matCourseId}
                        onChange={(e) => setMatCourseId(e.target.value)}
                      >
                        {courses.map(course => (
                          <option key={course.id} value={course.id}>{course.title}</option>
                        ))}
                      </select>
                    </div>

                    {/* Drag-and-drop file uploader area for PDF/DOC/ZIP */}
                    <div 
                      onDragOver={(e) => { e.preventDefault(); setIsDraggingMaterial(true); }}
                      onDragLeave={() => setIsDraggingMaterial(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDraggingMaterial(false);
                        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                          handleMaterialFileChange(e.dataTransfer.files[0]);
                        }
                      }}
                      className={`p-4 border-2 border-dashed rounded-xl flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-all ${isDraggingMaterial ? 'border-emerald-500 bg-emerald-500/5' : 'border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-950/45 hover:bg-slate-50 dark:hover:bg-zinc-950'}`}
                      onClick={() => {
                        const fileInput = document.getElementById('materialFileInput');
                        if (fileInput) fileInput.click();
                      }}
                    >
                      <input 
                        type="file"
                        id="materialFileInput"
                        accept=".pdf,.doc,.docx,.zip,.rar,.fig"
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files && e.target.files[0]) {
                            handleMaterialFileChange(e.target.files[0]);
                          }
                        }}
                      />
                      <FilePlus className="h-6 w-6 text-emerald-500 animate-pulse" />
                      <span className="text-[10px] font-bold text-slate-700 dark:text-zinc-200 text-center">
                        {matName ? `✓ Selected: ${matName}` : 'Drag & Drop or click to upload syllabus materials'}
                      </span>
                      <span className="text-[8px] text-zinc-400 font-mono">Supports PDF, Word, ZIP, Figma files</span>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-zinc-300">Resource File Name</label>
                      <input 
                        type="text"
                        required
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-950 border border-slate-250 dark:border-zinc-855 rounded-lg text-xs outline-none focus:border-indigo-500 font-semibold dark:text-white"
                        placeholder="e.g. Design Principles Slide Deck.pdf"
                        value={matName}
                        onChange={(e) => setMatName(e.target.value)}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="flex flex-col gap-1">
                        <label className="text-[10px] font-bold text-slate-600 dark:text-zinc-300">File size estimate</label>
                        <input 
                          type="text"
                          required
                          className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-950 border border-slate-250 dark:border-zinc-800 rounded-lg text-xs outline-none focus:border-indigo-500 dark:text-white"
                          value={matSize}
                          onChange={(e) => setMatSize(e.target.value)}
                        />
                      </div>

                      <div className="flex flex-col gap-1">
                        <label className="text-[10px] font-bold text-slate-600 dark:text-zinc-300">Format</label>
                        <select 
                          className="px-2 py-2 bg-slate-50 dark:bg-zinc-950 border border-slate-250 dark:border-zinc-800 rounded-lg text-xs outline-none dark:text-white"
                          value={matType}
                          onChange={(e: any) => setMatType(e.target.value)}
                        >
                          <option value="pdf">PDF Document</option>
                          <option value="doc">MS Word DOC</option>
                          <option value="zip">ZIP File Archive</option>
                          <option value="figma">Figma Assets Wireframe</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-zinc-300">
                        Document Text / Study Content (Pasted Text for Speech Synthesizer)
                      </label>
                      <textarea
                        rows={4}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-950 border border-slate-250 dark:border-zinc-800 rounded-lg text-xs outline-none focus:border-emerald-500 font-semibold dark:text-white"
                        placeholder="Paste or write the actual text of the book/document here. Students can use the Read & Listen system to listen to this text read aloud section by section."
                        value={matContent}
                        onChange={(e) => setMatContent(e.target.value)}
                      />
                      <span className="text-[8.5px] text-zinc-400 font-mono">
                        Leave blank to generate simulated core outline summaries.
                      </span>
                    </div>

                    <button 
                      type="submit"
                      disabled={isUploadingMaterial}
                      className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-2"
                    >
                      {isUploadingMaterial ? (
                        <>
                          <div className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          <span>Uploading & Cataloging Material...</span>
                        </>
                      ) : (
                        <span>Post resource package</span>
                      )}
                    </button>
                  </form>
                </div>

              </div>

            </div>
          )}

          {/* TAB 2: COURSE MANAGEMENT DETAILS */}
          {adminTab === 'courses' && (
            <div className="space-y-6 animate-fade-in font-sans">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-250 dark:border-zinc-900 pb-4">
                <div className="flex flex-col gap-1">
                  <h2 className="text-xl font-bold font-display text-slate-900 dark:text-white">Active Syllabus Directories</h2>
                  <p className="text-xs text-slate-500">Edit, structure, or prune active study modules.</p>
                </div>
              </div>

              {/* Create Dynamic Course entry form */}
              <div className="p-6.5 rounded-2xl border border-slate-200/80 dark:border-zinc-900 bg-white dark:bg-zinc-900">
                <form onSubmit={handleCreateCourse} className="space-y-4">
                  <div className="flex items-center gap-2 border-b border-indigo-50 dark:border-zinc-805 pb-3 font-semibold text-xs text-zinc-400 font-mono tracking-widest uppercase mb-2">
                    🎓 Initialize New Course Syllabus
                  </div>

                  {courseAddSuccess && (
                    <div className="p-3 bg-emerald-50 text-emerald-800 border border-emerald-150 rounded-lg text-xs font-semibold">
                      {courseAddSuccess}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="flex flex-col gap-1 w-full">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-zinc-300 uppercase">Syllabus Title</label>
                      <input 
                        type="text"
                        required
                        className="px-3 py-2 bg-slate-50 dark:bg-zinc-950 border border-slate-250 dark:border-zinc-850 rounded-lg text-xs outline-none focus:border-indigo-500 font-semibold dark:text-white"
                        placeholder="e.g. Swift UI iOS Fundamentals"
                        value={newCourseTitle}
                        onChange={(e) => setNewCourseTitle(e.target.value)}
                      />
                    </div>

                    <div className="flex flex-col gap-1 w-full">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-zinc-300 uppercase">Category Tag</label>
                      <select 
                        className="px-2 py-2 bg-slate-50 dark:bg-zinc-950 border border-slate-250 dark:border-zinc-850 rounded-lg text-xs outline-none font-bold dark:text-white capitalize"
                        value={newCourseCategory}
                        onChange={(e) => setNewCourseCategory(e.target.value)}
                      >
                        {categories.map((cat) => (
                          <option key={cat} value={cat.toLowerCase()}>{cat}</option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-col gap-1 w-full">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-zinc-300 uppercase">Instructor Lead</label>
                      <input 
                        type="text"
                        required
                        className="px-3 py-2 bg-slate-50 dark:bg-zinc-950 border border-slate-250 dark:border-zinc-850 rounded-lg text-xs outline-none focus:border-indigo-500 font-semibold dark:text-white"
                        value={newCourseInstructor}
                        onChange={(e) => setNewCourseInstructor(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5 w-full">
                    <label className="text-[10px] font-bold text-slate-600 dark:text-zinc-300 uppercase">Module Description Context</label>
                    <textarea 
                      required
                      className="px-3 py-2 bg-slate-50 dark:bg-zinc-950 border border-slate-250 dark:border-zinc-800 rounded-lg text-xs outline-none focus:border-indigo-500 dark:text-white"
                      placeholder="Write syllabus catalog details..."
                      rows={2}
                      value={newCourseDesc}
                      onChange={(e) => setNewCourseDesc(e.target.value)}
                    />
                  </div>

                  <button 
                    type="submit"
                    className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl cursor-pointer"
                  >
                    Deploy Syllabus Course
                  </button>
                </form>
              </div>

              {/* Dynamic Category Management Panel */}
              <div className="p-6 rounded-2xl border border-slate-200/80 dark:border-zinc-900 bg-white dark:bg-zinc-900">
                <div className="flex items-center gap-2 border-b border-indigo-50 dark:border-zinc-850 pb-3 font-semibold text-xs text-zinc-400 font-mono tracking-widest uppercase mb-4">
                  🏷️ Manage Syllabus Category Tags
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Create/Add New Category Tag */}
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold text-slate-850 dark:text-zinc-200">Add New Category Tag</h3>
                    <div className="flex gap-2">
                      <input 
                        type="text"
                        className="flex-1 px-3 py-2 bg-slate-50 dark:bg-zinc-950 border border-slate-250 dark:border-zinc-850 rounded-lg text-xs outline-none focus:border-indigo-500 font-semibold dark:text-white"
                        placeholder="e.g. cloud security, mathematics"
                        value={newCatInput}
                        onChange={(e) => setNewCatInput(e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={handleAddCategory}
                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg cursor-pointer transition-colors"
                      >
                        Add Tag
                      </button>
                    </div>
                    {catError && (
                      <p className="text-[10px] text-rose-500 font-semibold">{catError}</p>
                    )}
                    {catSuccess && (
                      <p className="text-[10px] text-emerald-600 font-semibold">{catSuccess}</p>
                    )}
                  </div>

                  {/* Right: Existing Dynamic Tags & Controls */}
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold text-slate-850 dark:text-zinc-200">Active Tags list</h3>
                    <div className="flex flex-wrap gap-2">
                      {categories.map((cat) => {
                        const isEditing = editingCategory?.toLowerCase() === cat.toLowerCase();
                        const coursesCount = courses.filter(c => c.category.toLowerCase() === cat.toLowerCase()).length;
                        
                        return (
                          <div 
                            key={cat} 
                            className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50/60 dark:bg-zinc-950/40 text-xs font-semibold text-slate-700 dark:text-zinc-300"
                          >
                            {isEditing ? (
                              <div className="flex items-center gap-1.5">
                                <input 
                                  type="text"
                                  className="w-24 px-2 py-0.5 bg-white dark:bg-zinc-900 border border-slate-300 dark:border-zinc-700 rounded text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                                  value={editCatValue}
                                  onChange={(e) => setEditCatValue(e.target.value)}
                                  autoFocus
                                />
                                <button 
                                  onClick={() => handleSaveEditCategory(cat)}
                                  className="text-emerald-500 hover:text-emerald-600 font-bold text-sm cursor-pointer"
                                  title="Save Rename"
                                >
                                  ✓
                                </button>
                                <button 
                                  onClick={() => setEditingCategory(null)}
                                  className="text-slate-400 hover:text-slate-500 font-bold text-sm cursor-pointer"
                                  title="Cancel"
                                >
                                  ✕
                                </button>
                              </div>
                            ) : (
                              <>
                                <span className="capitalize">{cat}</span>
                                <span className="text-[9.5px] px-1.5 py-0.2 bg-indigo-50/80 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded-full font-mono font-bold">
                                  {coursesCount}
                                </span>
                                <button 
                                  onClick={() => {
                                    setEditingCategory(cat);
                                    setEditCatValue(cat);
                                  }}
                                  className="text-slate-450 hover:text-indigo-600 transition-colors ml-1 cursor-pointer"
                                  title="Edit category tag name"
                                >
                                  <Edit className="h-3 w-3" />
                                </button>
                                <button 
                                  onClick={() => handleDeleteCategoryTag(cat)}
                                  className="text-slate-450 hover:text-rose-500 transition-colors cursor-pointer"
                                  title="Delete category tag"
                                >
                                  <Trash className="h-3 w-3" />
                                </button>
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Display Table directories */}
              <div className="p-6 rounded-2xl border border-slate-200/80 dark:border-zinc-900 bg-white dark:bg-zinc-900">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-700 dark:text-zinc-300">
                    <thead>
                      <tr className="border-b border-slate-150 dark:border-zinc-800 text-[10px] uppercase font-bold text-slate-400 font-mono">
                        <th className="py-3 px-2">Syllabus Course</th>
                        <th className="py-3 px-2">Category</th>
                        <th className="py-3 px-2">Instructor</th>
                        <th className="py-3 px-2">Lessons</th>
                        <th className="py-3 px-2">Materials</th>
                        <th className="py-3 px-2 text-right">Options</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-zinc-850/80 font-sans">
                      {courses.map(course => (
                        <tr key={course.id} className="hover:bg-slate-50/50 dark:hover:bg-zinc-950/40">
                          <td className="py-3.5 px-2 font-bold text-slate-900 dark:text-white max-w-xs truncate">{course.title}</td>
                          <td className="py-3.5 px-2 uppercase font-mono font-bold text-indigo-500">{course.category}</td>
                          <td className="py-3.5 px-2">{course.instructor}</td>
                          <td className="py-3.5 px-2 font-mono text-indigo-600 dark:text-indigo-400 font-bold">{course.lessons.length} mp4s</td>
                          <td className="py-3.5 px-2 font-mono">{course.materials.length} records</td>
                          <td className="py-3.5 px-2 text-right">
                            <button 
                              onClick={() => handleDeleteCourse(course.id)}
                              className="p-1 px-2 border border-rose-300 rounded text-rose-500 hover:bg-rose-50 cursor-pointer text-[10px] font-bold font-mono"
                            >
                              Prune
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          )}

          {/* TAB 4: STUDENT ROSTER */}
          {adminTab === 'users' && (
            <div className="space-y-6 animate-fade-in font-sans">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-zinc-800 pb-4 font-sans">
                <div>
                  <h2 className="text-xl font-bold font-display text-slate-900 dark:text-white flex items-center gap-2">
                    <Users className="h-6 w-6 text-amber-500" />
                    Student Roster & Enrollment Verification
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                    Complete registry of all registered students (approved, pending, or unpaid) with University IDs, contact details, and yearly pass / instructor assignments.
                  </p>
                </div>

                {/* Status Filter Badges */}
                <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-zinc-900 p-1 rounded-xl border border-slate-200 dark:border-zinc-800 text-xs">
                  {(['all', 'paid', 'pending', 'unpaid'] as const).map((filterKey) => (
                    <button
                      key={filterKey}
                      type="button"
                      onClick={() => {
                        setUserStatusFilter(filterKey);
                        setUserPage(1);
                      }}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                        userStatusFilter === filterKey
                          ? 'bg-amber-500 text-white shadow-xs'
                          : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {filterKey === 'all' && 'All Students'}
                      {filterKey === 'paid' && 'Approved (Paid)'}
                      {filterKey === 'pending' && 'Pending Review'}
                      {filterKey === 'unpaid' && 'Unpaid'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                
                {/* Students list on Left */}
                <div className="lg:col-span-8 p-6 rounded-2xl border border-slate-200 dark:border-zinc-900 bg-white dark:bg-zinc-900 font-sans shadow-sm">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-zinc-850 pb-3 mb-4">
                    <div>
                      <div className="font-semibold text-xs text-zinc-400 uppercase tracking-widest font-mono flex items-center gap-2">
                        <span>Cohort Directory</span>
                        <span className="text-[10px] bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 px-2 py-0.5 rounded-full font-bold">
                          {totalUsersCount || storedUsers.length} Students
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Page {userPage} of {totalUserPages} • Showing active registrations
                      </div>
                    </div>

                    {/* Search Box */}
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="Search by ID, name, phone..."
                        value={userSearchQuery}
                        onChange={(e) => {
                          setUserSearchQuery(e.target.value);
                          fetchUsersList(1, e.target.value, userStatusFilter);
                        }}
                        className="w-full sm:w-64 px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 text-xs outline-none focus:border-amber-500 text-slate-800 dark:text-zinc-200"
                      />
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-150 dark:border-zinc-805 text-[10px] font-mono uppercase font-bold text-zinc-400">
                          <th className="py-3 px-2">University ID</th>
                          <th className="py-3 px-2">Student Name & Email</th>
                          <th className="py-3 px-2">Age & Phone</th>
                          <th className="py-3 px-2">Plan / Instructor</th>
                          <th className="py-3 px-2">Approval Status</th>
                          <th className="py-3 px-2 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-zinc-850">
                        {storedUsers.length === 0 && (
                          <tr>
                            <td colSpan={6} className="py-8 text-center text-zinc-400 italic text-xs">
                              {isLoadingUsers ? 'Loading registered students...' : 'No students found matching your criteria.'}
                            </td>
                          </tr>
                        )}

                        {storedUsers.map(user => {
                          const isYearly = (user.plan === 'yearly' || user.isPremium);
                          const isApproved = (user.paymentStatus === 'paid');
                          const isPending = (user.paymentStatus === 'pending');

                          return (
                            <tr key={user.id} className="hover:bg-slate-50/50 dark:hover:bg-zinc-950/40 transition-colors">
                              {/* University ID */}
                              <td className="py-3.5 px-2 font-mono font-bold text-slate-800 dark:text-zinc-200">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-[11px]">
                                  <GraduationCap className="h-3 w-3 text-amber-500" />
                                  {user.uniId || 'ETS-0891/14'}
                                </span>
                              </td>

                              {/* Student Name & Email */}
                              <td className="py-3.5 px-2">
                                <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                                  <span>{user.name}</span>
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-zinc-400 font-mono">
                                  {user.email}
                                </div>
                              </td>

                              {/* Age & Phone */}
                              <td className="py-3.5 px-2">
                                <div className="text-slate-800 dark:text-zinc-200 font-semibold">
                                  {user.age ? `${user.age} yrs` : '21 yrs'}
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-zinc-400 font-mono flex items-center gap-1 mt-0.5">
                                  <Phone className="h-2.5 w-2.5 text-slate-400" />
                                  {user.phone || '+251 911 000000'}
                                </div>
                              </td>

                              {/* Plan / Instructor indication */}
                              <td className="py-3.5 px-2">
                                {isYearly ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                                    <Crown className="h-3 w-3" /> Yearly Pass
                                  </span>
                                ) : (
                                  <div className="space-y-0.5">
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800">
                                      Semester Pass
                                    </span>
                                    <div className="text-[10px] text-slate-600 dark:text-zinc-400 font-medium">
                                      Instructor: <strong className="text-slate-800 dark:text-zinc-200">{user.instructorName || 'Ibrahim Mohammed'}</strong>
                                    </div>
                                  </div>
                                )}
                              </td>

                              {/* Approval Status */}
                              <td className="py-3.5 px-2">
                                {isApproved && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800">
                                    <CheckCircle className="h-3 w-3" /> Approved
                                  </span>
                                )}
                                {isPending && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-300 dark:border-amber-800">
                                    <Clock className="h-3 w-3" /> Pending Review
                                  </span>
                                )}
                                {!isApproved && !isPending && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-300 dark:border-rose-800">
                                    <XCircle className="h-3 w-3" /> Unpaid
                                  </span>
                                )}
                              </td>

                              {/* Actions */}
                              <td className="py-3.5 px-2 text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  {isApproved ? (
                                    <button
                                      type="button"
                                      onClick={() => handleToggleApproveStudent(user)}
                                      className="px-2 py-1 rounded text-[10px] font-bold border border-amber-400/40 text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer"
                                      title="Revoke approval status"
                                    >
                                      Revoke
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => handleToggleApproveStudent(user)}
                                      className="px-2.5 py-1 rounded text-[10px] font-bold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer flex items-center gap-1 shadow-xs"
                                      title="Manually approve this student"
                                    >
                                      <UserCheck className="h-3 w-3" /> Approve
                                    </button>
                                  )}
                                  <button 
                                    onClick={() => setStudentToDelete({ id: user.id, name: user.name })}
                                    className="p-1 border border-rose-300 dark:border-rose-900/50 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer transition-colors"
                                    title="Delete Student"
                                  >
                                    <Trash className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* High Capacity Pagination Bar (> 2,000 Students) */}
                  <div className="flex items-center justify-between pt-4 mt-3 border-t border-slate-100 dark:border-zinc-850 text-xs">
                    <span className="text-slate-400 text-[11px] font-mono">
                      Page {userPage} of {totalUserPages}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={userPage <= 1}
                        onClick={() => {
                          const prev = Math.max(1, userPage - 1);
                          setUserPage(prev);
                          fetchUsersList(prev, userSearchQuery, userStatusFilter);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 disabled:opacity-30 text-slate-700 dark:text-zinc-300 font-semibold cursor-pointer"
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        disabled={userPage >= totalUserPages}
                        onClick={() => {
                          const next = Math.min(totalUserPages, userPage + 1);
                          setUserPage(next);
                          fetchUsersList(next, userSearchQuery, userStatusFilter);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 disabled:opacity-30 text-slate-700 dark:text-zinc-300 font-semibold cursor-pointer"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                </div>

                {/* Register Student form on Right */}
                <div className="lg:col-span-4 p-6 rounded-2xl border border-slate-200 dark:border-zinc-900 bg-white dark:bg-zinc-900 font-sans shadow-sm">
                  <div className="flex flex-col gap-1 border-b border-indigo-50 dark:border-zinc-850 pb-4 mb-4">
                    <h3 className="font-display font-black text-sm text-slate-900 dark:text-white flex items-center gap-2">
                      <GraduationCap className="h-4 w-4 text-amber-500" />
                      Register Cohort Student
                    </h3>
                    <p className="text-[11px] text-slate-500">Add a student with their University ID, age, phone, and plan specification.</p>
                  </div>

                  <form onSubmit={handleAddStudent} className="space-y-3.5 font-sans text-xs">
                    {studentAddSuccess && (
                      <div className="p-3 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-650 dark:text-emerald-400 rounded-xl border border-emerald-150/40 font-bold text-center">
                        ✓ {studentAddSuccess}
                      </div>
                    )}
                    {studentAddError && (
                      <div className="p-3 bg-rose-50 dark:bg-rose-950/20 text-rose-650 dark:text-rose-450 rounded-xl border border-rose-150/40 font-bold text-center">
                        ⚠️ {studentAddError}
                      </div>
                    )}

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-650 dark:text-zinc-350 uppercase">Student Name *</label>
                      <input 
                        type="text"
                        required
                        className="w-full px-3.5 py-2 bg-slate-50/50 dark:bg-zinc-950 border border-slate-250 dark:border-zinc-850 rounded-xl outline-none focus:border-amber-500 font-semibold"
                        placeholder="e.g. Abebe Bikila"
                        value={newStudentName}
                        onChange={(e) => setNewStudentName(e.target.value)}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="flex flex-col gap-1">
                        <label className="text-[10px] font-bold text-slate-650 dark:text-zinc-350 uppercase">University ID *</label>
                        <input 
                          type="text"
                          required
                          className="w-full px-3 py-2 bg-slate-50/50 dark:bg-zinc-950 border border-slate-250 dark:border-zinc-850 rounded-xl outline-none focus:border-amber-500 font-mono font-semibold uppercase"
                          placeholder="ETS-0891/14"
                          value={newStudentUniId}
                          onChange={(e) => setNewStudentUniId(e.target.value)}
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <label className="text-[10px] font-bold text-slate-650 dark:text-zinc-350 uppercase">Age *</label>
                        <input 
                          type="number"
                          min={16}
                          max={90}
                          required
                          className="w-full px-3 py-2 bg-slate-50/50 dark:bg-zinc-950 border border-slate-250 dark:border-zinc-850 rounded-xl outline-none focus:border-amber-500 font-semibold"
                          placeholder="22"
                          value={newStudentAge}
                          onChange={(e) => setNewStudentAge(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-650 dark:text-zinc-350 uppercase">Phone Number *</label>
                      <input 
                        type="tel"
                        required
                        className="w-full px-3.5 py-2 bg-slate-50/50 dark:bg-zinc-950 border border-slate-250 dark:border-zinc-850 rounded-xl outline-none focus:border-amber-500 font-mono"
                        placeholder="+251 911 445566"
                        value={newStudentPhone}
                        onChange={(e) => setNewStudentPhone(e.target.value)}
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-650 dark:text-zinc-350 uppercase">Email Address *</label>
                      <input 
                        type="email"
                        required
                        className="w-full px-3.5 py-2 bg-slate-50/50 dark:bg-zinc-950 border border-slate-250 dark:border-zinc-850 rounded-xl outline-none focus:border-amber-500 font-semibold"
                        placeholder="student@example.com"
                        value={newStudentEmail}
                        onChange={(e) => setNewStudentEmail(e.target.value)}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="flex flex-col gap-1">
                        <label className="text-[10px] font-bold text-slate-650 dark:text-zinc-350 uppercase">Pass Type</label>
                        <select
                          value={newStudentPlan}
                          onChange={(e) => setNewStudentPlan(e.target.value as any)}
                          className="w-full px-2.5 py-2 bg-slate-50/50 dark:bg-zinc-950 border border-slate-250 dark:border-zinc-850 rounded-xl outline-none font-semibold text-xs"
                        >
                          <option value="yearly">👑 Yearly Pass</option>
                          <option value="semester">Semester Pass</option>
                        </select>
                      </div>

                      <div className="flex flex-col gap-1">
                        <label className="text-[10px] font-bold text-slate-650 dark:text-zinc-350 uppercase">Initial Status</label>
                        <select
                          value={newStudentStatus}
                          onChange={(e) => setNewStudentStatus(e.target.value as any)}
                          className="w-full px-2.5 py-2 bg-slate-50/50 dark:bg-zinc-950 border border-slate-250 dark:border-zinc-850 rounded-xl outline-none font-semibold text-xs"
                        >
                          <option value="paid">✓ Approved (Paid)</option>
                          <option value="pending">⏳ Pending Review</option>
                          <option value="unpaid">✗ Unpaid</option>
                        </select>
                      </div>
                    </div>

                    {newStudentPlan === 'semester' && (
                      <div className="flex flex-col gap-1">
                        <label className="text-[10px] font-bold text-slate-650 dark:text-zinc-350 uppercase">Assigned Course Adder</label>
                        <select
                          value={newStudentInstructor}
                          onChange={(e) => setNewStudentInstructor(e.target.value)}
                          className="w-full px-2.5 py-2 bg-slate-50/50 dark:bg-zinc-950 border border-slate-250 dark:border-zinc-850 rounded-xl outline-none font-semibold text-xs"
                        >
                          <option value="Ibrahim Mohammed">Ibrahim Mohammed (Lead Lecturer)</option>
                          <option value="Sarah Johnson">Sarah Johnson</option>
                          <option value="Dr. Michael Chen">Dr. Michael Chen</option>
                        </select>
                      </div>
                    )}

                    <button 
                      type="submit"
                      className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-black font-bold rounded-xl transition-all shadow-md shadow-amber-500/15 cursor-pointer text-center select-none mt-2"
                    >
                      Register Student in Roster
                    </button>
                  </form>
                </div>

              </div>
            </div>
          )}

          {/* TAB 5: STUDENT SUPPORT MESSAGES DESK */}
          {adminTab === 'messages' && (
            <div className="space-y-6 animate-fade-in font-sans">
              <div className="flex flex-col gap-1 border-b border-slate-250 dark:border-zinc-900 pb-4 font-sans font-medium">
                <h2 className="text-xl font-bold font-display text-slate-900 dark:text-white">Student Support Help Desk</h2>
                <p className="text-xs text-slate-500">Review incoming student inquiries from the academic panel and post direct administrator replies.</p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch h-[540px]">
                {/* Students list on Left */}
                <div className="lg:col-span-4 p-4 rounded-2xl border border-slate-200 dark:border-zinc-900 bg-white dark:bg-zinc-900 flex flex-col overflow-hidden">
                  <div className="font-semibold text-xs text-zinc-400 uppercase tracking-widest font-mono border-b border-slate-100 dark:border-zinc-850 pb-3 mb-3">
                    Inquiry Threads
                  </div>
                  <div className="flex-1 overflow-y-auto space-y-2">
                    {studentThreads.length === 0 && (
                      <div className="p-6 text-center text-zinc-400 italic text-xs">
                        No student inquiries submitted yet.
                      </div>
                    )}
                    {studentThreads.map(thread => {
                      const isActive = selectedThreadId === thread.studentId;
                      const lastMessage = thread.messages[thread.messages.length - 1];
                      return (
                        <button
                          key={thread.studentId}
                          onClick={() => setSelectedThreadId(thread.studentId)}
                          className={`w-full p-3 rounded-xl border text-left flex items-start gap-3 transition-colors ${isActive ? 'bg-amber-50/50 dark:bg-amber-950/20 border-amber-300/[0.35] dark:border-amber-900/60' : 'border-slate-100 dark:border-zinc-850 hover:bg-slate-50 dark:hover:bg-zinc-850/40'}`}
                        >
                          <div className="h-8 w-8 rounded-full bg-indigo-100 text-indigo-700 font-extrabold flex items-center justify-center shrink-0">
                            {thread.studentName.slice(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-xs text-slate-900 dark:text-white truncate">
                              {thread.studentName}
                            </div>
                            <div className="text-[10px] text-slate-400 dark:text-zinc-500 truncate mt-0.5">
                              {lastMessage ? lastMessage.text : 'No messages yet'}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Conversation Box on Right */}
                <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-zinc-900 bg-white dark:bg-zinc-900 overflow-hidden flex flex-col justify-between">
                  {(() => {
                    const activeThread = studentThreads.find(t => t.studentId === selectedThreadId);
                    if (!activeThread) {
                      return (
                        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400">
                          <MessageSquare className="h-10 w-10 text-slate-300 mb-3 animate-bounce" />
                          <p className="text-xs">Select active student thread on the left key sidebar to review queries.</p>
                        </div>
                      );
                    }

                    return (
                      <>
                        {/* Selected Thread Topbar */}
                        <div className="p-4 bg-slate-50 dark:bg-zinc-950 border-b border-slate-100 dark:border-zinc-850 flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="h-8 w-8 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-xs">
                              {activeThread.studentName.slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <div className="font-bold text-xs text-slate-900 dark:text-white">{activeThread.studentName}</div>
                              <div className="text-[9px] text-zinc-400 truncate">{activeThread.studentId}</div>
                            </div>
                          </div>
                          <span className="text-[9px] px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-400 font-extrabold tracking-wide">
                            ADMIN RESPONDER
                          </span>
                        </div>

                        {/* Messages Thread body */}
                        <div className="flex-1 overflow-y-auto p-4 space-y-4">
                          {activeThread.messages.map((m, idx) => {
                            const mIsMeStudent = m.isMe || m.sender === 'You';
                            const senderLabel = mIsMeStudent ? activeThread.studentName : 'Admin (You)';
                            
                            return (
                              <div key={idx} className={`flex flex-col gap-1 max-w-[85%] ${!mIsMeStudent ? 'ml-auto items-end' : 'mr-auto items-start'}`}>
                                <span className="text-[9px] text-gray-400 font-mono px-1">{senderLabel}</span>
                                <div className={`p-3 rounded-2xl text-xs leading-relaxed ${!mIsMeStudent ? 'bg-amber-500 text-slate-950 rounded-br-none font-semibold' : 'bg-slate-100 dark:bg-zinc-800 text-slate-800 dark:text-zinc-200 rounded-bl-none'}`}>
                                  {m.text}
                                </div>
                                <span className="text-[8px] text-zinc-450 font-mono mt-0.5 pr-1">{m.time}</span>
                              </div>
                            );
                          })}
                        </div>

                        {/* Responder Typing form */}
                        <form onSubmit={handleSendAdminReply} className="p-3 bg-slate-50 dark:bg-zinc-950 border-t border-slate-100 dark:border-zinc-850 flex gap-2">
                          <input
                            type="text"
                            className="w-full px-4 py-2.5 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl text-xs outline-none focus:border-amber-500 text-slate-930 dark:text-white"
                            placeholder="Type a formal administrative response..."
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                          />
                          <button
                            type="submit"
                            className="h-9 w-9 bg-amber-500 text-slate-950 font-bold rounded-xl flex items-center justify-center shrink-0 cursor-pointer hover:bg-amber-600 transition-colors"
                          >
                            <Send className="h-4 w-4" />
                          </button>
                        </form>
                      </>
                    );
                  })()}
                </div>
              </div>
            </div>
          )}

          {/* 5. Payments Approval Tab */}
          {adminTab === 'payments' && (
            <div className="p-6 max-w-7xl mx-auto animate-fade-in">
              <AdminPaymentApprovals 
                pendingPayments={visiblePayments} 
                handleApproval={handlePaymentApproval}
                isLoading={loadingPayments}
                isSuperAdmin={isSuperAdmin}
                currentInstructorId={currentInstructor?.id}
              />
            </div>
          )}

          {/* 6. Course Adders & Super Admin Management Tab */}
          {adminTab === 'instructors' && (
            <div className="p-6 max-w-7xl mx-auto space-y-8 animate-fade-in font-sans">
              
              {/* Super Admin Top Authority Header */}
              <div className="rounded-2xl border border-amber-500/30 bg-gradient-to-r from-amber-500/10 via-indigo-500/10 to-transparent p-6 shadow-sm">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 text-amber-400 text-xs font-bold font-mono">
                      <Crown className="h-3.5 w-3.5" />
                      <span>{isSuperAdmin ? 'SUPER ADMIN MASTER CONTROL' : 'COURSE ADDER DIRECTORY'}</span>
                    </div>
                    <h2 className="text-xl md:text-2xl font-bold font-display text-slate-900 dark:text-white">
                      Course Adders & System Administrators
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-2xl leading-relaxed">
                      Manage all instructors and course uploaders. Students send their 200 ETB registration fee directly to these designated CBE and Telebirr accounts, and the course adder verifies the screenshot.
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    {isSuperAdmin ? (
                      <button
                        type="button"
                        onClick={() => setShowAddInstructorModal(true)}
                        className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs shadow-md shadow-amber-500/20 transition-all cursor-pointer"
                      >
                        <Plus className="h-4 w-4" />
                        <span>Add Course Adder</span>
                      </button>
                    ) : (
                      <span className="text-[11px] font-mono text-amber-500/80 bg-amber-500/10 px-3 py-1.5 rounded-lg border border-amber-500/20">
                        Admin additions managed by Super Admin (Ibrahim Mohammed)
                      </span>
                    )}
                  </div>
                </div>

                {/* Quick Platform Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-slate-200/60 dark:border-zinc-800">
                  <div className="p-3 bg-white/60 dark:bg-zinc-900/60 rounded-xl border border-slate-200/50 dark:border-zinc-800">
                    <span className="text-[11px] text-slate-500 block">Total Course Adders</span>
                    <span className="text-xl font-bold font-mono text-slate-900 dark:text-white">{instructorsList.length}</span>
                  </div>
                  <div className="p-3 bg-white/60 dark:bg-zinc-900/60 rounded-xl border border-slate-200/50 dark:border-zinc-800">
                    <span className="text-[11px] text-slate-500 block">Platform Pending Receipts</span>
                    <span className="text-xl font-bold font-mono text-amber-500">{pendingPayments.length}</span>
                  </div>
                  <div className="p-3 bg-white/60 dark:bg-zinc-900/60 rounded-xl border border-slate-200/50 dark:border-zinc-800">
                    <span className="text-[11px] text-slate-500 block">Standard Fee</span>
                    <span className="text-xl font-bold font-mono text-indigo-500">200 ETB</span>
                  </div>
                  <div className="p-3 bg-white/60 dark:bg-zinc-900/60 rounded-xl border border-slate-200/50 dark:border-zinc-800">
                    <span className="text-[11px] text-slate-500 block">Super Admin Authority</span>
                    <span className="text-xs font-bold font-mono text-emerald-500 mt-1 block">FULL (Admin of all)</span>
                  </div>
                </div>
              </div>

              {/* Add New Instructor Modal / Card */}
              {showAddInstructorModal && (
                <div className="rounded-2xl border border-indigo-500/40 bg-white dark:bg-zinc-900 p-6 shadow-xl space-y-4 animate-fade-in">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 pb-3">
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                      <Plus className="h-4 w-4 text-indigo-500" />
                      Register New Course Adder / Instructor
                    </h3>
                    <button 
                      onClick={() => setShowAddInstructorModal(false)}
                      className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <form onSubmit={handleCreateInstructor} className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div>
                      <label className="block font-semibold mb-1 text-slate-700 dark:text-zinc-300">Instructor Name *</label>
                      <input 
                        type="text" 
                        required 
                        placeholder="e.g. Dr. Abebe Bekele"
                        value={newInstForm.name}
                        onChange={(e) => setNewInstForm(prev => ({ ...prev, name: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 outline-none"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold mb-1 text-slate-700 dark:text-zinc-300">Email Address *</label>
                      <input 
                        type="email" 
                        required 
                        placeholder="e.g. abebe@adulearn.edu.et"
                        value={newInstForm.email}
                        onChange={(e) => setNewInstForm(prev => ({ ...prev, email: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 outline-none"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold mb-1 text-slate-700 dark:text-zinc-300">Login Password *</label>
                      <input 
                        type="password" 
                        required 
                        placeholder="Set password for this Course Adder"
                        value={newInstForm.password}
                        onChange={(e) => setNewInstForm(prev => ({ ...prev, password: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 outline-none"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold mb-1 text-slate-700 dark:text-zinc-300">Academic Role / Title</label>
                      <input 
                        type="text" 
                        placeholder="e.g. Course Adder • Computer Science"
                        value={newInstForm.roleTitle}
                        onChange={(e) => setNewInstForm(prev => ({ ...prev, roleTitle: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 outline-none"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold mb-1 text-slate-700 dark:text-zinc-300">Profile Picture / Avatar</label>
                      <div className="flex items-center gap-3">
                        {newInstForm.avatar ? (
                          <img 
                            src={newInstForm.avatar} 
                            alt="Preview" 
                            className="h-10 w-10 rounded-full object-cover border-2 border-indigo-500 shadow-sm shrink-0" 
                          />
                        ) : (
                          <div className="h-10 w-10 rounded-full bg-slate-100 dark:bg-zinc-800 flex items-center justify-center text-slate-400 shrink-0">
                            <Camera className="h-4 w-4" />
                          </div>
                        )}
                        <label className="flex-1 px-3 py-2 rounded-xl border border-dashed border-indigo-300 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-950/20 text-center cursor-pointer hover:bg-indigo-100/50 dark:hover:bg-indigo-950/40 text-xs font-semibold text-indigo-600 dark:text-indigo-400 flex items-center justify-center gap-2">
                          <Upload className="h-3.5 w-3.5" />
                          <span>{newInstForm.avatar ? 'Change Picture' : 'Upload Picture'}</span>
                          <input 
                            type="file" 
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                const formData = new FormData();
                                formData.append('avatar', file);
                                try {
                                  const res = await fetch('/api/admin/instructors/upload-avatar', {
                                    method: 'POST',
                                    body: formData
                                  });
                                  const data = await res.json();
                                  if (data.success && data.avatarUrl) {
                                    setNewInstForm(prev => ({ ...prev, avatar: data.avatarUrl }));
                                  }
                                } catch (err) {
                                  console.error('Avatar upload failed:', err);
                                }
                              }
                            }}
                          />
                        </label>
                      </div>
                    </div>

                    <div>
                      <label className="block font-semibold mb-1 text-slate-700 dark:text-zinc-300">Registration Fee (ETB)</label>
                      <input 
                        type="number" 
                        placeholder="200"
                        value={newInstForm.fee}
                        onChange={(e) => setNewInstForm(prev => ({ ...prev, fee: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 outline-none font-mono"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold mb-1 text-slate-700 dark:text-zinc-300">Telebirr Account Number</label>
                      <input 
                        type="text" 
                        placeholder="e.g. 0911 234 567"
                        value={newInstForm.telebirrAccount}
                        onChange={(e) => setNewInstForm(prev => ({ ...prev, telebirrAccount: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 outline-none font-mono"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold mb-1 text-slate-700 dark:text-zinc-300">Telebirr Account Holder Name</label>
                      <input 
                        type="text" 
                        placeholder="e.g. Abebe Bekele"
                        value={newInstForm.telebirrAccountName}
                        onChange={(e) => setNewInstForm(prev => ({ ...prev, telebirrAccountName: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 outline-none"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold mb-1 text-slate-700 dark:text-zinc-300">CBE Account Number</label>
                      <input 
                        type="text" 
                        placeholder="e.g. 1000 1234 5678 9"
                        value={newInstForm.cbeAccount}
                        onChange={(e) => setNewInstForm(prev => ({ ...prev, cbeAccount: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 outline-none font-mono"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold mb-1 text-slate-700 dark:text-zinc-300">CBE Account Holder Name</label>
                      <input 
                        type="text" 
                        placeholder="e.g. Abebe Bekele W."
                        value={newInstForm.cbeAccountName}
                        onChange={(e) => setNewInstForm(prev => ({ ...prev, cbeAccountName: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setShowAddInstructorModal(false)}
                        className="px-4 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400 font-semibold"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-sm"
                      >
                        Save & Add Course Adder
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Course Adders List & Editable Accounts */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                    <span>Configured Course Adders & Payment Endpoints</span>
                    <span className="text-xs font-mono text-slate-400">({instructorsList.length})</span>
                  </h3>
                  <span className="text-xs text-slate-400">
                    Changes here immediately update the student registration table
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4">
                  {instructorsList.map((inst) => {
                    const edits = editingInstructor[inst.id] || {};
                    const currentFee = edits.fee !== undefined ? edits.fee : inst.fee;
                    const currentCbe = edits.cbeAccount !== undefined ? edits.cbeAccount : inst.cbeAccount;
                    const currentCbeName = edits.cbeAccountName !== undefined ? edits.cbeAccountName : inst.cbeAccountName;
                    const currentTlb = edits.telebirrAccount !== undefined ? edits.telebirrAccount : inst.telebirrAccount;
                    const currentTlbName = edits.telebirrAccountName !== undefined ? edits.telebirrAccountName : inst.telebirrAccountName;
                    const currentRole = edits.roleTitle !== undefined ? edits.roleTitle : inst.roleTitle;
                    const isSaved = saveSuccessMap[inst.id];

                    const canEdit = isSuperAdmin || inst.id === currentUser.id || inst.email?.toLowerCase() === currentUser.email?.toLowerCase();

                    return (
                      <div 
                        key={inst.id}
                        className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 shadow-xs flex flex-col lg:flex-row gap-5 items-start justify-between"
                      >
                        {/* Instructor Identity (Circle Logo) */}
                        <div className="flex items-center gap-3.5 min-w-[240px]">
                          <div className="relative group/avatar">
                            <img 
                              src={inst.avatar} 
                              alt={inst.name} 
                              className="h-14 w-14 rounded-full object-cover border-2 border-indigo-500 shadow-sm"
                            />
                            {inst.isSuperAdmin && (
                              <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-amber-500 text-white flex items-center justify-center text-[10px] shadow z-10" title="Super Admin">
                                <Crown className="h-3 w-3" />
                              </span>
                            )}
                            {/* Upload Profile Picture Button (Super Admin & Lecturer can upload profile picture) */}
                            {canEdit && (
                              <label 
                                className="absolute inset-0 rounded-full bg-black/60 opacity-0 group-hover/avatar:opacity-100 flex flex-col items-center justify-center cursor-pointer transition-opacity text-white text-[9px] font-bold z-20"
                                title="Upload Profile Picture"
                              >
                                <Camera className="h-3.5 w-3.5 mb-0.5" />
                                <span>{uploadingAvatarId === inst.id ? '...' : 'Photo'}</span>
                                <input 
                                  type="file" 
                                  accept="image/*"
                                  className="hidden"
                                  disabled={uploadingAvatarId === inst.id}
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) {
                                      handleUploadInstructorAvatar(inst.id, file);
                                    }
                                  }}
                                />
                              </label>
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="font-bold text-sm text-slate-900 dark:text-white">{inst.name}</h4>
                              {inst.isSuperAdmin && (
                                <span className="text-[10px] bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-400 px-2 py-0.5 rounded-full font-bold">
                                  Super Admin
                                </span>
                              )}
                            </div>
                            {canEdit ? (
                              <input 
                                type="text"
                                value={currentRole}
                                onChange={(e) => handleUpdateInstructorField(inst.id, 'roleTitle', e.target.value)}
                                className="text-xs text-slate-500 dark:text-zinc-400 bg-transparent border-b border-dashed border-slate-200 dark:border-zinc-700 outline-none w-full max-w-[260px] py-0.5 mt-0.5"
                              />
                            ) : (
                              <div className="text-xs text-slate-500 dark:text-zinc-400 py-0.5 mt-0.5">{currentRole}</div>
                            )}
                            <div className="text-[11px] text-slate-400 font-mono mt-1">{inst.email}</div>
                          </div>
                        </div>

                        {/* Editable Payment Accounts */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1 w-full text-xs">
                          {/* Fee Under Name */}
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400">Registration Fee (ETB)</label>
                            <input 
                              type="number"
                              disabled={!canEdit}
                              value={currentFee}
                              onChange={(e) => handleUpdateInstructorField(inst.id, 'fee', Number(e.target.value))}
                              className={`w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 font-mono font-bold text-indigo-600 dark:text-indigo-400 outline-none ${!canEdit ? 'opacity-70 cursor-not-allowed' : ''}`}
                            />
                          </div>

                          {/* Telebirr Details */}
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                              <Smartphone className="h-3 w-3" /> Telebirr Account #
                            </label>
                            <input 
                              type="text"
                              disabled={!canEdit}
                              value={currentTlb}
                              onChange={(e) => handleUpdateInstructorField(inst.id, 'telebirrAccount', e.target.value)}
                              placeholder="09XX XXX XXX"
                              className={`w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 font-mono text-xs outline-none ${!canEdit ? 'opacity-70 cursor-not-allowed' : ''}`}
                            />
                            <input 
                              type="text"
                              disabled={!canEdit}
                              value={currentTlbName}
                              onChange={(e) => handleUpdateInstructorField(inst.id, 'telebirrAccountName', e.target.value)}
                              placeholder="Account Holder Name"
                              className={`w-full px-3 py-1 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 text-[10px] outline-none text-slate-500 ${!canEdit ? 'opacity-70 cursor-not-allowed' : ''}`}
                            />
                          </div>

                          {/* CBE Details */}
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                              <Building2 className="h-3 w-3" /> CBE Account #
                            </label>
                            <input 
                              type="text"
                              disabled={!canEdit}
                              value={currentCbe}
                              onChange={(e) => handleUpdateInstructorField(inst.id, 'cbeAccount', e.target.value)}
                              placeholder="1000 XXXX XXXX X"
                              className={`w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 font-mono text-xs outline-none ${!canEdit ? 'opacity-70 cursor-not-allowed' : ''}`}
                            />
                            <input 
                              type="text"
                              disabled={!canEdit}
                              value={currentCbeName}
                              onChange={(e) => handleUpdateInstructorField(inst.id, 'cbeAccountName', e.target.value)}
                              placeholder="Account Holder Name"
                              className={`w-full px-3 py-1 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 text-[10px] outline-none text-slate-500 ${!canEdit ? 'opacity-70 cursor-not-allowed' : ''}`}
                            />
                          </div>
                        </div>

                        {/* Save & Remove Action Buttons */}
                        <div className="flex items-center gap-2 self-center shrink-0">
                          {(isSuperAdmin || inst.id === currentUser.id || inst.email?.toLowerCase() === currentUser.email?.toLowerCase()) && (
                            <button
                              type="button"
                              onClick={() => handleSaveInstructor(inst.id)}
                              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shadow-xs ${
                                isSaved 
                                  ? 'bg-emerald-600 text-white' 
                                  : 'bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-800 dark:text-zinc-200'
                              }`}
                            >
                              {isSaved ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
                              <span>{isSaved ? 'Saved' : 'Save Details'}</span>
                            </button>
                          )}

                          {isSuperAdmin && !inst.isSuperAdmin && inst.id !== 'inst-ibrahim' && (
                            <button
                              type="button"
                              onClick={() => handleDeleteInstructor(inst.id, inst.name)}
                              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/30 dark:hover:bg-rose-950/50 dark:text-rose-400 border border-rose-200 dark:border-rose-900/40 transition-all cursor-pointer"
                              title="Super Admin: Remove Course Adder"
                            >
                              <Trash className="h-3.5 w-3.5" />
                              <span>Remove</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Super Admin: User Role Promotion Panel */}
              <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                    <Crown className="h-4 w-4 text-amber-500" />
                    <span>Super Admin Authority: Manage User Roles</span>
                  </h3>
                  <span className="text-xs text-slate-400">
                    Assign or revoke Course Adder / Super Admin status
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 dark:border-zinc-800 text-slate-400 font-semibold">
                        <th className="py-2.5 px-3">User</th>
                        <th className="py-2.5 px-3">Current Role</th>
                        <th className="py-2.5 px-3">Plan Status</th>
                        <th className="py-2.5 px-3 text-right">Promote / Reassign Role</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                      {storedUsers.slice(0, 10).map((u) => (
                        <tr key={u.id}>
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-slate-900 dark:text-white">{u.name}</div>
                            <div className="text-[11px] text-slate-400 font-mono">{u.email}</div>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase font-mono ${
                              u.role === 'superadmin' ? 'bg-amber-100 dark:bg-amber-950 text-amber-600' :
                              u.role === 'admin' ? 'bg-indigo-100 dark:bg-indigo-950 text-indigo-600' :
                              'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400'
                            }`}>
                              {u.role || 'student'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                              {u.plan || 'none'} ({u.paymentStatus || 'unpaid'})
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <select
                              value={u.role || 'student'}
                              onChange={(e) => handlePromoteUserRole(u, e.target.value as any)}
                              className="text-xs rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 px-2.5 py-1 text-slate-800 dark:text-zinc-200 outline-none"
                            >
                              <option value="student">Student</option>
                              <option value="admin">Course Adder (Admin)</option>
                              <option value="superadmin">Super Admin (Overlord)</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 8: POSTGRESQL 18 ENTERPRISE ARCHITECTURE & INTEGRATION (SUPER ADMIN ONLY) */}
          {/* ========================================================================= */}
          {adminTab === 'database' && isSuperAdmin && (
            <div className="space-y-6">
              
              {/* Architecture & High-Concurrency Header */}
              <div className="rounded-3xl border border-cyan-500/30 bg-gradient-to-br from-slate-900 via-slate-900 to-cyan-950/40 p-6 md:p-8 shadow-xl relative overflow-hidden">
                <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
                  <Database className="w-64 h-64 text-cyan-400" />
                </div>

                <div className="relative z-10 space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-3 py-1 rounded-full bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 font-mono text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Database className="h-3.5 w-3.5" /> PostgreSQL 18 Enterprise
                    </span>
                    <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-mono text-[11px] font-bold">
                      Target: 5,000 Active Students
                    </span>
                    <span className="px-3 py-1 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30 font-mono text-[11px] font-bold">
                      Google Cloud Run (europe-west1)
                    </span>
                  </div>

                  <div>
                    <h2 className="font-display font-black text-2xl md:text-3xl text-white tracking-tight">
                      PostgreSQL 18 & Node.js Production Architecture
                    </h2>
                    <p className="text-xs md:text-sm text-slate-300 max-w-3xl mt-1.5 leading-relaxed">
                      Complete enterprise database schema, throttled connection pool client, and step-by-step migration guide. Configured to prevent connection pool exhaustion across 100 horizontal Cloud Run containers while handling exam spikes.
                    </p>
                  </div>

                  {/* Architecture Metrics Grid */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2">
                    <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800">
                      <div className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">Concurrent Students</div>
                      <div className="text-xl font-bold font-mono text-cyan-400 mt-0.5">5,000 Users</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">Ramped load tested via k6</div>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800">
                      <div className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">Pool Per Container</div>
                      <div className="text-xl font-bold font-mono text-emerald-400 mt-0.5">Max 3 Conns</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">Strict throttle (no exhaustion)</div>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800">
                      <div className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">Cloud Run Instances</div>
                      <div className="text-xl font-bold font-mono text-amber-400 mt-0.5">100 Max</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">100 &times; 3 = 300 DB Conns</div>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800">
                      <div className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">Session Policy</div>
                      <div className="text-xl font-bold font-mono text-indigo-400 mt-0.5">1-Device Lock</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">Auto-logout older sessions</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Subtabs & Code Viewer Bar */}
              <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 shadow-xs space-y-4">
                
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-zinc-800 pb-4">
                  {/* Subtab Switcher */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDbSubTab('schema')}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                        dbSubTab === 'schema'
                          ? 'bg-cyan-500 text-white shadow-sm'
                          : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Database className="h-4 w-4" />
                      <span>PostgreSQL 18 Schema (.sql)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDbSubTab('client')}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                        dbSubTab === 'client'
                          ? 'bg-cyan-500 text-white shadow-sm'
                          : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Code2 className="h-4 w-4" />
                      <span>Node.js Pool Client (.ts)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDbSubTab('guide')}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                        dbSubTab === 'guide'
                          ? 'bg-cyan-500 text-white shadow-sm'
                          : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Terminal className="h-4 w-4" />
                      <span>Step-by-Step Integration Guide</span>
                    </button>
                  </div>

                  {/* Actions: Copy & Health Check */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={dbTestingHealth}
                      onClick={async () => {
                        setDbTestingHealth(true);
                        try {
                          const res = await fetch('/healthz');
                          const data = await res.json();
                          setDbHealthStatus(data);
                        } catch (err: any) {
                          setDbHealthStatus({ error: err.message });
                        } finally {
                          setDbTestingHealth(false);
                        }
                      }}
                      className="px-3.5 py-2 rounded-xl border border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <Activity className={`h-3.5 w-3.5 ${dbTestingHealth ? 'animate-spin' : ''}`} />
                      <span>{dbTestingHealth ? 'Testing /healthz...' : 'Test Connection'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const contentToCopy = dbSubTab === 'schema' 
                          ? (dbInfo?.schema || '') 
                          : dbSubTab === 'client' 
                            ? (dbInfo?.clientCode || '') 
                            : (dbInfo?.guide || '');
                        navigator.clipboard.writeText(contentToCopy);
                        setCopiedDbCode(dbSubTab);
                        setTimeout(() => setCopiedDbCode(null), 2500);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
                    >
                      {copiedDbCode === dbSubTab ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Copied to Clipboard!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy Code</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Health Check Results Alert */}
                {dbHealthStatus && (
                  <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-xs font-mono space-y-2">
                    <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-300 font-bold">
                      <span className="flex items-center gap-1.5">
                        <CheckCircle className="h-4 w-4" /> Endpoint Health Probe Response (/healthz)
                      </span>
                      <button 
                        type="button" 
                        onClick={() => setDbHealthStatus(null)} 
                        className="text-slate-400 hover:text-slate-600 dark:hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <pre className="p-3 bg-slate-950 text-emerald-400 rounded-lg overflow-x-auto text-[11px] leading-relaxed">
                      {JSON.stringify(dbHealthStatus, null, 2)}
                    </pre>
                  </div>
                )}

                {/* Code Container */}
                <div className="relative rounded-2xl bg-slate-950 border border-slate-800 overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-2.5 bg-slate-900 border-b border-slate-800 text-[11px] font-mono text-slate-400">
                    <span className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-emerald-500" />
                      {dbSubTab === 'schema' && 'postgres18-schema.sql'}
                      {dbSubTab === 'client' && 'src/db/postgres18.ts'}
                      {dbSubTab === 'guide' && 'POSTGRESQL_18_INTEGRATION_GUIDE.md'}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      UTF-8 &bull; Read-Only Preview
                    </span>
                  </div>

                  <div className="p-4 overflow-x-auto max-h-[550px] overflow-y-auto text-xs font-mono text-slate-200 leading-relaxed selection:bg-cyan-500 selection:text-black">
                    <pre>
                      <code>
                        {dbSubTab === 'schema' && (dbInfo?.schema || '-- Loading postgres18-schema.sql...')}
                        {dbSubTab === 'client' && (dbInfo?.clientCode || '// Loading src/db/postgres18.ts...')}
                        {dbSubTab === 'guide' && (dbInfo?.guide || '# Loading POSTGRESQL_18_INTEGRATION_GUIDE.md...')}
                      </code>
                    </pre>
                  </div>
                </div>

              </div>

            </div>
          )}

        </div>
      </main>

      {/* Student deletion confirmation modal overlay */}
      {studentToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs font-sans text-xs">
          <div className="bg-white dark:bg-zinc-900 border border-slate-205 dark:border-zinc-800 rounded-3xl p-6.5 max-w-sm w-full mx-4 shadow-xl animate-fade-in flex flex-col gap-4 text-center select-none">
            <div className="h-11 w-11 bg-rose-500/10 text-rose-500 rounded-full flex items-center justify-center text-lg mx-auto font-bold animate-bounce">
              !
            </div>
            
            <div className="space-y-1.5">
              <h4 className="font-bold text-sm text-slate-900 dark:text-white">Delete Student Profile?</h4>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Are you sure you want to permanently delete student <span className="font-bold text-slate-800 dark:text-zinc-200">"{studentToDelete.name}"</span> from the adulearn cohort register? This will purge all their course progress. This action is irreversible.
              </p>
            </div>

            <div className="flex gap-2.5 pt-2">
              <button 
                onClick={() => setStudentToDelete(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-800 font-bold hover:bg-slate-50 dark:hover:bg-zinc-850 text-slate-500 cursor-pointer select-none text-center"
              >
                Keep Student
              </button>
              <button 
                onClick={handleConfirmDeleteStudent}
                className="flex-1 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold cursor-pointer select-none text-center"
              >
                Delete Profile
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
