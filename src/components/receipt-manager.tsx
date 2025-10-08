"use client";

import { useState, useEffect } from "react";
import { getAllReceipts, deleteReceiptFromFirestore, ReceiptData } from "@/lib/receipt-service";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { Trash2, Eye, Download, Calendar, User, DollarSign } from "lucide-react";
import { format } from "date-fns";

export function ReceiptManager() {
  const [receipts, setReceipts] = useState<ReceiptData[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    loadReceipts();
  }, []);

  const loadReceipts = async () => {
    try {
      setLoading(true);
      const receiptsData = await getAllReceipts();
      setReceipts(receiptsData);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to load receipts",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (receiptId: string, studentName: string) => {
    if (!confirm(`Are you sure you want to delete the receipt for ${studentName}? This action cannot be undone.`)) {
      return;
    }

    try {
      setDeletingId(receiptId);
      await deleteReceiptFromFirestore(receiptId);
      setReceipts(receipts.filter(receipt => receipt.id !== receiptId));
      toast({
        title: "Receipt Deleted",
        description: "Receipt has been successfully deleted from the database.",
      });
    } catch (error) {
      toast({
        title: "Delete Failed",
        description: "Failed to delete receipt. Please try again.",
        variant: "destructive",
      });
    } finally {
      setDeletingId(null);
    }
  };

  const formatDate = (dateString: string | Date) => {
    try {
      const date = typeof dateString === 'string' ? new Date(dateString) : dateString;
      return format(date, "PPP");
    } catch {
      return dateString.toString();
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading receipts...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Receipt Management</h2>
          <p className="text-gray-600">Manage and delete saved receipts</p>
        </div>
        <Button onClick={loadReceipts} variant="outline">
          Refresh
        </Button>
      </div>

      {receipts.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <div className="text-gray-500">
              <Calendar className="w-12 h-12 mx-auto mb-4 text-gray-400" />
              <h3 className="text-lg font-medium mb-2">No Receipts Found</h3>
              <p>No receipts have been saved to the database yet.</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {receipts.map((receipt) => (
            <Card key={receipt.id} className="hover:shadow-md transition-shadow">
              <CardHeader>
                <div className="flex justify-between items-start">
                  <div>
                    <CardTitle className="text-lg">{receipt.studentName}</CardTitle>
                    <CardDescription>
                      Receipt No: {receipt.receiptNo} • {formatDate(receipt.date)}
                    </CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Badge variant="secondary">{receipt.paymentMode}</Badge>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => handleDelete(receipt.id!, receipt.studentName)}
                      disabled={deletingId === receipt.id}
                    >
                      {deletingId === receipt.id ? (
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-gray-500" />
                    <span className="font-medium">Father:</span>
                    <span>{receipt.fatherName}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">Class:</span>
                    <span>{receipt.class}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">Course:</span>
                    <span>{receipt.courseName}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-gray-500" />
                    <span className="font-medium">Total:</span>
                    <span>₹{receipt.totalFee?.toLocaleString()}</span>
                  </div>
                </div>
                {receipt.mobileNumber && (
                  <div className="mt-2 text-sm text-gray-600">
                    Mobile: {receipt.mobileNumber}
                  </div>
                )}
                {receipt.transactionId && (
                  <div className="mt-2 text-sm text-gray-600">
                    Transaction ID: {receipt.transactionId}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
