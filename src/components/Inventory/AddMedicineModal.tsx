import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import Modal from '../UI/Modal';
import Button from '../UI/Button';
import { db } from '../../services/database';
import { Medicine } from '../../types';
import { generateId } from '../../utils/helpers';

interface AddMedicineModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function AddMedicineModal({ isOpen, onClose, onSuccess }: AddMedicineModalProps) {
  const [formData, setFormData] = useState({
    brandName: '',
    genericName: '',
    form: 'Tablet',
    strength: '',
    hsnCode: '',
    schedule: 'OTC',
    notes: '',
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const medicineSchedules = [
    { value: 'OTC', label: 'OTC (Over The Counter)' },
    { value: 'H', label: 'Schedule H (Prescription Required)' },
    { value: 'H1', label: 'Schedule H1 (Narcotic/Psychotropic)' },
    { value: 'X', label: 'Schedule X (Controlled Substance)' },
  ];

  const medicineForms = [
    'Tablet', 'Capsule', 'Syrup', 'Injection', 'Cream', 'Ointment', 
    'Drops', 'Inhaler', 'Powder', 'Gel', 'Lotion', 'Spray', 'Patch'
  ];

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.brandName.trim()) {
      newErrors.brandName = 'Brand name is required';
    }

    if (!formData.genericName.trim()) {
      newErrors.genericName = 'Generic name is required';
    }

    if (!formData.strength.trim()) {
      newErrors.strength = 'Strength is required';
    }

    if (!formData.hsnCode.trim()) {
      newErrors.hsnCode = 'HSN code is required';
    } else if (!/^\d{4,8}$/.test(formData.hsnCode)) {
      newErrors.hsnCode = 'HSN code must be 4-8 digits';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) return;

    setLoading(true);
    try {
      const medicine: Medicine = {
        id: generateId(),
        brandName: formData.brandName.trim(),
        genericName: formData.genericName.trim(),
        form: formData.form,
        strength: formData.strength.trim(),
        hsnCode: formData.hsnCode.trim(),
        schedule: formData.schedule as Medicine['schedule'],
        notes: formData.notes.trim() || undefined,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      await db.add('medicines', medicine);
      
      // Reset form
      setFormData({
        brandName: '',
        genericName: '',
        form: 'Tablet',
        strength: '',
        hsnCode: '',
        schedule: 'OTC',
        notes: '',
      });
      setErrors({});
      
      onSuccess();
    } catch (error) {
      console.error('Error adding medicine:', error);
      setErrors({ submit: 'Failed to add medicine. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData({ ...formData, [field]: value });
    if (errors[field]) {
      setErrors({ ...errors, [field]: '' });
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Add New Medicine" size="lg">
      <form onSubmit={handleSubmit} className="p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Brand Name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Brand Name *
            </label>
            <input
              type="text"
              value={formData.brandName}
              onChange={(e) => handleInputChange('brandName', e.target.value)}
              className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${
                errors.brandName ? 'border-red-300' : 'border-gray-300'
              }`}
              placeholder="e.g., Paracetamol 500mg"
            />
            {errors.brandName && (
              <p className="text-red-600 text-sm mt-1">{errors.brandName}</p>
            )}
          </div>

          {/* Generic Name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Generic Name *
            </label>
            <input
              type="text"
              value={formData.genericName}
              onChange={(e) => handleInputChange('genericName', e.target.value)}
              className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${
                errors.genericName ? 'border-red-300' : 'border-gray-300'
              }`}
              placeholder="e.g., Paracetamol"
            />
            {errors.genericName && (
              <p className="text-red-600 text-sm mt-1">{errors.genericName}</p>
            )}
          </div>

          {/* Form */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Form *
            </label>
            <select
              value={formData.form}
              onChange={(e) => handleInputChange('form', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              {medicineForms.map(form => (
                <option key={form} value={form}>{form}</option>
              ))}
            </select>
          </div>

          {/* Strength */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Strength *
            </label>
            <input
              type="text"
              value={formData.strength}
              onChange={(e) => handleInputChange('strength', e.target.value)}
              className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${
                errors.strength ? 'border-red-300' : 'border-gray-300'
              }`}
              placeholder="e.g., 500mg, 10ml, 2.5%"
            />
            {errors.strength && (
              <p className="text-red-600 text-sm mt-1">{errors.strength}</p>
            )}
          </div>

          {/* HSN Code */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              HSN Code *
            </label>
            <input
              type="text"
              value={formData.hsnCode}
              onChange={(e) => handleInputChange('hsnCode', e.target.value)}
              className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${
                errors.hsnCode ? 'border-red-300' : 'border-gray-300'
              }`}
              placeholder="e.g., 30049099"
              maxLength={8}
            />
            {errors.hsnCode && (
              <p className="text-red-600 text-sm mt-1">{errors.hsnCode}</p>
            )}
          </div>

          {/* Schedule */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Schedule *
            </label>
            <select
              value={formData.schedule}
              onChange={(e) => handleInputChange('schedule', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              {medicineSchedules.map(schedule => (
                <option key={schedule.value} value={schedule.value}>
                  {schedule.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Notes */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Notes (Optional)
          </label>
          <textarea
            value={formData.notes}
            onChange={(e) => handleInputChange('notes', e.target.value)}
            rows={3}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            placeholder="Additional notes about the medicine..."
          />
        </div>

        {/* Schedule Information */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <h4 className="text-sm font-medium text-blue-800 mb-2">Schedule Information:</h4>
          <ul className="text-sm text-blue-600 space-y-1">
            <li><strong>OTC:</strong> Over-the-counter medicines, no prescription required</li>
            <li><strong>Schedule H:</strong> Prescription medicines, require doctor's prescription</li>
            <li><strong>Schedule H1:</strong> Narcotic and psychotropic substances, strict monitoring</li>
            <li><strong>Schedule X:</strong> Controlled substances, special licensing required</li>
          </ul>
        </div>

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
            Add Medicine
          </Button>
        </div>
      </form>
    </Modal>
  );
}