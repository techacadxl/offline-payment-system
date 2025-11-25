"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  User, 
  Mail, 
  Phone, 
  GraduationCap, 
  MapPin, 
  LogOut,
  FileText,
  ExternalLink,
  Loader2,
  Calendar
} from 'lucide-react';

interface Student {
  id: string;
  name: string;
  email: string;
  phone: string;
  course: string;
  fatherName?: string;
  fatherMobile?: string;
  address?: string;
  idProofFront?: string;
  idProofBack?: string;
  passportPhoto?: string;
  aadharFront?: string; // Alternative field name from enrollments
  aadharBack?: string; // Alternative field name from enrollments
  [key: string]: any;
}

export default function StudentDashboard() {
  const router = useRouter();
  const [student, setStudent] = useState<Student | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    // Check authentication
    const isLoggedIn = localStorage.getItem('studentLoggedIn');
    const studentId = localStorage.getItem('studentId');
    const studentEmail = localStorage.getItem('studentEmail');

    if (!isLoggedIn || !studentId || !studentEmail) {
      router.push('/');
      return;
    }

    // Try to use stored student data first
    const storedStudentData = localStorage.getItem('studentData');
    if (storedStudentData) {
      try {
        const parsedData = JSON.parse(storedStudentData);
        setStudent(parsedData);
        setLoading(false);
        return;
      } catch (error) {
        console.error('Error parsing stored student data:', error);
      }
    }

    // If no stored data, fetch by ID
    fetchStudentData(studentId, studentEmail);
  }, [router]);

  const fetchStudentData = async (studentId: string, studentEmail: string) => {
    try {
      setLoading(true);
      
      // First try to fetch by ID (most reliable)
      const response = await fetch(`/api/students/${encodeURIComponent(studentId)}`);
      
      if (response.ok) {
        const data = await response.json();
        if (data.success && data.data) {
          setStudent(data.data);
          // Update stored data
          localStorage.setItem('studentData', JSON.stringify(data.data));
          return;
        }
      }
      
      // Fallback: try email search
      const emailResponse = await fetch(`/api/students?search=${encodeURIComponent(studentEmail)}`);
      
      if (emailResponse.ok) {
        const emailData = await emailResponse.json();
        if (emailData.success && emailData.data && emailData.data.length > 0) {
          // Find student by email
          const foundStudent = emailData.data.find((s: any) => 
            (s.email || s.studentEmail || s.Email || s.EMAIL || '').toLowerCase() === studentEmail.toLowerCase()
          );
          if (foundStudent) {
            setStudent(foundStudent);
            // Update stored data
            localStorage.setItem('studentData', JSON.stringify(foundStudent));
            return;
          }
        }
      }
      
      setError('Student data not found');
    } catch (error) {
      console.error('Error fetching student data:', error);
      setError('Failed to load student data');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('studentLoggedIn');
    localStorage.removeItem('studentId');
    localStorage.removeItem('studentEmail');
    localStorage.removeItem('studentData');
    router.push('/');
  };

  const formatDate = (timestamp: any) => {
    if (!timestamp) return 'N/A';
    try {
      if (timestamp.toDate) {
        return timestamp.toDate().toLocaleDateString('en-IN', {
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        });
      }
      return new Date(timestamp).toLocaleDateString('en-IN');
    } catch {
      return 'N/A';
    }
  };

  // Helper function to extract Google Drive link from base64 HTML (matches admin dashboard logic)
  const extractDriveLinkFromBase64 = (base64Html: string): string | null => {
    try {
      // Decode base64 to get HTML content
      const base64Part = base64Html.split(',')[1] || base64Html;
      const htmlContent = atob(base64Part);
      
      // Check if this is a Google sign-in redirect page (common issue)
      if (htmlContent.includes('accounts.google.com') || htmlContent.includes('signin')) {
        console.log('extractDriveLinkFromBase64: Detected Google sign-in page - cannot extract file ID');
        return null;
      }
      
      // Try multiple patterns to find Google Drive file ID
      const patterns = [
        // Standard Google Drive file URL patterns
        /\/file\/d\/([a-zA-Z0-9_-]+)/,
        /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/,
        /\/d\/([a-zA-Z0-9_-]+)\//,
        /file\/d\/([a-zA-Z0-9_-]+)/,
        // ID parameter patterns
        /[?&]id=([a-zA-Z0-9_-]+)/,
        /id=([a-zA-Z0-9_-]+)/,
        /drive\.google\.com\/.*[?&]id=([a-zA-Z0-9_-]+)/,
        // JSON patterns
        /"fileId":"([a-zA-Z0-9_-]+)"/,
        /'fileId':'([a-zA-Z0-9_-]+)'/,
        /fileId["']?\s*[:=]\s*["']([a-zA-Z0-9_-]+)["']/,
      ];
      
      for (const pattern of patterns) {
        const match = htmlContent.match(pattern);
        if (match && match[1]) {
          const fileId = match[1];
          // Validate file ID (Google Drive IDs are typically 33 characters)
          if (fileId.length >= 20 && fileId.length <= 50) {
            // Use view URL format for better compatibility
            const driveUrl = `https://drive.google.com/file/d/${fileId}/view`;
            return driveUrl;
          }
        }
      }
      
      return null;
    } catch (error) {
      console.error('extractDriveLinkFromBase64: Error:', error);
      return null;
    }
  };

  // Helper function to convert document URL to viewable URL
  const getDocumentUrl = (data: string | undefined): string => {
    if (!data) {
      return '';
    }

    const trimmedData = data.trim();
    
    if (trimmedData === '') {
      return '';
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

    // For all other URLs (including Firebase Storage, Google Drive, etc.), return as is
    if (trimmedData.startsWith('http://') || trimmedData.startsWith('https://') || trimmedData.startsWith('data:')) {
      return trimmedData;
    }

    // Return as is for other cases
    return trimmedData;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600 mb-4" />
          <p className="text-gray-600">Loading your dashboard...</p>
        </div>
      </div>
    );
  }

  if (error || !student) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Card className="max-w-md">
          <CardContent className="p-6 text-center">
            <p className="text-red-600 mb-4">{error || 'Student data not found'}</p>
            <Button onClick={() => router.push('/')}>Go to Home</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-r from-blue-500 to-indigo-500 rounded-xl flex items-center justify-center">
                <User className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">Student Dashboard</h1>
                <p className="text-sm text-gray-600">Welcome back, {student.name}</p>
              </div>
            </div>
            <Button variant="outline" onClick={handleLogout}>
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Student Information Card */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="w-5 h-5" />
                  Personal Information
                </CardTitle>
                <CardDescription>Your account details and contact information</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-500">Full Name</label>
                    <p className="text-lg font-semibold text-gray-900">{student.name || 'N/A'}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-500">Email</label>
                    <p className="text-lg text-gray-900 flex items-center gap-2">
                      <Mail className="w-4 h-4 text-gray-400" />
                      {student.email || 'N/A'}
                    </p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-500">Phone Number</label>
                    <p className="text-lg text-gray-900 flex items-center gap-2">
                      <Phone className="w-4 h-4 text-gray-400" />
                      {student.phone || 'N/A'}
                    </p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-500">Course</label>
                    <p className="text-lg text-gray-900 flex items-center gap-2">
                      <GraduationCap className="w-4 h-4 text-gray-400" />
                      {student.course || 'N/A'}
                    </p>
                  </div>
                  {student.fatherName && (
                    <div>
                      <label className="text-sm font-medium text-gray-500">Father's Name</label>
                      <p className="text-lg text-gray-900">{student.fatherName}</p>
                    </div>
                  )}
                  {student.fatherMobile && (
                    <div>
                      <label className="text-sm font-medium text-gray-500">Father's Mobile</label>
                      <p className="text-lg text-gray-900">{student.fatherMobile}</p>
                    </div>
                  )}
                  {student.address && (
                    <div className="md:col-span-2">
                      <label className="text-sm font-medium text-gray-500">Address</label>
                      <p className="text-lg text-gray-900 flex items-start gap-2">
                        <MapPin className="w-4 h-4 text-gray-400 mt-1 flex-shrink-0" />
                        {student.address}
                      </p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Documents Card */}
            {(() => {
              const idProofFront = student.idProofFront || student.aadharFront;
              const idProofBack = student.idProofBack || student.aadharBack;
              const passportPhoto = student.passportPhoto;
              
              // Helper to check if a document URL is valid
              const isValidDocumentUrl = (url: string | undefined): boolean => {
                if (!url) return false;
                const trimmed = url.trim();
                return trimmed !== '' && 
                       (trimmed.startsWith('http://') || 
                        trimmed.startsWith('https://') || 
                        trimmed.startsWith('data:') ||
                        trimmed.includes('drive.google.com') ||
                        trimmed.includes('firebase') ||
                        trimmed.includes('firebasestorage'));
              };
              
              const hasValidFront = isValidDocumentUrl(idProofFront);
              const hasValidBack = isValidDocumentUrl(idProofBack);
              const hasValidPhoto = isValidDocumentUrl(passportPhoto);
              
              
              if (hasValidFront || hasValidBack || hasValidPhoto) {
                return (
                  <Card className="mt-6">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <FileText className="w-5 h-5" />
                        Documents
                      </CardTitle>
                      <CardDescription>Your uploaded documents</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {hasValidFront && (
                          <div
                            className="flex flex-col items-center justify-center p-4 border-2 border-gray-200 rounded-lg hover:border-blue-500 transition-colors cursor-pointer"
                            onClick={() => {
                              // Use the original URL directly, only process if it's base64 HTML
                              let url = idProofFront;
                              if (idProofFront && idProofFront.startsWith('data:text/html')) {
                                const extracted = extractDriveLinkFromBase64(idProofFront);
                                if (extracted) {
                                  url = extracted;
                                } else {
                                  alert('This document link requires authentication. The document was stored as a Google sign-in redirect page, not a direct file link. Please contact the administrator to migrate this document to Firebase Storage for proper access.');
                                  return;
                                }
                              }
                              if (url && url.trim() !== '' && !url.startsWith('data:text/html')) {
                                window.open(url, '_blank');
                              } else {
                                alert('Document URL is not available. Please contact the administrator.');
                              }
                            }}
                          >
                            <FileText className="w-8 h-8 text-blue-600 mb-2" />
                            <span className="text-sm font-medium">ID Proof Front</span>
                            <ExternalLink className="w-4 h-4 text-gray-400 mt-1" />
                          </div>
                        )}
                        {hasValidBack && (
                          <div
                            className="flex flex-col items-center justify-center p-4 border-2 border-gray-200 rounded-lg hover:border-blue-500 transition-colors cursor-pointer"
                            onClick={() => {
                              // Use the original URL directly, only process if it's base64 HTML
                              let url = idProofBack;
                              if (idProofBack && idProofBack.startsWith('data:text/html')) {
                                const extracted = extractDriveLinkFromBase64(idProofBack);
                                if (extracted) {
                                  url = extracted;
                                } else {
                                  alert('This document link requires authentication. The document was stored as a Google sign-in redirect page, not a direct file link. Please contact the administrator to migrate this document to Firebase Storage for proper access.');
                                  return;
                                }
                              }
                              if (url && url.trim() !== '' && !url.startsWith('data:text/html')) {
                                window.open(url, '_blank');
                              } else {
                                alert('Document URL is not available. Please contact the administrator.');
                              }
                            }}
                          >
                            <FileText className="w-8 h-8 text-blue-600 mb-2" />
                            <span className="text-sm font-medium">ID Proof Back</span>
                            <ExternalLink className="w-4 h-4 text-gray-400 mt-1" />
                          </div>
                        )}
                        {hasValidPhoto && (
                          <div
                            className="flex flex-col items-center justify-center p-4 border-2 border-gray-200 rounded-lg hover:border-blue-500 transition-colors cursor-pointer"
                            onClick={() => {
                              // Use the original URL directly, only process if it's base64 HTML
                              let url = passportPhoto;
                              if (passportPhoto && passportPhoto.startsWith('data:text/html')) {
                                const extracted = extractDriveLinkFromBase64(passportPhoto);
                                if (extracted) {
                                  url = extracted;
                                } else {
                                  alert('This document link requires authentication. The document was stored as a Google sign-in redirect page, not a direct file link. Please contact the administrator to migrate this document to Firebase Storage for proper access.');
                                  return;
                                }
                              }
                              if (url && url.trim() !== '' && !url.startsWith('data:text/html')) {
                                window.open(url, '_blank');
                              } else {
                                alert('Document URL is not available. Please contact the administrator.');
                              }
                            }}
                          >
                            <FileText className="w-8 h-8 text-blue-600 mb-2" />
                            <span className="text-sm font-medium">Passport Photo</span>
                            <ExternalLink className="w-4 h-4 text-gray-400 mt-1" />
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              }
              return null;
            })()}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Quick Info</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Badge variant="outline" className="w-full justify-center py-2">
                    <GraduationCap className="w-4 h-4 mr-2" />
                    {student.course || 'No Course'}
                  </Badge>
                </div>
                {student.importedAt && (
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Calendar className="w-4 h-4" />
                    <span>Enrolled: {formatDate(student.importedAt)}</span>
                  </div>
                )}
                <div className="pt-4 border-t">
                  <Button 
                    className="w-full" 
                    onClick={() => router.push('/')}
                  >
                    Browse Courses
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}



