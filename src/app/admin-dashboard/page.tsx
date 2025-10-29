"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { collection, query, orderBy, onSnapshot, where, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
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
  LogOut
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
      const adminUser = localStorage.getItem('adminUser');
      
      if (!isLoggedIn || !adminUser) {
        router.push('/admin-login');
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
    status: 'active'
  });
  const [isAddingCourse, setIsAddingCourse] = useState(false);
  const [courseSaveStatus, setCourseSaveStatus] = useState<'idle' | 'saving' | 'success' | 'error'>('idle');
  const [courseSaveMessage, setCourseSaveMessage] = useState('');

  const handleLogout = () => {
    localStorage.removeItem('adminLoggedIn');
    localStorage.removeItem('adminUser');
    router.push('/admin-login');
  };

  const loadCourses = async () => {
    try {
      const response = await fetch('/api/courses');
      if (response.ok) {
        const data = await response.json();
        setCourses(data.courses || []);
      }
    } catch (error) {
      console.error('Error loading courses:', error);
    }
  };

  const handleAddCourse = async () => {
    if (newCourse.courseName && newCourse.instructor && newCourse.location && newCourse.price) {
      try {
        setCourseSaveStatus('saving');
        setCourseSaveMessage('');
        
        console.log('🚀 [CLIENT] Sending course data:', newCourse);
        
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
              status: newCourse.status || 'active'
            }
          }),
        });

        console.log('📡 [CLIENT] API Response status:', response.status);
        const responseData = await response.json();
        console.log('📡 [CLIENT] API Response data:', responseData);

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
        console.error('❌ [CLIENT] Error adding course:', error);
        setCourseSaveStatus('error');
        setCourseSaveMessage('Network error. Please try again.');
      }
    } else {
      setCourseSaveStatus('error');
      setCourseSaveMessage('Please fill in all required fields');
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
        console.error('Error fetching enrollments:', error);
        setLoading(false);
      }
    };

    fetchEnrollments();
    loadCourses();
  }, []);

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
    <div className="space-y-8">
      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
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
          <CardTitle className="flex items-center gap-2">
            <Filter className="w-5 h-5" />
            Filters & Search
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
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
          <CardTitle>Enrollment Records ({filteredPayments.length})</CardTitle>
          <CardDescription>
            Complete list of all student enrollments and payments
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Course</TableHead>
                  <TableHead>Instructor</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Scholarship</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Actions</TableHead>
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
                    <TableCell>{payment.courseInstructor}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-gray-400" />
                        {payment.courseLocation}
                </div>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{formatCurrency(payment.paymentAmount)}</div>
                      <div className="text-sm text-gray-500">{payment.paymentCurrency}</div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">
                        {payment.paymentType}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">
                        {payment.scholarshipPercentage}%
                      </Badge>
                    </TableCell>
                    <TableCell>{getStatusBadge(payment.paymentStatus)}</TableCell>
                    <TableCell>
                      <div className="text-sm">
                        {formatDate(payment.paymentDate)}
                </div>
                    </TableCell>
                    <TableCell>
                      <Button variant="outline" size="sm">
                        <Eye className="w-4 h-4 mr-1" />
                        View
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
              </div>
            </CardContent>
          </Card>
    </div>
  );

  const renderCourseManagement = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold">Course Management</h2>
          <p className="text-muted-foreground">Manage your courses and programs</p>
        </div>
        <Button onClick={() => setIsAddingCourse(true)} className="bg-blue-600 hover:bg-blue-700">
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

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {courses.map((course) => (
          <Card key={course.id} className="hover:shadow-lg transition-shadow">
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
            <CardContent className="space-y-3">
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
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );

  const renderContent = () => {
    switch (activeTab) {
      case 'enrollments':
        return renderEnrollments();
      case 'courses':
        return renderCourseManagement();
      case 'students':
        return <div className="text-center py-12"><h3 className="text-lg font-semibold">Student Management</h3><p className="text-muted-foreground">Coming soon...</p></div>;
      case 'reports':
        return <div className="text-center py-12"><h3 className="text-lg font-semibold">Reports & Analytics</h3><p className="text-muted-foreground">Coming soon...</p></div>;
      case 'settings':
        return <div className="text-center py-12"><h3 className="text-lg font-semibold">Settings</h3><p className="text-muted-foreground">Coming soon...</p></div>;
      default:
        return renderEnrollments();
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <div className="w-64 bg-white shadow-lg">
        <div className="p-6">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-10 h-10 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 rounded-xl flex items-center justify-center shadow-lg">
              <GraduationCap className="w-6 h-6 text-white" />
                </div>
                <div>
              <h1 className="text-xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">AcadXL Admin</h1>
              <p className="text-sm text-gray-600">Management Portal</p>
                </div>
              </div>

          <nav className="space-y-2">
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors ${
                    activeTab === item.id
                      ? 'bg-blue-50 text-blue-700 border border-blue-200'
                      : 'text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>
                </div>

      {/* Main Content */}
      <div className="flex-1">
        {/* Header */}
        <header className="bg-white shadow-sm border-b">
          <div className="px-6 py-4">
            <div className="flex justify-between items-center">
                   <div>
                     <h1 className="text-2xl font-bold text-gray-900">
                       {activeTab === 'enrollments' && 'Enrollment Management'}
                       {activeTab === 'courses' && 'Course Management'}
                       {activeTab === 'students' && 'Student Management'}
                       {activeTab === 'reports' && 'Reports & Analytics'}
                       {activeTab === 'settings' && 'Settings'}
                     </h1>
                     <p className="text-sm text-gray-600">Manage your academy operations</p>
                   </div>
                   <div className="flex gap-3">
                     {activeTab === 'enrollments' && (
                       <Button onClick={exportToCSV} className="bg-green-600 hover:bg-green-700 text-white">
                         <Download className="w-4 h-4 mr-2" />
                         Export CSV
                       </Button>
                     )}
                     <Button onClick={handleLogout} variant="outline" className="border-red-300 text-red-600 hover:bg-red-50">
                       <LogOut className="w-4 h-4 mr-2" />
                       Logout
                     </Button>
                   </div>
            </div>
          </div>
        </header>

        <div className="p-6">
          {renderContent()}
        </div>
      </div>
    </div>
  );
}