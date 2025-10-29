import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { doc, updateDoc } from 'firebase/firestore';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { enrollmentId, courseId, documents } = body;

    if (!enrollmentId || !courseId || !documents) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('📎 [SERVER] Update Documents API Called');
    console.log('📚 Course ID:', courseId);
    console.log('👤 Enrollment ID:', enrollmentId);
    console.log('📄 Documents:', documents);

    // Update enrollment document with document URLs
    const enrollmentRef = doc(db, 'courses', courseId, 'enrollments', enrollmentId);
    
    await updateDoc(enrollmentRef, {
      aadharFront: documents.aadharFront,
      aadharBack: documents.aadharBack,
      passportPhoto: documents.passportPhoto,
      documentsUploaded: true,
      documentsUploadedAt: new Date()
    });

    console.log('✅ [SERVER] Documents updated successfully');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    return NextResponse.json({
      success: true,
      message: 'Documents updated successfully'
    });

  } catch (error: any) {
    console.error('\n❌ [SERVER] ERROR in Update Documents API');
    console.error('Error Message:', error.message);
    console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    
    return NextResponse.json(
      { error: 'Failed to update documents', message: error.message },
      { status: 500 }
    );
  }
}

