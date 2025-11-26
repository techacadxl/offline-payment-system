import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const studentEmail = searchParams.get('email');
    const courseId = searchParams.get('courseId');

    if (!studentEmail || !courseId) {
      return NextResponse.json(
        { error: 'Missing email or courseId' },
        { status: 400 }
      );
    }

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('🔍 [SERVER] Check Payment API Called');
    console.log('👤 Student Email:', studentEmail);
    console.log('📚 Course ID:', courseId);

    // Check in enrollments collection
    let snapshot;
    try {
      const enrollmentsRef = collection(db, 'courses', courseId, 'enrollments');
      const q = query(
        enrollmentsRef,
        where('studentEmail', '==', studentEmail),
        where('paymentStatus', '==', 'success')
      );

      snapshot = await getDocs(q);
    } catch (queryError: any) {
      // If course doesn't exist or collection is empty, return empty results
      console.warn('⚠️ Query error (course may not exist):', queryError.message);
      return NextResponse.json({
        success: true,
        hasPaidRegistration: false,
        totalRegistrationPaid: 0,
        hasPaidFull: false,
        payments: 0,
      });
    }
    const payments: any[] = [];

    snapshot.forEach((doc) => {
      const data = doc.data();
      payments.push({
        id: doc.id,
        paymentType: data.paymentType || 'full',
        paymentAmount: data.paymentAmount || 0,
        paymentDate: data.paymentDate,
        createdAt: data.createdAt,
      });
    });

    // Check if registration fee has been paid
    const hasPaidRegistration = payments.some(
      (payment) => payment.paymentType === 'registration'
    );

    // Get total registration fee paid
    const registrationPayments = payments.filter(
      (payment) => payment.paymentType === 'registration'
    );
    const totalRegistrationPaid = registrationPayments.reduce(
      (sum, payment) => sum + (payment.paymentAmount || 0),
      0
    );

    // Check if full payment has been made
    const hasPaidFull = payments.some(
      (payment) => payment.paymentType === 'full'
    );

    console.log('✅ [SERVER] Payment check completed');
    console.log('📋 Has Paid Registration:', hasPaidRegistration);
    console.log('💰 Total Registration Paid:', totalRegistrationPaid);
    console.log('📋 Has Paid Full:', hasPaidFull);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    return NextResponse.json({
      success: true,
      hasPaidRegistration,
      totalRegistrationPaid,
      hasPaidFull,
      payments: payments.length,
    });

  } catch (error: any) {
    console.error('\n❌ [SERVER] ERROR in Check Payment API');
    console.error('Error Message:', error.message);
    console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    
    return NextResponse.json(
      { error: 'Failed to check payment', message: error.message },
      { status: 500 }
    );
  }
}

