export interface User {
  id: string;
  username: string;
  role: 'admin' | 'billing';
  isFirstLogin: boolean;
  createdAt: Date;
  lastLogin?: Date;
}

export interface Medicine {
  id: string;
  brandName: string;
  genericName: string;
  form: string; // tablet, capsule, syrup, etc.
  strength: string;
  hsnCode: string;
  schedule: string; // H, H1, X, etc.
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Batch {
  id: string;
  medicineId: string;
  batchNumber: string;
  expiryDate: Date;
  mrp: number;
  purchasePrice: number;
  sellingPrice: number;
  gstPercentage: number;
  stockQuantity: number;
  supplierId: string;
  barcode?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Customer {
  id: string;
  name: string;
  mobile: string;
  age?: number;
  gender?: 'male' | 'female' | 'other';
  address?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson: string;
  mobile: string;
  email?: string;
  address: string;
  gstNumber?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Prescription {
  id: string;
  customerId: string;
  doctorName: string;
  uploadedFile?: string; // base64 or file path
  medicines: PrescriptionMedicine[];
  status: 'pending' | 'packed' | 'out-for-delivery' | 'completed' | 'cancelled';
  createdAt: Date;
  updatedAt: Date;
}

export interface PrescriptionMedicine {
  medicineId: string;
  quantity: number;
  dosage: string;
  instructions: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  customerId?: string;
  items: InvoiceItem[];
  subtotal: number;
  totalGST: number;
  discount: number;
  grandTotal: number;
  paymentMethod: 'cash' | 'card' | 'upi' | 'wallet';
  paymentStatus: 'paid' | 'pending' | 'partial';
  createdAt: Date;
  createdBy: string;
}

export interface InvoiceItem {
  batchId: string;
  quantity: number;
  rate: number;
  amount: number;
  cgst: number;
  sgst: number;
  totalTax: number;
}

export interface Alert {
  id: string;
  type: 'low-stock' | 'expiry' | 'expired';
  title: string;
  message: string;
  batchId?: string;
  medicineId?: string;
  priority: 'low' | 'medium' | 'high';
  isRead: boolean;
  createdAt: Date;
}

export interface Settings {
  shopName: string;
  shopAddress: string;
  gstNumber: string;
  phoneNumber: string;
  email?: string;
  lowStockThreshold: number;
  expiryAlertDays: number;
  defaultGST: number;
  invoicePrefix: string;
  lastInvoiceNumber: number;
}