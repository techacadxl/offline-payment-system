import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { collection, getDocs } from 'firebase/firestore';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const email = searchParams.get('email')?.toLowerCase().trim();
    const phone = searchParams.get('phone')?.trim();

    if (!email || !phone) {
      return NextResponse.json(
        { success: false, error: 'Email and phone number are required' },
        { status: 400 }
      );
    }

    // Clean phone number (remove non-digits)
    const cleanPhone = phone.replace(/\D/g, '');

    // Search in multiple collections: 'students', 'admissions', and enrollments
    let student = null;
    let studentId = null;

    // Helper function to extract email from various field names
    const extractEmail = (data: any): string => {
      return (
        data.email || 
        data.studentEmail || 
        data.Email || 
        data.EMAIL || 
        data['Passport Size Picture'] || 
        data.passportSizePicture ||
        ''
      ).toLowerCase().trim();
    };

    // Helper function to extract phone from various field names
    const extractPhone = (data: any): string => {
      return String(
        data.phone || 
        data.studentPhone || 
        data.phoneNumber || 
        data.Phone || 
        data.PHONE || 
        data['Phone Number'] || 
        ''
      ).replace(/\D/g, '');
    };

    // Try students collection first
    if (!student) {
      try {
        const studentsRef = collection(db, 'students');
        const snapshot = await getDocs(studentsRef);
        
        if (!snapshot.empty) {
          snapshot.forEach((doc) => {
            const data = doc.data();
            const dataEmail = extractEmail(data);
            const studentPhone = extractPhone(data);
            
            if (dataEmail === email && studentPhone === cleanPhone) {
              student = {
                id: doc.id,
                name: data.name || data.studentName || data.Name || data.NAME || '',
                email: dataEmail,
                phone: data.phone || data.studentPhone || data.phoneNumber || '',
                course: data.course || data.courseName || data.Course || '',
                // Map document fields
                idProofFront: data.idProofFront || data.aadharFront || data.IdProofFront || data['Id Proof Front'] || '',
                idProofBack: data.idProofBack || data.aadharBack || data.IdProofBack || data['Id Proof Back'] || '',
                passportPhoto: data.passportPhoto || data.passportPic || data.PassportPhoto || data['Passport Size Picture'] || '',
                ...data
              };
              studentId = doc.id;
            }
          });
        }
      } catch (error) {
        console.error('Error searching students collection:', error);
      }
    }

    // If not found, try admissions collection
    if (!student) {
      try {
        const admissionsRef = collection(db, 'admissions');
        const snapshot = await getDocs(admissionsRef);
        
        if (!snapshot.empty) {
          snapshot.forEach((doc) => {
            const data = doc.data();
            const dataEmail = extractEmail(data);
            const studentPhone = extractPhone(data);
            
            if (dataEmail === email && studentPhone === cleanPhone) {
              student = {
                id: doc.id,
                name: data.name || data.studentName || data.Name || '',
                email: dataEmail,
                phone: data.phone || data.studentPhone || data.phoneNumber || '',
                course: data.course || data.courseName || data.Course || '',
                // Map document fields
                idProofFront: data.idProofFront || data.aadharFront || data.IdProofFront || data['Id Proof Front'] || '',
                idProofBack: data.idProofBack || data.aadharBack || data.IdProofBack || data['Id Proof Back'] || '',
                passportPhoto: data.passportPhoto || data.passportPic || data.PassportPhoto || data['Passport Size Picture'] || '',
                ...data
              };
              studentId = doc.id;
            }
          });
        }
      } catch (error) {
        console.error('Error searching admissions collection:', error);
      }
    }

    // If still not found, try enrollments in courses collection
    if (!student) {
      try {
        // Get all courses
        const coursesSnapshot = await getDocs(collection(db, 'courses'));
        
        for (const courseDoc of coursesSnapshot.docs) {
          const courseId = courseDoc.id;
          const enrollmentsRef = collection(db, 'courses', courseId, 'enrollments');
          const enrollmentsSnapshot = await getDocs(enrollmentsRef);
          
          if (!enrollmentsSnapshot.empty) {
            enrollmentsSnapshot.forEach((doc) => {
              const data = doc.data();
              const dataEmail = (data.studentEmail || data.email || '').toLowerCase().trim();
              const studentPhone = extractPhone(data);
              
              if (dataEmail === email && studentPhone === cleanPhone) {
                student = {
                  id: doc.id,
                  enrollmentId: doc.id,
                  courseId: courseId,
                  name: data.studentName || data.name || '',
                  email: dataEmail,
                  phone: data.studentPhone || data.phone || '',
                  course: data.courseName || data.course || '',
                  // Map document fields: aadharFront/Back to idProofFront/Back (enrollments use aadharFront/Back)
                  idProofFront: data.aadharFront || data.idProofFront || '',
                  idProofBack: data.aadharBack || data.idProofBack || '',
                  passportPhoto: data.passportPhoto || '',
                  // Keep original fields too for compatibility
                  aadharFront: data.aadharFront || '',
                  aadharBack: data.aadharBack || '',
                  ...data
                };
                studentId = doc.id;
              }
            });
          }
          
          // Break if student found
          if (student) break;
        }
      } catch (error) {
        console.error('Error searching enrollments collection:', error);
      }
    }

    if (student) {
      // Log document fields for debugging
      console.log('Student found with documents:', {
        idProofFront: student.idProofFront || student.aadharFront,
        idProofBack: student.idProofBack || student.aadharBack,
        passportPhoto: student.passportPhoto,
        hasDocuments: !!(student.idProofFront || student.aadharFront || student.idProofBack || student.aadharBack || student.passportPhoto)
      });
      
      return NextResponse.json({
        success: true,
        student: student
      });
    } else {
      return NextResponse.json(
        { success: false, error: 'Student not found. Please check your email and phone number.' },
        { status: 404 }
      );
    }
  } catch (error: any) {
    console.error('Authentication error:', error);
    return NextResponse.json(
      { success: false, error: 'Authentication failed. Please try again.' },
      { status: 500 }
    );
  }
}

