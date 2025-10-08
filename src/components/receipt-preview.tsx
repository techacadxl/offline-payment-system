"use client";

import React from "react";
import { format } from "date-fns";

import { ReceiptFormValues } from "@/lib/schemas";
import { Card } from "@/components/ui/card";

interface ReceiptPreviewProps {
  data: ReceiptFormValues;
  dueFee: number;
}

const DetailRow = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="flex justify-between py-2 border-b border-dashed">
    <p className="text-sm font-semibold text-gray-600">{label}</p>
    <p className="text-sm text-right text-gray-800">{value || "N/A"}</p>
  </div>
);

export const ReceiptPreview = React.forwardRef<HTMLDivElement, ReceiptPreviewProps>(({ data, dueFee }, ref) => {
  const {
    receiptNo,
    date,
    studentName,
    fatherName,
    mobileNumber,
    class: studentClass,
    session,
    courseName,
    stream,
    courseStartDate,
    paymentMode,
    transactionId,
    totalFee,
    depositFee,
    description,
  } = data;
  
  const formattedDate = date ? format(new Date(date), "PPP") : "N/A";
  const formattedStartDate = courseStartDate ? format(new Date(courseStartDate), "PPP") : "N/A";

  const renderFeeRow = (label: string, amount: number) => (
    <div className="flex justify-between items-center py-2">
      <p className="text-sm">{label}</p>
      <p className="text-sm font-mono">₹{amount.toLocaleString('en-IN')}</p>
    </div>
  );

  return (
    <Card id="receipt-preview-printable" ref={ref} className="bg-white text-black p-6 sm:p-8 rounded-lg w-full max-w-2xl mx-auto">
      <div className="border-2 border-black p-6 rounded-md">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-4 border-b-2 border-black">
          <div className="flex items-center bg-white p-2 rounded">
            <img 
              src="/assets/AcadXl (3).png" 
              alt="AcadXL Logo" 
              width={200} 
              height={64} 
              className="h-16 w-auto"
              style={{ 
                maxWidth: '200px', 
                height: 'auto',
                backgroundColor: 'white',
                display: 'block',
                filter: 'none'
              }}
            />
          </div>
          <div className="mt-4 sm:mt-0 text-xs sm:text-right text-gray-700">
            <p className="font-bold">Corporate Office:</p>
            <p>C-38, MBS Rd, Opposite Truck Union, Rangbari, Kota, Rajasthan 324005</p>
            <p>Mob: +91 7737432098 | Website: www.acadxl.com</p>
          </div>
        </div>

        {/* Title */}
        <h2 className="text-center text-xl font-bold my-4 tracking-widest uppercase">Fee Receipt</h2>

        {/* Receipt Info */}
        <div className="flex justify-between text-sm mb-4">
          <p><span className="font-bold">Receipt No:</span> {receiptNo}</p>
          <p><span className="font-bold">Date:</span> {formattedDate}</p>
        </div>

        {/* Details Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8">
            <DetailRow label="Student Name" value={studentName} />
            <DetailRow label="Father's Name" value={fatherName} />
            {mobileNumber && <DetailRow label="Mobile Number" value={mobileNumber} />}
            <DetailRow label="Class" value={studentClass} />
            <DetailRow label="Session" value={session} />
            <DetailRow label="Course Name" value={courseName} />
            <DetailRow label="Stream" value={stream} />
            <DetailRow label="Course Start Date" value={formattedStartDate} />
            <DetailRow label="Payment Mode" value={paymentMode} />
            {paymentMode === "Online" && transactionId && (
              <DetailRow label="Transaction ID" value={transactionId} />
            )}
        </div>
        
        {/* Fees Table */}
        <div className="mt-6 border-t-2 border-black pt-4">
            <div className="w-full md:w-2/3 md:ml-auto">
                {renderFeeRow("Total Fee", totalFee || 0)}
                {renderFeeRow("Deposit Fee", depositFee || 0)}
                <div className="border-t border-black my-1"></div>
                <div className="flex justify-between items-center py-2 font-bold">
                    <p>Due Fee</p>
                    <p className="font-mono">₹{dueFee.toLocaleString('en-IN')}</p>
                </div>
            </div>
        </div>

        {/* Description */}
        <div className="mt-4 text-sm">
            <p><span className="font-bold">Description:</span> {description}</p>
        </div>

        {/* Footer */}
        <div className="mt-16">
            <p className="text-xs text-gray-600 font-semibold">Kindly Keep This Receipt Safe.</p>
        </div>

        {/* System Generated Message - Bottom */}
        <div className="mt-8 text-center">
            <p className="text-xs text-gray-600 font-semibold italic">
                This receipt is AcadXL System-Generated. Kindly keep it safe for future reference.
            </p>
        </div>
      </div>
    </Card>
  );
});

ReceiptPreview.displayName = "ReceiptPreview";
