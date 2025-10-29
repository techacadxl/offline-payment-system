import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { doc, deleteDoc } from 'firebase/firestore';

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const courseId = searchParams.get('courseId');
    const enrollmentId = searchParams.get('enrollmentId');

    if (!courseId || !enrollmentId) {
      return NextResponse.json(
        { error: 'Course ID and Enrollment ID are required' },
        { status: 400 }
      );
    }

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('🗑️ [SERVER] Delete Enrollment API Called');
    console.log('📚 Course ID:', courseId);
    console.log('👤 Enrollment ID:', enrollmentId);

    // Delete enrollment from Firestore
    const enrollmentRef = doc(db, 'courses', courseId, 'enrollments', enrollmentId);
    await deleteDoc(enrollmentRef);

    console.log('✅ [SERVER] Enrollment deleted successfully');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    return NextResponse.json({
      success: true,
      message: 'Enrollment deleted successfully'
    });

  } catch (error: any) {
    console.error('\n❌ [SERVER] ERROR in Delete Enrollment API');
    console.error('Error Message:', error.message);
    console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    
    return NextResponse.json(
      { error: 'Failed to delete enrollment', message: error.message },
      { status: 500 }
    );
  }
}

