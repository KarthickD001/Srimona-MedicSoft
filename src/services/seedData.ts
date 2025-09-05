import { db } from './database';
import { User, Medicine, Batch, Customer, Supplier, Settings } from '../types';
import { generateId, hashPassword } from '../utils/helpers';

export async function seedInitialData(): Promise<void> {
  try {
    // Check if admin user already exists
    const existingAdmin = await db.getByIndex<User>('users', 'username', 'admin');
    if (!existingAdmin) {
      // Create default admin user
      const adminUser: User = {
        id: generateId(),
        username: 'admin',
        role: 'admin',
        isFirstLogin: true,
        createdAt: new Date(),
      };

      await db.add('users', adminUser);
    }

    // Check if settings already exist
    const existingSettings = await db.get('settings', 'default');
    if (!existingSettings) {
      // Create default settings
      const defaultSettings: Settings = {
        shopName: 'Srimona Medisoft',
        shopAddress: '123 Medical Street, Healthcare City, India',
        gstNumber: '12ABCDE1234F1Z5',
        phoneNumber: '+91 9876543210',
        email: 'info@srimonamedisoft.com',
        lowStockThreshold: 10,
        expiryAlertDays: 7,
        defaultGST: 5,
        invoicePrefix: 'INV',
        lastInvoiceNumber: 0,
      };
      await db.add('settings', { id: 'default', ...defaultSettings });
    }

    // Check if sample data already exists
    const existingMedicines = await db.getAll<Medicine>('medicines');
    if (existingMedicines.length > 0) return;
    // Sample medicines
    const medicines: Medicine[] = [
      {
        id: generateId(),
        brandName: 'Paracetamol 500mg',
        genericName: 'Paracetamol',
        form: 'Tablet',
        strength: '500mg',
        hsnCode: '30049099',
        schedule: 'OTC',
        notes: 'Pain relief and fever reducer',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: generateId(),
        brandName: 'Amoxicillin 250mg',
        genericName: 'Amoxicillin',
        form: 'Capsule',
        strength: '250mg',
        hsnCode: '30041010',
        schedule: 'H',
        notes: 'Antibiotic - Prescription required',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: generateId(),
        brandName: 'Cetirizine 10mg',
        genericName: 'Cetirizine',
        form: 'Tablet',
        strength: '10mg',
        hsnCode: '30049099',
        schedule: 'OTC',
        notes: 'Antihistamine for allergies',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    for (const medicine of medicines) {
      await db.add('medicines', medicine);
    }

    // Sample suppliers
    const suppliers: Supplier[] = [
      {
        id: generateId(),
        name: 'MedSupply India Pvt Ltd',
        contactPerson: 'Raj Kumar',
        mobile: '+91 9876543211',
        email: 'raj@medsupply.com',
        address: '456 Pharma Complex, Mumbai, India',
        gstNumber: '27ABCDE1234F1Z6',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: generateId(),
        name: 'HealthCare Distributors',
        contactPerson: 'Priya Sharma',
        mobile: '+91 9876543212',
        email: 'priya@healthcare.com',
        address: '789 Medical Plaza, Delhi, India',
        gstNumber: '07ABCDE1234F1Z7',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    for (const supplier of suppliers) {
      await db.add('suppliers', supplier);
    }

    // Sample customers
    const customers: Customer[] = [
      {
        id: generateId(),
        name: 'Ramesh Gupta',
        mobile: '+91 9876543213',
        age: 45,
        gender: 'male',
        address: '123 Residential Area, City, India',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: generateId(),
        name: 'Sunita Devi',
        mobile: '+91 9876543214',
        age: 38,
        gender: 'female',
        address: '456 Housing Society, City, India',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    for (const customer of customers) {
      await db.add('customers', customer);
    }

    // Sample batches
    const batches: Batch[] = [
      {
        id: generateId(),
        medicineId: medicines[0].id,
        batchNumber: 'PCM001',
        expiryDate: new Date(2025, 11, 31), // Dec 2025
        mrp: 20,
        purchasePrice: 15,
        sellingPrice: 18,
        gstPercentage: 5,
        stockQuantity: 100,
        supplierId: suppliers[0].id,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: generateId(),
        medicineId: medicines[1].id,
        batchNumber: 'AMX002',
        expiryDate: new Date(2024, 2, 15), // March 2024 (expiring soon)
        mrp: 50,
        purchasePrice: 40,
        sellingPrice: 45,
        gstPercentage: 12,
        stockQuantity: 5, // Low stock
        supplierId: suppliers[1].id,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: generateId(),
        medicineId: medicines[2].id,
        batchNumber: 'CTZ003',
        expiryDate: new Date(2026, 5, 30), // June 2026
        mrp: 25,
        purchasePrice: 20,
        sellingPrice: 22,
        gstPercentage: 5,
        stockQuantity: 75,
        supplierId: suppliers[0].id,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    for (const batch of batches) {
      await db.add('batches', batch);
    }

    console.log('Initial data seeded successfully');
  } catch (error) {
    console.error('Error seeding data:', error);
  }
}