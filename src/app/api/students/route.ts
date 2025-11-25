import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { collection, getDocs, query, orderBy, where, limit, startAfter } from 'firebase/firestore';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const course = searchParams.get('course') || '';
    const pageSize = parseInt(searchParams.get('pageSize') || '50');
    const lastId = searchParams.get('lastId');
    
    // Fetch from both 'students' and 'admissions' collections and merge them
    let allDocs: any[] = [];
    
    try {
      // Fetch from students collection
      const studentsSnapshot = await getDocs(collection(db, 'students'));
      studentsSnapshot.forEach((doc) => {
        allDocs.push({ ...doc.data(), _docId: doc.id, _collection: 'students' });
      });
      
      // Fetch from admissions collection
      const admissionsSnapshot = await getDocs(collection(db, 'admissions'));
      admissionsSnapshot.forEach((doc) => {
        allDocs.push({ ...doc.data(), _docId: doc.id, _collection: 'admissions' });
      });
    } catch (error: any) {
      return NextResponse.json(
        { 
          error: 'Failed to query collection',
          details: error.message 
        },
        { status: 500 }
      );
    }

    let students = allDocs
      // Filter out Google signups - only show enrolled/admitted students
      .filter((docData) => {
        const data = docData;
        // Exclude Google signups
        const isGoogleSignup = 
          data.source === 'google-signup' || 
          data.createdVia === 'google' || 
          (data._docId && data._docId.startsWith('google-'));
        return !isGoogleSignup;
      })
      .map((docData) => {
      const data = docData;
      const collectionName = data._collection || 'students';
      
      // Map admissions collection fields to students format
      const idProofFront = data.idProofFront || data.IdProofFront || data['Id Proof Front'] || data.id_proof_front || '';
      const idProofBack = data.idProofBack || data.IdProofBack || data['Id Proof Back'] || data.id_proof_back || '';
      const passportPhoto = data.passportPhoto || data.passportPic || data.PassportPhoto || data['Passport Size Picture'] || data.passport_size_picture || '';
      
      // Try multiple name field variations (check all possible variations)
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
        id: data._docId || '',
        // Use the extracted name
        name: studentName,
        phone: data.phone || data.studentPhone || data.phoneNumber || data.Phone || data.PHONE || data['Phone Number'] || '',
        email: data.email || data.studentEmail || data.Email || data.EMAIL || '',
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
      
      // Keep all original data fields (except internal ones)
      Object.keys(data).forEach(key => {
        if (!mappedData.hasOwnProperty(key) && !key.startsWith('_')) {
          mappedData[key] = data[key];
        }
      });
      
      return mappedData;
    });

    // Sort by importedAt if it exists, otherwise keep original order
    students.sort((a: any, b: any) => {
      const dateA = a.importedAt?.toDate?.() || a.importedAt || new Date(0);
      const dateB = b.importedAt?.toDate?.() || b.importedAt || new Date(0);
      return dateB.getTime() - dateA.getTime();
    });

    // Apply course filter in memory
    if (course && course !== 'all') {
      students = students.filter((student: any) => student.course === course);
    }

    // Apply search filter in memory (Firestore doesn't support full-text search)
    let filteredStudents = students;
    if (search) {
      const searchLower = search.toLowerCase();
      filteredStudents = students.filter((student: any) => {
        // Convert phone to string to safely use includes
        const phoneStr = String(student.phone || '');
        return (
          student.name?.toLowerCase().includes(searchLower) ||
          phoneStr.includes(search) ||
          student.email?.toLowerCase().includes(searchLower) ||
          student.course?.toLowerCase().includes(searchLower) ||
          student.fatherName?.toLowerCase().includes(searchLower)
        );
      });
    }

    // Apply pagination
    if (pageSize > 0) {
      filteredStudents = filteredStudents.slice(0, pageSize);
    }

    // Get unique courses for filter
    const allCourses = new Set<string>();
    students.forEach((student: any) => {
      if (student.course) allCourses.add(student.course);
    });

    return NextResponse.json({
      success: true,
      data: filteredStudents,
      total: filteredStudents.length,
      courses: Array.from(allCourses).sort()
    });

  } catch (error: any) {
    return NextResponse.json(
      { 
        error: 'Failed to fetch students',
        details: error.message 
      },
      { status: 500 }
    );
  }
}

