// Razorpay Configuration
export const RAZORPAY_CONFIG = {
  key_id: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "rzp_live_RXHefST2ps3VXs",
  key_secret: process.env.RAZORPAY_KEY_SECRET || "DYaaEURKVIn22ydQrKWME39P",
  currency: "INR",
};

// Razorpay Options Interface
export interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill: {
    name: string;
    email: string;
    contact: string;
  };
  theme: {
    color: string;
  };
  handler: (response: any) => void;
  modal: {
    ondismiss: () => void;
  };
  method?: {
    netbanking?: boolean;
    wallet?: boolean;
    upi?: boolean;
    card?: boolean;
  };
  upi?: {
    flow?: 'qr' | 'intent';
  };
  retry?: {
    enabled?: boolean;
    max_count?: number;
  };
}

// Payment Response Interface
export interface PaymentResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

// Order Creation Interface
export interface CreateOrderRequest {
  amount: number;
  currency: string;
  receipt: string;
  notes?: Record<string, any>;
}

export interface CreateOrderResponse {
  id: string;
  amount: number;
  currency: string;
  receipt: string;
  status: string;
  created_at: number;
}
