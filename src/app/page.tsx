import { ReceiptGenerator } from '@/components/receipt-generator';
import { AuthWrapper } from '@/components/auth-wrapper';

export default function Home() {
  return (
    <AuthWrapper>
      <div className="min-h-screen bg-background text-foreground p-4 sm:p-6 md:p-8">
        <ReceiptGenerator />
      </div>
    </AuthWrapper>
  );
}
