// Firebase Connection Test
// Run this in browser console to test Firebase connection

async function testFirebaseConnection() {
  try {
    console.log('🔍 Testing Firebase connection...');
    
    // Import Firebase modules
    const { db } = await import('./src/lib/firebase');
    const { collection, getDocs } = await import('firebase/firestore');
    
    // Test reading from courses collection
    console.log('📚 Testing courses collection...');
    const coursesRef = collection(db, 'courses');
    const coursesSnapshot = await getDocs(coursesRef);
    console.log('✅ Courses collection accessible!');
    console.log(`Found ${coursesSnapshot.size} courses`);
    
    // Test reading from scholarships collection
    console.log('🎓 Testing scholarships collection...');
    const scholarshipsRef = collection(db, 'scholarships');
    const scholarshipsSnapshot = await getDocs(scholarshipsRef);
    console.log('✅ Scholarships collection accessible!');
    console.log(`Found ${scholarshipsSnapshot.size} scholarships`);
    
    return true;
  } catch (error) {
    console.error('❌ Firebase connection failed:', error);
    console.log('💡 Possible solutions:');
    console.log('1. Deploy Firestore rules to Firebase Console');
    console.log('2. Check Firebase project configuration');
    console.log('3. Verify internet connection');
    return false;
  }
}

// Auto-run test
testFirebaseConnection();
