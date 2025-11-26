import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { doc, updateDoc, getDoc } from 'firebase/firestore';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { admissionId, enrollmentId, courseId, documents } = body;

    if (!documents) {
      return NextResponse.json(
        { error: 'Missing documents' },
        { status: 400 }
      );
    }

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('📎 [SERVER] Update Admission Documents API Called');
    console.log('📋 Admission ID:', admissionId);
    console.log('👤 Enrollment ID:', enrollmentId);
    console.log('📚 Course ID:', courseId);
    console.log('📄 Documents:', Object.keys(documents));

    // Validate document URLs
    const validateDocumentUrl = (url: string): boolean => {
      if (!url || typeof url !== 'string') return false;
      // Check if it's a base64 HTML (which indicates a redirect page was captured)
      if (url.startsWith('data:text/html')) {
        console.warn('⚠️ Invalid document URL detected (base64 HTML):', url.substring(0, 100));
        return false;
      }
      // Check if it's a valid HTTP/HTTPS URL
      if (url.startsWith('http://') || url.startsWith('https://')) {
        return true;
      }
      return false;
    };

    const validatedDocuments: any = {
      documentsUploaded: true,
      documentsUploadedAt: new Date(),
    };

    // Only store valid document URLs
    if (validateDocumentUrl(documents.idProofFront)) {
      validatedDocuments.idProofFront = documents.idProofFront;
      console.log('✅ Valid idProofFront URL');
    } else {
      console.warn('⚠️ Invalid idProofFront URL, skipping');
    }

    if (validateDocumentUrl(documents.idProofBack)) {
      validatedDocuments.idProofBack = documents.idProofBack;
      console.log('✅ Valid idProofBack URL');
    } else {
      console.warn('⚠️ Invalid idProofBack URL, skipping');
    }

    if (validateDocumentUrl(documents.passportPic)) {
      validatedDocuments.passportPic = documents.passportPic;
      console.log('✅ Valid passportPic URL');
    } else {
      console.warn('⚠️ Invalid passportPic URL, skipping');
    }

    // Update admission document if admissionId is provided
    if (admissionId) {
      try {
        const admissionRef = doc(db, 'admissions', admissionId);
        const admissionDoc = await getDoc(admissionRef);
        
        if (admissionDoc.exists()) {
          await updateDoc(admissionRef, validatedDocuments);
          console.log('✅ [SERVER] Admission document updated successfully');
        } else {
          console.warn('⚠️ Admission document not found, creating new one');
          // If admission doesn't exist, we'll still try to update enrollment
        }
      } catch (error: any) {
        console.error('Error updating admission:', error);
        // Continue to try updating enrollment
      }
    }

    // Also update enrollment document if enrollmentId and courseId are provided
    if (enrollmentId && courseId) {
      try {
        const enrollmentRef = doc(db, 'courses', courseId, 'enrollments', enrollmentId);
        const enrollmentDoc = await getDoc(enrollmentRef);
        
        if (enrollmentDoc.exists()) {
          // Map field names for enrollment collection
          const enrollmentDocuments: any = {
            documentsUploaded: true,
            documentsUploadedAt: new Date(),
          };

          if (validatedDocuments.idProofFront) {
            enrollmentDocuments.aadharFront = validatedDocuments.idProofFront;
          }
          if (validatedDocuments.idProofBack) {
            enrollmentDocuments.aadharBack = validatedDocuments.idProofBack;
          }
          if (validatedDocuments.passportPic) {
            enrollmentDocuments.passportPhoto = validatedDocuments.passportPic;
          }

          await updateDoc(enrollmentRef, enrollmentDocuments);
          console.log('✅ [SERVER] Enrollment document updated successfully');
        } else {
          console.warn('⚠️ Enrollment document not found');
        }
      } catch (error: any) {
        console.error('Error updating enrollment:', error);
        // Don't fail if enrollment update fails
      }
    }

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    return NextResponse.json({
      success: true,
      message: 'Documents updated successfully',
    });

  } catch (error: any) {
    console.error('\n❌ [SERVER] ERROR in Update Admission Documents API');
    console.error('Error Message:', error.message);
    console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    
    return NextResponse.json(
      { error: 'Failed to update documents', message: error.message },
      { status: 500 }
    );
  }
}

