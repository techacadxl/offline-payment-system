import { ReceiptGenerator } from '@/components/receipt-generator';

export default function Home() {
  return (
    <div className="min-h-screen bg-background text-foreground p-4 sm:p-6 md:p-8">
      <ReceiptGenerator />
    </div>
  );
}
