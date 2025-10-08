"use client";

import { useRef, useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";
import { Download, Printer, RotateCcw } from "lucide-react";

import { ReceiptFormValues, receiptSchema } from "@/lib/schemas";
import { ReceiptForm } from "./receipt-form";
import { ReceiptPreview } from "./receipt-preview";
import { ReceiptManager } from "./receipt-manager";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { saveReceiptToFirestore } from "@/lib/receipt-service";
import { logout } from "@/lib/auth";
import { LogOut, Save, FileText, Database } from "lucide-react";

const initialValues: Omit<ReceiptFormValues, 'receiptNo'> = {
  date: new Date(),
  studentName: "",
  fatherName: "",
  mobileNumber: "",
  class: "",
  session: `${new Date().getFullYear()}-${(new Date().getFullYear() + 1).toString().slice(2)}`,
  courseName: "",
  stream: "",
  courseStartDate: new Date(),
  paymentMode: "Online",
  transactionId: "",
  totalFee: 10000,
  depositFee: 5000,
  description: "First installment of course fee.",
};

const generateReceiptNo = () => {
  const year = new Date().getFullYear();
  const randomNum = Math.floor(100 + Math.random() * 900).toString();
  return `ACX-${year}-${randomNum}`;
};

export function ReceiptGenerator() {
  const { toast } = useToast();
  
  const form = useForm<ReceiptFormValues>({
    resolver: zodResolver(receiptSchema),
    mode: "onChange",
    defaultValues: {
      ...initialValues,
      receiptNo: '', // Set initial receiptNo to empty string
    },
  });

  useEffect(() => {
    // Generate receipt number on the client side to avoid hydration mismatch
    form.setValue('receiptNo', generateReceiptNo());
  }, [form]);


  const { totalFee, depositFee } = form.watch();
  const dueFee = (totalFee || 0) - (depositFee || 0);

  const receiptPreviewRef = useRef<HTMLDivElement>(null);

  const handleGeneratePdf = async () => {
    const isFormValid = await form.trigger();
    if (!isFormValid) {
      toast({
        title: "Invalid Form",
        description: "Please fill all required fields correctly before generating the PDF.",
        variant: "destructive",
      });
      return;
    }

    const input = receiptPreviewRef.current;
    if (!input) return;

    toast({
      title: "Generating PDF...",
      description: "Your receipt is being created. Please wait.",
    });

    try {
      const canvas = await html2canvas(input, {
        scale: 2.5,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        logging: false,
        imageTimeout: 15000,
        removeContainer: true,
      });

      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF("p", "mm", "a4");
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      const canvasWidth = canvas.width;
      const canvasHeight = canvas.height;
      const ratio = canvasWidth / canvasHeight;

      let imgWidth = pdfWidth - 20;
      let imgHeight = imgWidth / ratio;
      
      if (imgHeight > pdfHeight - 20) {
        imgHeight = pdfHeight - 20;
        imgWidth = imgHeight * ratio;
      }

      const x = (pdfWidth - imgWidth) / 2;
      const y = 10;

      pdf.addImage(imgData, "PNG", x, y, imgWidth, imgHeight);

      const studentName = form.getValues("studentName") || "student";
      const date = new Date().toISOString().split("T")[0];
      pdf.save(`AcadXL_Receipt_${studentName.replace(/ /g, "_")}_${date}.pdf`);
    } catch (error) {
      toast({
        title: "PDF Generation Failed",
        description: "An unexpected error occurred. Please try again.",
        variant: "destructive",
      });
      console.error("PDF Generation Error:", error);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleClearForm = () => {
    form.reset({
      ...initialValues,
      receiptNo: generateReceiptNo(),
    });
    toast({
      title: "Form Cleared",
      description: "All fields have been reset to their default values.",
    });
  };

  const handleSaveToDatabase = async () => {
    const isFormValid = await form.trigger();
    if (!isFormValid) {
      toast({
        title: "Invalid Form",
        description: "Please fill all required fields correctly before saving.",
        variant: "destructive",
      });
      return;
    }

    try {
      const formData = form.getValues();
      await saveReceiptToFirestore(formData);
      toast({
        title: "Receipt Saved",
        description: "Receipt has been successfully saved to the database.",
      });
    } catch (error) {
      toast({
        title: "Save Failed",
        description: "Failed to save receipt to database. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleLogout = () => {
    logout();
    window.location.reload();
  };

  return (
    <div className="container mx-auto max-w-7xl">
      <header className="text-center mb-10 relative">
        <div className="absolute top-0 right-0">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={handleLogout}
            className="text-red-600 hover:text-red-700 hover:bg-red-50"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Logout
          </Button>
        </div>
        <h1 className="text-3xl md:text-4xl font-bold text-primary font-headline">AcadXL Fee Receipt Generator</h1>
        <p className="text-muted-foreground mt-2 text-base md:text-lg">Create, preview, and generate professional fee receipts with ease.</p>
      </header>

      <Tabs defaultValue="create" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="create" className="flex items-center gap-2">
            <FileText className="w-4 h-4" />
            Create Receipt
          </TabsTrigger>
          <TabsTrigger value="manage" className="flex items-center gap-2">
            <Database className="w-4 h-4" />
            Manage Receipts
          </TabsTrigger>
        </TabsList>

        <TabsContent value="create" className="mt-6">
          <div className="grid lg:grid-cols-5 gap-8 items-start">
            <Card className="lg:col-span-2 shadow-md">
              <CardHeader>
                <CardTitle>Receipt Details</CardTitle>
                <CardDescription>Fill in the student and payment information.</CardDescription>
              </CardHeader>
              <CardContent>
                <ReceiptForm form={form} />
              </CardContent>
            </Card>

            <div className="lg:col-span-3">
              <div className="flex flex-wrap items-center gap-3 mb-4 sticky top-4 bg-background/80 backdrop-blur-sm p-2 rounded-lg z-10">
                <h3 className="text-lg font-semibold mr-auto">Live Preview</h3>
                <Button onClick={handleSaveToDatabase} className="bg-gradient-to-r from-green-600 to-green-700 text-white hover:opacity-90 transition-opacity">
                  <Save className="mr-2 h-4 w-4" /> Save to Database
                </Button>
                <Button onClick={handleGeneratePdf} className="bg-gradient-to-r from-primary to-accent text-primary-foreground hover:opacity-90 transition-opacity">
                  <Download className="mr-2 h-4 w-4" /> Generate PDF
                </Button>
                <Button variant="outline" onClick={handlePrint}>
                  <Printer className="mr-2 h-4 w-4" /> Print
                </Button>
                <Button variant="destructive" size="icon" onClick={handleClearForm}>
                  <RotateCcw className="h-4 w-4" />
                  <span className="sr-only">Clear Form</span>
                </Button>
              </div>
              <ReceiptPreview ref={receiptPreviewRef} data={form.watch()} dueFee={dueFee} />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="manage" className="mt-6">
          <ReceiptManager />
        </TabsContent>
      </Tabs>
    </div>
  );
}
