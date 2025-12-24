import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { collection, getDocs, addDoc, serverTimestamp } from 'firebase/firestore';

export async function GET(request: NextRequest) {
  try {
    // Get courses from Firestore - courses collection
    const coursesSnapshot = await getDocs(collection(db, 'courses'));
    const courses = coursesSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    return NextResponse.json({ courses }, { status: 200 });
  } catch (error: any) {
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
      productId: courseData.productId || null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    return NextResponse.json({
      success: true,
      courseId: docRef.id,
      message: 'Course added successfully'
    });

  } catch (error: any) {
    return NextResponse.json(
      { error: 'Failed to add course', message: error.message },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { courseId, courseData } = body;

    if (!courseId) {
      return NextResponse.json(
        { error: 'Course ID is required' },
        { status: 400 }
      );
    }

    // Update course in Firestore
    const { doc, updateDoc } = await import('firebase/firestore');
    const courseRef = doc(db, 'courses', courseId);
    
    await updateDoc(courseRef, {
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
      productId: courseData.productId || null,
      updatedAt: serverTimestamp()
    });

    return NextResponse.json({
      success: true,
      message: 'Course updated successfully'
    });

  } catch (error: any) {
    return NextResponse.json(
      { error: 'Failed to update course', message: error.message },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const courseId = searchParams.get('id');

    if (!courseId) {
      return NextResponse.json(
        { error: 'Course ID is required' },
        { status: 400 }
      );
    }

    // Delete course from Firestore
    const { doc, deleteDoc } = await import('firebase/firestore');
    const courseRef = doc(db, 'courses', courseId);
    
    await deleteDoc(courseRef);

    return NextResponse.json({
      success: true,
      message: 'Course deleted successfully'
    });

  } catch (error: any) {
    return NextResponse.json(
      { error: 'Failed to delete course', message: error.message },
      { status: 500 }
    );
  }
}