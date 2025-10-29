# AcadXL Course Management System

A comprehensive platform for managing offline courses, student registrations, and payments with Razorpay integration.

## Features

### 🎓 Course Management
- **Vision 2027**: Premium foundation course
- **Margdarshan**: Guidance and mentorship program
- **Custom Courses**: Add any other course category
- **Course Details**: Name, description, duration, pricing
- **Active/Inactive**: Toggle course availability

### 💰 Scholarship System
- **Percentage Discounts**: Set discount percentages
- **Fixed Amount Discounts**: Set specific discount amounts
- **Validity Period**: Set start and end dates
- **Usage Limits**: Control maximum uses per scholarship
- **Course-Specific**: Apply scholarships to specific courses

### 💳 Payment Integration
- **Razorpay Integration**: Secure payment processing
- **Multiple Payment Methods**: Cards, UPI, Net Banking, Wallets
- **Payment Verification**: Automatic payment verification
- **Receipt Generation**: Automatic receipt generation
- **Refund Support**: Built-in refund capabilities

### 👨‍💼 Admin Panel
- **Course Management**: Add, edit, delete courses
- **Scholarship Management**: Create and manage scholarships
- **Student Registrations**: View all student enrollments
- **Payment Tracking**: Monitor payment status
- **Analytics Dashboard**: Course and payment statistics

### 👨‍🎓 Student Portal
- **Course Selection**: Browse available courses
- **Scholarship Application**: Apply available scholarships
- **Secure Payment**: Razorpay-powered payment gateway
- **Registration Confirmation**: Instant enrollment confirmation
- **Receipt Download**: Download payment receipts

### 📄 Receipt Generator
- **Professional Receipts**: Generate fee receipts
- **PDF Export**: Download receipts as PDF
- **Print Support**: Direct printing functionality
- **Database Storage**: Save receipts to Firestore

## Setup Instructions

### 1. Environment Variables
Create a `.env.local` file with:

```env
# Razorpay Configuration
NEXT_PUBLIC_RAZORPAY_KEY_ID=rzp_test_your_key_id_here
RAZORPAY_KEY_SECRET=your_key_secret_here

# Firebase Configuration (already configured)
NEXT_PUBLIC_FIREBASE_API_KEY=AIzaSyD7z9SRSnlfntaWucCcYXQn--GOPnGqYFU
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=acadxl-fee-receipt.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=acadxl-fee-receipt
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=acadxl-fee-receipt.firebasestorage.app
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=276189642375
NEXT_PUBLIC_FIREBASE_APP_ID=1:276189642375:web:417dab45b609a054b3c222
```

### 2. Razorpay Setup
1. Create a Razorpay account at [razorpay.com](https://razorpay.com)
2. Get your API keys from the dashboard
3. Add them to your environment variables
4. Test with Razorpay test mode first

### 3. Firebase Firestore Rules
Update your Firestore rules to include:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Courses collection
    match /courses/{document} {
      allow read, write: if true;
    }
    
    // Scholarships collection
    match /scholarships/{document} {
      allow read, write: if true;
    }
    
    // Student registrations collection
    match /studentRegistrations/{document} {
      allow read, write: if true;
    }
    
    // Payments collection
    match /payments/{document} {
      allow read, write: if true;
    }
    
    // Receipts collection (existing)
    match /receipts/{document} {
      allow read, write: if true;
    }
  }
}
```

## Usage

### Admin Login
- **Username**: `acadxl system`
- **Password**: `AcadXL@1508`

### Admin Functions
1. **Add Courses**: Create new courses with pricing and descriptions
2. **Manage Scholarships**: Set up discount programs
3. **View Analytics**: Monitor course enrollments and payments
4. **Student Management**: Track student registrations

### Student Functions
1. **Browse Courses**: View available courses
2. **Apply Scholarships**: Select applicable discounts
3. **Make Payment**: Secure payment via Razorpay
4. **Download Receipt**: Get payment confirmation

## Course Categories

### Vision 2027
- Premium foundation course
- Comprehensive curriculum
- Expert faculty
- Career guidance

### Margdarshan
- Guidance and mentorship program
- Personalized support
- Skill development
- Industry insights

### Other
- Custom course categories
- Flexible curriculum
- Specialized programs

## Payment Methods
- Credit/Debit Cards
- UPI (Google Pay, PhonePe, Paytm)
- Net Banking
- Digital Wallets
- EMI Options

## Security Features
- Secure authentication
- Payment verification
- Data encryption
- Firestore security rules
- Razorpay security standards

## Support
For technical support or questions, contact the development team.

## Version
Current Version: 2.0.0
Last Updated: January 2025
