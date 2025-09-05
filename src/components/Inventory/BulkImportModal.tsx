import React, { useState } from 'react';
import { Upload, Download, FileText, AlertCircle, CheckCircle } from 'lucide-react';
import Modal from '../UI/Modal';
import Button from '../UI/Button';
import { db } from '../../services/database';
import { Medicine, Batch, Supplier } from '../../types';
import { generateId } from '../../utils/helpers';
import Papa from 'papaparse';

interface BulkImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

interface ImportRow {
  brandName: string;
  genericName: string;
  form: string;
  strength: string;
  hsnCode: string;
  schedule: string;
  batchNumber: string;
  expiryDate: string;
  mrp: string;
  purchasePrice: string;
  sellingPrice: string;
  gstPercentage: string;
  stockQuantity: string;
  supplierName: string;
  notes?: string;
}

interface ValidationError {
  row: number;
  field: string;
  message: string;
}

export default function BulkImportModal({ isOpen, onClose, onSuccess }: BulkImportModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [importData, setImportData] = useState<ImportRow[]>([]);
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>([]);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<'upload' | 'validate' | 'import'>('upload');
  const [importResults, setImportResults] = useState({ success: 0, errors: 0 });

  const downloadTemplate = () => {
    const template = [
      {
        brandName: 'Paracetamol 500mg',
        genericName: 'Paracetamol',
        form: 'Tablet',
        strength: '500mg',
        hsnCode: '30049099',
        schedule: 'OTC',
        batchNumber: 'PCM001',
        expiryDate: '2025-12-31',
        mrp: '20.00',
        purchasePrice: '15.00',
        sellingPrice: '18.00',
        gstPercentage: '5',
        stockQuantity: '100',
        supplierName: 'MedSupply India Pvt Ltd',
        notes: 'Pain relief medication'
      }
    ];

    const csv = Papa.unparse(template);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'medicine_import_template.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      parseCSV(selectedFile);
    }
  };

  const parseCSV = (file: File) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const data = results.data as ImportRow[];
        setImportData(data);
        validateData(data);
        setStep('validate');
      },
      error: (error) => {
        console.error('CSV parsing error:', error);
        setValidationErrors([{ row: 0, field: 'file', message: 'Failed to parse CSV file' }]);
      }
    });
  };

  const validateData = (data: ImportRow[]) => {
    const errors: ValidationError[] = [];
    const validSchedules = ['OTC', 'H', 'H1', 'X'];
    const validForms = ['Tablet', 'Capsule', 'Syrup', 'Injection', 'Cream', 'Ointment', 'Drops', 'Inhaler', 'Powder', 'Gel', 'Lotion', 'Spray', 'Patch'];

    data.forEach((row, index) => {
      const rowNum = index + 1;

      // Required field validation
      if (!row.brandName?.trim()) {
        errors.push({ row: rowNum, field: 'brandName', message: 'Brand name is required' });
      }
      if (!row.genericName?.trim()) {
        errors.push({ row: rowNum, field: 'genericName', message: 'Generic name is required' });
      }
      if (!row.strength?.trim()) {
        errors.push({ row: rowNum, field: 'strength', message: 'Strength is required' });
      }
      if (!row.hsnCode?.trim()) {
        errors.push({ row: rowNum, field: 'hsnCode', message: 'HSN code is required' });
      } else if (!/^\d{4,8}$/.test(row.hsnCode)) {
        errors.push({ row: rowNum, field: 'hsnCode', message: 'HSN code must be 4-8 digits' });
      }
      if (!row.batchNumber?.trim()) {
        errors.push({ row: rowNum, field: 'batchNumber', message: 'Batch number is required' });
      }
      if (!row.supplierName?.trim()) {
        errors.push({ row: rowNum, field: 'supplierName', message: 'Supplier name is required' });
      }

      // Schedule validation
      if (!validSchedules.includes(row.schedule)) {
        errors.push({ row: rowNum, field: 'schedule', message: `Schedule must be one of: ${validSchedules.join(', ')}` });
      }

      // Form validation
      if (!validForms.includes(row.form)) {
        errors.push({ row: rowNum, field: 'form', message: `Form must be one of: ${validForms.join(', ')}` });
      }

      // Date validation
      if (!row.expiryDate) {
        errors.push({ row: rowNum, field: 'expiryDate', message: 'Expiry date is required' });
      } else {
        const expiryDate = new Date(row.expiryDate);
        if (isNaN(expiryDate.getTime()) || expiryDate <= new Date()) {
          errors.push({ row: rowNum, field: 'expiryDate', message: 'Expiry date must be a valid future date' });
        }
      }

      // Numeric validations
      const mrp = parseFloat(row.mrp);
      const purchasePrice = parseFloat(row.purchasePrice);
      const sellingPrice = parseFloat(row.sellingPrice);
      const gstPercentage = parseFloat(row.gstPercentage);
      const stockQuantity = parseInt(row.stockQuantity);

      if (isNaN(mrp) || mrp <= 0) {
        errors.push({ row: rowNum, field: 'mrp', message: 'MRP must be a positive number' });
      }
      if (isNaN(purchasePrice) || purchasePrice <= 0) {
        errors.push({ row: rowNum, field: 'purchasePrice', message: 'Purchase price must be a positive number' });
      }
      if (isNaN(sellingPrice) || sellingPrice <= 0) {
        errors.push({ row: rowNum, field: 'sellingPrice', message: 'Selling price must be a positive number' });
      }
      if (isNaN(gstPercentage) || gstPercentage < 0 || gstPercentage > 100) {
        errors.push({ row: rowNum, field: 'gstPercentage', message: 'GST percentage must be between 0 and 100' });
      }
      if (isNaN(stockQuantity) || stockQuantity < 0) {
        errors.push({ row: rowNum, field: 'stockQuantity', message: 'Stock quantity must be a non-negative number' });
      }

      // Price logic validation
      if (!isNaN(sellingPrice) && !isNaN(purchasePrice) && sellingPrice < purchasePrice) {
        errors.push({ row: rowNum, field: 'sellingPrice', message: 'Selling price cannot be less than purchase price' });
      }
      if (!isNaN(sellingPrice) && !isNaN(mrp) && sellingPrice > mrp) {
        errors.push({ row: rowNum, field: 'sellingPrice', message: 'Selling price cannot exceed MRP' });
      }
    });

    setValidationErrors(errors);
  };

  const handleImport = async () => {
    if (validationErrors.length > 0) return;

    setLoading(true);
    setStep('import');
    
    try {
      const suppliers = await db.getAll<Supplier>('suppliers');
      const existingMedicines = await db.getAll<Medicine>('medicines');
      
      let successCount = 0;
      let errorCount = 0;

      for (const row of importData) {
        try {
          // Find or create supplier
          let supplier = suppliers.find(s => s.name.toLowerCase() === row.supplierName.toLowerCase());
          if (!supplier) {
            supplier = {
              id: generateId(),
              name: row.supplierName,
              contactPerson: 'Auto-created',
              mobile: '',
              address: '',
              createdAt: new Date(),
              updatedAt: new Date(),
            };
            await db.add('suppliers', supplier);
            suppliers.push(supplier);
          }

          // Find or create medicine
          let medicine = existingMedicines.find(m => 
            m.brandName.toLowerCase() === row.brandName.toLowerCase() &&
            m.genericName.toLowerCase() === row.genericName.toLowerCase() &&
            m.strength === row.strength
          );

          if (!medicine) {
            medicine = {
              id: generateId(),
              brandName: row.brandName,
              genericName: row.genericName,
              form: row.form,
              strength: row.strength,
              hsnCode: row.hsnCode,
              schedule: row.schedule as Medicine['schedule'],
              notes: row.notes,
              createdAt: new Date(),
              updatedAt: new Date(),
            };
            await db.add('medicines', medicine);
            existingMedicines.push(medicine);
          }

          // Create batch
          const batch: Batch = {
            id: generateId(),
            medicineId: medicine.id,
            batchNumber: row.batchNumber,
            expiryDate: new Date(row.expiryDate),
            mrp: parseFloat(row.mrp),
            purchasePrice: parseFloat(row.purchasePrice),
            sellingPrice: parseFloat(row.sellingPrice),
            gstPercentage: parseFloat(row.gstPercentage),
            stockQuantity: parseInt(row.stockQuantity),
            supplierId: supplier.id,
            createdAt: new Date(),
            updatedAt: new Date(),
          };

          await db.add('batches', batch);
          successCount++;
        } catch (error) {
          console.error(`Error importing row ${importData.indexOf(row) + 1}:`, error);
          errorCount++;
        }
      }

      setImportResults({ success: successCount, errors: errorCount });
      
      if (errorCount === 0) {
        setTimeout(() => {
          onSuccess();
        }, 2000);
      }
    } catch (error) {
      console.error('Import error:', error);
    } finally {
      setLoading(false);
    }
  };

  const resetModal = () => {
    setFile(null);
    setImportData([]);
    setValidationErrors([]);
    setStep('upload');
    setImportResults({ success: 0, errors: 0 });
  };

  const handleClose = () => {
    resetModal();
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Bulk Import Medicines" size="xl">
      <div className="p-6">
        {step === 'upload' && (
          <div className="space-y-6">
            <div className="text-center">
              <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">Import Medicines from CSV</h3>
              <p className="text-gray-600 mb-4">
                Upload a CSV file with medicine and batch information to add multiple items at once.
              </p>
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h4 className="font-medium text-blue-900 mb-2">Before you start:</h4>
              <ul className="text-sm text-blue-800 space-y-1">
                <li>• Download the template file to see the required format</li>
                <li>• Ensure all required fields are filled</li>
                <li>• Use the exact column names as shown in the template</li>
                <li>• Dates should be in YYYY-MM-DD format</li>
                <li>• Prices should be in decimal format (e.g., 15.50)</li>
              </ul>
            </div>

            <div className="flex space-x-4">
              <Button onClick={downloadTemplate} variant="secondary" className="flex-1">
                <Download className="w-4 h-4 mr-2" />
                Download Template
              </Button>
            </div>

            <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
              <input
                type="file"
                accept=".csv"
                onChange={handleFileUpload}
                className="hidden"
                id="csv-upload"
              />
              <label htmlFor="csv-upload" className="cursor-pointer">
                <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-lg font-medium text-gray-900 mb-2">Choose CSV file</p>
                <p className="text-gray-600">Click to select your CSV file</p>
              </label>
            </div>
          </div>
        )}

        {step === 'validate' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-medium text-gray-900">Validation Results</h3>
              <Button onClick={() => setStep('upload')} variant="secondary" size="sm">
                Choose Different File
              </Button>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center">
                <p className="text-2xl font-bold text-blue-600">{importData.length}</p>
                <p className="text-sm text-blue-800">Total Rows</p>
              </div>
              <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
                <p className="text-2xl font-bold text-green-600">{importData.length - validationErrors.length}</p>
                <p className="text-sm text-green-800">Valid Rows</p>
              </div>
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-center">
                <p className="text-2xl font-bold text-red-600">{validationErrors.length}</p>
                <p className="text-sm text-red-800">Errors</p>
              </div>
            </div>

            {validationErrors.length > 0 && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <h4 className="font-medium text-red-900 mb-3 flex items-center">
                  <AlertCircle className="w-5 h-5 mr-2" />
                  Validation Errors
                </h4>
                <div className="max-h-64 overflow-y-auto space-y-2">
                  {validationErrors.map((error, index) => (
                    <div key={index} className="text-sm text-red-800">
                      <strong>Row {error.row}, {error.field}:</strong> {error.message}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {validationErrors.length === 0 && (
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <div className="flex items-center">
                  <CheckCircle className="w-5 h-5 text-green-600 mr-2" />
                  <p className="text-green-800 font-medium">All rows are valid and ready to import!</p>
                </div>
              </div>
            )}

            <div className="flex space-x-3">
              <Button onClick={() => setStep('upload')} variant="secondary" className="flex-1">
                Back
              </Button>
              <Button
                onClick={handleImport}
                disabled={validationErrors.length > 0}
                className="flex-1"
              >
                Import {importData.length} Items
              </Button>
            </div>
          </div>
        )}

        {step === 'import' && (
          <div className="space-y-6 text-center">
            <div>
              {loading ? (
                <>
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">Importing...</h3>
                  <p className="text-gray-600">Please wait while we import your medicines.</p>
                </>
              ) : (
                <>
                  <CheckCircle className="w-12 h-12 text-green-600 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">Import Complete!</h3>
                  
                  <div className="grid grid-cols-2 gap-4 mt-6">
                    <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                      <p className="text-2xl font-bold text-green-600">{importResults.success}</p>
                      <p className="text-sm text-green-800">Successfully Imported</p>
                    </div>
                    {importResults.errors > 0 && (
                      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                        <p className="text-2xl font-bold text-red-600">{importResults.errors}</p>
                        <p className="text-sm text-red-800">Failed to Import</p>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            {!loading && (
              <Button onClick={handleClose} className="w-full">
                Close
              </Button>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}