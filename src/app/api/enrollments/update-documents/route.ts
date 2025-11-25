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

    // Validate document URLs - ensure they're actual URLs, not HTML pages
    const validateDocumentUrl = (url: string): boolean => {
      if (!url || typeof url !== 'string') return false;
      // Check if it's a base64 HTML (which indicates a redirect page was captured)
      if (url.startsWith('data:text/html')) {
        console.warn('⚠️ Invalid document URL detected (base64 HTML):', url.substring(0, 100));
        return false;
      }
      // Check if it's a valid HTTP/HTTPS URL
      if (url.startsWith('http://') || url.startsWith('https://')) {
        // Check if it's a Firebase Storage URL or Google Drive URL
        if (url.includes('firebasestorage') || url.includes('firebase') || url.includes('drive.google.com')) {
          return true;
        }
      }
      return false;
    };

    const validatedDocuments: any = {
      documentsUploaded: true,
      documentsUploadedAt: new Date()
    };

    // Only store valid document URLs
    if (validateDocumentUrl(documents.aadharFront)) {
      validatedDocuments.aadharFront = documents.aadharFront;
      console.log('✅ Valid aadharFront URL');
    } else {
      console.warn('⚠️ Invalid aadharFront URL, skipping');
    }

    if (validateDocumentUrl(documents.aadharBack)) {
      validatedDocuments.aadharBack = documents.aadharBack;
      console.log('✅ Valid aadharBack URL');
    } else {
      console.warn('⚠️ Invalid aadharBack URL, skipping');
    }

    if (validateDocumentUrl(documents.passportPhoto)) {
      validatedDocuments.passportPhoto = documents.passportPhoto;
      console.log('✅ Valid passportPhoto URL');
    } else {
      console.warn('⚠️ Invalid passportPhoto URL, skipping');
    }

    // Update enrollment document with validated document URLs
    const enrollmentRef = doc(db, 'courses', courseId, 'enrollments', enrollmentId);
    
    await updateDoc(enrollmentRef, validatedDocuments);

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

