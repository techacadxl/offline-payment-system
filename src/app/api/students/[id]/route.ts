import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { doc, getDoc, collection, getDocs } from 'firebase/firestore';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const resolvedParams = await Promise.resolve(params);
    const studentId = resolvedParams.id;

    if (!studentId) {
      return NextResponse.json(
        { success: false, error: 'Student ID is required' },
        { status: 400 }
      );
    }

    // Helper function to map student data
    const mapStudentData = (data: any, docId: string, collectionName: string) => {
      const idProofFront = data.idProofFront || data.IdProofFront || data['Id Proof Front'] || data.id_proof_front || '';
      const idProofBack = data.idProofBack || data.IdProofBack || data['Id Proof Back'] || data.id_proof_back || '';
      const passportPhoto = data.passportPhoto || data.passportPic || data.PassportPhoto || data['Passport Size Picture'] || data.passport_size_picture || '';
      
      const studentName = data.name || 
                        data.studentName || 
                        data.Name || 
                        data.NAME || 
                        data['Student Name'] || 
                        data['STUDENT NAME'] ||
                        data.student_name ||
                        data.StudentName ||
                        '';

      const mappedData: any = {
        id: docId,
        name: studentName,
        phone: data.phone || data.studentPhone || data.phoneNumber || data.Phone || data.PHONE || data['Phone Number'] || '',
        email: data.email || data.studentEmail || data.Email || data.EMAIL || data.passportSizePicture || data.passportPic || '',
        course: data.course || data.courseName || data.Course || data.COURSE || '',
        fatherName: data.fatherName || data.FatherName || data['Father Name'] || data.father_name || '',
        fatherMobile: data.fatherMobile || data.fatherMobileNi || data.FatherMobile || data['Father Mobile Ni'] || data.father_mobile || '',
        address: data.address || data.Address || data.ADDRESS || '',
        idProofFront: idProofFront,
        idProofBack: idProofBack,
        passportPhoto: passportPhoto,
        importedAt: data.importedAt || data.createdAt || data.paymentDate || data.timestamp,
        importedFrom: collectionName === 'admissions' ? 'admissions' : (data.importedFrom || 'excel'),
        status: data.status || 'active'
      };
      
      // Keep all original data fields
      Object.keys(data).forEach(key => {
        if (!mappedData.hasOwnProperty(key)) {
          mappedData[key] = data[key];
        }
      });
      
      return mappedData;
    };

    // Try students collection first
    try {
      const studentDoc = await getDoc(doc(db, 'students', studentId));
      if (studentDoc.exists()) {
        const studentData = mapStudentData(studentDoc.data(), studentDoc.id, 'students');
        return NextResponse.json({
          success: true,
          data: studentData
        });
      }
    } catch (error) {
      console.error('Error fetching from students collection:', error);
    }

    // Try admissions collection
    try {
      const admissionDoc = await getDoc(doc(db, 'admissions', studentId));
      if (admissionDoc.exists()) {
        const studentData = mapStudentData(admissionDoc.data(), admissionDoc.id, 'admissions');
        return NextResponse.json({
          success: true,
          data: studentData
        });
      }
    } catch (error) {
      console.error('Error fetching from admissions collection:', error);
    }

    // Try enrollments in courses collection
    try {
      const coursesSnapshot = await getDocs(collection(db, 'courses'));
      
      for (const courseDoc of coursesSnapshot.docs) {
        const courseId = courseDoc.id;
        const enrollmentDoc = await getDoc(doc(db, 'courses', courseId, 'enrollments', studentId));
        
        if (enrollmentDoc.exists()) {
          const data = enrollmentDoc.data();
          const studentData = {
            id: enrollmentDoc.id,
            enrollmentId: enrollmentDoc.id,
            courseId: courseId,
            name: data.studentName || data.name || '',
            email: data.studentEmail || data.email || '',
            phone: data.studentPhone || data.phone || data.phoneNumber || '',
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
          
          
          return NextResponse.json({
            success: true,
            data: studentData
          });
        }
      }
    } catch (error) {
      console.error('Error fetching from enrollments collection:', error);
    }

    return NextResponse.json(
      { success: false, error: 'Student not found' },
      { status: 404 }
    );

  } catch (error: any) {
    console.error('Error fetching student by ID:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch student data', details: error.message },
      { status: 500 }
    );
  }
}

