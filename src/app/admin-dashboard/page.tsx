"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { collection, query, orderBy, onSnapshot, where, getDocs } from 'firebase/firestore';
import { db, auth } from '@/lib/firebase';
import { signOut as firebaseSignOut } from 'firebase/auth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";
import { 
  Users, 
  DollarSign, 
  TrendingUp, 
  Calendar, 
  Search, 
  Download,
  Eye,
  Filter,
  GraduationCap,
  MapPin,
  CreditCard,
  CheckCircle,
  Clock,
  XCircle,
  BookOpen,
  Plus,
  Settings,
  BarChart3,
  FileText,
  Save,
  X,
  LogOut,
  Edit,
  Trash2,
  Menu,
  X as XIcon,
  Upload,
  Loader2,
  RefreshCw,
  Link2,
  Copy,
  Check,
  Share2
} from "lucide-react";

interface PaymentRecord {
  id: string;
  studentName: string;
  studentEmail: string;
  studentPhone: string;
  courseId: string;
  courseName: string;
  courseInstructor: string;
  courseLocation: string;
  paymentAmount: number;
  paymentCurrency: string;
  paymentType: string;
  scholarshipPercentage: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  paymentDate: any;
  createdAt: any;
  status: string;
  paymentStatus: string;
}

interface Student extends PaymentRecord {
  aadharFront?: string;
  aadharBack?: string;
  passportPhoto?: string;
  documentsUploaded?: boolean;
  documentsUploadedAt?: any;
  enrollmentId?: string;
}

interface Course {
  id: string;
  courseName: string;
  instructor: string;
  location: string;
  price: number;
  originalPrice?: number;
  registrationFee?: number;
  description: string;
  duration: string;
  maxStudents: number;
  status: 'active' | 'inactive';
  productId?: string;
}

