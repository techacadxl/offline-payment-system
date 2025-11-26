import Razorpay from 'razorpay';
import { NextRequest, NextResponse } from 'next/server';

const razorpay = new Razorpay({
  key_id: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || 'rzp_live_RXHefST2ps3VXs',
  key_secret: process.env.RAZORPAY_KEY_SECRET || 'DYaaEURKVIn22ydQrKWME39P',
});

export async function POST(request: NextRequest) {

  try {
    const { amount, currency, receipt, notes } = await request.json();

    console.log('📋 Creating Razorpay Order:', {
      amount,
      currency,
      receipt,
      notes
    });

    // Validate required fields
    if (!amount || amount < 100) {
      console.error('❌ Invalid amount:', amount);
      return NextResponse.json(
        { error: 'Amount must be at least ₹1 (100 paise)' },
        { status: 400 }
      );
    }

    if (!receipt) {
      console.error('❌ Missing receipt');
      return NextResponse.json(
        { error: 'Receipt is required' },
        { status: 400 }
      );
    }

    const options = {
      amount: amount, // amount in paise
      currency: currency || 'INR',
      receipt: receipt,
      notes: notes || {},
    };

    console.log('📋 Razorpay Order Options:', options);

    const order = await razorpay.orders.create(options);

    console.log('✅ Order Created Successfully:', order);

    return NextResponse.json(order);
  } catch (error: any) {
    console.error('❌ Error creating Razorpay order:', error);
    console.error('Error details:', {
      message: error.message,
      status: error.status,
      code: error.code,
      description: error.description
    });
    
    return NextResponse.json(
      { 
        error: 'Failed to create order',
        details: error.message,
        code: error.code || 'UNKNOWN_ERROR'
      },
      { status: 500 }
    );
  }
}
