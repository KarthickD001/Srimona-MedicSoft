import React, { useState, useEffect } from 'react';
import { Plus, Search, Package, Calendar, AlertTriangle, Edit, Trash2, Eye, Filter, Download, Upload } from 'lucide-react';
import Card from '../components/UI/Card';
import Button from '../components/UI/Button';
import Modal from '../components/UI/Modal';
import { db } from '../services/database';
import { Medicine, Batch, Supplier } from '../types';
import { formatCurrency, formatDate, generateId, isExpiringInDays, isExpired } from '../utils/helpers';
import AddMedicineModal from '../components/Inventory/AddMedicineModal';
import AddBatchModal from '../components/Inventory/AddBatchModal';
import MedicineDetailsModal from '../components/Inventory/MedicineDetailsModal';
import BulkImportModal from '../components/Inventory/BulkImportModal';

interface InventoryFilters {
  category: string;
  schedule: string;
  supplier: string;
  stockStatus: string;
  expiryStatus: string;
}

export default function Inventory() {
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [filteredMedicines, setFilteredMedicines] = useState<Medicine[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMedicine, setSelectedMedicine] = useState<Medicine | null>(null);
  const [showAddMedicine, setShowAddMedicine] = useState(false);
  const [showAddBatch, setShowAddBatch] = useState(false);
  const [showMedicineDetails, setShowMedicineDetails] = useState(false);
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [filters, setFilters] = useState<InventoryFilters>({
    category: '',
    schedule: '',
    supplier: '',
    stockStatus: '',
    expiryStatus: '',
  });

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [medicines, searchTerm, filters]);

  const loadData = async () => {
    try {
      const [medicinesData, batchesData, suppliersData] = await Promise.all([
        db.getAll<Medicine>('medicines'),
        db.getAll<Batch>('batches'),
        db.getAll<Supplier>('suppliers'),
      ]);

      setMedicines(medicinesData);
      setBatches(batchesData);
      setSuppliers(suppliersData);
    } catch (error) {
      console.error('Error loading inventory data:', error);
    }
  };

  const applyFilters = () => {
    let filtered = medicines.filter(medicine => {
      const matchesSearch = 
        medicine.brandName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        medicine.genericName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        medicine.hsnCode.includes(searchTerm);

      const matchesSchedule = !filters.schedule || medicine.schedule === filters.schedule;

      // Get medicine batches for stock and expiry filtering
      const medicineBatches = batches.filter(b => b.medicineId === medicine.id);
      const totalStock = medicineBatches.reduce((sum, b) => sum + b.stockQuantity, 0);
      
      const matchesStockStatus = !filters.stockStatus || 
        (filters.stockStatus === 'in-stock' && totalStock > 0) ||
        (filters.stockStatus === 'low-stock' && totalStock > 0 && totalStock <= 10) ||
        (filters.stockStatus === 'out-of-stock' && totalStock === 0);

      const hasExpiringBatches = medicineBatches.some(b => isExpiringInDays(b.expiryDate, 30));
      const hasExpiredBatches = medicineBatches.some(b => isExpired(b.expiryDate));
      
      const matchesExpiryStatus = !filters.expiryStatus ||
        (filters.expiryStatus === 'expiring' && hasExpiringBatches) ||
        (filters.expiryStatus === 'expired' && hasExpiredBatches) ||
        (filters.expiryStatus === 'good' && !hasExpiringBatches && !hasExpiredBatches);

      const matchesSupplier = !filters.supplier || 
        medicineBatches.some(b => b.supplierId === filters.supplier);

      return matchesSearch && matchesSchedule && matchesStockStatus && matchesExpiryStatus && matchesSupplier;
    });

    setFilteredMedicines(filtered);
  };

  const getMedicineStats = (medicine: Medicine) => {
    const medicineBatches = batches.filter(b => b.medicineId === medicine.id);
    const totalStock = medicineBatches.reduce((sum, b) => sum + b.stockQuantity, 0);
    const totalBatches = medicineBatches.length;
    const expiringBatches = medicineBatches.filter(b => isExpiringInDays(b.expiryDate, 30)).length;
    const expiredBatches = medicineBatches.filter(b => isExpired(b.expiryDate)).length;
    const avgPrice = medicineBatches.length > 0 
      ? medicineBatches.reduce((sum, b) => sum + b.sellingPrice, 0) / medicineBatches.length 
      : 0;

    return {
      totalStock,
      totalBatches,
      expiringBatches,
      expiredBatches,
      avgPrice,
      stockStatus: totalStock === 0 ? 'out-of-stock' : totalStock <= 10 ? 'low-stock' : 'in-stock'
    };
  };

  const handleDeleteMedicine = async (medicine: Medicine) => {
    if (window.confirm(`Are you sure you want to delete ${medicine.brandName}? This will also delete all associated batches.`)) {
      try {
        // Delete all batches for this medicine
        const medicineBatches = batches.filter(b => b.medicineId === medicine.id);
        for (const batch of medicineBatches) {
          await db.delete('batches', batch.id);
        }
        
        // Delete the medicine
        await db.delete('medicines', medicine.id);
        await loadData();
      } catch (error) {
        console.error('Error deleting medicine:', error);
      }
    }
  };

  const exportInventoryData = () => {
    const csvData = medicines.map(medicine => {
      const stats = getMedicineStats(medicine);
      return {
        'Brand Name': medicine.brandName,
        'Generic Name': medicine.genericName,
        'Form': medicine.form,
        'Strength': medicine.strength,
        'HSN Code': medicine.hsnCode,
        'Schedule': medicine.schedule,
        'Total Stock': stats.totalStock,
        'Total Batches': stats.totalBatches,
        'Average Price': stats.avgPrice.toFixed(2),
        'Stock Status': stats.stockStatus,
        'Expiring Batches': stats.expiringBatches,
        'Expired Batches': stats.expiredBatches,
        'Notes': medicine.notes || '',
      };
    });

    const csvContent = [
      Object.keys(csvData[0]).join(','),
      ...csvData.map(row => Object.values(row).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `inventory_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const getStockStatusColor = (status: string) => {
    switch (status) {
      case 'in-stock': return 'text-green-600 bg-green-100';
      case 'low-stock': return 'text-yellow-600 bg-yellow-100';
      case 'out-of-stock': return 'text-red-600 bg-red-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Inventory Management</h1>
          <p className="text-gray-600 mt-1">Manage medicines, batches, and stock levels</p>
        </div>
        <div className="flex space-x-2">
          <Button onClick={() => setShowBulkImport(true)} variant="secondary" size="sm">
            <Upload className="w-4 h-4 mr-2" />
            Bulk Import
          </Button>
          <Button onClick={exportInventoryData} variant="secondary" size="sm">
            <Download className="w-4 h-4 mr-2" />
            Export
          </Button>
          <Button onClick={() => setShowAddMedicine(true)} size="sm">
            <Plus className="w-4 h-4 mr-2" />
            Add Medicine
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <div className="flex items-center">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Package className="w-6 h-6 text-blue-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Total Medicines</p>
              <p className="text-2xl font-bold text-gray-900">{medicines.length}</p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center">
            <div className="p-2 bg-green-100 rounded-lg">
              <Package className="w-6 h-6 text-green-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Total Batches</p>
              <p className="text-2xl font-bold text-gray-900">{batches.length}</p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center">
            <div className="p-2 bg-yellow-100 rounded-lg">
              <AlertTriangle className="w-6 h-6 text-yellow-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Low Stock Items</p>
              <p className="text-2xl font-bold text-gray-900">
                {medicines.filter(m => getMedicineStats(m).stockStatus === 'low-stock').length}
              </p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center">
            <div className="p-2 bg-red-100 rounded-lg">
              <Calendar className="w-6 h-6 text-red-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Expiring Soon</p>
              <p className="text-2xl font-bold text-gray-900">
                {batches.filter(b => isExpiringInDays(b.expiryDate, 30)).length}
              </p>
            </div>
          </div>
        </Card>
      </div>

      {/* Search and Filters */}
      <Card>
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  type="text"
                  placeholder="Search medicines by name, generic name, or HSN code..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 pr-4 py-2 w-full border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
            <div className="flex space-x-2">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-2 rounded-lg ${viewMode === 'grid' ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 text-gray-600'}`}
              >
                <Package className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`p-2 rounded-lg ${viewMode === 'list' ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 text-gray-600'}`}
              >
                <Filter className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <select
              value={filters.schedule}
              onChange={(e) => setFilters({ ...filters, schedule: e.target.value })}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Schedules</option>
              <option value="OTC">OTC</option>
              <option value="H">Schedule H</option>
              <option value="H1">Schedule H1</option>
              <option value="X">Schedule X</option>
            </select>

            <select
              value={filters.stockStatus}
              onChange={(e) => setFilters({ ...filters, stockStatus: e.target.value })}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Stock Status</option>
              <option value="in-stock">In Stock</option>
              <option value="low-stock">Low Stock</option>
              <option value="out-of-stock">Out of Stock</option>
            </select>

            <select
              value={filters.expiryStatus}
              onChange={(e) => setFilters({ ...filters, expiryStatus: e.target.value })}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Expiry Status</option>
              <option value="good">Good</option>
              <option value="expiring">Expiring Soon</option>
              <option value="expired">Expired</option>
            </select>

            <select
              value={filters.supplier}
              onChange={(e) => setFilters({ ...filters, supplier: e.target.value })}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Suppliers</option>
              {suppliers.map(supplier => (
                <option key={supplier.id} value={supplier.id}>{supplier.name}</option>
              ))}
            </select>

            <Button
              onClick={() => setFilters({ category: '', schedule: '', supplier: '', stockStatus: '', expiryStatus: '' })}
              variant="secondary"
              size="sm"
            >
              Clear Filters
            </Button>
          </div>
        </div>
      </Card>

      {/* Medicine List/Grid */}
      <div className={viewMode === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6' : 'space-y-4'}>
        {filteredMedicines.map((medicine) => {
          const stats = getMedicineStats(medicine);
          
          if (viewMode === 'grid') {
            return (
              <Card key={medicine.id} className="hover:shadow-md transition-shadow">
                <div className="space-y-4">
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-900">{medicine.brandName}</h3>
                      <p className="text-sm text-gray-600">{medicine.genericName} {medicine.strength}</p>
                      <p className="text-xs text-gray-500">{medicine.form} | HSN: {medicine.hsnCode}</p>
                    </div>
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                      medicine.schedule === 'OTC' ? 'bg-green-100 text-green-800' :
                      medicine.schedule === 'H' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-red-100 text-red-800'
                    }`}>
                      {medicine.schedule}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-gray-500">Stock</p>
                      <p className="font-semibold">{stats.totalStock} units</p>
                    </div>
                    <div>
                      <p className="text-gray-500">Batches</p>
                      <p className="font-semibold">{stats.totalBatches}</p>
                    </div>
                    <div>
                      <p className="text-gray-500">Avg Price</p>
                      <p className="font-semibold">{formatCurrency(stats.avgPrice)}</p>
                    </div>
                    <div>
                      <p className="text-gray-500">Status</p>
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStockStatusColor(stats.stockStatus)}`}>
                        {stats.stockStatus.replace('-', ' ')}
                      </span>
                    </div>
                  </div>

                  {(stats.expiringBatches > 0 || stats.expiredBatches > 0) && (
                    <div className="flex space-x-2 text-xs">
                      {stats.expiringBatches > 0 && (
                        <span className="px-2 py-1 bg-yellow-100 text-yellow-800 rounded-full">
                          {stats.expiringBatches} expiring
                        </span>
                      )}
                      {stats.expiredBatches > 0 && (
                        <span className="px-2 py-1 bg-red-100 text-red-800 rounded-full">
                          {stats.expiredBatches} expired
                        </span>
                      )}
                    </div>
                  )}

                  <div className="flex space-x-2">
                    <Button
                      onClick={() => {
                        setSelectedMedicine(medicine);
                        setShowMedicineDetails(true);
                      }}
                      variant="secondary"
                      size="sm"
                      className="flex-1"
                    >
                      <Eye className="w-4 h-4 mr-1" />
                      View
                    </Button>
                    <Button
                      onClick={() => {
                        setSelectedMedicine(medicine);
                        setShowAddBatch(true);
                      }}
                      size="sm"
                      className="flex-1"
                    >
                      <Plus className="w-4 h-4 mr-1" />
                      Add Batch
                    </Button>
                  </div>
                </div>
              </Card>
            );
          } else {
            return (
              <Card key={medicine.id} className="hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between">
                  <div className="flex-1 grid grid-cols-6 gap-4 items-center">
                    <div>
                      <h3 className="font-semibold text-gray-900">{medicine.brandName}</h3>
                      <p className="text-sm text-gray-600">{medicine.genericName}</p>
                    </div>
                    <div className="text-sm">
                      <p>{medicine.strength}</p>
                      <p className="text-gray-500">{medicine.form}</p>
                    </div>
                    <div className="text-sm">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        medicine.schedule === 'OTC' ? 'bg-green-100 text-green-800' :
                        medicine.schedule === 'H' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-red-100 text-red-800'
                      }`}>
                        {medicine.schedule}
                      </span>
                    </div>
                    <div className="text-sm">
                      <p className="font-semibold">{stats.totalStock} units</p>
                      <p className="text-gray-500">{stats.totalBatches} batches</p>
                    </div>
                    <div className="text-sm">
                      <p className="font-semibold">{formatCurrency(stats.avgPrice)}</p>
                    </div>
                    <div>
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStockStatusColor(stats.stockStatus)}`}>
                        {stats.stockStatus.replace('-', ' ')}
                      </span>
                    </div>
                  </div>
                  <div className="flex space-x-2 ml-4">
                    <Button
                      onClick={() => {
                        setSelectedMedicine(medicine);
                        setShowMedicineDetails(true);
                      }}
                      variant="secondary"
                      size="sm"
                    >
                      <Eye className="w-4 h-4" />
                    </Button>
                    <Button
                      onClick={() => {
                        setSelectedMedicine(medicine);
                        setShowAddBatch(true);
                      }}
                      size="sm"
                    >
                      <Plus className="w-4 h-4" />
                    </Button>
                    <Button
                      onClick={() => handleDeleteMedicine(medicine)}
                      variant="danger"
                      size="sm"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          }
        })}
      </div>

      {filteredMedicines.length === 0 && (
        <Card>
          <div className="text-center py-12">
            <Package className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No medicines found</h3>
            <p className="text-gray-500 mb-4">
              {searchTerm || Object.values(filters).some(f => f) 
                ? 'Try adjusting your search or filters'
                : 'Get started by adding your first medicine'
              }
            </p>
            <Button onClick={() => setShowAddMedicine(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Add Medicine
            </Button>
          </div>
        </Card>
      )}

      {/* Modals */}
      <AddMedicineModal
        isOpen={showAddMedicine}
        onClose={() => setShowAddMedicine(false)}
        onSuccess={() => {
          setShowAddMedicine(false);
          loadData();
        }}
      />

      <AddBatchModal
        isOpen={showAddBatch}
        onClose={() => {
          setShowAddBatch(false);
          setSelectedMedicine(null);
        }}
        medicine={selectedMedicine}
        suppliers={suppliers}
        onSuccess={() => {
          setShowAddBatch(false);
          setSelectedMedicine(null);
          loadData();
        }}
      />

      <MedicineDetailsModal
        isOpen={showMedicineDetails}
        onClose={() => {
          setShowMedicineDetails(false);
          setSelectedMedicine(null);
        }}
        medicine={selectedMedicine}
        batches={selectedMedicine ? batches.filter(b => b.medicineId === selectedMedicine.id) : []}
        suppliers={suppliers}
        onBatchUpdate={loadData}
      />

      <BulkImportModal
        isOpen={showBulkImport}
        onClose={() => setShowBulkImport(false)}
        onSuccess={() => {
          setShowBulkImport(false);
          loadData();
        }}
      />
    </div>
  );
}