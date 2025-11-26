import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      studentDetails,
      courseDetails,
      paymentDetails,
      scholarshipAmount,
      paymentType,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature
    } = body;

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('💾 [SERVER] Payment Success API Called');
    console.log('👤 Student:', studentDetails);
    console.log('📚 Course:', courseDetails);
    console.log('💳 Payment:', paymentDetails);

    // Validate required fields
    if (!studentDetails || !courseDetails || !paymentDetails) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Create proper database structure: courses/{courseId}/enrollments/{enrollmentId}
    const courseId = courseDetails.id;
    
    // Prepare enrollment data
    const enrollmentData = {
      // Student Information
      studentName: studentDetails.name,
      studentEmail: studentDetails.email,
      studentPhone: studentDetails.phone,
      
      // Course Information
      courseId: courseId,
      courseName: courseDetails.courseName,
      courseInstructor: courseDetails.instructor,
      courseLocation: courseDetails.location,
      
      // Payment Information
      paymentAmount: paymentDetails.amount,
      paymentCurrency: paymentDetails.currency || 'INR',
      paymentType: paymentType || 'full',
      
      // Scholarship Information
      scholarshipPercentage: scholarshipAmount || '0',
      
      // Razorpay Details
      razorpayOrderId: razorpayOrderId,
      razorpayPaymentId: razorpayPaymentId,
      razorpaySignature: razorpaySignature,
      
      // Timestamps
      paymentDate: serverTimestamp(),
      createdAt: serverTimestamp(),
      
      // Status
      status: 'completed',
      paymentStatus: 'success'
    };

    // Save to Firestore: courses/{courseId}/enrollments/{enrollmentId}
    const enrollmentRef = await addDoc(
      collection(db, 'courses', courseId, 'enrollments'), 
      enrollmentData
    );
    
    console.log('✅ [SERVER] Enrollment saved with ID:', enrollmentRef.id);
    console.log('📚 Course ID:', courseId);
    console.log('👤 Enrollment ID:', enrollmentRef.id);
    
    // Also save to admissions collection for easy viewing
    const admissionData = {
      // Student Information (matching admissions collection structure)
      name: studentDetails.name || '',
      email: studentDetails.email,
      phone: studentDetails.phone,
      
      // Course Information
      course: courseDetails.courseName,
      courseId: courseId,
      
      // Payment Information
      paymentAmount: paymentDetails.amount,
      paymentCurrency: paymentDetails.currency || 'INR',
      paymentType: paymentType || 'full',
      
      // Scholarship Information
      scholarshipPercentage: scholarshipAmount || '0',
      
      // Razorpay Details
      razorpayOrderId: razorpayOrderId,
      razorpayPaymentId: razorpayPaymentId,
      razorpaySignature: razorpaySignature,
      
      // Additional fields
      idProofFront: null,
      idProofBack: null,
      passportPic: null,
      
      // Timestamps
      createdAt: serverTimestamp(),
      paymentDate: serverTimestamp(),
      
      // Status
      status: 'completed',
      paymentStatus: 'success',
      enrollmentId: enrollmentRef.id,
    };
    
    const admissionRef = await addDoc(
      collection(db, 'admissions'),
      admissionData
    );
    
    console.log('✅ [SERVER] Admission saved with ID:', admissionRef.id);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    return NextResponse.json({
      success: true,
      enrollmentId: enrollmentRef.id,
      admissionId: admissionRef.id,
      courseId: courseId,
      message: 'Enrollment saved successfully'
    });

  } catch (error: any) {
    console.error('\n❌ [SERVER] ERROR in Payment Success API');
    console.error('Error Message:', error.message);
    console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    
    return NextResponse.json(
      { error: 'Failed to save enrollment', message: error.message },
      { status: 500 }
    );
  }
}
