"use client";

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CheckCircle, XCircle, Loader2 } from 'lucide-react';

function PaymentLinkSuccessContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const paymentLinkId = searchParams.get('razorpay_payment_link_id');
    const paymentLinkReferenceId = searchParams.get('razorpay_payment_link_reference_id');
    const paymentLinkStatus = searchParams.get('razorpay_payment_link_status');
    const paymentId = searchParams.get('razorpay_payment_id');

    if (paymentLinkStatus === 'paid' && paymentId) {
      // Payment was successful
      // Here you can call your backend to verify and save the enrollment
      setStatus('success');
      setMessage('Payment completed successfully! Your enrollment will be processed shortly.');
    } else if (paymentLinkStatus === 'cancelled') {
      setStatus('error');
      setMessage('Payment was cancelled. Please try again if you wish to complete the payment.');
    } else {
      setStatus('error');
      setMessage('Payment status could not be determined. Please contact support.');
    }
  }, [searchParams]);

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          {status === 'loading' && (
            <>
              <Loader2 className="w-16 h-16 mx-auto mb-4 animate-spin text-blue-600" />
              <CardTitle>Processing Payment...</CardTitle>
              <CardDescription>Please wait while we verify your payment</CardDescription>
            </>
          )}
          {status === 'success' && (
            <>
              <CheckCircle className="w-16 h-16 mx-auto mb-4 text-green-600" />
              <CardTitle className="text-green-600">Payment Successful!</CardTitle>
              <CardDescription>{message}</CardDescription>
            </>
          )}
          {status === 'error' && (
            <>
              <XCircle className="w-16 h-16 mx-auto mb-4 text-red-600" />
              <CardTitle className="text-red-600">Payment Issue</CardTitle>
              <CardDescription>{message}</CardDescription>
            </>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {status !== 'loading' && (
            <Button
              onClick={() => router.push('/')}
              className="w-full"
            >
              Return to Home
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function PaymentLinkSuccessPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <Loader2 className="w-16 h-16 mx-auto mb-4 animate-spin text-blue-600" />
            <CardTitle>Loading...</CardTitle>
          </CardHeader>
        </Card>
      </div>
    }>
      <PaymentLinkSuccessContent />
    </Suspense>
  );
}

