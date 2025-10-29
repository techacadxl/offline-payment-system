# Firebase Setup Guide - Complete Solution

## 🚨 Current Issue: "Missing or insufficient permissions"

The error occurs because Firestore security rules haven't been deployed to your Firebase project.

## 🔧 Step-by-Step Solution:

### Step 1: Access Firebase Console
1. Go to: https://console.firebase.google.com
2. Select your project: **acadxl-fee-receipt**

### Step 2: Enable Firestore Database
1. In Firebase Console, go to **Firestore Database**
2. If not enabled, click **"Create database"**
3. Choose **"Start in test mode"** (for development)
4. Select a location (choose closest to your region)

### Step 3: Deploy Security Rules
1. Go to **Firestore Database** → **Rules** tab
2. Replace the existing rules with this:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Allow read and write access to all collections for development
    match /{document=**} {
      allow read, write: if true;
    }
  }
}
```

3. Click **"Publish"** button

### Step 4: Verify Database Structure
1. Go to **Firestore Database** → **Data** tab
2. You should see collections: `courses`, `scholarships`, `studentRegistrations`, `payments`, `receipts`

### Step 5: Test Connection
Run this in your browser console:

```javascript
// Test Firebase connection
async function testFirebase() {
  try {
    const { db } = await import('./src/lib/firebase');
    const { collection, addDoc, getDocs } = await import('firebase/firestore');
    
    // Test reading
    const coursesRef = collection(db, 'courses');
    const snapshot = await getDocs(coursesRef);
    console.log('✅ Read test passed:', snapshot.size, 'courses');
    
    // Test writing
    const testRef = collection(db, 'test');
    await addDoc(testRef, { test: true, timestamp: new Date() });
    console.log('✅ Write test passed');
    
    return true;
  } catch (error) {
    console.error('❌ Firebase test failed:', error);
    return false;
  }
}

testFirebase();
```

## 🔍 Alternative: Check Project Status

If the above doesn't work, check:

1. **Project Status**: Ensure project is active
2. **Billing**: Ensure billing is enabled (required for Firestore)
3. **API Keys**: Verify API keys are correct
4. **Network**: Check if firewall blocks Firebase

## 🛠️ Quick Fix Commands

If you have Firebase CLI installed:

```bash
# Install Firebase CLI (if not installed)
npm install -g firebase-tools

# Login to Firebase
firebase login

# Initialize project
firebase init firestore

# Deploy rules
firebase deploy --only firestore:rules
```

## 📞 Support

If issues persist:
1. Check Firebase Console for any error messages
2. Verify project ID matches: `acadxl-fee-receipt`
3. Ensure Firestore is enabled and rules are published
4. Try creating a test document manually in Firebase Console
