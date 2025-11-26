"use client";

import { use, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, CheckCircle, XCircle } from 'lucide-react';
import { RazorpayService, generateReceiptId } from '@/lib/payment-service';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';

interface SharePayload {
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

export default function SharePaymentPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const resolvedParams = use(params);
  const token = resolvedParams.token;
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<SharePayload | null>(null);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Check if token is a short ID (8 chars or less) or full token
        const isShortId = token.length <= 8 && /^[A-Za-z0-9]+$/.test(token);
        
        const url = isShortId 
          ? `/api/shareable-payment-link?shortId=${token}`
          : `/api/shareable-payment-link?token=${token}`;
        
        const response = await fetch(url);
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.error || 'Invalid or expired payment link');
        }
        setData(result.data);
      } catch (err: any) {
        console.error('Error loading shareable link:', err);
        setError(err.message || 'Failed to load payment link');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [token]);

  const handlePayment = async () => {
    if (!data) return;

    setPaymentLoading(true);
    try {
      if (typeof window !== 'undefined' && !(window as any).Razorpay) {
        await new Promise<void>((resolve, reject) => {
          const scriptId = 'razorpay-checkout-js';
          if (document.getElementById(scriptId)) return resolve();
          const s = document.createElement('script');
          s.id = scriptId;
          s.src = 'https://checkout.razorpay.com/v1/checkout.js';
          s.onload = () => resolve();
          s.onerror = () => reject(new Error('Failed to load Razorpay SDK'));
          document.body.appendChild(s);
        });
      }

      const razorpay = RazorpayService.getInstance();
      const finalPrice = data.amount;

      const order = await razorpay.createOrder({
        amount: razorpay.formatAmount(finalPrice),
        currency: 'INR',
        receipt: generateReceiptId(),
        notes: {
          courseId: data.courseDetails.id,
          courseName: data.courseDetails.courseName,
          paymentType: data.paymentType,
          scholarshipPercent: data.scholarshipAmount || '0',
          studentEmail: data.studentDetails.email,
          studentName: data.studentDetails.name,
        },
      });

      const paymentResponse = await razorpay.openCheckout({
        amount: razorpay.formatAmount(finalPrice),
        currency: 'INR',
        name: 'AcadXL',
        description: `${data.courseDetails.courseName} - Course Payment`,
        order_id: order.id,
        prefill: {
          name: data.studentDetails.name,
          email: data.studentDetails.email,
          contact: data.studentDetails.phone,
        },
        theme: {
          color: '#ff6b00',
        },
      });

      const verified = await razorpay.verifyPayment(paymentResponse);
      if (!verified) {
        alert('Payment verification failed. Please contact support.');
        return;
      }

      const result = await fetch('/api/payment-success', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentDetails: data.studentDetails,
          courseDetails: data.courseDetails,
          paymentDetails: {
            amount: finalPrice,
            currency: 'INR',
          },
          scholarshipAmount: data.scholarshipAmount || '0',
          paymentType: data.paymentType,
          razorpayOrderId: paymentResponse.razorpay_order_id,
          razorpayPaymentId: paymentResponse.razorpay_payment_id,
          razorpaySignature: paymentResponse.razorpay_signature,
        }),
      });

      const successData = await result.json();
      if (!successData.success) {
        throw new Error(successData.error || 'Failed to save enrollment');
      }

      setPaymentSuccess(true);
      
      // Redirect to document upload page after 3 seconds
      setTimeout(() => {
        const params = new URLSearchParams({
          admissionId: successData.admissionId || '',
          enrollmentId: successData.enrollmentId || '',
          courseId: successData.courseId || data.courseDetails.id || '',
          email: data.studentDetails.email || '',
        });
        router.push(`/upload-documents?${params.toString()}`);
      }, 3000);
    } catch (error: any) {
      console.error('Share payment error:', error);
      alert(error.message || 'Payment failed. Please try again.');
    } finally {
      setPaymentLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Loader2 className="w-6 h-6 animate-spin text-orange-600" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Card className="p-8 text-center space-y-4 max-w-md">
          <XCircle className="w-12 h-12 text-red-500 mx-auto" />
          <h2 className="text-xl font-bold">Payment Link Error</h2>
          <p className="text-gray-600">{error || 'Unable to load payment details'}</p>
          <Button onClick={() => router.push('/')}>Go to Home</Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-red-50 py-10 px-4">
      <div className="max-w-3xl mx-auto">
        <Card className="shadow-2xl border-orange-100">
          <CardHeader className="bg-gradient-to-r from-orange-500 to-red-500 text-white rounded-t-2xl">
            <CardTitle className="text-2xl">Secure Payment Link</CardTitle>
            <CardDescription className="text-orange-100">
              Complete your payment to confirm enrollment. Details are pre-filled by your mentor.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 py-6">
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Course Details</h3>
                <Separator className="my-2" />
                <p className="text-gray-700 font-medium">{data.courseDetails.courseName}</p>
                {data.courseDetails.instructor && (
                  <p className="text-sm text-gray-500">Instructor: {data.courseDetails.instructor}</p>
                )}
                {data.courseDetails.location && (
                  <p className="text-sm text-gray-500">Location: {data.courseDetails.location}</p>
                )}
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Student Details</h3>
                <Separator className="my-2" />
                <p className="text-gray-700 font-medium">{data.studentDetails.name}</p>
                <p className="text-sm text-gray-500">{data.studentDetails.email}</p>
                <p className="text-sm text-gray-500">+91 {data.studentDetails.phone}</p>
              </div>
              <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                <div className="flex justify-between items-center">
                  <span className="text-gray-700 font-medium">Amount Payable</span>
                  <span className="text-3xl font-black text-orange-600">
                    ₹{new Intl.NumberFormat('en-IN').format(data.amount)}
                  </span>
                </div>
                {parseFloat(data.scholarshipAmount) > 0 && (
                  <p className="text-sm text-green-600 mt-1">
                    Includes scholarship discount of {data.scholarshipAmount}%
                  </p>
                )}
              </div>
            </div>
            <Button
              onClick={handlePayment}
              disabled={paymentLoading}
              className="w-full h-12 text-lg font-bold bg-orange-600 hover:bg-orange-700"
            >
              {paymentLoading ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Processing Payment...
                </>
              ) : (
                'Pay Securely with Razorpay'
              )}
            </Button>
          </CardContent>
        </Card>
      </div>
      <Dialog open={paymentSuccess} onOpenChange={setPaymentSuccess}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-green-600">
              <CheckCircle className="w-6 h-6" />
              Payment Successful!
            </DialogTitle>
            <DialogDescription>Your payment has been processed. Welcome to AcadXL!</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center justify-center space-y-3 py-4">
            <div className="flex items-center gap-2 text-blue-600">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="font-medium">Wait, redirecting to next page...</span>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

