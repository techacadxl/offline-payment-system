import Razorpay from 'razorpay';
import { NextRequest, NextResponse } from 'next/server';

const razorpay = new Razorpay({
  key_id: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || 'rzp_live_RXHefST2ps3VXs',
  key_secret: process.env.RAZORPAY_KEY_SECRET || 'DYaaEURKVIn22ydQrKWME39P',
});

export async function POST(request: NextRequest) {

  try {
    const body = await request.json();
    const origin = request.headers.get('origin') || request.nextUrl.origin;
    const {
      amount,
      currency = 'INR',
      description,
      studentName,
      studentEmail,
      studentPhone,
      courseId,
      courseName,
      scholarshipPercentage = '0',
      paymentType = 'full',
    } = body;

    // Validate required fields
    if (!amount || !studentName || !studentEmail || !studentPhone || !courseId || !courseName) {
      return NextResponse.json(
        { error: 'Missing required fields: amount, studentName, studentEmail, studentPhone, courseId, courseName' },
        { status: 400 }
      );
    }

    // Validate amount
    const amountInPaise = Math.round(parseFloat(amount) * 100);
    if (amountInPaise < 100) {
      return NextResponse.json(
        { error: 'Amount must be at least ₹1' },
        { status: 400 }
      );
    }

    // Validate and format phone number (must be exactly 10 digits)
    const cleanPhone = String(studentPhone).replace(/\D/g, '');
    if (cleanPhone.length !== 10) {
      return NextResponse.json(
        { error: 'Phone number must be exactly 10 digits' },
        { status: 400 }
      );
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(studentEmail)) {
      return NextResponse.json(
        { error: 'Invalid email format' },
        { status: 400 }
      );
    }

    console.log('📋 Creating Razorpay Payment Link:', {
      amount: amountInPaise,
      currency,
      description,
      studentName,
      studentEmail,
      studentPhone: cleanPhone,
    });

    // Build callback URL - ensure it's absolute
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || origin;
    const callbackUrl = `${baseUrl}/payment-link-success`;

    // Create payment link options
    const paymentLinkOptions: any = {
      amount: amountInPaise,
      currency: currency,
      description: description || `Payment for ${courseName}`,
      customer: {
        name: studentName,
        email: studentEmail,
        contact: cleanPhone, // Must be exactly 10 digits
      },
      notify: {
        sms: true,
        email: true,
      },
      reminder_enable: true,
      callback_url: callbackUrl,
      callback_method: 'get',
      notes: {
        courseId: courseId,
        courseName: courseName,
        paymentType: paymentType,
        scholarshipPercentage: scholarshipPercentage || '0',
        studentName: studentName,
        studentEmail: studentEmail,
        studentPhone: cleanPhone,
        generatedBy: 'admin',
      },
    };

    console.log('📋 Payment Link Options:', paymentLinkOptions);

    // Create payment link using Razorpay API
    // Note: Payment Links API requires proper Razorpay account setup
    const paymentLink = await razorpay.paymentLink.create(paymentLinkOptions);

    console.log('✅ Payment Link Created:', {
      id: paymentLink.id,
      short_url: paymentLink.short_url,
      status: paymentLink.status,
    });

    return NextResponse.json({
      success: true,
      paymentLink: {
        id: paymentLink.id,
        short_url: paymentLink.short_url,
        status: paymentLink.status,
        amount: typeof paymentLink.amount === 'number' ? paymentLink.amount / 100 : parseFloat(String(paymentLink.amount || 0)) / 100, // Convert back to rupees
        currency: paymentLink.currency,
        description: paymentLink.description,
        created_at: paymentLink.created_at,
      },
      message: 'Payment link created successfully',
    });

  } catch (error: any) {
    console.error('❌ Error creating payment link:', error);
    console.error('Error details:', {
      message: error.message,
      status: error.statusCode,
      code: error.code,
      description: error.description,
      field: error.field,
      source: error.source,
      step: error.step,
      reason: error.reason,
      error: error.error,
    });
    
    // Provide more detailed error messages
    let errorMessage = 'Failed to create payment link';
    let statusCode = 500;
    
    if (error.statusCode) {
      statusCode = error.statusCode;
    }
    
    if (error.description) {
      errorMessage = error.description;
    } else if (error.error?.description) {
      errorMessage = error.error.description;
    } else if (error.message) {
      errorMessage = error.message;
    }
    
    // Common error messages
    if (error.code === 'BAD_REQUEST_ERROR') {
      errorMessage = error.description || 'Invalid request parameters';
      statusCode = 400;
    } else if (error.code === 'UNAUTHORIZED_ERROR') {
      errorMessage = 'Invalid Razorpay API credentials. Please check your key_id and key_secret.';
      statusCode = 401;
    } else if (error.code === 'GATEWAY_ERROR') {
      errorMessage = 'Razorpay gateway error. Please try again later.';
      statusCode = 502;
    }
    
    return NextResponse.json(
      { 
        error: errorMessage,
        details: error.description || error.error?.description || error.message || 'Unknown error',
        code: error.code || error.error?.code || 'UNKNOWN_ERROR',
        statusCode: statusCode,
        field: error.field || error.error?.field,
      },
      { status: statusCode }
    );
  }
}

