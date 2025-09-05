import React, { useState } from 'react';
import { Plus, Package } from 'lucide-react';
import Modal from '../UI/Modal';
import Button from '../UI/Button';
import { db } from '../../services/database';
import { Medicine, Batch, Supplier } from '../../types';
import { generateId, formatCurrency } from '../../utils/helpers';

interface AddBatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  medicine: Medicine | null;
  suppliers: Supplier[];
  onSuccess: () => void;
}

export default function AddBatchModal({ isOpen, onClose, medicine, suppliers, onSuccess }: AddBatchModalProps) {
  const [formData, setFormData] = useState({
    batchNumber: '',
    expiryDate: '',
    mrp: '',
    purchasePrice: '',
    sellingPrice: '',
    gstPercentage: '5',
    stockQuantity: '',
    supplierId: '',
    barcode: '',
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const gstOptions = [
    { value: '0', label: '0% (Exempt)' },
    { value: '5', label: '5% (Essential medicines)' },
    { value: '12', label: '12% (Standard medicines)' },
    { value: '18', label: '18% (Non-essential medicines)' },
    { value: '28', label: '28% (Luxury items)' },
  ];

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.batchNumber.trim()) {
      newErrors.batchNumber = 'Batch number is required';
    }

    if (!formData.expiryDate) {
      newErrors.expiryDate = 'Expiry date is required';
    } else {
      const expiryDate = new Date(formData.expiryDate);
      const today = new Date();
      if (expiryDate <= today) {
        newErrors.expiryDate = 'Expiry date must be in the future';
      }
    }

    if (!formData.mrp || parseFloat(formData.mrp) <= 0) {
      newErrors.mrp = 'Valid MRP is required';
    }

    if (!formData.purchasePrice || parseFloat(formData.purchasePrice) <= 0) {
      newErrors.purchasePrice = 'Valid purchase price is required';
    }

    if (!formData.sellingPrice || parseFloat(formData.sellingPrice) <= 0) {
      newErrors.sellingPrice = 'Valid selling price is required';
    }

    if (formData.purchasePrice && formData.sellingPrice) {
      const purchase = parseFloat(formData.purchasePrice);
      const selling = parseFloat(formData.sellingPrice);
      if (selling < purchase) {
        newErrors.sellingPrice = 'Selling price cannot be less than purchase price';
      }
    }

    if (formData.sellingPrice && formData.mrp) {
      const selling = parseFloat(formData.sellingPrice);
      const mrp = parseFloat(formData.mrp);
      if (selling > mrp) {
        newErrors.sellingPrice = 'Selling price cannot exceed MRP';
      }
    }

    if (!formData.stockQuantity || parseInt(formData.stockQuantity) < 0) {
      newErrors.stockQuantity = 'Valid stock quantity is required';
    }

    if (!formData.supplierId) {
      newErrors.supplierId = 'Supplier selection is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!medicine || !validateForm()) return;

    setLoading(true);
    try {
      const batch: Batch = {
        id: generateId(),
        medicineId: medicine.id,
        batchNumber: formData.batchNumber.trim(),
        expiryDate: new Date(formData.expiryDate),
        mrp: parseFloat(formData.mrp),
        purchasePrice: parseFloat(formData.purchasePrice),
        sellingPrice: parseFloat(formData.sellingPrice),
        gstPercentage: parseFloat(formData.gstPercentage),
        stockQuantity: parseInt(formData.stockQuantity),
        supplierId: formData.supplierId,
        barcode: formData.barcode.trim() || undefined,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      await db.add('batches', batch);
      
      // Reset form
      setFormData({
        batchNumber: '',
        expiryDate: '',
        mrp: '',
        purchasePrice: '',
        sellingPrice: '',
        gstPercentage: '5',
        stockQuantity: '',
        supplierId: '',
        barcode: '',
      });
      setErrors({});
      
      onSuccess();
    } catch (error) {
      console.error('Error adding batch:', error);
      setErrors({ submit: 'Failed to add batch. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData({ ...formData, [field]: value });
    if (errors[field]) {
      setErrors({ ...errors, [field]: '' });
    }

    // Auto-calculate selling price based on purchase price and margin
    if (field === 'purchasePrice' && value) {
      const purchase = parseFloat(value);
      if (!isNaN(purchase)) {
        const suggestedSelling = Math.round(purchase * 1.2 * 100) / 100; // 20% margin
        setFormData(prev => ({ ...prev, [field]: value, sellingPrice: suggestedSelling.toString() }));
      }
    }
  };

  const calculateMargin = () => {
    const purchase = parseFloat(formData.purchasePrice);
    const selling = parseFloat(formData.sellingPrice);
    if (purchase && selling && purchase > 0) {
      return ((selling - purchase) / purchase * 100).toFixed(1);
    }
    return '0';
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Add Batch - ${medicine?.brandName}`} size="lg">
      <form onSubmit={handleSubmit} className="p-6 space-y-6">
        {medicine && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="flex items-center">
              <Package className="w-5 h-5 text-blue-600 mr-2" />
              <div>
                <h4 className="font-medium text-blue-900">{medicine.brandName}</h4>
                <p className="text-sm text-blue-600">{medicine.genericName} {medicine.strength} | {medicine.form}</p>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Batch Number */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Batch Number *
            </label>
            <input
              type="text"
              value={formData.batchNumber}
              onChange={(e) => handleInputChange('batchNumber', e.target.value)}
              className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${
                errors.batchNumber ? 'border-red-300' : 'border-gray-300'
              }`}
              placeholder="e.g., PCM001, AMX2024"
            />
            {errors.batchNumber && (
              <p className="text-red-600 text-sm mt-1">{errors.batchNumber}</p>
            )}
          </div>

          {/* Expiry Date */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Expiry Date *
            </label>
            <input
              type="date"
              value={formData.expiryDate}
              onChange={(e) => handleInputChange('expiryDate', e.target.value)}
              className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${
                errors.expiryDate ? 'border-red-300' : 'border-gray-300'
              }`}
              min={new Date().toISOString().split('T')[0]}
            />
            {errors.expiryDate && (
              <p className="text-red-600 text-sm mt-1">{errors.expiryDate}</p>
            )}
          </div>

          {/* MRP */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              MRP (₹) *
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={formData.mrp}
              onChange={(e) => handleInputChange('mrp', e.target.value)}
              className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${
                errors.mrp ? 'border-red-300' : 'border-gray-300'
              }`}
              placeholder="0.00"
            />
            {errors.mrp && (
              <p className="text-red-600 text-sm mt-1">{errors.mrp}</p>
            )}
          </div>

          {/* Purchase Price */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Purchase Price (₹) *
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={formData.purchasePrice}
              onChange={(e) => handleInputChange('purchasePrice', e.target.value)}
              className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${
                errors.purchasePrice ? 'border-red-300' : 'border-gray-300'
              }`}
              placeholder="0.00"
            />
            {errors.purchasePrice && (
              <p className="text-red-600 text-sm mt-1">{errors.purchasePrice}</p>
            )}
          </div>

          {/* Selling Price */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Selling Price (₹) *
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={formData.sellingPrice}
              onChange={(e) => handleInputChange('sellingPrice', e.target.value)}
              className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${
                errors.sellingPrice ? 'border-red-300' : 'border-gray-300'
              }`}
              placeholder="0.00"
            />
            {errors.sellingPrice && (
              <p className="text-red-600 text-sm mt-1">{errors.sellingPrice}</p>
            )}
            {formData.purchasePrice && formData.sellingPrice && (
              <p className="text-sm text-gray-600 mt-1">
                Margin: {calculateMargin()}%
              </p>
            )}
          </div>

          {/* GST Percentage */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              GST Rate *
            </label>
            <select
              value={formData.gstPercentage}
              onChange={(e) => handleInputChange('gstPercentage', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              {gstOptions.map(option => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          {/* Stock Quantity */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Stock Quantity *
            </label>
            <input
              type="number"
              min="0"
              value={formData.stockQuantity}
              onChange={(e) => handleInputChange('stockQuantity', e.target.value)}
              className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${
                errors.stockQuantity ? 'border-red-300' : 'border-gray-300'
              }`}
              placeholder="0"
            />
            {errors.stockQuantity && (
              <p className="text-red-600 text-sm mt-1">{errors.stockQuantity}</p>
            )}
          </div>

          {/* Supplier */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Supplier *
            </label>
            <select
              value={formData.supplierId}
              onChange={(e) => handleInputChange('supplierId', e.target.value)}
              className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${
                errors.supplierId ? 'border-red-300' : 'border-gray-300'
              }`}
            >
              <option value="">Select Supplier</option>
              {suppliers.map(supplier => (
                <option key={supplier.id} value={supplier.id}>
                  {supplier.name}
                </option>
              ))}
            </select>
            {errors.supplierId && (
              <p className="text-red-600 text-sm mt-1">{errors.supplierId}</p>
            )}
          </div>
        </div>

        {/* Barcode */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Barcode (Optional)
          </label>
          <input
            type="text"
            value={formData.barcode}
            onChange={(e) => handleInputChange('barcode', e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            placeholder="Scan or enter barcode"
          />
        </div>

        {/* Price Summary */}
        {formData.sellingPrice && formData.gstPercentage && (
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
            <h4 className="text-sm font-medium text-gray-700 mb-2">Price Breakdown:</h4>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-gray-600">Selling Price:</p>
                <p className="font-semibold">{formatCurrency(parseFloat(formData.sellingPrice) || 0)}</p>
              </div>
              <div>
                <p className="text-gray-600">GST ({formData.gstPercentage}%):</p>
                <p className="font-semibold">
                  {formatCurrency((parseFloat(formData.sellingPrice) || 0) * (parseFloat(formData.gstPercentage) / 100))}
                </p>
              </div>
              <div>
                <p className="text-gray-600">Total (incl. GST):</p>
                <p className="font-semibold">
                  {formatCurrency((parseFloat(formData.sellingPrice) || 0) * (1 + parseFloat(formData.gstPercentage) / 100))}
                </p>
              </div>
              <div>
                <p className="text-gray-600">Profit Margin:</p>
                <p className="font-semibold">{calculateMargin()}%</p>
              </div>
            </div>
          </div>
        )}

        {errors.submit && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3">
            <p className="text-red-600 text-sm">{errors.submit}</p>
          </div>
        )}

        <div className="flex space-x-3 pt-4 border-t">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            className="flex-1"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            loading={loading}
            className="flex-1"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Batch
          </Button>
        </div>
      </form>
    </Modal>
  );
}