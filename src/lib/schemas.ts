import * as z from "zod";

export const receiptSchema = z.object({
  receiptNo: z.string(),
  date: z.date(),
  studentName: z.string().min(2, { message: "Student name must be at least 2 characters." }),
  fatherName: z.string().min(2, { message: "Father's name must be at least 2 characters." }),
  mobileNumber: z.string().min(10, { message: "Mobile number must be at least 10 digits." }).optional(),
  class: z.string().min(1, { message: "Class is required." }),
  session: z.string().min(4, { message: "Session is required (e.g., 2024-25)." }),
  courseName: z.string().min(2, { message: "Course name is required." }),
  stream: z.string().optional(),
  courseStartDate: z.date({ required_error: "Course start date is required." }),
  paymentMode: z.enum(["Cash", "Card", "Online", "Cheque"], { required_error: "Payment mode is required." }),
  transactionId: z.string().optional(),
  totalFee: z.coerce.number().min(0, { message: "Total fee must be a positive number." }),
  depositFee: z.coerce.number().min(0, { message: "Deposit fee must be a positive number." }),
  description: z.string().max(200, { message: "Description cannot exceed 200 characters." }).optional(),
}).refine(data => data.depositFee <= data.totalFee, {
  message: "Deposit fee cannot be greater than total fee.",
  path: ["depositFee"],
});

export type ReceiptFormValues = z.infer<typeof receiptSchema>;