export default function AdminEnrollmentDashboard() {
  const router = useRouter();
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [courseFilter, setCourseFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');
  const [activeTab, setActiveTab] = useState('enrollments');

  // Check authentication on component mount
  useEffect(() => {
    const checkAuth = () => {
      const isLoggedIn = localStorage.getItem('adminLoggedIn');
      const adminEmail = localStorage.getItem('adminEmail');
      
      if (!isLoggedIn || !adminEmail) {
        router.push('/');
        return;
      }
    };

    checkAuth();
  }, [router]);
  
  // Course management states
  const [courses, setCourses] = useState<Course[]>([]);
  const [newCourse, setNewCourse] = useState<Partial<Course>>({
    courseName: '',
    instructor: '',
    location: '',
    price: 0,
    originalPrice: 0,
    registrationFee: 0,
    description: '',
    duration: '',
    maxStudents: 0,
    status: 'active',
    productId: ''
  });
  const [isAddingCourse, setIsAddingCourse] = useState(false);
  const [courseSaveStatus, setCourseSaveStatus] = useState<'idle' | 'saving' | 'success' | 'error'>('idle');
  const [courseSaveMessage, setCourseSaveMessage] = useState('');
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [deletingCourseId, setDeletingCourseId] = useState<string | null>(null);
  const [deletingEnrollment, setDeletingEnrollment] = useState<{courseId: string, enrollmentId: string} | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  
  // Student Management states
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [studentSearchTerm, setStudentSearchTerm] = useState('');
  const [studentCourseFilter, setStudentCourseFilter] = useState('all');
  const [importingExcel, setImportingExcel] = useState(false);
  const [importStatus, setImportStatus] = useState<{success: boolean, message: string, imported: number, errors: number} | null>(null);
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [importedStudents, setImportedStudents] = useState<any[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  
  // Payment Link Generator states
  const [paymentLinkForm, setPaymentLinkForm] = useState({
    courseId: '',
    studentName: '',
    studentEmail: '',
    studentPhone: '',
    scholarshipPercentage: '0',
    paymentType: 'full' as 'full' | 'registration',
  });
  const [generatedLink, setGeneratedLink] = useState<{
    id: string;
    short_url: string;
    amount: number;
    status: string;
  } | null>(null);
  const [generatingLink, setGeneratingLink] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  // Convert imported students to Student format and combine with useMemo
  // Moved here to maintain consistent hook order (before useEffect)
  const { studentsList, filteredStudents } = useMemo(() => {
    // Combine enrollment students and imported students
    const enrollmentStudents: Student[] = payments as Student[];
    
    // Convert imported students to Student format
    // Filter out Google signups - only show enrolled/admitted students
    const convertedImportedStudents: Student[] = importedStudents
      .filter((student: any) => {
        // Exclude Google signups
        const isGoogleSignup = 
          student.source === 'google-signup' || 
          student.createdVia === 'google' || 
          (student.id && student.id.startsWith('google-'));
        return !isGoogleSignup;
      })
      .map((student: any) => {
      // Try multiple name field variations
      const studentName = student.name || 
                         student.studentName || 
                         student.Name || 
                         student.NAME || 
                         student['Student Name'] || 
                         student['STUDENT NAME'] ||
                         student.student_name ||
                         student.StudentName ||
                         '';
      
      
      return {
        id: student.id,
        studentName: studentName || student.email || student.phone || 'N/A',
        studentEmail: student.email || student.studentEmail || '',
        studentPhone: String(student.phone || student.studentPhone || ''),
        courseName: student.course || student.courseName || 'Not Assigned',
        courseId: '',
        courseInstructor: '',
        courseLocation: '',
        paymentAmount: 0,
        paymentCurrency: 'INR',
        paymentType: '',
        scholarshipPercentage: '',
        razorpayOrderId: '',
        razorpayPaymentId: '',
        razorpaySignature: '',
        paymentDate: student.importedAt,
        createdAt: student.importedAt,
        status: student.status || 'active',
        paymentStatus: 'success',
        aadharFront: student.idProofFront || '',
        aadharBack: student.idProofBack || '',
        passportPhoto: student.passportPhoto || '',
        documentsUploaded: !!(student.idProofFront || student.idProofBack || student.passportPhoto),
        enrollmentId: student.id
      };
    });

    // Combine both lists
    const combinedList: Student[] = [...enrollmentStudents, ...convertedImportedStudents];
    
    // Filter students based on search and filters
    const filtered = combinedList.filter(student => {
      const studentName = (student.studentName || '').toLowerCase();
      const studentEmail = (student.studentEmail || '').toLowerCase();
      const studentPhone = String(student.studentPhone || '');
      const courseName = (student.courseName || '').toLowerCase();
      const searchLower = studentSearchTerm.toLowerCase();
      
      const matchesSearch = 
        studentName.includes(searchLower) ||
        studentEmail.includes(searchLower) ||
        studentPhone.includes(studentSearchTerm) ||
        courseName.includes(searchLower);
      
      const matchesCourse = studentCourseFilter === 'all' || student.courseName === studentCourseFilter;
      
      return matchesSearch && matchesCourse;
    });

    return { studentsList: combinedList, filteredStudents: filtered };
  }, [importedStudents, payments, studentSearchTerm, studentCourseFilter]);

  // Calculate unique courses for student management
  const studentUniqueCourses = useMemo(() => {
    return Array.from(new Set(studentsList.map((s: Student) => s.courseName))).filter(Boolean).sort();
  }, [studentsList]);

  const handleLogout = async () => {
    // Check if user logged in with Google
    const authMethod = localStorage.getItem('adminAuthMethod');
    
    // Sign out from Firebase if Google login was used
    if (authMethod === 'google') {
      try {
        await firebaseSignOut(auth);
      } catch (error) {
        console.error('Error signing out from Firebase:', error);
      }
    }
    
    // Clear all admin session data
    localStorage.removeItem('adminLoggedIn');
    localStorage.removeItem('adminUser');
    localStorage.removeItem('adminEmail');
    localStorage.removeItem('adminAuthMethod');
    
    router.push('/');
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Validate file type
      const validExtensions = ['.xlsx', '.xls', '.csv'];
      const fileExtension = file.name.toLowerCase().substring(file.name.lastIndexOf('.'));
      
      if (!validExtensions.includes(fileExtension)) {
        setImportStatus({
          success: false,
          message: `Invalid file type. Please upload Excel (.xlsx, .xls) or CSV file. Selected: ${fileExtension}`,
          imported: 0,
          errors: 0
        });
        setSelectedFile(null);
        event.target.value = '';
        return;
      }
      
      setSelectedFile(file);
      setImportStatus(null);
    }
  };

  const handleExcelImport = async () => {
    if (!selectedFile) {
      setImportStatus({
        success: false,
        message: 'Please select a file first',
        imported: 0,
        errors: 0
      });
      return;
    }

    setImportingExcel(true);
    setImportStatus(null);

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);

      const response = await fetch('/api/students/import', {
        method: 'POST',
        body: formData,
      });

      let result;
      try {
        result = await response.json();
      } catch (parseError) {
        const text = await response.text();
        throw new Error(`Server error: ${response.status} ${response.statusText}`);
      }

      if (response.ok && result.success) {
        setImportStatus({
          success: true,
          message: result.message,
          imported: result.imported,
          errors: result.errors || 0
        });
        
        // Close dialog after success
        setTimeout(() => {
          setShowImportDialog(false);
          setSelectedFile(null);
          // Refresh student list after import
          fetchImportedStudents();
        }, 2000);
      } else {
        setImportStatus({
          success: false,
          message: result.error || result.details || 'Failed to import Excel file. Please check the file format and try again.',
          imported: result.imported || 0,
          errors: result.errors || 0
        });
      }
    } catch (error: any) {
      setImportStatus({
        success: false,
        message: error.message || 'Network error. Please check your connection and try again.',
        imported: 0,
        errors: 0
      });
    } finally {
      setImportingExcel(false);
    }
  };

  const loadCourses = async () => {
    try {
      const response = await fetch('/api/courses');
      if (response.ok) {
        const data = await response.json();
        setCourses(data.courses || []);
      }
    } catch (error) {
    }
  };

  const handleAddCourse = async () => {
    if (newCourse.courseName && newCourse.instructor && newCourse.location && newCourse.price) {
      try {
        setCourseSaveStatus('saving');
        setCourseSaveMessage('');
        
        const response = await fetch('/api/courses', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            courseData: {
              courseName: newCourse.courseName,
              instructor: newCourse.instructor,
              location: newCourse.location,
              price: Number(newCourse.price),
              originalPrice: newCourse.originalPrice ? Number(newCourse.originalPrice) : null,
              registrationFee: newCourse.registrationFee ? Number(newCourse.registrationFee) : null,
              description: newCourse.description || '',
              duration: newCourse.duration || '',
              maxStudents: newCourse.maxStudents ? Number(newCourse.maxStudents) : 0,
              status: newCourse.status || 'active',
              productId: newCourse.productId || null
            }
          }),
        });

        const responseData = await response.json();

        if (response.ok) {
          setCourseSaveStatus('success');
          setCourseSaveMessage('Course saved successfully!');
          
          // Reload courses after adding
          await loadCourses();
          
          // Reset form
          setNewCourse({
            courseName: '',
            instructor: '',
            location: '',
            price: 0,
            originalPrice: 0,
            registrationFee: 0,
            description: '',
            duration: '',
            maxStudents: 0,
            status: 'active'
          });
          
          // Close form after 2 seconds
          setTimeout(() => {
            setIsAddingCourse(false);
            setCourseSaveStatus('idle');
            setCourseSaveMessage('');
          }, 2000);
        } else {
          setCourseSaveStatus('error');
          setCourseSaveMessage(responseData.error || 'Failed to save course');
        }
      } catch (error) {
        setCourseSaveStatus('error');
        setCourseSaveMessage('Network error. Please try again.');
      }
    } else {
      setCourseSaveStatus('error');
      setCourseSaveMessage('Please fill in all required fields');
    }
  };

  const handleEditCourse = async () => {
    if (editingCourse && editingCourse.courseName && editingCourse.instructor && editingCourse.location && editingCourse.price) {
      try {
        setCourseSaveStatus('saving');
        setCourseSaveMessage('');
        
        const response = await fetch('/api/courses', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            courseId: editingCourse.id,
            courseData: {
              courseName: editingCourse.courseName,
              instructor: editingCourse.instructor,
              location: editingCourse.location,
              price: Number(editingCourse.price),
              originalPrice: editingCourse.originalPrice ? Number(editingCourse.originalPrice) : null,
              registrationFee: editingCourse.registrationFee ? Number(editingCourse.registrationFee) : null,
              description: editingCourse.description || '',
              duration: editingCourse.duration || '',
              maxStudents: editingCourse.maxStudents ? Number(editingCourse.maxStudents) : 0,
              status: editingCourse.status || 'active',
              productId: editingCourse.productId || null
            }
          }),
        });

        const responseData = await response.json();

        if (response.ok) {
          setCourseSaveStatus('success');
          setCourseSaveMessage('Course updated successfully!');
          
          // Reload courses after updating
          await loadCourses();
          
          // Close form after 2 seconds
          setTimeout(() => {
            setEditingCourse(null);
            setCourseSaveStatus('idle');
            setCourseSaveMessage('');
          }, 2000);
        } else {
          setCourseSaveStatus('error');
          setCourseSaveMessage(responseData.error || 'Failed to update course');
        }
      } catch (error) {
        setCourseSaveStatus('error');
        setCourseSaveMessage('Network error. Please try again.');
      }
    } else {
      setCourseSaveStatus('error');
      setCourseSaveMessage('Please fill in all required fields');
    }
  };

  const handleDeleteCourse = async (courseId: string) => {
    try {
      
      const response = await fetch(`/api/courses?id=${courseId}`, {
        method: 'DELETE',
      });

      const responseData = await response.json();

      if (response.ok) {
        // Reload courses after deleting
        await loadCourses();
        setDeletingCourseId(null);
      } else {
        alert(responseData.error || 'Failed to delete course');
      }
    } catch (error) {
      alert('Network error. Please try again.');
    }
  };

  const handleDeleteEnrollment = async (courseId: string, enrollmentId: string) => {
    try {
      const response = await fetch(`/api/enrollments?courseId=${courseId}&enrollmentId=${enrollmentId}`, {
        method: 'DELETE',
      });

      const responseData = await response.json();

      if (response.ok) {
        // Reload enrollments after deleting
        const coursesSnapshot = await getDocs(collection(db, 'courses'));
        const allCourses = coursesSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));
        
        const allEnrollments: any[] = [];
        
        for (const course of allCourses) {
          const enrollmentsSnapshot = await getDocs(
            collection(db, 'courses', course.id, 'enrollments')
          );
          
          const courseEnrollments = enrollmentsSnapshot.docs.map(doc => ({
            id: doc.id,
            courseId: course.id,
            ...doc.data()
          }));
          
          allEnrollments.push(...courseEnrollments);
        }
        
        allEnrollments.sort((a, b) => {
          const dateA = a.createdAt?.toDate?.() || new Date(a.createdAt);
          const dateB = b.createdAt?.toDate?.() || new Date(b.createdAt);
          return dateB.getTime() - dateA.getTime();
        });
        
        setPayments(allEnrollments);
        setDeletingEnrollment(null);
      } else {
        alert(responseData.error || 'Failed to delete enrollment');
      }
    } catch (error) {
      alert('Network error. Please try again.');
    }
  };

  useEffect(() => {
    // Fetch enrollments from all courses
    const fetchEnrollments = async () => {
      try {
        setLoading(true);
        
        // Get all courses first
        const coursesSnapshot = await getDocs(collection(db, 'courses'));
        const allCourses = coursesSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));
        
        // Fetch enrollments from each course
        const allEnrollments: any[] = [];
        
        for (const course of allCourses) {
          const enrollmentsSnapshot = await getDocs(
            collection(db, 'courses', course.id, 'enrollments')
          );
          
          const courseEnrollments = enrollmentsSnapshot.docs.map(doc => ({
            id: doc.id,
            courseId: course.id,
            ...doc.data()
          }));
          
          allEnrollments.push(...courseEnrollments);
        }
        
        // Sort by creation date (newest first)
        allEnrollments.sort((a, b) => {
          const dateA = a.createdAt?.toDate?.() || new Date(a.createdAt);
          const dateB = b.createdAt?.toDate?.() || new Date(b.createdAt);
          return dateB.getTime() - dateA.getTime();
        });
        
        setPayments(allEnrollments);
        setLoading(false);
        
      } catch (error) {
        setLoading(false);
      }
    };

    fetchEnrollments();
    loadCourses();
    fetchImportedStudents();
  }, []);

  // Fetch students from Firebase students collection
  const fetchImportedStudents = async () => {
    try {
      setLoadingStudents(true);
      const response = await fetch('/api/students?' + new URLSearchParams({ 
        timestamp: Date.now().toString() // Force fresh fetch
      }));
      
      if (!response.ok) {
        const errorText = await response.text();
        return;
      }
      
      const data = await response.json();
      
      if (data.success) {
        const students = data.data || [];
        setImportedStudents(students);
      } else {
        setImportedStudents([]);
      }
    } catch (error: any) {
      setImportedStudents([]);
    } finally {
      setLoadingStudents(false);
    }
  };

  // Filter payments based on search and filters
  const filteredPayments = payments.filter(payment => {
    const matchesSearch = 
      payment.studentName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      payment.studentEmail.toLowerCase().includes(searchTerm.toLowerCase()) ||
      payment.courseName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      payment.razorpayPaymentId.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = statusFilter === 'all' || payment.paymentStatus === statusFilter;
    const matchesCourse = courseFilter === 'all' || payment.courseName === courseFilter;
    
    const matchesDate = (() => {
      if (dateFilter === 'all') return true;
      const paymentDate = payment.paymentDate?.toDate?.() || new Date(payment.paymentDate);
      const now = new Date();
      
      switch (dateFilter) {
        case 'today':
          return paymentDate.toDateString() === now.toDateString();
        case 'week':
          const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          return paymentDate >= weekAgo;
        case 'month':
          const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
          return paymentDate >= monthAgo;
        default:
          return true;
      }
    })();

    return matchesSearch && matchesStatus && matchesCourse && matchesDate;
  });

  // Calculate statistics
  const totalEnrollments = payments.length;
  const totalRevenue = payments.reduce((sum, payment) => sum + payment.paymentAmount, 0);
  const successfulPayments = payments.filter(p => p.paymentStatus === 'success').length;
  const uniqueCourses = [...new Set(payments.map(p => p.courseName))].length;

  const formatCurrency = (amount: number): string => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const formatDate = (date: any): string => {
    if (!date) return 'N/A';
    const d = date.toDate ? date.toDate() : new Date(date);
    return d.toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'success':
        return <Badge className="bg-green-100 text-green-800 border-green-200"><CheckCircle className="w-3 h-3 mr-1" />Success</Badge>;
      case 'failed':
        return <Badge className="bg-red-100 text-red-800 border-red-200"><XCircle className="w-3 h-3 mr-1" />Failed</Badge>;
      case 'pending':
        return <Badge className="bg-yellow-100 text-yellow-800 border-yellow-200"><Clock className="w-3 h-3 mr-1" />Pending</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const exportToCSV = () => {
    const csvContent = [
      ['Student Name', 'Email', 'Phone', 'Course', 'Instructor', 'Location', 'Amount', 'Payment Type', 'Scholarship %', 'Status', 'Payment Date', 'Order ID', 'Payment ID'].join(','),
      ...filteredPayments.map(payment => [
        payment.studentName,
        payment.studentEmail,
        payment.studentPhone,
        payment.courseName,
        payment.courseInstructor,
        payment.courseLocation,
        payment.paymentAmount,
        payment.paymentType,
        payment.scholarshipPercentage,
        payment.paymentStatus,
        formatDate(payment.paymentDate),
        payment.razorpayOrderId,
        payment.razorpayPaymentId
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `enrollments-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading enrollment data...</p>
        </div>
      </div>
    );
  }

  const sidebarItems = [
    { id: 'enrollments', label: 'Enrollments', icon: Users },
    { id: 'courses', label: 'Course Management', icon: BookOpen },
    { id: 'students', label: 'Student Management', icon: Users },
    { id: 'reports', label: 'Reports & Analytics', icon: FileText },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const renderEnrollments = () => (
    <div className="space-y-6 sm:space-y-8">
      {/* Statistics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
        <Card className="bg-gradient-to-r from-blue-500 to-blue-600 text-white">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Enrollments</CardTitle>
            <Users className="h-4 w-4" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalEnrollments}</div>
            <p className="text-xs text-blue-100">All time enrollments</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-r from-green-500 to-green-600 text-white">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <DollarSign className="h-4 w-4" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(totalRevenue)}</div>
            <p className="text-xs text-green-100">From all payments</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-r from-purple-500 to-purple-600 text-white">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Successful Payments</CardTitle>
            <CheckCircle className="h-4 w-4" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{successfulPayments}</div>
            <p className="text-xs text-purple-100">{((successfulPayments / totalEnrollments) * 100).toFixed(1)}% success rate</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-r from-orange-500 to-orange-600 text-white">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Courses</CardTitle>
            <TrendingUp className="h-4 w-4" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{uniqueCourses}</div>
            <p className="text-xs text-orange-100">Courses with enrollments</p>
          </CardContent>
        </Card>
            </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
            <Filter className="w-4 h-4 sm:w-5 sm:h-5" />
            Filters & Search
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <Input
                placeholder="Search by name, email, course..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Payment Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="success">Success</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
              </SelectContent>
            </Select>

            <Select value={courseFilter} onValueChange={setCourseFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Course" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Courses</SelectItem>
                {[...new Set(payments.map(p => p.courseName))].map(course => (
                  <SelectItem key={course} value={course}>{course}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={dateFilter} onValueChange={setDateFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Date Range" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Time</SelectItem>
                <SelectItem value="today">Today</SelectItem>
                <SelectItem value="week">Last 7 Days</SelectItem>
                <SelectItem value="month">Last 30 Days</SelectItem>
              </SelectContent>
            </Select>
              </div>
            </CardContent>
          </Card>

      {/* Payments Table */}
          <Card>
        <CardHeader>
          <CardTitle className="text-base sm:text-lg">Enrollment Records ({filteredPayments.length})</CardTitle>
          <CardDescription className="text-xs sm:text-sm">
            Complete list of all student enrollments and payments
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto -mx-4 sm:mx-0">
            <div className="inline-block min-w-full align-middle">
              <div className="overflow-hidden sm:rounded-lg">
                <Table className="min-w-full">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="whitespace-nowrap">Student</TableHead>
                      <TableHead className="whitespace-nowrap">Course</TableHead>
                      <TableHead className="hidden lg:table-cell">Instructor</TableHead>
                      <TableHead className="hidden md:table-cell">Location</TableHead>
                      <TableHead className="whitespace-nowrap">Amount</TableHead>
                      <TableHead className="hidden sm:table-cell">Type</TableHead>
                      <TableHead className="hidden lg:table-cell">Scholarship</TableHead>
                      <TableHead className="whitespace-nowrap">Status</TableHead>
                      <TableHead className="hidden md:table-cell">Date</TableHead>
                      <TableHead className="whitespace-nowrap">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredPayments.map((payment) => (
                      <TableRow key={payment.id}>
                        <TableCell>
                          <div>
                            <div className="font-medium">{payment.studentName}</div>
                            <div className="text-sm text-gray-500">{payment.studentEmail}</div>
                            <div className="text-sm text-gray-500">{payment.studentPhone}</div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">{payment.courseName}</div>
                          <div className="text-sm text-gray-500">ID: {payment.courseId}</div>
                        </TableCell>
                        <TableCell className="hidden lg:table-cell">{payment.courseInstructor}</TableCell>
                        <TableCell className="hidden md:table-cell">
                          <div className="flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-gray-400" />
                            {payment.courseLocation}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">{formatCurrency(payment.paymentAmount)}</div>
                          <div className="text-sm text-gray-500">{payment.paymentCurrency}</div>
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">
                          <Badge variant="outline" className="capitalize text-xs">
                            {payment.paymentType}
                          </Badge>
                        </TableCell>
                        <TableCell className="hidden lg:table-cell">
                          <Badge variant="secondary" className="text-xs">
                            {payment.scholarshipPercentage}%
                          </Badge>
                        </TableCell>
                        <TableCell>{getStatusBadge(payment.paymentStatus)}</TableCell>
                        <TableCell className="hidden md:table-cell">
                          <div className="text-xs sm:text-sm">
                            {formatDate(payment.paymentDate)}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-1 sm:gap-2">
                            <Button variant="outline" size="sm" className="text-xs sm:text-sm px-2 sm:px-3">
                              <Eye className="w-3 h-3 sm:w-4 sm:h-4 sm:mr-1" />
                              <span className="hidden sm:inline">View</span>
                            </Button>
                            <Button 
                              variant="outline" 
                              size="sm"
                              className="border-red-500 text-red-600 hover:bg-red-50 hover:border-red-600 text-xs sm:text-sm px-2 sm:px-3"
                              onClick={() => setDeletingEnrollment({
                                courseId: payment.courseId,
                                enrollmentId: payment.id
                              })}
                            >
                              <Trash2 className="w-3 h-3 sm:w-4 sm:h-4 sm:mr-1" />
                              <span className="hidden sm:inline">Remove</span>
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );

  const renderCourseManagement = () => (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold">Course Management</h2>
          <p className="text-sm sm:text-base text-muted-foreground">Manage your courses and programs</p>
        </div>
        <Button 
          onClick={() => setIsAddingCourse(true)} 
          className="bg-blue-600 hover:bg-blue-700 w-full sm:w-auto"
          size="sm"
        >
          <Plus className="w-4 h-4 mr-2" />
          Add Course
        </Button>
      </div>

      {isAddingCourse && (
          <Card>
          <CardHeader>
            <CardTitle>Add New Course</CardTitle>
            <CardDescription>Fill in the course details below</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="courseName">Course Name *</Label>
                <Input
                  id="courseName"
                  value={newCourse.courseName}
                  onChange={(e) => setNewCourse({...newCourse, courseName: e.target.value})}
                  placeholder="Enter course name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="instructor">Instructor *</Label>
                <Input
                  id="instructor"
                  value={newCourse.instructor}
                  onChange={(e) => setNewCourse({...newCourse, instructor: e.target.value})}
                  placeholder="Enter instructor name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="location">Location *</Label>
                <Input
                  id="location"
                  value={newCourse.location}
                  onChange={(e) => setNewCourse({...newCourse, location: e.target.value})}
                  placeholder="Enter location"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="price">Price (₹) *</Label>
                <Input
                  id="price"
                  type="number"
                  value={newCourse.price}
                  onChange={(e) => setNewCourse({...newCourse, price: Number(e.target.value)})}
                  placeholder="Enter course price"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="originalPrice">Original Price (₹)</Label>
                <Input
                  id="originalPrice"
                  type="number"
                  value={newCourse.originalPrice}
                  onChange={(e) => setNewCourse({...newCourse, originalPrice: Number(e.target.value)})}
                  placeholder="Enter original price"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="registrationFee">Registration Fee (₹)</Label>
                <Input
                  id="registrationFee"
                  type="number"
                  value={newCourse.registrationFee}
                  onChange={(e) => setNewCourse({...newCourse, registrationFee: Number(e.target.value)})}
                  placeholder="Enter registration fee"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="duration">Duration</Label>
                <Input
                  id="duration"
                  value={newCourse.duration}
                  onChange={(e) => setNewCourse({...newCourse, duration: e.target.value})}
                  placeholder="e.g., 12 months"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="maxStudents">Max Students</Label>
                <Input
                  id="maxStudents"
                  type="number"
                  value={newCourse.maxStudents}
                  onChange={(e) => setNewCourse({...newCourse, maxStudents: Number(e.target.value)})}
                  placeholder="Maximum students"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="productId">Product ID</Label>
                <Input
                  id="productId"
                  value={newCourse.productId || ''}
                  onChange={(e) => setNewCourse({...newCourse, productId: e.target.value})}
                  placeholder="Enter product ID (e.g., 694388096701e9218b635afb)"
                />
                <p className="text-xs text-gray-500">Product ID for QET quiz integration</p>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={newCourse.description}
                onChange={(e) => setNewCourse({...newCourse, description: e.target.value})}
                placeholder="Enter course description"
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="status">Status</Label>
              <Select value={newCourse.status} onValueChange={(value: 'active' | 'inactive') => setNewCourse({...newCourse, status: value})}>
                <SelectTrigger>
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {/* Status Message */}
            {courseSaveStatus !== 'idle' && (
              <div className={`p-4 rounded-lg border ${
                courseSaveStatus === 'success' 
                  ? 'bg-green-50 border-green-200 text-green-800' 
                  : courseSaveStatus === 'error'
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : 'bg-blue-50 border-blue-200 text-blue-800'
              }`}>
                {courseSaveStatus === 'saving' && (
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                    Saving course...
                  </div>
                )}
                {courseSaveStatus === 'success' && (
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" />
                    {courseSaveMessage}
                  </div>
                )}
                {courseSaveStatus === 'error' && (
                  <div className="flex items-center gap-2">
                    <XCircle className="w-4 h-4" />
                    {courseSaveMessage}
                  </div>
                )}
              </div>
            )}

            <div className="flex gap-2">
              <Button 
                onClick={handleAddCourse} 
                className="bg-green-600 hover:bg-green-700"
                disabled={courseSaveStatus === 'saving'}
              >
                {courseSaveStatus === 'saving' ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    Save Course
                  </>
                )}
              </Button>
              <Button 
                variant="outline" 
                onClick={() => {
                  setIsAddingCourse(false);
                  setCourseSaveStatus('idle');
                  setCourseSaveMessage('');
                }}
                disabled={courseSaveStatus === 'saving'}
              >
                <X className="w-4 h-4 mr-2" />
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
        {courses.map((course) => (
          <Card key={course.id} className="hover:shadow-lg transition-shadow flex flex-col">
            <CardHeader>
              <div className="flex justify-between items-start">
                <div>
                  <CardTitle className="text-lg">{course.courseName}</CardTitle>
                  <CardDescription className="flex items-center gap-1 mt-1">
                    <GraduationCap className="w-4 h-4" />
                    {course.instructor}
                  </CardDescription>
                </div>
                <Badge variant={course.status === 'active' ? 'default' : 'secondary'}>
                  {course.status}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 flex-1 flex flex-col">
              <div className="flex-1 space-y-3">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <MapPin className="w-4 h-4" />
                  {course.location}
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Calendar className="w-4 h-4" />
                  {course.duration}
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Users className="w-4 h-4" />
                  Max {course.maxStudents} students
                </div>
                <Separator />
                <div className="space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium">Price:</span>
                    <span className="text-sm font-bold">{formatCurrency(course.price)}</span>
                  </div>
                  {course.originalPrice && course.originalPrice > course.price && (
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Original:</span>
                      <span className="text-sm text-muted-foreground line-through">{formatCurrency(course.originalPrice)}</span>
                    </div>
                  )}
                  {course.registrationFee && (
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Registration:</span>
                      <span className="text-sm text-muted-foreground">{formatCurrency(course.registrationFee)}</span>
                    </div>
                  )}
                </div>
                {course.description && (
                  <p className="text-sm text-muted-foreground line-clamp-2">{course.description}</p>
                )}
              </div>
              {/* Action Buttons - Always Visible */}
              <Separator className="my-3 bg-gray-300" />
              <div className="flex gap-2 w-full mt-4" style={{ minHeight: '44px' }}>
                <Button 
                  variant="outline" 
                  size="default" 
                  className="flex-1 bg-blue-50 border-2 border-blue-600 text-blue-700 hover:bg-blue-100 hover:border-blue-700 font-semibold shadow-sm py-2.5 px-4"
                  onClick={() => {
                    setEditingCourse(course);
                  }}
                >
                  <Edit className="w-4 h-4 mr-2" />
                  Edit Course
                </Button>
                <Button 
                  variant="outline" 
                  size="default" 
                  className="flex-1 bg-red-50 border-2 border-red-600 text-red-700 hover:bg-red-100 hover:border-red-700 font-semibold shadow-sm py-2.5 px-4"
                  onClick={() => {
                    setDeletingCourseId(course.id);
                  }}
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Delete Course
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Edit Course Dialog */}
      {editingCourse && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-3xl max-h-[90vh] overflow-y-auto">
            <CardHeader>
              <CardTitle>Edit Course</CardTitle>
              <CardDescription>Update the course details below</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-courseName">Course Name *</Label>
                  <Input
                    id="edit-courseName"
                    value={editingCourse.courseName}
                    onChange={(e) => setEditingCourse({...editingCourse, courseName: e.target.value})}
                    placeholder="Enter course name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-instructor">Instructor *</Label>
                  <Input
                    id="edit-instructor"
                    value={editingCourse.instructor}
                    onChange={(e) => setEditingCourse({...editingCourse, instructor: e.target.value})}
                    placeholder="Enter instructor name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-location">Location *</Label>
                  <Input
                    id="edit-location"
                    value={editingCourse.location}
                    onChange={(e) => setEditingCourse({...editingCourse, location: e.target.value})}
                    placeholder="Enter location"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-price">Price (₹) *</Label>
                  <Input
                    id="edit-price"
                    type="number"
                    value={editingCourse.price}
                    onChange={(e) => setEditingCourse({...editingCourse, price: Number(e.target.value)})}
                    placeholder="Enter course price"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-originalPrice">Original Price (₹)</Label>
                  <Input
                    id="edit-originalPrice"
                    type="number"
                    value={editingCourse.originalPrice || ''}
                    onChange={(e) => setEditingCourse({...editingCourse, originalPrice: Number(e.target.value)})}
                    placeholder="Enter original price"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-registrationFee">Registration Fee (₹)</Label>
                  <Input
                    id="edit-registrationFee"
                    type="number"
                    value={editingCourse.registrationFee || ''}
                    onChange={(e) => setEditingCourse({...editingCourse, registrationFee: Number(e.target.value)})}
                    placeholder="Enter registration fee"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-duration">Duration</Label>
                  <Input
                    id="edit-duration"
                    value={editingCourse.duration}
                    onChange={(e) => setEditingCourse({...editingCourse, duration: e.target.value})}
                    placeholder="e.g., 12 months"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-maxStudents">Max Students</Label>
                  <Input
                    id="edit-maxStudents"
                    type="number"
                    value={editingCourse.maxStudents}
                    onChange={(e) => setEditingCourse({...editingCourse, maxStudents: Number(e.target.value)})}
                    placeholder="Maximum students"
                  />
                </div>
              </div>
              
              {/* Product ID Field - Full Width */}
              <div className="space-y-2">
                <Label htmlFor="edit-productId">Product ID *</Label>
                <Input
                  id="edit-productId"
                  value={editingCourse.productId || ''}
                  onChange={(e) => setEditingCourse({...editingCourse, productId: e.target.value})}
                  placeholder="Enter product ID (e.g., 694388096701e9218b635afb)"
                  className="w-full"
                />
                <p className="text-xs text-gray-500">Product ID for QET quiz integration. Required for auto-fetching student data and scholarship calculation.</p>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="edit-description">Description</Label>
                <Textarea
                  id="edit-description"
                  value={editingCourse.description}
                  onChange={(e) => setEditingCourse({...editingCourse, description: e.target.value})}
                  placeholder="Enter course description"
                  rows={3}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-status">Status</Label>
                <Select value={editingCourse.status} onValueChange={(value: 'active' | 'inactive') => setEditingCourse({...editingCourse, status: value})}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              {/* Status Message */}
              {courseSaveStatus !== 'idle' && (
                <div className={`p-4 rounded-lg border ${
                  courseSaveStatus === 'success' 
                    ? 'bg-green-50 border-green-200 text-green-800' 
                    : courseSaveStatus === 'error'
                    ? 'bg-red-50 border-red-200 text-red-800'
                    : 'bg-blue-50 border-blue-200 text-blue-800'
                }`}>
                  {courseSaveStatus === 'saving' && (
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                      Updating course...
                    </div>
                  )}
                  {courseSaveStatus === 'success' && (
                    <div className="flex items-center gap-2">
                      <CheckCircle className="w-4 h-4" />
                      {courseSaveMessage}
                    </div>
                  )}
                  {courseSaveStatus === 'error' && (
                    <div className="flex items-center gap-2">
                      <XCircle className="w-4 h-4" />
                      {courseSaveMessage}
                    </div>
                  )}
                </div>
              )}

              <div className="flex gap-2">
                <Button 
                  onClick={handleEditCourse} 
                  className="bg-blue-600 hover:bg-blue-700"
                  disabled={courseSaveStatus === 'saving'}
                >
                  {courseSaveStatus === 'saving' ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                      Updating...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 mr-2" />
                      Update Course
                    </>
                  )}
                </Button>
                <Button 
                  variant="outline" 
                  onClick={() => {
                    setEditingCourse(null);
                    setCourseSaveStatus('idle');
                    setCourseSaveMessage('');
                  }}
                  disabled={courseSaveStatus === 'saving'}
                >
                  <X className="w-4 h-4 mr-2" />
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {deletingCourseId && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-red-600">
                <Trash2 className="w-5 h-5" />
                Delete Course
              </CardTitle>
              <CardDescription>
                Are you sure you want to delete this course? This action cannot be undone.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <p className="text-sm text-red-800">
                  <strong>Warning:</strong> Deleting this course will permanently remove it from your system. 
                  All associated data will be lost.
                </p>
              </div>
              <div className="flex gap-2">
                <Button 
                  variant="outline"
                  className="flex-1"
                  onClick={() => setDeletingCourseId(null)}
                >
                  Cancel
                </Button>
                <Button 
                  className="flex-1 bg-red-600 hover:bg-red-700"
                  onClick={() => handleDeleteCourse(deletingCourseId)}
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Delete Course
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Delete Enrollment Confirmation Dialog */}
      {deletingEnrollment && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-red-600">
                <Trash2 className="w-5 h-5" />
                Remove Enrollment
              </CardTitle>
              <CardDescription>
                Are you sure you want to remove this enrollment record? This action cannot be undone.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <p className="text-sm text-red-800">
                  <strong>Warning:</strong> Deleting this enrollment will permanently remove the record from your system. 
                  All payment and student information associated with this enrollment will be lost.
                </p>
              </div>
              <div className="flex gap-2">
                <Button 
                  variant="outline"
                  className="flex-1"
                  onClick={() => setDeletingEnrollment(null)}
                >
                  Cancel
                </Button>
                <Button 
                  className="flex-1 bg-red-600 hover:bg-red-700"
                  onClick={() => deletingEnrollment && handleDeleteEnrollment(deletingEnrollment.courseId, deletingEnrollment.enrollmentId)}
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Remove Enrollment
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );


  // Helper function to extract Google Drive link from base64 HTML
  const extractDriveLinkFromBase64 = (base64Html: string): string | null => {
    try {
      // Decode base64 to get HTML content
      const base64Part = base64Html.split(',')[1] || base64Html;
      const htmlContent = atob(base64Part);
      
      // Try multiple patterns to find Google Drive file ID
      const patterns = [
        /\/file\/d\/([a-zA-Z0-9_-]+)/,
        /id=([a-zA-Z0-9_-]+)/,
        /"fileId":"([a-zA-Z0-9_-]+)"/,
        /file\/d\/([a-zA-Z0-9_-]+)/,
        /drive\.google\.com\/.*[?&]id=([a-zA-Z0-9_-]+)/,
      ];
      
      for (const pattern of patterns) {
        const match = htmlContent.match(pattern);
        if (match && match[1]) {
          const fileId = match[1];
          return `https://drive.google.com/uc?export=download&id=${fileId}`;
        }
      }
      
      return null;
    } catch (error) {
      return null;
    }
  };

  // Helper function to convert base64 HTML to image URL (for preview in img tag)
  const getImageUrl = (data: string): string => {
    if (!data || data.trim() === '') {
      return '';
    }
    
    const trimmedData = data.trim();
    
    // If it's already a valid image base64, return as is
    if (trimmedData.startsWith('data:image/')) {
      return trimmedData;
    }
    
    // If it's HTML base64, try to extract Google Drive link
    if (trimmedData.startsWith('data:text/html')) {
      const driveLink = extractDriveLinkFromBase64(trimmedData);
      if (driveLink) {
        return driveLink;
      }
      // Return empty to trigger error handler
      return '';
    }
    
    // For Firebase Storage URLs, return as is (they work directly in img tags)
    if (trimmedData.includes('firebasestorage') || trimmedData.includes('firebase')) {
      return trimmedData;
    }
    
    // If it's a Google Drive view URL, convert to preview URL for img tag
    if (trimmedData.includes('drive.google.com/file/d/') && trimmedData.includes('/view')) {
      const fileIdMatch = trimmedData.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
      if (fileIdMatch && fileIdMatch[1]) {
        // Use preview URL for img tag - but this might not work due to CORS
        // So we'll return the view URL and let the browser handle it
        return trimmedData;
      }
    }
    
    // If it's a Google Drive download URL, try to convert to view for preview
    if (trimmedData.includes('drive.google.com/uc?export=download')) {
      const fileIdMatch = trimmedData.match(/[?&]id=([a-zA-Z0-9_-]+)/);
      if (fileIdMatch && fileIdMatch[1]) {
        // Return view URL instead - might work better
        return `https://drive.google.com/file/d/${fileIdMatch[1]}/view`;
      }
    }
    
    // If it's a regular URL, return as is
    if (trimmedData.startsWith('http://') || trimmedData.startsWith('https://')) {
      return trimmedData;
    }
    
    // Return as is for other cases
    return trimmedData;
  };

  // Helper function to get full view URL (for clicking to view full size)
  const getFullViewUrl = (data: string): string => {
    if (!data || data.trim() === '') {
      return '';
    }
    
    const trimmedData = data.trim();
    
    // If it's already a valid image base64, return as is
    if (trimmedData.startsWith('data:image/')) {
      return trimmedData;
    }
    
    // If it's HTML base64, try to extract Google Drive link and convert to view URL
    if (trimmedData.startsWith('data:text/html')) {
      try {
        const base64Part = trimmedData.split(',')[1] || trimmedData;
        const htmlContent = atob(base64Part);
        
        // Try to find Google Drive file ID
        const patterns = [
          /\/file\/d\/([a-zA-Z0-9_-]+)/,
          /id=([a-zA-Z0-9_-]+)/,
          /"fileId":"([a-zA-Z0-9_-]+)"/,
        ];
        
        for (const pattern of patterns) {
          const match = htmlContent.match(pattern);
          if (match && match[1]) {
            const fileId = match[1];
            // Use view URL for full viewing
            return `https://drive.google.com/file/d/${fileId}/view`;
          }
        }
      } catch (error) {
        // Fallback to regular extraction
        const driveLink = extractDriveLinkFromBase64(trimmedData);
        if (driveLink) {
          // Convert download URL to view URL
          const fileIdMatch = driveLink.match(/[?&]id=([a-zA-Z0-9_-]+)/);
          if (fileIdMatch && fileIdMatch[1]) {
            return `https://drive.google.com/file/d/${fileIdMatch[1]}/view`;
          }
          return driveLink;
        }
      }
      return '';
    }
    
    // If it's a Google Drive download/preview URL, convert to view URL
    if (trimmedData.includes('drive.google.com/uc?')) {
      const fileIdMatch = trimmedData.match(/[?&]id=([a-zA-Z0-9_-]+)/);
      if (fileIdMatch && fileIdMatch[1]) {
        return `https://drive.google.com/file/d/${fileIdMatch[1]}/view`;
      }
    }
    
    // If it's a Google Drive file URL, ensure it's a view URL
    if (trimmedData.includes('drive.google.com/file/d/')) {
      // If it already has /view, return as is
      if (trimmedData.includes('/view')) {
        return trimmedData;
      }
      // Otherwise, add /view
      const fileIdMatch = trimmedData.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
      if (fileIdMatch && fileIdMatch[1]) {
        return `https://drive.google.com/file/d/${fileIdMatch[1]}/view`;
      }
    }
    
    // For Firebase Storage or other URLs, return as is
    if (trimmedData.startsWith('http://') || trimmedData.startsWith('https://')) {
      return trimmedData;
    }
    
    return trimmedData;
  };

  // Render student management UI
  const renderStudentManagement = () => {
    return (
      <div className="space-y-6 sm:space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">Student Management</h2>
            <p className="text-sm text-gray-600 mt-1">View and manage all enrolled students</p>
          </div>
          <div className="flex gap-2">
            <Button
              onClick={() => router.push('/students')}
              variant="outline"
              className="border-blue-600 text-blue-600 hover:bg-blue-50"
            >
              <Users className="w-4 h-4 mr-2" />
              View All Students
            </Button>
            <Button
              onClick={fetchImportedStudents}
              variant="outline"
              className="border-purple-600 text-purple-600 hover:bg-purple-50"
              disabled={loadingStudents}
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${loadingStudents ? 'animate-spin' : ''}`} />
              Refresh Images
            </Button>
            <Button
              onClick={() => setShowImportDialog(true)}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              <Upload className="w-4 h-4 mr-2" />
              Import Excel
            </Button>
          </div>
        </div>

        
        {importStatus && (
          <Card className={importStatus.success ? 'border-green-500 bg-green-50' : 'border-red-500 bg-red-50'}>
            <CardContent className="pt-6">
              <div className="flex items-start gap-3">
                {importStatus.success ? (
                  <CheckCircle className="w-5 h-5 text-green-600 mt-0.5" />
                ) : (
                  <XCircle className="w-5 h-5 text-red-600 mt-0.5" />
                )}
                <div className="flex-1">
                  <p className={`font-semibold ${importStatus.success ? 'text-green-900' : 'text-red-900'}`}>
                    {importStatus.message}
                  </p>
                  {importStatus.success && (
                    <p className="text-sm text-green-700 mt-1">
                      Successfully imported {importStatus.imported} students
                      {importStatus.errors > 0 && ` (${importStatus.errors} errors)`}
                    </p>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setImportStatus(null)}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Import Dialog */}
        {showImportDialog && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <Card className="w-full max-w-md">
              <CardHeader className="flex flex-row items-center justify-between border-b pb-4">
                <div>
                  <CardTitle className="text-xl">Import Students from Excel</CardTitle>
                  <CardDescription className="mt-1">Upload Excel file to import student data</CardDescription>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setShowImportDialog(false);
                    setImportStatus(null);
                  }}
                >
                  <X className="w-5 h-5" />
                </Button>
              </CardHeader>
              <CardContent className="pt-6 space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="excel-file">Select Excel File (.xlsx, .xls, .csv)</Label>
                  <Input
                    id="excel-file"
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleFileSelect}
                    disabled={importingExcel}
                    className="cursor-pointer"
                  />
                  {selectedFile && (
                    <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                      <p className="text-sm text-green-800">
                        <CheckCircle className="w-4 h-4 inline mr-2" />
                        Selected: <strong>{selectedFile.name}</strong> ({(selectedFile.size / 1024).toFixed(2)} KB)
                      </p>
                    </div>
                  )}
                  <p className="text-xs text-gray-500">
                    Supported formats: Excel (.xlsx, .xls) or CSV files
                  </p>
                </div>

                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <h4 className="font-semibold text-blue-900 mb-2 text-sm">Expected Excel Columns:</h4>
                  <ul className="text-xs text-blue-800 space-y-1 list-disc list-inside">
                    <li>Name</li>
                    <li>Phone Number</li>
                    <li>Passport Size Picture (Email)</li>
                    <li>Course</li>
                    <li>Father Name</li>
                    <li>Father Mobile Ni</li>
                    <li>Address</li>
                    <li>Id Proof Front (Optional - Google Drive Link)</li>
                    <li>Id Proof Back (Optional - Google Drive Link)</li>
                    <li>Passport Size Picture (Optional - Google Drive Link)</li>
                  </ul>
                </div>

                {importingExcel && (
                  <div className="flex items-center gap-2 text-blue-600">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span className="text-sm">Importing students...</span>
                  </div>
                )}

                <div className="flex gap-2 pt-2">
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => {
                      setShowImportDialog(false);
                      setImportStatus(null);
                      setSelectedFile(null);
                    }}
                    disabled={importingExcel}
                  >
                    Cancel
                  </Button>
                  <Button
                    className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                    onClick={handleExcelImport}
                    disabled={importingExcel || !selectedFile}
                  >
                    {importingExcel ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Importing...
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4 mr-2" />
                        Import Students
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Filters */}
        <Card>
          <CardContent className="pt-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="student-search">Search Students</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <Input
                    id="student-search"
                    placeholder="Search by name, email, phone, or course..."
                    value={studentSearchTerm}
                    onChange={(e) => setStudentSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="student-course-filter">Filter by Course</Label>
                <Select value={studentCourseFilter} onValueChange={setStudentCourseFilter}>
                  <SelectTrigger id="student-course-filter">
                    <SelectValue placeholder="All Courses" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Courses</SelectItem>
                    {studentUniqueCourses.map((course: string) => (
                      <SelectItem key={course} value={course}>{course}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Students List */}
        <Card>
          <CardHeader>
            <CardTitle>All Students ({filteredStudents.length})</CardTitle>
            <CardDescription>Click on any student to view detailed information</CardDescription>
          </CardHeader>
          <CardContent>
            {loadingStudents ? (
              <div className="text-center py-12">
                <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600 mb-4" />
                <p className="text-gray-600">Loading students from Firebase...</p>
              </div>
            ) : filteredStudents.length === 0 ? (
              <div className="text-center py-12">
                <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600">No students found</p>
                <p className="text-sm text-gray-500 mt-2">
                  Imported: {importedStudents.length} | Enrollments: {payments.length}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto overflow-y-auto max-h-[600px] border rounded-lg">
                <Table>
                  <TableHeader className="sticky top-0 bg-white z-10">
                    <TableRow>
                      <TableHead className="bg-gray-50">Name</TableHead>
                      <TableHead className="bg-gray-50">Email</TableHead>
                      <TableHead className="bg-gray-50">Phone</TableHead>
                      <TableHead className="bg-gray-50">Course</TableHead>
                      <TableHead className="bg-gray-50">Payment Status</TableHead>
                      <TableHead className="bg-gray-50">Documents</TableHead>
                      <TableHead className="bg-gray-50">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredStudents.map((student) => (
                      <TableRow key={`${student.courseId || 'imported'}-${student.id}`} className="cursor-pointer hover:bg-gray-50">
                        <TableCell className="font-medium">{student.studentName || 'N/A'}</TableCell>
                        <TableCell>{student.studentEmail || 'N/A'}</TableCell>
                        <TableCell>{student.studentPhone || 'N/A'}</TableCell>
                        <TableCell>{student.courseName || 'Not Assigned'}</TableCell>
                        <TableCell>
                          <Badge variant={student.paymentStatus === 'success' ? 'default' : 'secondary'}>
                            {student.paymentStatus === 'success' ? (
                              <CheckCircle className="w-3 h-3 mr-1" />
                            ) : (
                              <Clock className="w-3 h-3 mr-1" />
                            )}
                            {student.paymentStatus}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {student.documentsUploaded ? (
                            <Badge variant="default" className="bg-green-600">
                              <CheckCircle className="w-3 h-3 mr-1" />
                              Uploaded
                            </Badge>
                          ) : (
                            <Badge variant="secondary">
                              Pending
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedStudent(student)}
                          >
                            <Eye className="w-4 h-4 mr-2" />
                            View Details
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Student Detail Dialog */}
        {selectedStudent && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <Card className="w-full max-w-4xl max-h-[90vh] overflow-y-auto">
              <CardHeader className="flex flex-row items-center justify-between border-b pb-4">
                <div>
                  <CardTitle className="text-2xl">Student Details</CardTitle>
                  <CardDescription className="mt-1">Complete information and documents</CardDescription>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setSelectedStudent(null)}
                >
                  <X className="w-5 h-5" />
                </Button>
              </CardHeader>
              <CardContent className="pt-6 space-y-6">
                {/* Student Information */}
                <div>
                  <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                    <Users className="w-5 h-5 text-blue-600" />
                    Student Information
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label className="text-sm text-gray-600">Full Name</Label>
                      <p className="font-medium">{selectedStudent.studentName}</p>
                    </div>
                    <div>
                      <Label className="text-sm text-gray-600">Email Address</Label>
                      <p className="font-medium">{selectedStudent.studentEmail}</p>
                    </div>
                    <div>
                      <Label className="text-sm text-gray-600">Phone Number</Label>
                      <p className="font-medium">{selectedStudent.studentPhone}</p>
                    </div>
                    <div>
                      <Label className="text-sm text-gray-600">Enrollment ID</Label>
                      <p className="font-medium font-mono text-sm">{selectedStudent.id}</p>
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Course Information */}
                <div>
                  <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-green-600" />
                    Course Information
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label className="text-sm text-gray-600">Course Name</Label>
                      <p className="font-medium">{selectedStudent.courseName}</p>
                    </div>
                    <div>
                      <Label className="text-sm text-gray-600">Instructor</Label>
                      <p className="font-medium">{selectedStudent.courseInstructor}</p>
                    </div>
                    <div>
                      <Label className="text-sm text-gray-600">Location</Label>
                      <p className="font-medium flex items-center gap-1">
                        <MapPin className="w-4 h-4" />
                        {selectedStudent.courseLocation}
                      </p>
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Payment Information */}
                <div>
                  <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                    <CreditCard className="w-5 h-5 text-purple-600" />
                    Payment Information
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label className="text-sm text-gray-600">Payment Amount</Label>
                      <p className="font-medium text-lg">₹{selectedStudent.paymentAmount.toLocaleString('en-IN')}</p>
                    </div>
                    <div>
                      <Label className="text-sm text-gray-600">Payment Type</Label>
                      <p className="font-medium capitalize">{selectedStudent.paymentType}</p>
                    </div>
                    <div>
                      <Label className="text-sm text-gray-600">Scholarship Percentage</Label>
                      <p className="font-medium">{selectedStudent.scholarshipPercentage || '0'}%</p>
                    </div>
                    <div>
                      <Label className="text-sm text-gray-600">Payment Status</Label>
                      <Badge variant={selectedStudent.paymentStatus === 'success' ? 'default' : 'secondary'}>
                        {selectedStudent.paymentStatus}
                      </Badge>
                    </div>
                    <div>
                      <Label className="text-sm text-gray-600">Razorpay Order ID</Label>
                      <p className="font-medium font-mono text-sm">{selectedStudent.razorpayOrderId}</p>
                    </div>
                    <div>
                      <Label className="text-sm text-gray-600">Payment Date</Label>
                      <p className="font-medium">
                        {selectedStudent.paymentDate?.toDate 
                          ? new Date(selectedStudent.paymentDate.toDate()).toLocaleString('en-IN')
                          : new Date(selectedStudent.paymentDate).toLocaleString('en-IN')
                        }
                      </p>
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Documents Section */}
                <div>
                  <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                    <FileText className="w-5 h-5 text-orange-600" />
                    Identity Documents
                  </h3>
                  {(() => {
                    // Check if student has documents uploaded flag set OR has any document URLs
                    const hasAadharFront = (selectedStudent as any).aadharFront || (selectedStudent as any).idProofFront;
                    const hasAadharBack = (selectedStudent as any).aadharBack || (selectedStudent as any).idProofBack;
                    const hasPassportPhoto = selectedStudent.passportPhoto;
                    const hasDocuments = selectedStudent.documentsUploaded || hasAadharFront || hasAadharBack || hasPassportPhoto;


                    if (!hasDocuments) {
                      return (
                        <div className="text-center py-8 bg-gray-50 rounded-lg">
                          <FileText className="w-12 h-12 text-gray-400 mx-auto mb-2" />
                          <p className="text-gray-600">Documents not uploaded yet</p>
                        </div>
                      );
                    }
                    
                    return (
                      <div className="space-y-4">
                        {/* Migration Button for Google Drive Links or Base64 HTML */}
                        {((hasAadharFront && (String(hasAadharFront).includes('drive.google.com') || String(hasAadharFront).startsWith('data:text/html'))) || 
                          (hasPassportPhoto && (hasPassportPhoto.includes('drive.google.com') || hasPassportPhoto.startsWith('data:text/html')))) && (
                        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-sm font-medium text-yellow-800">
                                Images are stored on Google Drive
                              </p>
                              <p className="text-xs text-yellow-600 mt-1">
                                Migrate to Firebase Storage for better performance
                              </p>
                            </div>
                            <Button
                              variant="outline"
                              size="sm"
                              className="bg-yellow-100 hover:bg-yellow-200 border-yellow-300"
                              onClick={async () => {
                                if (!selectedStudent.id) return;
                                try {
                                  const response = await fetch('/api/students/migrate-images', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ studentId: selectedStudent.id })
                                  });
                                  const result = await response.json();
                                  if (result.success) {
                                    alert('Images migrated successfully! Please refresh the page.');
                                    window.location.reload();
                                  } else {
                                    alert('Migration failed: ' + (result.error || 'Unknown error'));
                                  }
                                } catch (error: any) {
                                  alert('Error migrating images: ' + (error?.message || error));
                                }
                              }}
                            >
                              <Upload className="w-4 h-4 mr-2" />
                              Migrate to Firebase
                            </Button>
                          </div>
                        </div>
                      )}
                      
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {(() => {
                          const docUrl = (selectedStudent as any).aadharFront || (selectedStudent as any).idProofFront || '';
                          if (!docUrl) return null;

                          console.log('Aadhar Front docUrl:', docUrl);

                          // For preview, use the URL directly
                          let previewUrl = docUrl;
                          if (docUrl.startsWith('data:text/html')) {
                            // Extract from base64 HTML
                            const extracted = extractDriveLinkFromBase64(docUrl);
                            previewUrl = extracted || docUrl;
                          }

                          console.log('Aadhar Front previewUrl:', previewUrl);
                          
                          // For clicking, process the URL to ensure it's viewable
                          const handleClick = () => {
                            let clickUrl = docUrl;

                            if (docUrl.startsWith('data:text/html')) {
                              clickUrl = extractDriveLinkFromBase64(docUrl) || docUrl;
                            }

                            if (clickUrl && clickUrl.trim() !== '') {
                              window.open(clickUrl, '_blank');
                            }
                          };
                          
                          return (
                            <div className="space-y-2">
                              <Label className="text-sm text-gray-600">Aadhar Card (Front)</Label>
                              <div className="border rounded-lg overflow-hidden bg-gray-50">
                                <img 
                                  src={previewUrl || '#'} 
                                  alt="Aadhar Front" 
                                  className="w-full h-48 object-contain"
                                  onClick={handleClick}
                                  style={{ cursor: 'pointer' }}
                                  onError={(e) => {
                                    const target = e.target as HTMLImageElement;
                                    if (docUrl.startsWith('data:text/html')) {
                                      target.style.display = 'none';
                                      if (!target.parentElement?.querySelector('.error-message')) {
                                        const errorDiv = document.createElement('div');
                                        errorDiv.className = 'error-message w-full h-48 flex items-center justify-center bg-red-50 text-red-600 text-sm p-4';
                                        errorDiv.textContent = 'Image format not supported. Please use "Migrate to Firebase" button.';
                                        target.parentElement?.appendChild(errorDiv);
                                      }
                                    } else if (target.src !== docUrl) {
                                      target.src = docUrl;
                                    }
                                  }}
                                />
                              </div>
                              <Button
                                variant="outline"
                                size="sm"
                                className="w-full"
                                onClick={handleClick}
                              >
                                <Download className="w-4 h-4 mr-2" />
                                View Full Size
                              </Button>
                            </div>
                          );
                        })()}
                      {(() => {
                          const docUrl = (selectedStudent as any).aadharBack || (selectedStudent as any).idProofBack || '';
                          if (!docUrl) return null;
                          
                          // For preview, try to get a viewable URL
                          let previewUrl = docUrl;
                          if (docUrl.startsWith('data:text/html')) {
                            previewUrl = extractDriveLinkFromBase64(docUrl) || '';
                          } else if (docUrl.includes('drive.google.com/file/d/') && !docUrl.includes('/view')) {
                            const fileIdMatch = docUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
                            if (fileIdMatch) {
                              previewUrl = `https://drive.google.com/file/d/${fileIdMatch[1]}/view`;
                            }
                          }
                          
                          // For clicking, process the URL to ensure it's viewable
                          const handleClick = () => {
                            let clickUrl = docUrl;

                            if (docUrl.startsWith('data:text/html')) {
                              clickUrl = extractDriveLinkFromBase64(docUrl) || docUrl;
                            }

                            if (clickUrl && clickUrl.trim() !== '') {
                              window.open(clickUrl, '_blank');
                            }
                          };
                          
                          return (
                            <div className="space-y-2">
                              <Label className="text-sm text-gray-600">Aadhar Card (Back)</Label>
                              <div className="border rounded-lg overflow-hidden bg-gray-50">
                                <img 
                                  src={previewUrl || '#'} 
                                  alt="Aadhar Back" 
                                  className="w-full h-48 object-contain"
                                  onClick={handleClick}
                                  style={{ cursor: 'pointer' }}
                                  onError={(e) => {
                                    const target = e.target as HTMLImageElement;
                                    if (target.src !== docUrl) {
                                      target.src = docUrl;
                                    }
                                  }}
                                />
                              </div>
                              <Button
                                variant="outline"
                                size="sm"
                                className="w-full"
                                onClick={handleClick}
                              >
                                <Download className="w-4 h-4 mr-2" />
                                View Full Size
                              </Button>
                            </div>
                          );
                        })()}
                      {selectedStudent.passportPhoto && (() => {
                          const photoUrl = selectedStudent.passportPhoto || '';
                          
                          // For preview
                          let previewUrl = photoUrl;
                          if (photoUrl.startsWith('data:text/html')) {
                            previewUrl = extractDriveLinkFromBase64(photoUrl) || photoUrl;
                          }

                          // For clicking
                          const handleClick = () => {
                            let clickUrl = photoUrl;

                            if (photoUrl.startsWith('data:text/html')) {
                              clickUrl = extractDriveLinkFromBase64(photoUrl) || photoUrl;
                            }

                            if (clickUrl && clickUrl.trim() !== '') {
                              window.open(clickUrl, '_blank');
                            }
                          };
                          
                          return (
                            <div className="space-y-2">
                              <Label className="text-sm text-gray-600">Passport Size Photo</Label>
                              <div className="border rounded-lg overflow-hidden bg-gray-50">
                                <img 
                                  src={previewUrl || '#'} 
                                  alt="Passport Photo" 
                                  className="w-full h-48 object-contain"
                                  onClick={handleClick}
                                  style={{ cursor: 'pointer' }}
                                  onError={(e) => {
                                    const target = e.target as HTMLImageElement;
                                    if (photoUrl.startsWith('data:text/html')) {
                                      target.style.display = 'none';
                                      if (!target.parentElement?.querySelector('.error-message')) {
                                        const errorDiv = document.createElement('div');
                                        errorDiv.className = 'error-message w-full h-48 flex items-center justify-center bg-red-50 text-red-600 text-sm p-4';
                                        errorDiv.textContent = 'Image format not supported. Please use "Migrate to Firebase" button.';
                                        target.parentElement?.appendChild(errorDiv);
                                      }
                                    } else if (target.src !== photoUrl) {
                                      target.src = photoUrl;
                                    }
                                  }}
                                />
                              </div>
                              <Button
                                variant="outline"
                                size="sm"
                                className="w-full"
                                onClick={handleClick}
                              >
                                <Download className="w-4 h-4 mr-2" />
                                View Full Size
                              </Button>
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                    );
                  })()}
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    );
  };

  const renderPaymentLinkGenerator = () => {
    const selectedCourse = courses.find(c => c.id === paymentLinkForm.courseId);
    
    // Calculate final amount
    const calculateAmount = () => {
      if (!selectedCourse) return 0;
      const basePrice = selectedCourse.price || 0;
      const scholarshipPercent = parseFloat(paymentLinkForm.scholarshipPercentage) || 0;
      
      let amount = basePrice;
      if (paymentLinkForm.paymentType === 'registration') {
        amount = selectedCourse.registrationFee !== null && selectedCourse.registrationFee !== undefined && selectedCourse.registrationFee > 0
          ? selectedCourse.registrationFee
          : basePrice;
      }
      
      const discount = (amount * scholarshipPercent) / 100;
      return Math.max(0, amount - discount);
    };

    const handleGenerateLink = async () => {
      if (!selectedCourse || !paymentLinkForm.studentName || !paymentLinkForm.studentEmail || !paymentLinkForm.studentPhone) {
        alert('Please fill in all required fields');
        return;
      }

      setGeneratingLink(true);
      try {
        const amount = calculateAmount();
        const response = await fetch('/api/razorpay/create-payment-link', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            amount: amount,
            currency: 'INR',
            description: `Payment for ${selectedCourse.courseName}`,
            studentName: paymentLinkForm.studentName,
            studentEmail: paymentLinkForm.studentEmail,
            studentPhone: paymentLinkForm.studentPhone,
            courseId: selectedCourse.id,
            courseName: selectedCourse.courseName,
            scholarshipPercentage: paymentLinkForm.scholarshipPercentage,
            paymentType: paymentLinkForm.paymentType,
          }),
        });

        const data = await response.json();
        if (data.success) {
          setGeneratedLink(data.paymentLink);
          setLinkCopied(false);
        } else {
          alert(data.error || 'Failed to generate payment link');
        }
      } catch (error: any) {
        console.error('Error generating payment link:', error);
        alert('Failed to generate payment link. Please try again.');
      } finally {
        setGeneratingLink(false);
      }
    };

    const copyToClipboard = () => {
      if (generatedLink?.short_url) {
        navigator.clipboard.writeText(generatedLink.short_url);
        setLinkCopied(true);
        setTimeout(() => setLinkCopied(false), 2000);
      }
    };

    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Generate Payment Link</h2>
          <p className="text-gray-600">Create a shareable payment link for students to complete their course payment.</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Payment Link Details</CardTitle>
            <CardDescription>Fill in the course and student information to generate a payment link</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Select Course *</Label>
                <Select
                  value={paymentLinkForm.courseId}
                  onValueChange={(value) => setPaymentLinkForm(prev => ({ ...prev, courseId: value }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a course" />
                  </SelectTrigger>
                  <SelectContent>
                    {courses.map((course) => (
                      <SelectItem key={course.id} value={course.id}>
                        {course.courseName} - ₹{formatCurrency(course.price)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Payment Type *</Label>
                <Select
                  value={paymentLinkForm.paymentType}
                  onValueChange={(value: 'full' | 'registration') => setPaymentLinkForm(prev => ({ ...prev, paymentType: value }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="full">Full Payment</SelectItem>
                    <SelectItem value="registration">Registration Fee</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Student Name *</Label>
                <Input
                  value={paymentLinkForm.studentName}
                  onChange={(e) => setPaymentLinkForm(prev => ({ ...prev, studentName: e.target.value }))}
                  placeholder="Enter student name"
                />
              </div>

              <div className="space-y-2">
                <Label>Student Email *</Label>
                <Input
                  type="email"
                  value={paymentLinkForm.studentEmail}
                  onChange={(e) => setPaymentLinkForm(prev => ({ ...prev, studentEmail: e.target.value }))}
                  placeholder="student@example.com"
                />
              </div>

              <div className="space-y-2">
                <Label>Student Phone *</Label>
                <Input
                  type="tel"
                  value={paymentLinkForm.studentPhone}
                  onChange={(e) => setPaymentLinkForm(prev => ({ ...prev, studentPhone: e.target.value }))}
                  placeholder="10-digit phone number"
                />
              </div>

              <div className="space-y-2">
                <Label>Scholarship Percentage (%)</Label>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  value={paymentLinkForm.scholarshipPercentage}
                  onChange={(e) => setPaymentLinkForm(prev => ({ ...prev, scholarshipPercentage: e.target.value }))}
                  placeholder="0"
                />
              </div>
            </div>

            {selectedCourse && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex justify-between items-center">
                  <span className="font-medium text-gray-700">Final Amount:</span>
                  <span className="text-2xl font-bold text-blue-600">
                    ₹{formatCurrency(calculateAmount())}
                  </span>
                </div>
              </div>
            )}

            <Button
              onClick={handleGenerateLink}
              disabled={generatingLink || !selectedCourse || !paymentLinkForm.studentName || !paymentLinkForm.studentEmail || !paymentLinkForm.studentPhone}
              className="w-full bg-blue-600 hover:bg-blue-700"
            >
              {generatingLink ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Generating Link...
                </>
              ) : (
                <>
                  <Link2 className="w-4 h-4 mr-2" />
                  Generate Payment Link
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {generatedLink && (
          <Card className="border-green-500 bg-green-50">
            <CardHeader>
              <CardTitle className="text-green-700">Payment Link Generated Successfully!</CardTitle>
              <CardDescription>Share this link with the student to complete payment</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="bg-white border border-green-300 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Label className="text-sm font-semibold text-gray-700">Payment Link:</Label>
                  <Badge variant={generatedLink.status === 'paid' ? 'default' : 'secondary'}>
                    {generatedLink.status}
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    value={generatedLink.short_url}
                    readOnly
                    className="font-mono text-sm bg-gray-50"
                  />
                  <Button
                    onClick={copyToClipboard}
                    variant="outline"
                    size="sm"
                    className="flex-shrink-0"
                  >
                    {linkCopied ? (
                      <>
                        <Check className="w-4 h-4 mr-2 text-green-600" />
                        Copied!
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4 mr-2" />
                        Copy
                      </>
                    )}
                  </Button>
                  <Button
                    onClick={() => window.open(generatedLink.short_url, '_blank')}
                    variant="outline"
                    size="sm"
                    className="flex-shrink-0"
                  >
                    <Share2 className="w-4 h-4 mr-2" />
                    Open
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-gray-600">Amount:</span>
                  <span className="font-semibold ml-2">₹{formatCurrency(generatedLink.amount)}</span>
                </div>
                <div>
                  <span className="text-gray-600">Link ID:</span>
                  <span className="font-mono text-xs ml-2">{generatedLink.id}</span>
                </div>
              </div>

              <Button
                onClick={() => {
                  setGeneratedLink(null);
                  setPaymentLinkForm({
                    courseId: '',
                    studentName: '',
                    studentEmail: '',
                    studentPhone: '',
                    scholarshipPercentage: '0',
                    paymentType: 'full',
                  });
                }}
                variant="outline"
                className="w-full"
              >
                Generate New Link
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    );
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'enrollments':
        return renderEnrollments();
      case 'courses':
        return renderCourseManagement();
      case 'students':
        return renderStudentManagement();
      case 'reports':
        return <div className="text-center py-12"><h3 className="text-lg font-semibold">Reports & Analytics</h3><p className="text-muted-foreground">Coming soon...</p></div>;
      case 'settings':
        return <div className="text-center py-12"><h3 className="text-lg font-semibold">Settings</h3><p className="text-muted-foreground">Coming soon...</p></div>;
      default:
        return renderEnrollments();
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex relative">
      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed lg:static inset-y-0 left-0 z-50
          w-64 bg-white shadow-lg
          transform transition-transform duration-300 ease-in-out
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        <div className="p-4 lg:p-6 h-full overflow-y-auto">
          <div className="flex items-center justify-between gap-3 mb-6 lg:mb-8">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 rounded-xl flex items-center justify-center shadow-lg">
                <GraduationCap className="w-6 h-6 text-white" />
              </div>
              <div className="hidden sm:block">
                <h1 className="text-xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">AcadXL Admin</h1>
                <p className="text-sm text-gray-600">Management Portal</p>
              </div>
            </div>
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-2 rounded-lg hover:bg-gray-100"
            >
              <XIcon className="w-5 h-5 text-gray-600" />
            </button>
          </div>

          <nav className="space-y-2">
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setSidebarOpen(false); // Close sidebar on mobile after selection
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors ${
                    activeTab === item.id
                      ? 'bg-blue-50 text-blue-700 border border-blue-200'
                      : 'text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <Icon className="w-5 h-5 flex-shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 lg:ml-0">
        {/* Header */}
        <header className="bg-white shadow-sm border-b sticky top-0 z-30">
          <div className="px-4 sm:px-6 py-4">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setSidebarOpen(true)}
                  className="lg:hidden p-2 rounded-lg hover:bg-gray-100"
                >
                  <Menu className="w-5 h-5 text-gray-600" />
                </button>
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-gray-900">
                    {activeTab === 'enrollments' && 'Enrollment Management'}
                    {activeTab === 'courses' && 'Course Management'}
                    {activeTab === 'students' && 'Student Management'}
                    {activeTab === 'reports' && 'Reports & Analytics'}
                    {activeTab === 'settings' && 'Settings'}
                  </h1>
                  <p className="text-xs sm:text-sm text-gray-600">Manage your academy operations</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 sm:gap-3">
                {activeTab === 'enrollments' && (
                  <Button 
                    onClick={exportToCSV} 
                    className="bg-green-600 hover:bg-green-700 text-white text-sm sm:text-base"
                    size="sm"
                  >
                    <Download className="w-4 h-4 mr-2" />
                    <span className="hidden sm:inline">Export CSV</span>
                    <span className="sm:hidden">Export</span>
                  </Button>
                )}
                <Button 
                  onClick={handleLogout} 
                  variant="outline" 
                  className="border-red-300 text-red-600 hover:bg-red-50 text-sm sm:text-base"
                  size="sm"
                >
                  <LogOut className="w-4 h-4 mr-2" />
                  <span className="hidden sm:inline">Logout</span>
                </Button>
              </div>
            </div>
          </div>
        </header>

        <div className="p-4 sm:p-6">
          {renderContent()}
        </div>
      </div>
    </div>
  );
}