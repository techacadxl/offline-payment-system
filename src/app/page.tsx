"use client";

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { 
  BookOpen, 
  Shield, 
  Users, 
  CreditCard, 
  Award, 
  ExternalLink,
  Star,
  CheckCircle,
  ArrowRight,
  GraduationCap,
  MapPin,
  Clock,
  TrendingUp,
  Loader2,
  Info,
  LogIn,
  Eye,
  EyeOff,
  UserCircle,
  LogOut as LogOutIcon,
  Mail,
  Phone,
  Link2,
  Copy,
  Check,
  Share2
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useEffect, useRef } from 'react';
import { RazorpayService, generateReceiptId } from '@/lib/payment-service';
import { auth, db, storage } from '@/lib/firebase';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { GoogleAuthProvider, signInWithPopup, User } from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { NORMALIZED_ADMIN_EMAILS } from '@/lib/admin-emails';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { getScholarshipPercentage } from '@/lib/scholarship';

interface Course {
  id: string;
  courseName: string;
  instructor: string;
  location: string;
  price: number;
  originalPrice?: number;
  registrationFee?: number;
  duration?: string;
  maxStudents?: number;
  rating?: number;
  badge?: string;
  description?: string;
  productId?: string;
}

export default function Home() {
  const router = useRouter();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const emailFetchTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  // Enrollment state
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [studentDetails, setStudentDetails] = useState({
    name: '',
    email: '',
    phone: ''
  });
  const [scholarshipAmount, setScholarshipAmount] = useState<string>('');
  const [paymentType, setPaymentType] = useState<'full' | 'registration'>('registration');
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [learnerPercentage, setLearnerPercentage] = useState<string | null>(null);
  const [lastMatchedReportTest, setLastMatchedReportTest] = useState<string | null>(null);
  const [learnerVerified, setLearnerVerified] = useState(false);
  const [scholarshipLoading, setScholarshipLoading] = useState(false);
  const [hasPaidRegistration, setHasPaidRegistration] = useState(false);
  const [totalRegistrationPaid, setTotalRegistrationPaid] = useState(0);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [successData, setSuccessData] = useState<{
    studentDetails: any;
    courseDetails: any;
    paymentDetails: any;
    scholarshipAmount: string;
    paymentType: string;
    paymentId: string;
  } | null>(null);
  
  // Document upload states
  const [showDocumentUpload, setShowDocumentUpload] = useState(false);
  const [uploadingDocuments, setUploadingDocuments] = useState(false);

  // Ensure scholarship inputs are hidden/cleared for Margdarshan course
  useEffect(() => {
    if (selectedCourse?.courseName?.toLowerCase().includes('margdarshan')) {
      setScholarshipAmount('');
      setLearnerPercentage(null);
      setLastMatchedReportTest(null);
      setScholarshipLoading(false);
    }
  }, [selectedCourse]);

  // Check if student has already paid registration fee
  useEffect(() => {
    const checkPaymentStatus = async () => {
      // Only check if we have valid course ID and email
      if (!selectedCourse?.id || !studentDetails.email || studentDetails.email.trim() === '') {
        setHasPaidRegistration(false);
        setTotalRegistrationPaid(0);
        return;
      }

      try {
        const response = await fetch(
          `/api/students/check-payment?email=${encodeURIComponent(studentDetails.email)}&courseId=${selectedCourse.id}`
        );
        
        if (response.ok) {
          const data = await response.json();
          setHasPaidRegistration(data.hasPaidRegistration || false);
          setTotalRegistrationPaid(data.totalRegistrationPaid || 0);
        } else {
          // If API returns error, silently fail and set defaults
          setHasPaidRegistration(false);
          setTotalRegistrationPaid(0);
        }
      } catch (error) {
        // Silently handle errors - don't break the UI
        console.error('Error checking payment status:', error);
        setHasPaidRegistration(false);
        setTotalRegistrationPaid(0);
      }
    };

    // Add a small delay to avoid calling API too frequently
    const timeoutId = setTimeout(() => {
      checkPaymentStatus();
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [selectedCourse?.id, studentDetails.email]);
  const [documents, setDocuments] = useState({
    aadharFront: null as File | null,
    aadharBack: null as File | null,
    passportPhoto: null as File | null,
  });
  const [uploadProgress, setUploadProgress] = useState({
    aadharFront: false,
    aadharBack: false,
    passportPhoto: false,
  });

  // Login state
  const [showLoginDialog, setShowLoginDialog] = useState(false);
  const [loginData, setLoginData] = useState({
    email: '',
    password: ''
  });
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);
  const [studentProfile, setStudentProfile] = useState<any | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  
  // Payment Link Generator states
  const [generatedPaymentLink, setGeneratedPaymentLink] = useState<{
    url: string;
    amount: number;
  } | null>(null);
  const [generatingPaymentLink, setGeneratingPaymentLink] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const storedStudent = localStorage.getItem('studentData');
    if (storedStudent) {
      try {
        setStudentProfile(JSON.parse(storedStudent));
      } catch (error) {
        console.error('Failed to parse stored student data:', error);
      }
    }
  }, []);

  const handleStudentSession = (student: any) => {
    setStudentProfile(student);
    setShowLoginDialog(false);
    if (typeof window !== 'undefined') {
      localStorage.setItem('studentLoggedIn', 'true');
      localStorage.setItem('studentId', student.id || student.enrollmentId || '');
      localStorage.setItem('studentEmail', (student.email || student.studentEmail || '').toLowerCase());
      localStorage.setItem('studentData', JSON.stringify(student));
    }
  };

  const handleStudentLogout = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('studentLoggedIn');
      localStorage.removeItem('studentId');
      localStorage.removeItem('studentEmail');
      localStorage.removeItem('studentData');
    }
    setStudentProfile(null);
    setProfileOpen(false);
  };

  const fetchStudentByEmailOnly = async (email: string) => {
    // Use a large pageSize to ensure we get all matching students, or remove limit entirely
    const response = await fetch(`/api/students?search=${encodeURIComponent(email)}&pageSize=0`);
    if (!response.ok) {
      return null;
    }
    const result = await response.json();
    if (!result?.success || !Array.isArray(result.data)) {
      return null;
    }
    const normalizedEmail = email.toLowerCase();
    return (
      result.data.find(
        (student: any) =>
          (student.email || student.studentEmail || '').toLowerCase() === normalizedEmail
      ) || result.data[0]
    );
  };

  const sanitizeEmailForDocId = (email: string) =>
    email.replace(/[^a-z0-9]/gi, '-').replace(/-+/g, '-');

  const createStudentProfileFromGoogle = async (user: User) => {
    const normalizedEmail = user.email?.toLowerCase().trim();
    if (!normalizedEmail) {
      return null;
    }

    const docId = `google-${sanitizeEmailForDocId(normalizedEmail)}`;
    const nowIso = new Date().toISOString();

    const baseProfile = {
      name: user.displayName || 'Google Student',
      email: normalizedEmail,
      phone: user.phoneNumber || '',
      avatarUrl: user.photoURL || '',
      status: 'pending',
      source: 'google-signup',
      createdVia: 'google',
    };

    await setDoc(
      doc(db, 'students', docId),
      {
        ...baseProfile,
        createdAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      },
      { merge: true }
    );

    return {
      id: docId,
      ...baseProfile,
      createdAt: nowIso,
      lastLoginAt: nowIso,
    };
  };

  const handleGoogleSignIn = async () => {
    try {
      setLoginError('');
      setGoogleLoading(true);
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const result = await signInWithPopup(auth, provider);
      const email = result.user.email?.toLowerCase().trim();

      if (!email) {
        setLoginError('Google account has no email address associated with it.');
        return;
      }

      if (NORMALIZED_ADMIN_EMAILS.includes(email)) {
        if (typeof window !== 'undefined') {
          localStorage.setItem('adminLoggedIn', 'true');
          localStorage.setItem('adminEmail', email);
          if (result.user.displayName) {
            localStorage.setItem('adminUser', result.user.displayName);
          } else {
            localStorage.removeItem('adminUser');
          }
          localStorage.setItem('adminAuthMethod', 'google');
        }
        router.push('/admin-dashboard');
        return;
      }

      let student = await fetchStudentByEmailOnly(email);

      if (!student) {
        student = await createStudentProfileFromGoogle(result.user);
      }

      if (!student) {
        setLoginError('We could not create a student profile for this Google account. Please try again.');
        return;
      }

      handleStudentSession(student);
    } catch (error: any) {
      console.error('Google sign-in failed:', error);
      setLoginError(error?.message || 'Google sign-in failed. Please try again.');
    } finally {
      setGoogleLoading(false);
    }
  };

  // Utility function for consistent number formatting
  const formatNumber = (num: number): string => {
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  };

  // Format currency for display
  const formatCurrency = (amount: number): string => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  // Calculate final price with scholarship and payment type
  const calculateFinalPrice = (course: Course, scholarshipAmount: string, paymentType: 'full' | 'registration') => {
    const basePrice = Number(course.price) || 0;
    
    // If registrationFee is null or not set, use the full course price as registration fee
    // Otherwise use the specified registration fee
    let registrationFee;
    if (course.registrationFee !== null && course.registrationFee !== undefined && course.registrationFee > 0) {
      registrationFee = Number(course.registrationFee);
    } else {
      // If no registration fee is set, treat full price as registration fee
      registrationFee = basePrice;
    }
    
    if (paymentType === 'registration') {
      return registrationFee;
    }
    
    // Full payment: base price minus scholarship discount
    const remainingAmount = calculateRemainingAmount(course);
    const scholarshipPercent = parseFloat(scholarshipAmount) || 0;
    const scholarshipDiscount = (remainingAmount * scholarshipPercent) / 100;
    const payableRemaining = Math.max(0, remainingAmount - scholarshipDiscount);
    
    // If registration fee has already been paid, subtract it from total
    let totalAmount = registrationFee + payableRemaining;
    if (hasPaidRegistration && totalRegistrationPaid > 0) {
      totalAmount = Math.max(0, totalAmount - totalRegistrationPaid);
    }
    
    return totalAmount;
  };

  // Calculate remaining amount after registration fee
  const calculateRemainingAmount = (course: Course) => {
    const basePrice = Number(course.price) || 0;
    
    // If registrationFee is null or not set, remaining amount is 0 (full price is registration fee)
    let registrationFee;
    if (course.registrationFee !== null && course.registrationFee !== undefined && course.registrationFee > 0) {
      registrationFee = Number(course.registrationFee);
    } else {
      // If no registration fee is set, full price is registration fee, so remaining is 0
      registrationFee = basePrice;
    }
    
    return Math.max(0, basePrice - registrationFee);
  };

  // Calculate scholarship discount amount
  const calculateScholarshipDiscount = (course: Course, scholarshipAmount: string) => {
    const remainingAmount = calculateRemainingAmount(course);
    const scholarshipPercent = parseFloat(scholarshipAmount) || 0;
    return (remainingAmount * scholarshipPercent) / 100;
  };

  // Calculate payable remaining amount after scholarship
  const calculatePayableRemaining = (course: Course, scholarshipAmount: string) => {
    const remainingAmount = calculateRemainingAmount(course);
    const scholarshipDiscount = calculateScholarshipDiscount(course, scholarshipAmount);
    return Math.max(0, remainingAmount - scholarshipDiscount);
  };

  // Fetch student data from QET API when email is entered
  const fetchStudentData = async (email: string) => {
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('🔄 [CLIENT] fetchStudentData called');
    console.log('📧 Email:', email);
    console.log('📦 Selected Course:', selectedCourse?.courseName || 'NO COURSE SELECTED');
    console.log('🆔 Course ProductId:', selectedCourse?.productId || 'NOT SET');
    console.log('📦 Full Course Object:', selectedCourse);
    
    if (!email || !email.includes('@')) {
      console.log('❌ [CLIENT] Invalid email format');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      return;
    }

    // Check if course is selected
    if (!selectedCourse) {
      console.warn('⚠️ [CLIENT] No course selected! Cannot fetch student data without course.');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      return;
    }

    // Skip for Margdarshan courses
    if (selectedCourse?.courseName?.toLowerCase().includes('margdarshan')) {
      console.log('⚠️ [CLIENT] Skipping for Margdarshan course');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      return;
    }

    try {
      console.log('✅ [CLIENT] Starting API call...');
      setScholarshipLoading(true);
      
      // Get productId from course or use default
      const courseProductId = selectedCourse?.productId;
      const productId = courseProductId || '694388096701e9218b635afb';
      
      console.log('🆔 [CLIENT] Course ProductId from selectedCourse:', courseProductId || 'NOT SET');
      console.log('🆔 [CLIENT] Using ProductId (with fallback):', productId);
      console.log('📦 [CLIENT] Selected Course Object:', {
        id: selectedCourse?.id,
        courseName: selectedCourse?.courseName,
        productId: selectedCourse?.productId
      });
      
      if (!courseProductId) {
        console.warn('⚠️ [CLIENT] Course does not have productId, using default:', productId);
        console.warn('⚠️ [CLIENT] Please add productId to course in admin dashboard');
      } else {
        console.log('✅ [CLIENT] Using course-specific productId:', productId);
        console.log('✅ [CLIENT] This will fetch quizzes and reports for this specific product');
      }
      
      const apiUrl = `/api/student/${encodeURIComponent(email)}?productId=${productId}`;
      console.log('🌐 [CLIENT] API URL:', apiUrl);
      
      // Fetch student data with QET percentage
      console.log('📡 [CLIENT] Making fetch request...');
      const response = await fetch(apiUrl);
      
      console.log('📥 [CLIENT] Response received');
      console.log('📊 [CLIENT] Response Status:', response.status, response.statusText);
      console.log('📊 [CLIENT] Response OK:', response.ok);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ [CLIENT] API Error Response:', errorText);
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
        setScholarshipLoading(false);
        return;
      }

      const data = await response.json();
      console.log('✅ [CLIENT] Response Data:', JSON.stringify(data, null, 2));
      
      // Auto-fill student details
      console.log('📝 [CLIENT] Auto-filling student details...');
      if (data.name) {
        console.log('✅ [CLIENT] Setting name:', data.name);
        setStudentDetails(prev => ({ ...prev, name: data.name }));
      }
      if (data.phone) {
        console.log('✅ [CLIENT] Setting phone:', data.phone);
        setStudentDetails(prev => ({ ...prev, phone: data.phone }));
      }

      // Always set QET percentage (even if 0) and calculate scholarship
      console.log('🎓 [CLIENT] QET Percentage:', data.qetPercentage);
      console.log('📝 [CLIENT] Quiz Title:', data.quizTitle);
      console.log('📊 [CLIENT] Latest Report:', data.latestReport ? 'Available' : 'Not Available');
      
      // Always set QET percentage (even if 0)
      if (data.qetPercentage !== undefined && selectedCourse) {
        const qetPercentage = data.qetPercentage;
        console.log('✅ [CLIENT] Setting QET Percentage:', qetPercentage);
        setLearnerPercentage(qetPercentage.toString());
        
        // Store quiz title if available
        if (data.quizTitle) {
          setLastMatchedReportTest(data.quizTitle);
          console.log('✅ [CLIENT] Quiz Title stored:', data.quizTitle);
        }
        
        // Calculate scholarship percentage based on QET (even if 0)
        const scholarshipPercent = getScholarshipPercentage(qetPercentage);
        console.log('💰 [CLIENT] Calculated Scholarship:', scholarshipPercent + '%');
        setScholarshipAmount(scholarshipPercent.toString());
        
        // Mark as verified if we got data (even if percentage is 0)
        if (qetPercentage >= 0) {
          setLearnerVerified(true);
          console.log('✅ [CLIENT] Data verified and set successfully');
        }
      } else {
        console.log('⚠️ [CLIENT] QET percentage not available in response');
        setLearnerPercentage(null);
        setScholarshipAmount('');
        setLearnerVerified(false);
        setLastMatchedReportTest(null);
      }
      
      setScholarshipLoading(false);
      console.log('✅ [CLIENT] fetchStudentData completed successfully');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    } catch (error) {
      console.error('\n❌ [CLIENT] ERROR in fetchStudentData');
      console.error('Error:', error);
      console.error('Error Message:', (error as Error).message);
      console.error('Error Stack:', (error as Error).stack);
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      setScholarshipLoading(false);
      setLearnerPercentage(null);
      setScholarshipAmount('');
      setLearnerVerified(false);
    }
  };

  // Safely compute percentage from a report payload with many possible shapes
  const calculateReportPercentage = (report: any): number => {
    // 1) Trust explicit percentage if provided
    const direct = report?.percentage ?? report?.percent;
    if (typeof direct === 'number' && Number.isFinite(direct)) {
      return Math.max(0, Math.min(100, Math.round(direct)));
    }

    // 2) Derive from sectionLevelReport if present
    const slr = report?.sectionLevelReport;
    if (slr && typeof slr === 'object') {
      let obtainedSum = 0;
      let totalSum = 0;
      for (const key of Object.keys(slr)) {
        const sec = slr[key];
        const secObt = Number(sec?.marksObtained ?? 0);
        const totalFromField = Number(sec?.totalSectionMarks ?? 0);
        const totalFromMax = Number(sec?.maxQuestionsMarks ?? 0);
        const totalFromParts = Number(sec?.sectionCorrectQuestionsMarks ?? 0)
          + Number(sec?.sectionInCorrectQuestionsMarks ?? 0)
          + Number(sec?.sectionSkippedQuestionsMarks ?? 0);
        const secTotal = totalFromField || totalFromMax || totalFromParts || 0;
        obtainedSum += Number.isFinite(secObt) ? secObt : 0;
        totalSum += Number.isFinite(secTotal) ? secTotal : 0;
      }
      if (totalSum > 0) {
        return Math.max(0, Math.min(100, Math.round((obtainedSum / totalSum) * 100)));
      }
    }

    // 3) Fallback to top-level marks ratio
    const obtained = Number(report?.score ?? report?.marksObtained ?? report?.marks ?? 0);
    const total = Number(report?.totalMarks ?? report?.totalScore ?? report?.maxMarks ?? 0);
    if (total > 0) {
      return Math.max(0, Math.min(100, Math.round((obtained / total) * 100)));
    }

    // 4) Last resort from parts (may be approximate)
    const partsTotal = Number(report?.correctQuestionsMarks ?? 0)
      + Number(report?.incorrectQuestionsMarks ?? 0)
      + Number(report?.skippedQuestionsMarks ?? 0);
    if (partsTotal > 0) {
      return Math.max(0, Math.min(100, Math.round((obtained / partsTotal) * 100)));
    }

    return 0;
  };

  // Fetch learners by email, then match against latest fetched reports
  const fetchLearnerAndMatch = async (email: string) => {
    try {
      if (!email || !email.includes('@')) {
        setLearnerPercentage(null);
        setLearnerVerified(false);
        setScholarshipLoading(false);
        return;
      }
      
      // Skip auto-fetch for Margdarshan courses
      if (selectedCourse?.courseName?.toLowerCase().includes('margdarshan')) {
        setLearnerPercentage(null);
        setLearnerVerified(false);
        setScholarshipLoading(false);
        return;
      }
      
      setScholarshipLoading(true);
      
      // Try different email variations
      const emailVariations = [
        email,
        email.toLowerCase(),
        email.toUpperCase(),
        email.trim()
      ];
      
      let learners = null;
      let foundEmail = null;
      
      // Try each email variation
      for (const emailVar of emailVariations) {
        const res = await fetch(`/api/learners?email=${encodeURIComponent(emailVar)}`);
        if (!res.ok) {
          continue;
        }
        
        const data = await res.json();
        
        if (Array.isArray(data?.data) && data.data.length > 0) {
          learners = data;
          foundEmail = emailVar;
          break;
        }
      }
      
      if (!learners || !Array.isArray(learners?.data) || learners.data.length === 0) {
        setLearnerPercentage(null);
        setLearnerVerified(false);
        setScholarshipLoading(false);
        return;
      }
      
      const first = Array.isArray(learners?.data) ? learners.data[0] : null;
      
      const learnerId = first?._id || first?.id || first?.userId;
      if (!learnerId) {
        setLearnerPercentage(null);
        setLearnerVerified(false);
        setScholarshipLoading(false);
        return;
      }

      // Prefill student details if available
      const fullName = first?.name || [first?.firstName, first?.lastName].filter(Boolean).join(' ') || first?.login || '';
      const phoneNum = first?.mobile || first?.phone || first?.contactNumber || '';
      
      setStudentDetails(prev => ({
        name: fullName || prev.name,
        email: foundEmail || email,
        phone: phoneNum || prev.phone,
      }));
      setLearnerVerified(true);

      // We will fetch tests again and pull reports for each test until a report for this learner is found
      const testsResponse = await fetch('/api/tests');
      const testsPayload = await testsResponse.json();
      const tests: any[] = Array.isArray(testsPayload?.data) ? testsPayload.data : [];
      const normalized = tests.map((t: any) => ({ id: t._id || t.id, name: t.name || t.title || 'Unknown Test' }))
        .filter(t => t.id);

      for (const t of normalized) {
        const r = await fetch(`/api/test-reports?testId=${t.id}&limit=200`);
        if (!r.ok) {
          continue;
        }
        const rData = await r.json();
        // Handle both shapes: array or { data: [...] }
        const reports: any[] = Array.isArray(rData) ? rData : Array.isArray(rData?.data) ? rData.data : [];
        
        const mine = reports.find((rep: any) => {
          const repUserId = rep.userId || rep.user_id || rep.userid || rep.user?.id;
          return repUserId === learnerId;
        });
        
        if (mine) {
          const clamped = calculateReportPercentage(mine);
          const percent = `${clamped}%`;
          setLearnerPercentage(percent);
          // Auto-fill scholarship percentage input with the score value (editable by user)
          setScholarshipAmount(String(clamped));
          setLastMatchedReportTest(t.name);
          setScholarshipLoading(false); // Stop loader when percentage is found
          return;
        }
      }

      // If no report found
      setLearnerPercentage('N/A');
      setLastMatchedReportTest(null);
      setScholarshipAmount('');
      setScholarshipLoading(false);
    } catch (e) {
      setLearnerPercentage(null);
      setScholarshipLoading(false);
    }
  };

  const handleEnrollNow = (course: Course) => {
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('🎯 [CLIENT] Course Selected');
    console.log('📚 Course Name:', course.courseName);
    console.log('🆔 Course ProductId:', course.productId || 'NOT SET');
    console.log('📦 Full Course Object:', JSON.stringify(course, null, 2));
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    
    setSelectedCourse(course);
    // For Margdarshan courses, default to full payment. For others, default to registration.
    if (course.courseName?.toLowerCase().includes('margdarshan')) {
      setPaymentType('full');
    } else {
      setPaymentType('registration');
    }
    // Reset payment link when opening enrollment
    setGeneratedPaymentLink(null);
    setLinkCopied(false);
  };

  const handleGeneratePaymentLink = async () => {
    if (!selectedCourse || !studentDetails.name || !studentDetails.email || !studentDetails.phone) {
      alert('Please fill in all required student details first');
      return;
    }

    setGeneratingPaymentLink(true);
    try {
      const finalPrice = calculateFinalPrice(selectedCourse, scholarshipAmount, paymentType);
      const response = await fetch('/api/shareable-payment-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentDetails,
          courseDetails: selectedCourse,
          scholarshipAmount: scholarshipAmount || '0',
          paymentType,
          amount: finalPrice,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        const errorMsg = errorData.error || errorData.details || 'Failed to generate payment link';
        console.error('API Error:', errorData);
        alert(`${errorMsg}${errorData.code ? ` (Code: ${errorData.code})` : ''}`);
        return;
      }

      const data = await response.json();
      if (data.success) {
        setGeneratedPaymentLink({
          url: data.url,
          amount: finalPrice,
        });
        setLinkCopied(false);
      } else {
        const errorMsg = data.error || data.details || 'Failed to generate payment link';
        alert(`${errorMsg}${data.code ? ` (Code: ${data.code})` : ''}`);
      }
    } catch (error: any) {
      console.error('Error generating payment link:', error);
      alert(`Failed to generate payment link: ${error.message || 'Please check your connection and try again.'}`);
    } finally {
      setGeneratingPaymentLink(false);
    }
  };

  const copyPaymentLinkToClipboard = () => {
    if (generatedPaymentLink?.url) {
      navigator.clipboard.writeText(generatedPaymentLink.url);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    }
  };

  const handlePayment = async () => {
    if (!selectedCourse) return;

    // Basic validation (button is already disabled if these are missing)
    if (!studentDetails.name || !studentDetails.email || !studentDetails.phone) return;

    setPaymentLoading(true);
    try {
      // Ensure Razorpay script is loaded
      if (typeof window !== 'undefined' && !(window as any).Razorpay) {
        await new Promise<void>((resolve, reject) => {
          const scriptId = 'razorpay-checkout-js';
          if (document.getElementById(scriptId)) return resolve();
          const s = document.createElement('script');
          s.id = scriptId;
          s.src = 'https://checkout.razorpay.com/v1/checkout.js';
          s.onload = () => resolve();
          s.onerror = () => reject(new Error('Failed to load Razorpay SDK'));
          document.body.appendChild(s);
        });
      }

      const razorpay = RazorpayService.getInstance();
      const finalPrice = calculateFinalPrice(selectedCourse, scholarshipAmount, paymentType);

      // Create order on server (sanitize fields)
      const safeDescription = `${(selectedCourse.courseName || 'Course').replace(/[^\w\s-]/g, '').slice(0, 80)} - Course Payment`;
      const safeContact = String(studentDetails.phone || '').replace(/[^0-9]/g, '').slice(0, 15);

      const order = await razorpay.createOrder({
        amount: razorpay.formatAmount(finalPrice),
        currency: 'INR',
        receipt: generateReceiptId(),
        notes: {
          courseId: selectedCourse.id || '',
          courseName: selectedCourse.courseName,
          paymentType,
          scholarshipPercent: scholarshipAmount || '0',
          studentEmail: studentDetails.email,
          studentName: studentDetails.name,
        }
      });

      // Open Razorpay checkout
      const paymentResponse = await razorpay.openCheckout({
        amount: razorpay.formatAmount(finalPrice),
        currency: 'INR',
        name: 'AcadXL',
        description: safeDescription,
        order_id: order.id,
        prefill: {
          name: studentDetails.name,
          email: studentDetails.email,
          contact: safeContact,
        },
        theme: { color: '#1e40af' },
        // Add additional options for better compatibility
        modal: {
          ondismiss: () => {
            // Payment modal dismissed
          }
        }
      });

      const verified = await razorpay.verifyPayment(paymentResponse);
      if (verified) {
        // Payment successful - save to database
        try {
          const successResponse = await fetch('/api/payment-success', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              studentDetails,
              courseDetails: selectedCourse,
              paymentDetails: {
                amount: finalPrice,
                currency: 'INR',
                orderId: order.id,
              },
              scholarshipAmount,
              paymentType,
              razorpayOrderId: paymentResponse.razorpay_order_id,
              razorpayPaymentId: paymentResponse.razorpay_payment_id,
              razorpaySignature: paymentResponse.razorpay_signature,
            }),
          });

          if (successResponse.ok) {
            const result = await successResponse.json();
            setSuccessMessage(`🎉 Payment Successful! Your enrollment for ${selectedCourse.courseName} is confirmed. Payment ID: ${result.enrollmentId}`);
            
            // Store success data before clearing form
            setSuccessData({
              studentDetails: { ...studentDetails },
              courseDetails: { ...selectedCourse },
              paymentDetails: {
                amount: finalPrice,
                currency: 'INR',
                orderId: order.id,
              },
              scholarshipAmount,
              paymentType,
              paymentId: result.enrollmentId || result.paymentId || paymentResponse.razorpay_payment_id
            });
            
            setPaymentSuccess(true);
            
            // Redirect to document upload page after 3 seconds
            setTimeout(() => {
              const params = new URLSearchParams({
                admissionId: result.admissionId || '',
                enrollmentId: result.enrollmentId || '',
                courseId: result.courseId || selectedCourse.id || '',
                email: studentDetails.email || '',
              });
              router.push(`/upload-documents?${params.toString()}`);
            }, 3000);
          } else {
            setSuccessMessage(`🎉 Payment Successful! Your enrollment for ${selectedCourse.courseName} is confirmed.`);
            
            // Store success data even if save failed
            setSuccessData({
              studentDetails: { ...studentDetails },
              courseDetails: { ...selectedCourse },
              paymentDetails: {
                amount: finalPrice,
                currency: 'INR',
                orderId: order.id,
              },
              scholarshipAmount,
              paymentType,
              paymentId: 'N/A'
            });
            
            setPaymentSuccess(true);
            
            // Redirect to document upload page after 3 seconds
            setTimeout(() => {
              const params = new URLSearchParams({
                admissionId: '',
                enrollmentId: '',
                courseId: selectedCourse.id || '',
                email: studentDetails.email || '',
              });
              router.push(`/upload-documents?${params.toString()}`);
            }, 3000);
          }
        } catch (saveError) {
          setSuccessMessage(`🎉 Payment Successful! Your enrollment for ${selectedCourse.courseName} is confirmed.`);
          
          // Store success data even if save failed
          setSuccessData({
            studentDetails: { ...studentDetails },
            courseDetails: { ...selectedCourse },
            paymentDetails: {
              amount: finalPrice,
              currency: 'INR',
              orderId: order.id,
            },
            scholarshipAmount,
            paymentType,
            paymentId: 'N/A'
          });
          
          setPaymentSuccess(true);
          
          // Redirect to document upload page after 3 seconds
          setTimeout(() => {
            const params = new URLSearchParams({
              admissionId: '',
              enrollmentId: '',
              courseId: selectedCourse.id || '',
              email: studentDetails.email || '',
            });
            router.push(`/upload-documents?${params.toString()}`);
          }, 3000);
        }

        // Clear form after storing success data
        setSelectedCourse(null);
        setStudentDetails({ name: '', email: '', phone: '' });
        setScholarshipAmount('');
        setPaymentType('full');
        setLearnerPercentage(null);
        setLearnerVerified(false);
      }
    } catch (error: any) {
      // If user closed the Razorpay modal, do not show any alert
      const message = error?.message || '';
      if (message.toLowerCase().includes('cancelled') || message.toLowerCase().includes('payment cancelled')) {
        // Payment cancelled by user - don't show error
        console.log('Payment cancelled by user');
      } else {
        // Show actual error message to user
        console.error('Payment error:', error);
        alert(`Payment Error: ${message || 'An error occurred while processing your payment. Please check your Razorpay configuration.'}`);
      }
    } finally {
      setPaymentLoading(false);
    }
  };

  const handleDocumentUpload = async () => {
    if (!successData || !documents.aadharFront || !documents.aadharBack || !documents.passportPhoto) {
      alert('Please upload all required documents');
      return;
    }

    setUploadingDocuments(true);
    try {
      const docEnrollmentId = successData.paymentId || successData.paymentDetails.orderId;
      const studentEmail = successData.studentDetails.email.replace(/[^a-zA-Z0-9]/g, '_');
      const uploadPath = `enrollments/${docEnrollmentId}/${studentEmail}`;

      // Upload Aadhar Front
      const aadharFrontRef = ref(storage, `${uploadPath}/aadhar_front_${Date.now()}.${documents.aadharFront.name.split('.').pop()}`);
      await uploadBytes(aadharFrontRef, documents.aadharFront);
      const aadharFrontUrl = await getDownloadURL(aadharFrontRef);

      // Upload Aadhar Back
      const aadharBackRef = ref(storage, `${uploadPath}/aadhar_back_${Date.now()}.${documents.aadharBack.name.split('.').pop()}`);
      await uploadBytes(aadharBackRef, documents.aadharBack);
      const aadharBackUrl = await getDownloadURL(aadharBackRef);

      // Upload Passport Photo
      const passportPhotoRef = ref(storage, `${uploadPath}/passport_photo_${Date.now()}.${documents.passportPhoto.name.split('.').pop()}`);
      await uploadBytes(passportPhotoRef, documents.passportPhoto);
      const passportPhotoUrl = await getDownloadURL(passportPhotoRef);

      // Save document URLs to enrollment record
      const response = await fetch('/api/enrollments/update-documents', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          enrollmentId: docEnrollmentId,
          courseId: successData.courseDetails.id,
          documents: {
            aadharFront: aadharFrontUrl,
            aadharBack: aadharBackUrl,
            passportPhoto: passportPhotoUrl,
          },
        }),
      });

      if (response.ok) {
        alert('Documents uploaded successfully!');
        setShowDocumentUpload(false);
        setDocuments({ aadharFront: null, aadharBack: null, passportPhoto: null });
      } else {
        const errorData = await response.json();
        alert(errorData.error || 'Failed to save document URLs');
      }
    } catch (error: any) {
      alert('Failed to upload documents. Please try again.');
    } finally {
      setUploadingDocuments(false);
    }
  };

  // Fetch courses from Firebase
  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const response = await fetch('/api/courses');
        
        if (!response.ok) {
          throw new Error(`API returned ${response.status}`);
        }
        
        const data = await response.json();
        
        if (data.courses && Array.isArray(data.courses) && data.courses.length > 0) {
          // Transform Firebase data to match our interface
          const transformedCourses = data.courses.map((course: any) => {
            const transformed = {
              id: course.id,
              courseName: course.courseName || 'Course Name',
              instructor: course.instructor || 'Instructor',
              location: course.location || 'Location',
              price: Number(course.price) || 0,
              originalPrice: course.originalPrice ? Number(course.originalPrice) : null,
              registrationFee: course.registrationFee ? Number(course.registrationFee) : null,
              duration: course.duration || 'Duration',
              maxStudents: course.maxStudents ? Number(course.maxStudents) : 0,
              rating: course.rating || 4.5,
              badge: course.badge || 'Available',
              description: course.description || '',
              productId: course.productId || null // Include productId from course
            };
            
            // Log if productId is missing
            if (!course.productId) {
              console.warn(`⚠️ [CLIENT] Course "${transformed.courseName}" does not have productId`);
            } else {
              console.log(`✅ [CLIENT] Course "${transformed.courseName}" has productId: ${course.productId}`);
            }
            
            return transformed;
          });
          
          setCourses(transformedCourses);
        } else if (data.error) {
          throw new Error(data.error || 'Failed to fetch courses');
        } else {
          // Fallback to dummy data if API fails
          setCourses([
            {
              id: '1',
              courseName: 'VISION 2027 - SUPER 30',
              instructor: 'Mohit Bhargava',
              location: 'Kota',
              price: 135000,
              originalPrice: 150000,
              duration: '12 months',
              maxStudents: 30,
              rating: 4.9,
              badge: 'Most Popular'
            },
            {
              id: '2',
              courseName: 'Margdarshan 1.0 Offline',
              instructor: 'Dr. Rajesh Kumar',
              location: 'Delhi',
              price: 25000,
              duration: '6 months',
              maxStudents: 50,
              rating: 4.8,
              badge: 'New'
            },
            {
              id: '3',
              courseName: 'Advanced Physics Mastery',
              instructor: 'Prof. Sarah Johnson',
              location: 'Mumbai',
              price: 45000,
              originalPrice: 50000,
              duration: '8 months',
              maxStudents: 25,
              rating: 4.7,
              badge: 'Limited Seats'
            }
          ]);
        }
      } catch (error) {
        // Fallback to dummy data on error
        setCourses([
          {
            id: '1',
            courseName: 'VISION 2027 - SUPER 30',
            instructor: 'Mohit Bhargava',
            location: 'Kota',
            price: 135000,
            originalPrice: 150000,
            duration: '12 months',
            maxStudents: 30,
            rating: 4.9,
            badge: 'Most Popular'
          },
          {
            id: '2',
            courseName: 'Margdarshan 1.0 Offline',
            instructor: 'Dr. Rajesh Kumar',
            location: 'Delhi',
            price: 25000,
            duration: '6 months',
            maxStudents: 50,
            rating: 4.8,
            badge: 'New'
          },
          {
            id: '3',
            courseName: 'Advanced Physics Mastery',
            instructor: 'Prof. Sarah Johnson',
            location: 'Mumbai',
            price: 45000,
            originalPrice: 50000,
            duration: '8 months',
            maxStudents: 25,
            rating: 4.7,
            badge: 'Limited Seats'
          }
        ]);
      } finally {
        setLoading(false);
      }
    };

    fetchCourses();
  }, []);

  // Handle login
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError('');

    try {
      const emailOrUsername = loginData.email.trim();
      
      // Student login - verify student exists (must be email format)
      if (!emailOrUsername.includes('@')) {
        setLoginError('Please enter a valid email address for student login.');
        setLoginLoading(false);
        return;
      }

      const email = emailOrUsername.toLowerCase().trim();
      const response = await fetch(`/api/auth/student?email=${encodeURIComponent(email)}&phone=${encodeURIComponent(loginData.password)}`);
      const data = await response.json();

      if (data.success && data.student) {
        handleStudentSession(data.student);
      } else {
        setLoginError(data.error || 'Invalid email or phone number. Please check your credentials.');
      }
    } catch (error: any) {
      setLoginError('Login failed. Please try again.');
      console.error('Login error:', error);
    } finally {
      setLoginLoading(false);
    }
  };

  const stats = [
    { label: 'Students Enrolled', value: '2,500+', icon: Users },
    { label: 'Courses Available', value: '15+', icon: BookOpen },
    { label: 'Success Rate', value: '95%', icon: TrendingUp },
    { label: 'Scholarships Awarded', value: '500+', icon: Award }
  ];

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="bg-white border-b border-gray-100 sticky top-0 z-50 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-8">
          <div className="flex justify-between items-center h-14 sm:h-16">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
              <div className="w-8 h-8 sm:w-10 sm:h-10 bg-gradient-to-r from-orange-500 to-red-500 rounded-xl flex items-center justify-center shadow-lg flex-shrink-0">
                <BookOpen className="w-4 h-4 sm:w-6 sm:h-6 text-white" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg md:text-xl font-bold text-gray-900 truncate">AcadXL Student Portal</h1>
                <p className="hidden sm:block text-xs sm:text-sm text-gray-600">Course Enrollment & Payment Platform</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
              {studentProfile ? (
                <Popover open={profileOpen} onOpenChange={setProfileOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className="flex items-center gap-1 sm:gap-2 border-orange-200 text-orange-700 hover:bg-orange-50 text-xs sm:text-sm px-2 sm:px-4 py-1.5 sm:py-2"
                    >
                      <UserCircle className="w-4 h-4 sm:w-5 sm:h-5" />
                      <span className="font-semibold truncate max-w-[100px] sm:max-w-none">
                        {studentProfile.name || 'Student Profile'}
                      </span>
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent align="end" className="w-72">
                    <div className="space-y-3">
                      <div>
                        <p className="text-xs uppercase text-gray-500">Logged in as</p>
                        <p className="text-lg font-semibold text-gray-900">
                          {studentProfile.name || 'N/A'}
                        </p>
                      </div>
                      <div className="space-y-2 text-sm text-gray-700">
                        <div className="flex items-center gap-2">
                          <Mail className="w-4 h-4 text-gray-400" />
                          <span>{studentProfile.email || studentProfile.studentEmail || 'N/A'}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Phone className="w-4 h-4 text-gray-400" />
                          <span>{studentProfile.phone || studentProfile.studentPhone || 'N/A'}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <GraduationCap className="w-4 h-4 text-gray-400" />
                          <span>{studentProfile.course || studentProfile.courseName || 'Not Assigned'}</span>
                        </div>
                      </div>
                      <Button
                        variant="destructive"
                        className="w-full flex items-center gap-2"
                        onClick={handleStudentLogout}
                      >
                        <LogOutIcon className="w-4 h-4" />
                        Logout
                      </Button>
                    </div>
                  </PopoverContent>
                </Popover>
              ) : (
                <>
                  <Button
                    variant="outline"
                    onClick={handleGoogleSignIn}
                    disabled={googleLoading}
                    className="flex items-center gap-1 sm:gap-2 border-gray-300 text-xs sm:text-sm px-2 sm:px-4 py-1.5 sm:py-2"
                  >
                    {googleLoading ? (
                      <Loader2 className="w-3 h-3 sm:w-4 sm:h-4 animate-spin" />
                    ) : (
                      <svg
                        className="w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0"
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 533.5 544.3"
                      >
                        <path
                          d="M533.5 278.4c0-17.4-1.5-34.1-4.4-50.4H272v95.4h146.9c-6.3 34.2-25.2 63.2-53.7 82.5v68h86.7c50.7-46.7 81.6-115.5 81.6-195.5z"
                          fill="#4285f4"
                        />
                        <path
                          d="M272 544.3c72.9 0 134.1-24.2 178.8-65.8l-86.7-68c-24.1 16.2-55 25.7-92.1 25.7-70.8 0-130.8-47.8-152.3-112.1h-89.4v70.3c44.9 88.8 137.2 149.9 241.7 149.9z"
                          fill="#34a853"
                        />
                        <path
                          d="M119.7 324.1c-10.7-31.9-10.7-66.3 0-98.2V155.6h-89.5c-38.4 76.8-38.4 167.9 0 244.7l89.5-76.2z"
                          fill="#fbbc04"
                        />
                        <path
                          d="M272 107.7c39.6-.6 77.6 14.3 106.4 41.5l79.5-79.5C407.5 24.3 341.5-.2 272 0 167.4 0 75.2 61.1 30.2 149.9l89.5 70.3C141.1 155.2 201.2 107.7 272 107.7z"
                          fill="#ea4335"
                        />
                      </svg>
                    )}
                    <span className="font-semibold hidden sm:inline">Sign in with Google</span>
                    <span className="font-semibold sm:hidden">Google</span>
                  </Button>
                  <Button
                    onClick={() => setShowLoginDialog(true)}
                    className="flex items-center gap-1 sm:gap-2 bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-700 hover:to-red-700 text-white font-semibold shadow-lg hover:shadow-xl transition-all duration-300 text-xs sm:text-sm px-2 sm:px-4 py-1.5 sm:py-2"
                  >
                    <LogIn className="w-3 h-3 sm:w-4 sm:h-4" />
                    <span className="hidden sm:inline">Login</span>
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-12 sm:py-16 md:py-20 lg:py-24 bg-gradient-to-br from-orange-50 via-white to-red-50 relative overflow-hidden">
        {/* Background Elements */}
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute -top-20 sm:-top-40 -right-20 sm:-right-40 w-40 h-40 sm:w-80 sm:h-80 bg-orange-200 rounded-full opacity-20 blur-3xl"></div>
          <div className="absolute -bottom-20 sm:-bottom-40 -left-20 sm:-left-40 w-40 h-40 sm:w-80 sm:h-80 bg-red-200 rounded-full opacity-20 blur-3xl"></div>
        </div>
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">
          <Badge className="mb-4 sm:mb-6 md:mb-8 bg-orange-100 text-orange-700 border-orange-200 px-3 py-1.5 sm:px-4 sm:py-2 md:px-6 md:py-3 text-xs sm:text-sm font-semibold">
            <Star className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
            <span className="hidden sm:inline">Premium Learning Experience</span>
            <span className="sm:hidden">Premium Learning</span>
          </Badge>
          
          <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl xl:text-7xl font-bold text-orange-600 mb-4 sm:mb-6 md:mb-8 leading-tight px-2">
            Transform Your Future with
            <span className="block bg-gradient-to-r from-orange-600 to-red-600 bg-clip-text text-transparent mt-1 sm:mt-2">
              AcadXL Learning
            </span>
          </h1>
          
          <p className="text-base sm:text-lg md:text-xl lg:text-2xl text-gray-600 max-w-4xl mx-auto mb-4 sm:mb-6 leading-relaxed px-2">
            Join India's most trusted offline learning platform. Master competitive exams with 
            <span className="font-semibold text-orange-600"> Vision 2027</span>, 
            <span className="font-semibold text-orange-600"> Margdarshan</span>, and specialized programs 
            designed by industry experts.
          </p>

          <p className="text-sm sm:text-base md:text-lg text-gray-500 max-w-3xl mx-auto mb-6 sm:mb-8 md:mb-12 px-4">
            <span className="block sm:inline">🎯 95% Success Rate</span>
            <span className="hidden sm:inline"> • </span>
            <span className="block sm:inline">🏆 2,500+ Students Enrolled</span>
            <span className="hidden sm:inline"> • </span>
            <span className="block sm:inline">💰 Scholarship Programs Available</span>
          </p>

          <div className="flex flex-col sm:flex-row gap-4 sm:gap-6 justify-center mb-8 sm:mb-12 md:mb-16 px-4">
            <Button 
              size="lg"
              className="bg-orange-600 hover:bg-orange-700 text-white px-6 py-3 sm:px-8 sm:py-4 md:px-10 md:py-4 text-base sm:text-lg md:text-xl font-bold rounded-xl sm:rounded-2xl shadow-2xl hover:shadow-orange-500/25 transition-all duration-300 transform hover:-translate-y-1 w-full sm:w-auto"
              onClick={() => {
                // Scroll to courses section
                const coursesSection = document.getElementById('courses-section');
                coursesSection?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              🚀 Start Learning Today
              <ArrowRight className="w-4 h-4 sm:w-5 sm:h-6 md:w-6 md:h-6 ml-2 sm:ml-3" />
            </Button>
          </div>

          {/* Trust Indicators */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 md:gap-8 max-w-4xl mx-auto px-4">
            <div className="text-center">
              <div className="text-2xl sm:text-3xl font-bold text-gray-900 mb-1 sm:mb-2">2,500+</div>
              <div className="text-xs sm:text-sm text-gray-600">Students Enrolled</div>
            </div>
            <div className="text-center">
              <div className="text-2xl sm:text-3xl font-bold text-gray-900 mb-1 sm:mb-2">95%</div>
              <div className="text-xs sm:text-sm text-gray-600">Success Rate</div>
            </div>
            <div className="text-center">
              <div className="text-2xl sm:text-3xl font-bold text-gray-900 mb-1 sm:mb-2">15+</div>
              <div className="text-xs sm:text-sm text-gray-600">Courses Available</div>
            </div>
            <div className="text-center">
              <div className="text-2xl sm:text-3xl font-bold text-gray-900 mb-1 sm:mb-2">500+</div>
              <div className="text-xs sm:text-sm text-gray-600">Scholarships Awarded</div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Courses Section */}
      <section id="courses-section" className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-orange-600 mb-4">Available Courses</h2>
            <p className="text-xl text-gray-600">Choose the perfect course for your learning journey</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {loading ? (
              // Loading skeleton
              Array.from({ length: 3 }).map((_, index) => (
                <Card key={index} className="group border border-gray-200 shadow-md hover:shadow-xl transition-all duration-300 overflow-hidden bg-white">
                  <div className="animate-pulse">
                    <div className="h-20 bg-gradient-to-r from-blue-600 via-blue-700 to-indigo-700"></div>
                    <div className="p-6">
                      <div className="h-6 bg-gray-200 rounded mb-4"></div>
                      <div className="space-y-3">
                        <div className="h-4 bg-gray-200 rounded"></div>
                        <div className="h-4 bg-gray-200 rounded"></div>
                        <div className="h-4 bg-gray-200 rounded"></div>
                      </div>
                    </div>
                  </div>
                </Card>
              ))
            ) : (
              courses.map((course) => (
              <Card key={course.id} className="group border border-gray-200 shadow-md hover:shadow-xl transition-all duration-300 overflow-hidden bg-white">
                <div className="relative">
                  <div className="h-20 bg-gradient-to-r from-blue-600 via-blue-700 to-indigo-700 p-4 flex flex-col justify-between">
                    <Badge className="self-start bg-white/90 backdrop-blur-sm text-blue-700 border-blue-200 text-xs font-semibold px-2 py-1">
                      {course.badge}
                    </Badge>
                    <div className="flex items-center gap-2 text-white">
                      <Star className="w-3 h-3 fill-current" />
                      <span className="font-semibold text-xs">{course.rating}</span>
                    </div>
                  </div>
                </div>
                
                <CardContent className="p-6">
                  <h3 className="text-lg font-bold text-gray-900 mb-3 group-hover:text-blue-600 transition-colors line-clamp-2">
                    {course.courseName}
                  </h3>
                  
                  <div className="space-y-2 mb-5">
                    <div className="flex items-center gap-2 text-gray-600">
                      <div className="w-5 h-5 bg-blue-100 rounded-full flex items-center justify-center">
                        <GraduationCap className="w-3 h-3 text-blue-600" />
                      </div>
                      <span className="text-sm">{course.instructor}</span>
                    </div>
                    <div className="flex items-center gap-2 text-gray-600">
                      <div className="w-5 h-5 bg-green-100 rounded-full flex items-center justify-center">
                        <MapPin className="w-3 h-3 text-green-600" />
                      </div>
                      <span className="text-sm">{course.location}</span>
                    </div>
                    <div className="flex items-center gap-2 text-gray-600">
                      <div className="w-5 h-5 bg-purple-100 rounded-full flex items-center justify-center">
                        <Clock className="w-3 h-3 text-purple-600" />
                      </div>
                      <span className="text-sm">{course.duration}</span>
                    </div>
                    <div className="flex items-center gap-2 text-gray-600">
                      <div className="w-5 h-5 bg-orange-100 rounded-full flex items-center justify-center">
                        <Users className="w-3 h-3 text-orange-600" />
                      </div>
                      <span className="text-sm">Max {course.maxStudents} students</span>
                    </div>
                  </div>

                  {/* Course Description with Green Ticks */}
                  <div className="mb-5">
                    <h4 className="text-sm font-semibold text-gray-700 mb-3">What You'll Get:</h4>
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-gray-600">
                        <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0" />
                        <span className="text-sm">Expert-led offline classes</span>
                      </div>
                      <div className="flex items-center gap-2 text-gray-600">
                        <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0" />
                        <span className="text-sm">Comprehensive study material</span>
                      </div>
                      <div className="flex items-center gap-2 text-gray-600">
                        <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0" />
                        <span className="text-sm">Regular mock tests & assessments</span>
                      </div>
                      <div className="flex items-center gap-2 text-gray-600">
                        <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0" />
                        <span className="text-sm">Personalized doubt clearing sessions</span>
                      </div>
                      <div className="flex items-center gap-2 text-gray-600">
                        <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0" />
                        <span className="text-sm">Career guidance & mentorship</span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-gray-50 rounded-lg p-4 mb-5">
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-bold text-gray-900">
                        ₹{formatNumber(course.price)}
                      </span>
                      {course.originalPrice && (
                        <span className="text-sm text-gray-500 line-through">
                          ₹{formatNumber(course.originalPrice)}
                        </span>
                      )}
                    </div>
                    {course.originalPrice && course.originalPrice > course.price && (
                      <div className="text-xs text-green-600 font-semibold mt-1">
                        Save ₹{formatNumber(course.originalPrice - course.price)}
                      </div>
                    )}
                  </div>

                  <Button 
                    className="w-full bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white font-semibold py-3 rounded-lg transition-all duration-300 shadow-md hover:shadow-lg"
                    onClick={() => handleEnrollNow(course)}
                  >
                    Enroll Now
                  </Button>
                </CardContent>
              </Card>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-gray-900 mb-4">Why Choose AcadXL?</h2>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto">
              Experience the difference with our proven methodology and expert guidance
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <Card className="border-0 shadow-lg hover:shadow-xl transition-all duration-300 group">
              <CardContent className="p-8 text-center">
                <div className="w-16 h-16 bg-gradient-to-r from-blue-600 to-blue-700 rounded-2xl flex items-center justify-center mx-auto mb-6 group-hover:from-blue-700 group-hover:to-blue-800 transition-all duration-300">
                  <BookOpen className="w-8 h-8 text-white" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-3">Premium Courses</h3>
                <p className="text-gray-600 leading-relaxed">
                  Access to Vision 2027, Margdarshan, and other specialized programs designed by industry experts.
                </p>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-lg hover:shadow-xl transition-all duration-300 group">
              <CardContent className="p-8 text-center">
                <div className="w-16 h-16 bg-gradient-to-r from-orange-500 to-orange-600 rounded-2xl flex items-center justify-center mx-auto mb-6 group-hover:from-orange-600 group-hover:to-orange-700 transition-all duration-300">
                  <Award className="w-8 h-8 text-white" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-3">Scholarship Programs</h3>
                <p className="text-gray-600 leading-relaxed">
                  Apply for various scholarship programs and get discounts on course fees based on your performance.
                </p>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-lg hover:shadow-xl transition-all duration-300 group">
              <CardContent className="p-8 text-center">
                <div className="w-16 h-16 bg-gradient-to-r from-blue-700 to-blue-800 rounded-2xl flex items-center justify-center mx-auto mb-6 group-hover:from-blue-800 group-hover:to-blue-900 transition-all duration-300">
                  <CreditCard className="w-8 h-8 text-white" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-3">Secure Payments</h3>
                <p className="text-gray-600 leading-relaxed">
                  Safe and secure payment processing with Razorpay integration and instant confirmation.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-gradient-to-r from-orange-600 to-red-600">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-4xl font-bold text-white mb-6">
            Ready to Start Your Learning Journey?
          </h2>
          <p className="text-xl text-orange-100 mb-8">
            Join thousands of students who have transformed their careers with our premium courses.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button 
              size="lg"
              className="bg-white text-orange-600 hover:bg-gray-100 px-8 py-3 text-lg font-semibold rounded-xl shadow-lg"
              onClick={() => {
                // Scroll to courses section
                const coursesSection = document.getElementById('courses-section');
                coursesSection?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              Browse All Courses
              <ArrowRight className="w-5 h-5 ml-2" />
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row justify-between items-center">
            <div className="flex items-center gap-3 mb-6 md:mb-0">
              <div className="w-10 h-10 bg-gradient-to-r from-orange-500 to-red-500 rounded-xl flex items-center justify-center">
                <BookOpen className="w-6 h-6 text-white" />
              </div>
              <div>
                <h3 className="text-xl font-bold">AcadXL Student Portal</h3>
                <p className="text-gray-400">Empowering education through technology</p>
              </div>
            </div>
            
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-green-400" />
                <span className="text-sm">Secure Platform</span>
              </div>
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-blue-400" />
                <span className="text-sm">SSL Protected</span>
              </div>
            </div>
          </div>
          
          <div className="border-t border-gray-800 mt-8 pt-8 text-center">
            <p className="text-gray-400">
              © 2025 AcadXL. All rights reserved. | Empowering students worldwide.
            </p>
          </div>
        </div>
      </footer>

      {/* Payment Popup Modal */}
      <Dialog open={!!selectedCourse} onOpenChange={() => {
        setSelectedCourse(null);
        setStudentDetails({ name: '', email: '', phone: '' });
        setScholarshipAmount('');
        setPaymentType('full');
        setGeneratedPaymentLink(null);
        setLinkCopied(false);
      }}>
        <DialogContent className="max-w-2xl w-[95vw] max-h-[90vh] overflow-y-auto p-0 rounded-xl shadow-2xl">
          {/* Header */}
          <DialogHeader className="bg-gradient-to-r from-orange-500 to-red-600 text-white p-6 rounded-t-xl">
            <DialogTitle className="text-2xl font-black mb-1">Course Enrollment</DialogTitle>
            <DialogDescription className="text-orange-100 text-sm font-medium">
              🎯 {selectedCourse?.courseName}
            </DialogDescription>
            <p className="text-orange-50 text-xs mt-2">Complete your enrollment by providing your details.</p>
          </DialogHeader>

          <div className="p-6 space-y-6">
            {/* Student Information Form */}
            <div>
              <div className="flex items-center gap-2 mb-4">
                <Users className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-gray-900 text-lg">Student Information</h3>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Email first and primary */}
                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="email" className="text-sm font-medium text-gray-700">
                    Email Address *
                  </Label>
                  <div className="relative">
                    <Input
                      id="email"
                      type="email"
                      value={studentDetails.email}
                      onChange={(e) => {
                        const val = e.target.value;
                        console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
                        console.log('📝 [CLIENT] Email onChange - Value:', val);
                        setStudentDetails(prev => ({ ...prev, email: val }));
                        
                        // Clear previous timeout
                        if (emailFetchTimeoutRef.current) {
                          console.log('⏱️ [CLIENT] Clearing previous timeout');
                          clearTimeout(emailFetchTimeoutRef.current);
                          emailFetchTimeoutRef.current = null;
                        }
                        
                        // Auto-fetch student data when email is entered
                        if (val && val.includes('@')) {
                          console.log('✅ [CLIENT] Valid email detected');
                          console.log('📦 [CLIENT] Selected Course:', selectedCourse?.courseName || 'NO COURSE SELECTED');
                          console.log('🆔 [CLIENT] Course ProductId:', selectedCourse?.productId || 'NOT SET');
                          console.log('⏱️ [CLIENT] Setting timeout for 800ms debounce...');
                          
                          // Debounce: wait 800ms after user stops typing
                          emailFetchTimeoutRef.current = setTimeout(() => {
                            console.log('\n⏰ [CLIENT] ============================================');
                            console.log('⏰ [CLIENT] TIMEOUT TRIGGERED - Starting API Call');
                            console.log('⏰ [CLIENT] ============================================');
                            console.log('📧 [CLIENT] Email:', val);
                            console.log('📦 [CLIENT] Selected Course:', selectedCourse?.courseName || 'NO COURSE');
                            console.log('🆔 [CLIENT] ProductId:', selectedCourse?.productId || 'DEFAULT');
                            console.log('🚀 [CLIENT] Calling fetchStudentData...');
                            console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
                            
                            fetchStudentData(val);
                          }, 800);
                        } else {
                          console.log('⚠️ [CLIENT] Invalid email format, clearing fields');
                          // Clear fields if email is invalid
                          setScholarshipLoading(false);
                          setLearnerPercentage(null);
                          setLearnerVerified(false);
                          setScholarshipAmount('');
                          setLastMatchedReportTest(null);
                          console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
                        }
                      }}
                      onBlur={(e) => {
                        console.log('👋 [CLIENT] Email onBlur triggered');
                        // Clear timeout on blur
                        if (emailFetchTimeoutRef.current) {
                          console.log('⏱️ [CLIENT] Clearing timeout on blur');
                          clearTimeout(emailFetchTimeoutRef.current);
                        }
                        
                        // Also fetch on blur if email is valid
                        const val = e.target.value;
                        console.log('📧 [CLIENT] Blur email value:', val);
                        console.log('📦 [CLIENT] Selected Course at blur:', selectedCourse?.courseName || 'NO COURSE');
                        if (val && val.includes('@')) {
                          console.log('✅ [CLIENT] Valid email on blur, calling fetchStudentData');
                          fetchStudentData(val);
                        } else {
                          console.log('⚠️ [CLIENT] Invalid email on blur, skipping fetch');
                        }
                      }}
                      placeholder="Enter your email address"
                      className="h-11 text-sm border-gray-300 focus:border-orange-500 focus:ring-orange-500"
                      required
                    />
                    {scholarshipLoading && (
                      <div className="absolute right-3 top-1/2 -translate-y-1/2">
                        <Loader2 className="w-4 h-4 animate-spin text-orange-600" />
                      </div>
                    )}
                  </div>
                  <p className="text-xs text-gray-500">
                    {scholarshipLoading 
                      ? 'Fetching student data...' 
                      : learnerVerified && learnerPercentage
                      ? `Student found! QET: ${learnerPercentage}% - Scholarship auto-calculated.`
                      : 'Enter email to auto-fetch student details and scholarship.'}
                  </p>
                </div>

                {/* Editable fields (can be auto-filled or manually entered) */}
                <div className="space-y-2">
                  <Label htmlFor="name" className="text-sm font-medium text-gray-700">Full Name *</Label>
                  <Input 
                    id="name" 
                    value={studentDetails.name} 
                    onChange={(e) => setStudentDetails(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="Enter your full name" 
                    className="h-11 text-sm" 
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone" className="text-sm font-medium text-gray-700">Mobile Number *</Label>
                  <Input 
                    id="phone" 
                    value={studentDetails.phone} 
                    onChange={(e) => setStudentDetails(prev => ({ ...prev, phone: e.target.value }))}
                    placeholder="Enter your mobile number" 
                    className="h-11 text-sm" 
                    required
                  />
                </div>
                
                {/* QET Percentage Field - Always visible for non-Margdarshan courses */}
                {!selectedCourse?.courseName?.toLowerCase().includes('margdarshan') && (
                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="qetPercentage" className="text-sm font-medium text-gray-700">
                      QET Test Percentage (%)
                    </Label>
                    <div className="relative">
                      <Input 
                        id="qetPercentage" 
                        type="number" 
                        value={learnerPercentage || ''} 
                        placeholder="Auto-fetched from test (enter email above)"
                        className="h-11 text-sm border-gray-300 focus:border-blue-500 focus:ring-blue-500 bg-gray-50"
                        min="0" 
                        max="100" 
                        step="0.01"
                        readOnly={true}
                        disabled={!learnerPercentage}
                      />
                      {scholarshipLoading && (
                        <div className="absolute right-3 top-1/2 -translate-y-1/2">
                          <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                        </div>
                      )}
                      {learnerVerified && learnerPercentage && !scholarshipLoading && (
                        <div className="absolute right-3 top-1/2 -translate-y-1/2">
                          <CheckCircle className="w-4 h-4 text-green-600" />
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-gray-500">
                      {scholarshipLoading
                        ? '⏳ Fetching QET percentage from test...'
                        : learnerVerified && learnerPercentage
                        ? `✅ Test: ${lastMatchedReportTest || 'QET'} - Auto-fetched from student's latest test attempt (${learnerPercentage}%)`
                        : 'Enter email above to auto-fetch QET percentage from test. Manual entry is not allowed.'}
                    </p>
                  </div>
                )}

                {/* Scholarship Percentage Field - Only for full payment */}
                {!selectedCourse?.courseName?.toLowerCase().includes('margdarshan') && paymentType === 'full' && (
                  <div className="space-y-2 md:col-span-2">
                      <Label htmlFor="scholarship" className="text-sm font-medium text-gray-700">
                        Scholarship Percentage (%)
                      </Label>
                      <div className="relative">
                        <Input 
                          id="scholarship" 
                          type="number" 
                          value={scholarshipAmount} 
                          onChange={(e) => setScholarshipAmount(e.target.value)} 
                          placeholder="Auto-calculated from QET or enter manually (0-100)"
                          className="h-11 text-sm border-gray-300 focus:border-orange-500 focus:ring-orange-500"
                          min="0" 
                          max="100" 
                          step="1"
                          readOnly={learnerVerified && learnerPercentage ? true : false}
                        />
                        {learnerVerified && learnerPercentage && (
                          <div className="absolute right-3 top-1/2 -translate-y-1/2">
                            <CheckCircle className="w-4 h-4 text-green-600" />
                          </div>
                        )}
                      </div>
                      <p className="text-xs text-gray-500">
                        {learnerVerified && learnerPercentage
                          ? `✅ Auto-calculated from QET: ${learnerPercentage}% → Scholarship: ${scholarshipAmount}%`
                          : 'Scholarship will be auto-calculated based on QET percentage, or enter manually.'}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Payment Type Selection */}
            {selectedCourse && (
              <div>
                <h3 className="text-lg font-bold text-gray-900 mb-3 flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-orange-600" />
                  Select Payment Option
                </h3>
                
                <div className="space-y-3">
                  {/* Registration Fee Option - Hide for Margdarshan courses */}
                  {!selectedCourse.courseName?.toLowerCase().includes('margdarshan') && (
                    <div 
                      className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                        paymentType === 'registration' 
                          ? 'border-orange-500 bg-orange-50 shadow-md' 
                          : 'border-gray-200 hover:border-orange-300 bg-white'
                      }`}
                      onClick={() => {
                        setPaymentType('registration');
                        setScholarshipAmount(''); // Clear scholarship when selecting registration
                      }}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="radio"
                          id="registration-payment"
                          name="paymentType"
                          value="registration"
                          checked={paymentType === 'registration'}
                          onChange={(e) => {
                            const newType = e.target.value as 'full' | 'registration';
                            setPaymentType(newType);
                            if (newType === 'registration') {
                              setScholarshipAmount(''); // Clear scholarship when selecting registration
                            }
                          }}
                          className="w-5 h-5 text-orange-600"
                        />
                        <label htmlFor="registration-payment" className="flex-1 flex justify-between items-center cursor-pointer">
                          <span className="font-bold text-gray-900">Pay Registration Fee</span>
                          <span className="text-xl font-black text-orange-600">
                            ₹{formatCurrency(
                              (selectedCourse.registrationFee !== null && selectedCourse.registrationFee !== undefined && selectedCourse.registrationFee > 0) 
                                ? selectedCourse.registrationFee 
                                : selectedCourse.price
                            ).replace('₹', '')}
                          </span>
                        </label>
                      </div>
                    </div>
                  )}
                  
                  {/* Full Payment Option */}
                  <div 
                    className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                      paymentType === 'full' 
                        ? 'border-orange-500 bg-orange-50 shadow-md' 
                        : 'border-gray-200 hover:border-orange-300 bg-white'
                    }`}
                    onClick={() => setPaymentType('full')}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        id="full-payment"
                        name="paymentType"
                        value="full"
                        checked={paymentType === 'full'}
                        onChange={(e) => setPaymentType(e.target.value as 'full' | 'registration')}
                        className="w-5 h-5 text-orange-600"
                      />
                      <label htmlFor="full-payment" className="flex-1 flex justify-between items-center cursor-pointer">
                        <span className="font-bold text-gray-900">Pay Full Amount</span>
                        <span className="text-xl font-black text-orange-600">
                          ₹{formatCurrency(calculateFinalPrice(selectedCourse, scholarshipAmount, 'full')).replace('₹', '')}
                        </span>
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {selectedCourse && (
              <div className="bg-gradient-to-br from-gray-50 to-slate-50 rounded-xl border-2 border-gray-200 p-5">
                <h3 className="text-lg font-bold text-gray-900 mb-1">Payment Summary</h3>
                
                <div className="space-y-3">
                  {/* Hide Registration Fee and Remaining Amount for Margdarshan courses and registration payment */}
                  {!selectedCourse.courseName?.toLowerCase().includes('margdarshan') && paymentType === 'full' && (
                    <>
                      <div className="flex justify-between items-center py-2">
                        <span className="text-gray-600 font-medium">Registration Fee</span>
                        <span className="font-bold text-gray-900">
                          ₹{formatCurrency(
                            (selectedCourse.registrationFee !== null && selectedCourse.registrationFee !== undefined && selectedCourse.registrationFee > 0) 
                              ? selectedCourse.registrationFee 
                              : selectedCourse.price
                          ).replace('₹', '')}
                        </span>
                      </div>
                      
                      <div className="flex justify-between items-center py-2">
                        <span className="text-gray-600 font-medium">Remaining Amount</span>
                        <span className="font-bold text-gray-900">
                          ₹{formatCurrency(calculateRemainingAmount(selectedCourse)).replace('₹', '')}
                        </span>
                      </div>
                    </>
                  )}
                  
                  {paymentType === 'full' && scholarshipAmount && parseFloat(scholarshipAmount) > 0 && (
                    <>
                      <div className="flex justify-between items-center py-2 bg-blue-50 rounded-lg px-3 border border-blue-200">
                        <span className="text-blue-700 font-medium">QET Percentage</span>
                        <span className="font-bold text-blue-600">
                          {learnerPercentage || 'N/A'}%
                        </span>
                      </div>
                      <div className="flex justify-between items-center py-2 bg-green-50 rounded-lg px-3 border border-green-200">
                        <span className="text-green-700 font-medium">Scholarship ({scholarshipAmount}%)</span>
                        <span className="font-bold text-green-600">
                          -₹{formatCurrency(calculateScholarshipDiscount(selectedCourse, scholarshipAmount)).replace('₹', '')}
                        </span>
                      </div>
                    </>
                  )}
                  
                  {paymentType === 'full' && hasPaidRegistration && totalRegistrationPaid > 0 && (
                    <div className="flex justify-between items-center py-2 bg-blue-50 rounded-lg px-3 border border-blue-200">
                      <span className="text-blue-700 font-medium">Registration Fee Already Paid</span>
                      <span className="font-bold text-blue-600">
                        -₹{formatCurrency(totalRegistrationPaid).replace('₹', '')}
                      </span>
                    </div>
                  )}
                  
                  <div className="border-t-2 border-gray-300 pt-3 mt-3">
                    <div className="flex justify-between items-center">
                      <span className="text-lg font-black text-gray-900">Total Amount</span>
                      <span className="text-2xl font-black text-orange-600">
                        ₹{formatCurrency(calculateFinalPrice(selectedCourse, scholarshipAmount, paymentType)).replace('₹', '')}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Generated Payment Link Display */}
            {generatedPaymentLink && (
              <div className="bg-green-50 border-2 border-green-300 rounded-lg p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-green-600" />
                  <h3 className="font-semibold text-green-900">Shareable Payment Link Generated!</h3>
                </div>
                <div className="bg-white border border-green-200 rounded-lg p-3 space-y-2">
                  <Label className="text-xs text-gray-600 block">Payment Link:</Label>
                  {/* Clickable shortened link */}
                  <div 
                    onClick={() => window.open(generatedPaymentLink.url, '_blank')}
                    className="flex items-center gap-2 p-2 bg-blue-50 hover:bg-blue-100 rounded-md cursor-pointer transition-colors border border-blue-200"
                  >
                    <Link2 className="w-4 h-4 text-blue-600 flex-shrink-0" />
                    <span className="font-mono text-sm text-blue-700 truncate flex-1">
                      {generatedPaymentLink.url.length > 60 
                        ? `${generatedPaymentLink.url.substring(0, 30)}...${generatedPaymentLink.url.substring(generatedPaymentLink.url.length - 30)}`
                        : generatedPaymentLink.url
                      }
                    </span>
                    <span className="text-xs text-blue-600 font-medium flex-shrink-0">Click to Open</span>
                  </div>
                  {/* Action buttons */}
                  <div className="flex items-center gap-2">
                    <Button
                      onClick={copyPaymentLinkToClipboard}
                      variant="outline"
                      size="sm"
                      className="flex-1"
                    >
                      {linkCopied ? (
                        <>
                          <Check className="w-4 h-4 mr-2 text-green-600" />
                          Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4 mr-2" />
                          Copy Link
                        </>
                      )}
                    </Button>
                    <Button
                      onClick={() => window.open(generatedPaymentLink.url, '_blank')}
                      variant="default"
                      size="sm"
                      className="flex-1 bg-blue-600 hover:bg-blue-700"
                    >
                      <Share2 className="w-4 h-4 mr-2" />
                      Open Link
                    </Button>
                  </div>
                </div>
                <p className="text-xs text-green-700">Share this link with the student to complete payment. Amount: ₹{formatCurrency(generatedPaymentLink.amount).replace('₹', '')}</p>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <Button
                variant="outline"
                className="flex-1 h-12 text-base font-semibold border-2 border-gray-300 hover:bg-gray-100 text-gray-700 rounded-lg"
                onClick={() => {
                  setSelectedCourse(null);
                  setStudentDetails({ name: '', email: '', phone: '' });
                  setScholarshipAmount('');
                  setPaymentType('full');
                  setGeneratedPaymentLink(null);
                }}
              >
                Cancel
              </Button>
              <Button
                variant="outline"
                className="flex-1 h-12 text-base font-semibold border-2 border-blue-500 hover:bg-blue-50 text-blue-600 rounded-lg"
                onClick={handleGeneratePaymentLink}
                disabled={generatingPaymentLink || !studentDetails.name || !studentDetails.email || !studentDetails.phone}
              >
                {generatingPaymentLink ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Link2 className="w-5 h-5 mr-2" />
                    Generate Shareable Link
                  </>
                )}
              </Button>
              <Button
                className="flex-1 h-12 text-base font-bold bg-orange-600 hover:bg-orange-700 text-white rounded-lg shadow-md hover:shadow-lg transition-all"
                onClick={handlePayment}
                disabled={paymentLoading || !studentDetails.name || !studentDetails.email || !studentDetails.phone}
              >
                {paymentLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    Pay ₹{selectedCourse && formatCurrency(calculateFinalPrice(selectedCourse, scholarshipAmount, paymentType)).replace('₹', '')}
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Payment Success Modal */}
      <Dialog open={paymentSuccess} onOpenChange={setPaymentSuccess}>
        <DialogContent className="max-w-2xl w-[95vw] max-h-[90vh] overflow-y-auto p-0 rounded-xl shadow-2xl">
          {/* Success Header */}
          <DialogHeader className="bg-gradient-to-r from-green-500 to-emerald-600 text-white p-6 rounded-t-xl">
            <DialogTitle className="text-2xl font-black mb-1 flex items-center gap-3">
              <CheckCircle className="w-8 h-8" />
              Payment Successful!
            </DialogTitle>
            <DialogDescription className="text-green-100 text-sm font-medium">
              Your enrollment has been confirmed
            </DialogDescription>
          </DialogHeader>

          {/* Success Content */}
          <div className="p-6 space-y-6">
            {/* Success Message */}
            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <CheckCircle className="w-6 h-6 text-green-600 mt-0.5" />
                <div>
                  <h3 className="font-semibold text-green-900 mb-1">Enrollment Confirmed</h3>
                  <p className="text-green-700 text-sm">{successMessage}</p>
                </div>
              </div>
            </div>

            {/* Student Details */}
            <div className="bg-gray-50 rounded-lg p-4">
              <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                <Users className="w-5 h-5 text-blue-600" />
                Student Information
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-gray-600">Name:</span>
                  <span className="font-medium text-gray-900 ml-2">{successData?.studentDetails?.name || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-gray-600">Email:</span>
                  <span className="font-medium text-gray-900 ml-2">{successData?.studentDetails?.email || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-gray-600">Phone:</span>
                  <span className="font-medium text-gray-900 ml-2">{successData?.studentDetails?.phone || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-gray-600">Scholarship:</span>
                  <span className="font-medium text-gray-900 ml-2">{successData?.scholarshipAmount || '0'}%</span>
                </div>
              </div>
            </div>

            {/* Course Details */}
            <div className="bg-gray-50 rounded-lg p-4">
              <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-purple-600" />
                Course Information
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-gray-600">Course:</span>
                  <span className="font-medium text-gray-900 ml-2">{successData?.courseDetails?.courseName || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-gray-600">Instructor:</span>
                  <span className="font-medium text-gray-900 ml-2">{successData?.courseDetails?.instructor || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-gray-600">Location:</span>
                  <span className="font-medium text-gray-900 ml-2">{successData?.courseDetails?.location || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-gray-600">Payment Type:</span>
                  <span className="font-medium text-gray-900 ml-2 capitalize">{successData?.paymentType || 'N/A'}</span>
                </div>
              </div>
            </div>

            {/* Payment Details */}
            <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
              <h3 className="font-semibold text-orange-900 mb-3 flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-orange-600" />
                Payment Information
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-orange-700">Amount Paid:</span>
                  <span className="font-medium text-orange-900 ml-2">₹{successData?.paymentDetails?.amount || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-orange-700">Currency:</span>
                  <span className="font-medium text-orange-900 ml-2">{successData?.paymentDetails?.currency || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-orange-700">Order ID:</span>
                  <span className="font-medium text-orange-900 ml-2 text-xs">{successData?.paymentDetails?.orderId || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-orange-700">Payment ID:</span>
                  <span className="font-medium text-orange-900 ml-2 text-xs">{successData?.paymentId || 'N/A'}</span>
                </div>
              </div>
            </div>

            {/* Next Steps */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h3 className="font-semibold text-blue-900 mb-2 flex items-center gap-2">
                <ArrowRight className="w-5 h-5" />
                What's Next?
              </h3>
              <ul className="text-blue-800 text-sm space-y-1">
                <li>• You will receive a confirmation email shortly</li>
                <li>• Course materials will be shared via email</li>
                <li>• Contact our support team for any queries</li>
                <li>• Welcome to AcadXL family!</li>
              </ul>
            </div>
          </div>

          {/* Success Footer */}
          <div className="bg-gray-50 px-6 py-4 rounded-b-xl">
            <div className="flex flex-col items-center justify-center space-y-3">
              <div className="flex items-center gap-2 text-blue-600">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span className="font-medium">Wait, redirecting to next page...</span>
              </div>
              <div className="text-sm text-gray-600">
                <Shield className="w-4 h-4 inline mr-1" />
                Secured by Razorpay
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Document Upload Dialog */}
      <Dialog open={showDocumentUpload} onOpenChange={setShowDocumentUpload}>
        <DialogContent className="max-w-2xl w-[95vw] max-h-[90vh] overflow-y-auto p-0 rounded-xl shadow-2xl">
          <DialogHeader className="bg-gradient-to-r from-blue-500 to-blue-600 text-white p-6 rounded-t-xl">
            <DialogTitle className="text-2xl font-black mb-1 flex items-center gap-3">
              <BookOpen className="w-8 h-8" />
              Upload Documents
            </DialogTitle>
            <DialogDescription className="text-blue-100 text-sm font-medium">
              Please upload your documents to complete enrollment
            </DialogDescription>
          </DialogHeader>

          <div className="p-6 space-y-6">
            {/* Aadhar Front */}
            <div className="border-2 border-gray-200 rounded-lg p-4 bg-white">
              <Label htmlFor="aadhar-front" className="text-base font-semibold mb-2 block">
                Id Proof Front <span className="text-red-500">*</span>
              </Label>
              <p className="text-sm text-gray-600 mb-4">
                Upload 1 supported file: PDF, document, or image. Max 10 MB.
              </p>
              <div className="flex items-center gap-4">
                <Input
                  id="aadhar-front"
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      if (file.size > 10 * 1024 * 1024) {
                        alert('File size must be less than 10 MB');
                        return;
                      }
                      setDocuments(prev => ({ ...prev, aadharFront: file }));
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => document.getElementById('aadhar-front')?.click()}
                  className="border-blue-500 text-blue-600 hover:bg-blue-50"
                >
                  <CreditCard className="w-4 h-4 mr-2" />
                  {documents.aadharFront ? 'Change File' : 'Add file'}
                </Button>
                {documents.aadharFront && (
                  <span className="text-sm text-gray-700">
                    {documents.aadharFront.name}
                  </span>
                )}
              </div>
            </div>

            {/* Aadhar Back */}
            <div className="border-2 border-gray-200 rounded-lg p-4 bg-white">
              <Label htmlFor="aadhar-back" className="text-base font-semibold mb-2 block">
                Id Proof Back <span className="text-red-500">*</span>
              </Label>
              <p className="text-sm text-gray-600 mb-4">
                Upload 1 supported file: PDF, document, or image. Max 10 MB.
              </p>
              <div className="flex items-center gap-4">
                <Input
                  id="aadhar-back"
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      if (file.size > 10 * 1024 * 1024) {
                        alert('File size must be less than 10 MB');
                        return;
                      }
                      setDocuments(prev => ({ ...prev, aadharBack: file }));
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => document.getElementById('aadhar-back')?.click()}
                  className="border-blue-500 text-blue-600 hover:bg-blue-50"
                >
                  <CreditCard className="w-4 h-4 mr-2" />
                  {documents.aadharBack ? 'Change File' : 'Add file'}
                </Button>
                {documents.aadharBack && (
                  <span className="text-sm text-gray-700">
                    {documents.aadharBack.name}
                  </span>
                )}
              </div>
            </div>

            {/* Passport Size Photo */}
            <div className="border-2 border-gray-200 rounded-lg p-4 bg-white">
              <Label htmlFor="passport-photo" className="text-base font-semibold mb-2 block">
                Passport Size Picture <span className="text-red-500">*</span>
              </Label>
              <p className="text-sm text-gray-600 mb-4">
                Upload 1 supported file: PDF, document, or image. Max 10 MB.
              </p>
              <div className="flex items-center gap-4">
                <Input
                  id="passport-photo"
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      if (file.size > 10 * 1024 * 1024) {
                        alert('File size must be less than 10 MB');
                        return;
                      }
                      setDocuments(prev => ({ ...prev, passportPhoto: file }));
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => document.getElementById('passport-photo')?.click()}
                  className="border-blue-500 text-blue-600 hover:bg-blue-50"
                >
                  <CreditCard className="w-4 h-4 mr-2" />
                  {documents.passportPhoto ? 'Change File' : 'Add file'}
                </Button>
                {documents.passportPhoto && (
                  <span className="text-sm text-gray-700">
                    {documents.passportPhoto.name}
                  </span>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3 pt-4">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => {
                  setShowDocumentUpload(false);
                  setDocuments({ aadharFront: null, aadharBack: null, passportPhoto: null });
                }}
                disabled={uploadingDocuments}
              >
                Skip for Now
              </Button>
              <Button
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
                onClick={handleDocumentUpload}
                disabled={uploadingDocuments || !documents.aadharFront || !documents.aadharBack || !documents.passportPhoto}
              >
                {uploadingDocuments ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <CreditCard className="w-4 h-4 mr-2" />
                    Upload Documents
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Login Dialog */}
      <Dialog open={showLoginDialog} onOpenChange={setShowLoginDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold text-center">Student Login</DialogTitle>
            <DialogDescription className="text-center">
              Enter your email and phone number to access your dashboard
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="login-email">Email Address</Label>
              <Input
                id="login-email"
                type="text"
                placeholder="your.email@example.com"
                value={loginData.email}
                onChange={(e) => setLoginData({ ...loginData, email: e.target.value })}
                required
              />
              <p className="text-xs text-gray-500">Use the email registered with your course.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="login-password">Phone Number (Password)</Label>
              <div className="relative">
                <Input
                  id="login-password"
                  type={showLoginPassword ? 'text' : 'password'}
                  placeholder="Enter your phone number"
                  value={loginData.password}
                  onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                  required
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                  onClick={() => setShowLoginPassword(!showLoginPassword)}
                >
                  {showLoginPassword ? (
                    <EyeOff className="h-4 w-4 text-gray-400" />
                  ) : (
                    <Eye className="h-4 w-4 text-gray-400" />
                  )}
                </Button>
              </div>
              <p className="text-xs text-gray-500">Enter the phone number linked to your account.</p>
            </div>
            {loginError && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                <p className="text-sm text-red-700">{loginError}</p>
              </div>
            )}
            <Button
              type="submit"
              className="w-full"
              disabled={loginLoading}
            >
              {loginLoading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Logging in...
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4 mr-2" />
                  Login
                </>
              )}
            </Button>
            <div className="relative py-2">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-white px-2 text-gray-500">Or continue with</span>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              className="w-full flex items-center justify-center gap-2"
              onClick={handleGoogleSignIn}
              disabled={googleLoading}
            >
              {googleLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  <svg
                    className="h-4 w-4"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      fill="#4285F4"
                      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.48c-.28 1.43-1.12 2.64-2.39 3.45v2.85h3.86c2.25-2.08 3.55-5.15 3.55-8.33z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.96-1.07 7.95-2.9l-3.86-2.85c-1.08.72-2.47 1.15-4.09 1.15-3.15 0-5.82-2.13-6.78-4.99H1.26v3.13C3.24 21.45 7.28 24 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.22 14.41a7.19 7.19 0 01-.37-2.32c0-.8.14-1.57.37-2.31V6.65H1.26A11.94 11.94 0 000 12.09c0 1.92.46 3.74 1.26 5.44l3.96-3.12z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.43-3.43C17.95 1.08 15.23 0 12 0 7.28 0 3.24 2.55 1.26 6.65l3.96 3.13c.96-2.86 3.63-5.03 6.78-5.03z"
                    />
                  </svg>
                  Sign in with Google
                </>
              )}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
