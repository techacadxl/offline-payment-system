// Firebase Connection Test Script
// Run this in browser console to test Firebase connection

import { db } from './src/lib/firebase';
import { collection, addDoc, getDocs } from 'firebase/firestore';

async function testFirebaseConnection() {
  try {
    console.log('Testing Firebase connection...');
    
    // Test reading from courses collection
    const coursesRef = collection(db, 'courses');
    const coursesSnapshot = await getDocs(coursesRef);
    console.log('✅ Firebase connection successful!');
    console.log('Courses found:', coursesSnapshot.size);
    
    // Test adding a test document
    const testDoc = await addDoc(collection(db, 'test'), {
      message: 'Firebase connection test',
      timestamp: new Date()
    });
    console.log('✅ Test document created with ID:', testDoc.id);
    
    return true;
  } catch (error) {
    console.error('❌ Firebase connection failed:', error);
    return false;
  }
}

// Export for use
export { testFirebaseConnection };
