import * as z from "zod";

// Flexible Course Schema that matches existing database structure
export const flexibleCourseSchema = z.object({
  id: z.string().optional(),
  // Course name can be in different fields
  courseName: z.string().optional(),
  name: z.string().optional(),
  description: z.string().optional(),
  duration: z.string().optional(),
  price: z.coerce.number().min(0).optional(),
  originalPrice: z.coerce.number().min(0).optional(),
  registrationFee: z.coerce.number().min(0).optional(),
  instructor: z.string().optional(),
  location: z.string().optional(),
  maxStudents: z.coerce.number().min(1).optional(),
  currentEnrollments: z.coerce.number().min(0).default(0),
  isActive: z.boolean().default(true),
  // Features can be object or array
  features: z.any().optional(),
  // Prerequisites can be object or array
  prerequisites: z.any().optional(),
  startDate: z.date().optional(),
  endDate: z.date().optional(),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});

// Helper function to normalize course data
export const normalizeCourseData = (rawData: any): any => {
  return {
    id: rawData.id,
    courseName: rawData.courseName || rawData.name || rawData.features?.name || 'Unnamed Course',
    description: rawData.description || 'No description available',
    duration: rawData.duration || 'Not specified',
    price: rawData.price || rawData.prerequisites?.price || rawData.features?.originalPrice || 0,
    originalPrice: rawData.originalPrice || rawData.features?.originalPrice,
    registrationFee: rawData.registrationFee,
    instructor: rawData.instructor || 'Not specified',
    location: rawData.location || 'Not specified',
    maxStudents: rawData.maxStudents || 30,
    currentEnrollments: rawData.currentEnrollments || 0,
    isActive: rawData.isActive !== undefined ? rawData.isActive : (rawData.features?.isActive || true),
    features: Array.isArray(rawData.features) ? rawData.features : [],
    prerequisites: Array.isArray(rawData.prerequisites) ? rawData.prerequisites : [],
    startDate: rawData.startDate,
    endDate: rawData.endDate,
    createdAt: rawData.createdAt,
    updatedAt: rawData.updatedAt,
  };
};

// Student Enrollment Schema
export const studentEnrollmentSchema = z.object({
  id: z.string().optional(),
  courseId: z.string().min(1, { message: "Course ID is required." }),
  studentName: z.string().min(2, { message: "Student name is required." }),
  email: z.string().email({ message: "Invalid email address." }),
  phone: z.string().min(10, { message: "Phone number must be at least 10 digits." }),
  address: z.string().min(10, { message: "Address is required." }),
  qualification: z.string().optional(),
  experience: z.string().optional(),
  paymentStatus: z.enum(["pending", "completed", "failed", "refunded"]).default("pending"),
  paymentAmount: z.coerce.number().min(0, { message: "Payment amount must be a positive number." }),
  paymentType: z.enum(["full", "registration"]).default("full"),
  paymentMethod: z.enum(["cash", "online", "cheque", "upi"]).default("cash"),
  transactionId: z.string().optional(),
  enrollmentDate: z.date().default(() => new Date()),
  notes: z.string().optional(),
  createdAt: z.date().default(() => new Date()),
  updatedAt: z.date().default(() => new Date()),
});

// Course Analytics Schema
export const courseAnalyticsSchema = z.object({
  courseId: z.string(),
  totalEnrollments: z.coerce.number().min(0).default(0),
  completedPayments: z.coerce.number().min(0).default(0),
  pendingPayments: z.coerce.number().min(0).default(0),
  totalRevenue: z.coerce.number().min(0).default(0),
  lastUpdated: z.date().default(() => new Date()),
});

export type FlexibleCourse = z.infer<typeof flexibleCourseSchema>;
export type StudentEnrollment = z.infer<typeof studentEnrollmentSchema>;
export type CourseAnalytics = z.infer<typeof courseAnalyticsSchema>;
