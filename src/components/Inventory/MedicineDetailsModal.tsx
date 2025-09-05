import React, { useState } from 'react';
import { Edit, Trash2, Plus, Package, Calendar, AlertTriangle, DollarSign } from 'lucide-react';
import Modal from '../UI/Modal';
import Button from '../UI/Button';
import { db } from '../../services/database';
import { Medicine, Batch, Supplier } from '../../types';
import { formatCurrency, formatDate, isExpiringInDays, isExpired } from '../../utils/helpers';

interface MedicineDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  medicine: Medicine | null;
  batches: Batch[];
  suppliers: Supplier[];
  onBatchUpdate: () => void;
}

export default function MedicineDetailsModal({ 
  isOpen, 
  onClose, 
  medicine, 
  batches, 
  suppliers, 
  onBatchUpdate 
}: MedicineDetailsModalProps) {
  const [editingBatch, setEditingBatch] = useState<Batch | null>(null);
  const [batchFormData, setBatchFormData] = useState({
    stockQuantity: '',
    sellingPrice: '',
    purchasePrice: '',
    mrp: '',
  });

  if (!medicine) return null;

  const totalStock = batches.reduce((sum, batch) => sum + batch.stockQuantity, 0);
  const totalValue = batches.reduce((sum, batch) => sum + (batch.stockQuantity * batch.sellingPrice), 0);
  const expiringBatches = batches.filter(batch => isExpiringInDays(batch.expiryDate, 30));
  const expiredBatches = batches.filter(batch => isExpired(batch.expiryDate));

  const getSupplierName = (supplierId: string) => {
    const supplier = suppliers.find(s => s.id === supplierId);
    return supplier?.name || 'Unknown Supplier';
  };

  const getBatchStatusColor = (batch: Batch) => {
    if (isExpired(batch.expiryDate)) return 'bg-red-100 text-red-800';
    if (isExpiringInDays(batch.expiryDate, 30)) return 'bg-yellow-100 text-yellow-800';
    if (batch.stockQuantity <= 10) return 'bg-orange-100 text-orange-800';
    return 'bg-green-100 text-green-800';
  };

  const getBatchStatus = (batch: Batch) => {
    if (isExpired(batch.expiryDate)) return 'Expired';
    if (isExpiringInDays(batch.expiryDate, 30)) return 'Expiring Soon';
    if (batch.stockQuantity <= 10) return 'Low Stock';
    return 'Good';
  };

  const handleEditBatch = (batch: Batch) => {
    setEditingBatch(batch);
    setBatchFormData({
      stockQuantity: batch.stockQuantity.toString(),
      sellingPrice: batch.sellingPrice.toString(),
      purchasePrice: batch.purchasePrice.toString(),
      mrp: batch.mrp.toString(),
    });
  };

  const handleUpdateBatch = async () => {
    if (!editingBatch) return;

    try {
      const updatedBatch: Batch = {
        ...editingBatch,
        stockQuantity: parseInt(batchFormData.stockQuantity),
        sellingPrice: parseFloat(batchFormData.sellingPrice),
        purchasePrice: parseFloat(batchFormData.purchasePrice),
        mrp: parseFloat(batchFormData.mrp),
        updatedAt: new Date(),
      };

      await db.update('batches', updatedBatch);
      setEditingBatch(null);
      onBatchUpdate();
    } catch (error) {
      console.error('Error updating batch:', error);
    }
  };

  const handleDeleteBatch = async (batch: Batch) => {
    if (window.confirm(`Are you sure you want to delete batch ${batch.batchNumber}?`)) {
      try {
        await db.delete('batches', batch.id);
        onBatchUpdate();
      } catch (error) {
        console.error('Error deleting batch:', error);
      }
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Medicine Details" size="xl">
      <div className="p-6 space-y-6">
        {/* Medicine Information */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <h2 className="text-xl font-bold text-blue-900 mb-2">{medicine.brandName}</h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <p className="text-blue-600 font-medium">Generic Name</p>
                  <p className="text-blue-800">{medicine.genericName}</p>
                </div>
                <div>
                  <p className="text-blue-600 font-medium">Form & Strength</p>
                  <p className="text-blue-800">{medicine.form} - {medicine.strength}</p>
                </div>
                <div>
                  <p className="text-blue-600 font-medium">HSN Code</p>
                  <p className="text-blue-800">{medicine.hsnCode}</p>
                </div>
                <div>
                  <p className="text-blue-600 font-medium">Schedule</p>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                    medicine.schedule === 'OTC' ? 'bg-green-100 text-green-800' :
                    medicine.schedule === 'H' ? 'bg-yellow-100 text-yellow-800' :
                    'bg-red-100 text-red-800'
                  }`}>
                    {medicine.schedule}
                  </span>
                </div>
              </div>
              {medicine.notes && (
                <div className="mt-4">
                  <p className="text-blue-600 font-medium">Notes</p>
                  <p className="text-blue-800">{medicine.notes}</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <div className="flex items-center">
              <Package className="w-8 h-8 text-blue-600 mr-3" />
              <div>
                <p className="text-sm text-gray-600">Total Stock</p>
                <p className="text-xl font-bold text-gray-900">{totalStock}</p>
              </div>
            </div>
          </div>
          
          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <div className="flex items-center">
              <DollarSign className="w-8 h-8 text-green-600 mr-3" />
              <div>
                <p className="text-sm text-gray-600">Total Value</p>
                <p className="text-xl font-bold text-gray-900">{formatCurrency(totalValue)}</p>
              </div>
            </div>
          </div>
          
          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <div className="flex items-center">
              <Calendar className="w-8 h-8 text-yellow-600 mr-3" />
              <div>
                <p className="text-sm text-gray-600">Expiring Soon</p>
                <p className="text-xl font-bold text-gray-900">{expiringBatches.length}</p>
              </div>
            </div>
          </div>
          
          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <div className="flex items-center">
              <AlertTriangle className="w-8 h-8 text-red-600 mr-3" />
              <div>
                <p className="text-sm text-gray-600">Expired</p>
                <p className="text-xl font-bold text-gray-900">{expiredBatches.length}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Batches List */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Batches ({batches.length})</h3>
          </div>

          {batches.length === 0 ? (
            <div className="text-center py-8 bg-gray-50 rounded-lg">
              <Package className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">No batches found for this medicine</p>
            </div>
          ) : (
            <div className="space-y-3">
              {batches.map((batch) => (
                <div key={batch.id} className="border border-gray-200 rounded-lg p-4">
                  {editingBatch?.id === batch.id ? (
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Stock Quantity
                          </label>
                          <input
                            type="number"
                            value={batchFormData.stockQuantity}
                            onChange={(e) => setBatchFormData({ ...batchFormData, stockQuantity: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Purchase Price
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            value={batchFormData.purchasePrice}
                            onChange={(e) => setBatchFormData({ ...batchFormData, purchasePrice: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Selling Price
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            value={batchFormData.sellingPrice}
                            onChange={(e) => setBatchFormData({ ...batchFormData, sellingPrice: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            MRP
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            value={batchFormData.mrp}
                            onChange={(e) => setBatchFormData({ ...batchFormData, mrp: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                          />
                        </div>
                      </div>
                      <div className="flex space-x-2">
                        <Button onClick={handleUpdateBatch} size="sm">
                          Save Changes
                        </Button>
                        <Button onClick={() => setEditingBatch(null)} variant="secondary" size="sm">
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between">
                      <div className="flex-1 grid grid-cols-2 md:grid-cols-6 gap-4 items-center">
                        <div>
                          <p className="font-medium text-gray-900">{batch.batchNumber}</p>
                          <p className="text-sm text-gray-500">{getSupplierName(batch.supplierId)}</p>
                        </div>
                        <div>
                          <p className="text-sm text-gray-600">Stock</p>
                          <p className="font-semibold">{batch.stockQuantity} units</p>
                        </div>
                        <div>
                          <p className="text-sm text-gray-600">Expiry</p>
                          <p className="font-semibold">{formatDate(batch.expiryDate)}</p>
                        </div>
                        <div>
                          <p className="text-sm text-gray-600">Purchase</p>
                          <p className="font-semibold">{formatCurrency(batch.purchasePrice)}</p>
                        </div>
                        <div>
                          <p className="text-sm text-gray-600">Selling</p>
                          <p className="font-semibold">{formatCurrency(batch.sellingPrice)}</p>
                        </div>
                        <div>
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${getBatchStatusColor(batch)}`}>
                            {getBatchStatus(batch)}
                          </span>
                        </div>
                      </div>
                      <div className="flex space-x-2 ml-4">
                        <Button
                          onClick={() => handleEditBatch(batch)}
                          variant="secondary"
                          size="sm"
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button
                          onClick={() => handleDeleteBatch(batch)}
                          variant="danger"
                          size="sm"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end pt-4 border-t">
          <Button onClick={onClose} variant="secondary">
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
}