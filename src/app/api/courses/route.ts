import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { collection, getDocs, addDoc, serverTimestamp } from 'firebase/firestore';

export async function GET(request: NextRequest) {
  try {
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('📚 [SERVER] Courses API Called');

    // Get courses from Firestore - courses collection
    const coursesSnapshot = await getDocs(collection(db, 'courses'));
    const courses = coursesSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    console.log('✅ [SERVER] Courses fetched:', courses.length);
    console.log('📚 Courses data:', courses);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    return NextResponse.json({ courses }, { status: 200 });
  } catch (error: any) {
    console.error('\n❌ [SERVER] ERROR in Courses API');
    console.error('Error Message:', error.message);
    console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    
    return NextResponse.json(
      { error: 'Failed to fetch courses', message: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { courseData } = body;

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('📚 [SERVER] Add Course API Called');
    console.log('📝 Course Data:', courseData);

    // Add course to Firestore courses collection
    const docRef = await addDoc(collection(db, 'courses'), {
      courseName: courseData.courseName,
      instructor: courseData.instructor,
      location: courseData.location,
      price: courseData.price,
      originalPrice: courseData.originalPrice || null,
      registrationFee: courseData.registrationFee || null,
      description: courseData.description || '',
      duration: courseData.duration || '',
      maxStudents: courseData.maxStudents || 0,
      status: courseData.status || 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    console.log('✅ [SERVER] Course added with ID:', docRef.id);
    console.log('📚 Course saved to database:', {
      id: docRef.id,
      ...courseData
    });
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    return NextResponse.json({
      success: true,
      courseId: docRef.id,
      message: 'Course added successfully'
    });

  } catch (error: any) {
    console.error('\n❌ [SERVER] ERROR in Add Course API');
    console.error('Error Message:', error.message);
    console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    
    return NextResponse.json(
      { error: 'Failed to add course', message: error.message },
      { status: 500 }
    );
  }
}
