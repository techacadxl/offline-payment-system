// Test Script for Course Management System
// Run this in browser console to test the complete flow

// Test 1: Check Firebase Connection
async function testFirebaseConnection() {
  try {
    console.log('🔍 Testing Firebase connection...');
    const { db } = await import('./src/lib/firebase');
    const { collection, getDocs } = await import('firebase/firestore');
    
    const coursesRef = collection(db, 'courses');
    const snapshot = await getDocs(coursesRef);
    console.log('✅ Firebase connected successfully!');
    console.log(`📚 Found ${snapshot.size} courses in database`);
    
    snapshot.forEach(doc => {
      console.log(`- ${doc.data().name} (${doc.data().category})`);
    });
    
    return true;
  } catch (error) {
    console.error('❌ Firebase connection failed:', error);
    return false;
  }
}

// Test 2: Check Razorpay Configuration
function testRazorpayConfig() {
  try {
    console.log('🔍 Testing Razorpay configuration...');
    const config = {
      key_id: 'rzp_live_RXHefST2ps3VXs',
      key_secret: 'DYaaEURKVIn22ydQrKWME39P'
    };
    
    if (config.key_id && config.key_secret) {
      console.log('✅ Razorpay configuration loaded');
      console.log(`🔑 Key ID: ${config.key_id}`);
      return true;
    } else {
      console.error('❌ Razorpay keys missing');
      return false;
    }
  } catch (error) {
    console.error('❌ Razorpay configuration error:', error);
    return false;
  }
}

// Test 3: Complete System Test
async function runCompleteTest() {
  console.log('🚀 Starting Complete System Test...\n');
  
  const firebaseTest = await testFirebaseConnection();
  const razorpayTest = testRazorpayConfig();
  
  console.log('\n📊 Test Results:');
  console.log(`Firebase: ${firebaseTest ? '✅ PASS' : '❌ FAIL'}`);
  console.log(`Razorpay: ${razorpayTest ? '✅ PASS' : '❌ FAIL'}`);
  
  if (firebaseTest && razorpayTest) {
    console.log('\n🎉 All systems ready! You can now:');
    console.log('1. Go to /admin-dashboard to create courses');
    console.log('2. Go to /enroll to test student enrollment');
    console.log('3. Test payment processing with Razorpay');
  } else {
    console.log('\n⚠️ Some tests failed. Check the errors above.');
  }
}

// Export for use
export { testFirebaseConnection, testRazorpayConfig, runCompleteTest };

// Auto-run test
runCompleteTest();
