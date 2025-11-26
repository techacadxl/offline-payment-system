import { RAZORPAY_CONFIG, CreateOrderRequest, CreateOrderResponse, PaymentResponse } from './razorpay-config';

// Razorpay Payment Service
export class RazorpayService {
  private static instance: RazorpayService;
  private razorpay: any;

  private constructor() {
    if (typeof window !== 'undefined') {
      this.razorpay = (window as any).Razorpay;
    }
  }

  public static getInstance(): RazorpayService {
    if (!RazorpayService.instance) {
      RazorpayService.instance = new RazorpayService();
    }
    return RazorpayService.instance;
  }

  // Create Razorpay Order
  public async createOrder(orderData: CreateOrderRequest): Promise<CreateOrderResponse> {
    try {
      const response = await fetch('/api/razorpay/create-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(orderData),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const errorMessage = errorData.details || errorData.error || 'Failed to create order';
        console.error('❌ Razorpay API Error:', errorData);
        throw new Error(errorMessage);
      }

      const order = await response.json();
      return order;
    } catch (error: any) {
      console.error('Error creating Razorpay order:', error);
      throw error instanceof Error ? error : new Error('Failed to create payment order');
    }
  }

  // Verify Payment
  public async verifyPayment(paymentData: PaymentResponse): Promise<boolean> {
    try {
      const response = await fetch('/api/razorpay/verify-payment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(paymentData),
      });

      if (!response.ok) {
        throw new Error('Failed to verify payment');
      }

      const result = await response.json();
      return result.success;
    } catch (error) {
      console.error('Error verifying payment:', error);
      return false;
    }
  }

  // Open Razorpay Checkout
  public openCheckout(options: any): Promise<any> {
    return new Promise((resolve, reject) => {
      if (!this.razorpay) {
        reject(new Error('Razorpay SDK not loaded'));
        return;
      }

      const razorpayOptions = {
        ...options,
        key: RAZORPAY_CONFIG.key_id,
        handler: (response: any) => {
          resolve(response);
        },
        modal: {
          ondismiss: () => {
            reject(new Error('Payment cancelled by user'));
          },
        },
        // Enable UPI QR and other payment methods
        method: {
          netbanking: true,
          wallet: true,
          upi: true,
          card: true,
        },
        // Force UPI QR to show
        upi: {
          flow: 'qr',
        },
        // Enable refresh QR functionality
        retry: {
          enabled: true,
          max_count: 3,
        },
      };

      const razorpayInstance = new this.razorpay(razorpayOptions);
      razorpayInstance.open();
    });
  }

  // Calculate Final Amount with Scholarship
  public calculateFinalAmount(
    coursePrice: number, 
    scholarship?: { discountPercentage?: number; discountAmount?: number }
  ): number {
    if (!scholarship) return coursePrice;

    let finalAmount = coursePrice;

    if (scholarship.discountPercentage) {
      const discount = (coursePrice * scholarship.discountPercentage) / 100;
      finalAmount = coursePrice - discount;
    } else if (scholarship.discountAmount) {
      finalAmount = coursePrice - scholarship.discountAmount;
    }

    return Math.max(0, finalAmount); // Ensure amount is not negative
  }

  // Format Amount for Razorpay (convert to paise)
  public formatAmount(amount: number): number {
    return Math.round(amount * 100);
  }
}

// Utility Functions
export const generateReceiptId = (): string => {
  const timestamp = Date.now();
  const random = Math.floor(Math.random() * 1000);
  return `receipt_${timestamp}_${random}`;
};

export const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
  }).format(amount);
};

export const validateEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

export const validatePhone = (phone: string): boolean => {
  const phoneRegex = /^[6-9]\d{9}$/;
  return phoneRegex.test(phone);
};
