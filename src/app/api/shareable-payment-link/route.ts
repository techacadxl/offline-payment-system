import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

const PAYMENT_LINK_SECRET =
  process.env.PAYMENT_LINK_SECRET ||
  'acadxl-share-secret';

const TOKEN_EXPIRY_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

interface ShareablePayload {
  studentDetails: {
    name: string;
    email: string;
    phone: string;
  };
  courseDetails: {
    id: string;
    courseName: string;
    price: number;
    registrationFee?: number;
    instructor?: string;
    location?: string;
  };
  scholarshipAmount: string;
  paymentType: 'full' | 'registration';
  amount: number;
  createdAt: number;
  expiresAt: number;
}

const encodeToken = (payload: ShareablePayload) => {
  const signature = crypto
    .createHmac('sha256', PAYMENT_LINK_SECRET)
    .update(JSON.stringify(payload))
    .digest('hex');

  const data = {
    payload,
    signature,
  };

  return Buffer.from(JSON.stringify(data)).toString('base64url');
};

const decodeToken = (token: string) => {
  const decoded = Buffer.from(token, 'base64url').toString('utf-8');
  const data = JSON.parse(decoded);
  return data as { payload: ShareablePayload; signature: string };
};

const verifySignature = (payload: ShareablePayload, signature: string) => {
  const expected = crypto
    .createHmac('sha256', PAYMENT_LINK_SECRET)
    .update(JSON.stringify(payload))
    .digest('hex');
  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
};

export async function POST(request: NextRequest) {
  try {
    const origin = request.headers.get('origin') || request.nextUrl.origin;
    const {
      studentDetails,
      courseDetails,
      scholarshipAmount = '0',
      paymentType = 'full',
      amount,
    } = await request.json();

    if (
      !studentDetails?.name ||
      !studentDetails?.email ||
      !studentDetails?.phone ||
      !courseDetails?.id ||
      !courseDetails?.courseName ||
      typeof amount !== 'number'
    ) {
      return NextResponse.json(
        { error: 'Missing required fields for payment link generation' },
        { status: 400 }
      );
    }

    const payload: ShareablePayload = {
      studentDetails,
      courseDetails: {
        id: courseDetails.id,
        courseName: courseDetails.courseName,
        price: courseDetails.price,
        registrationFee: courseDetails.registrationFee,
        instructor: courseDetails.instructor,
        location: courseDetails.location,
      },
      scholarshipAmount,
      paymentType,
      amount,
      createdAt: Date.now(),
      expiresAt: Date.now() + TOKEN_EXPIRY_MS,
    };

    const token = encodeToken(payload);
    const shareUrl = `${origin}/share/${token}`;

    return NextResponse.json({
      success: true,
      url: shareUrl,
      token,
      expiresAt: payload.expiresAt,
    });
  } catch (error: any) {
    console.error('❌ Error generating shareable payment link:', error);
    return NextResponse.json(
      {
        error: 'Failed to generate shareable payment link',
        details: error.message || 'Unknown error',
      },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const token = request.nextUrl.searchParams.get('token');
    if (!token) {
      return NextResponse.json(
        { error: 'Token is required' },
        { status: 400 }
      );
    }

    const data = decodeToken(token);
    const { payload, signature } = data;

    if (!verifySignature(payload, signature)) {
      return NextResponse.json(
        { error: 'Invalid or tampered token' },
        { status: 400 }
      );
    }

    if (Date.now() > payload.expiresAt) {
      return NextResponse.json(
        { error: 'Payment link has expired' },
        { status: 410 }
      );
    }

    return NextResponse.json({
      success: true,
      data: payload,
    });
  } catch (error: any) {
    console.error('❌ Error verifying shareable payment link:', error);
    return NextResponse.json(
      {
        error: 'Failed to verify payment link',
        details: error.message || 'Unknown error',
      },
      { status: 400 }
    );
  }
}

