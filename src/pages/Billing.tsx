import React, { useState, useEffect } from 'react';
import { Plus, Minus, ShoppingCart, Scan, User, FileText, Printer, Save } from 'lucide-react';
import Card from '../components/UI/Card';
import Button from '../components/UI/Button';
import Modal from '../components/UI/Modal';
import { db } from '../services/database';
import { Medicine, Batch, Customer, Invoice, InvoiceItem, Settings } from '../types';
import { formatCurrency, calculateGST, generateId, numberToWords } from '../utils/helpers';
import { useAuth } from '../contexts/AuthContext';

interface BillingItem {
  batch: Batch;
  medicine: Medicine;
  quantity: number;
  rate: number;
  discount: number;
  amount: number;
  cgst: number;
  sgst: number;
  totalTax: number;
}

interface CustomerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (customer: Customer) => void;
}

function CustomerModal({ isOpen, onClose, onSelect }: CustomerModalProps) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [newCustomer, setNewCustomer] = useState({
    name: '',
    mobile: '',
    age: '',
    gender: 'male' as const,
    address: '',
  });
  const [showAddForm, setShowAddForm] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadCustomers();
    }
  }, [isOpen]);

  const loadCustomers = async () => {
    const allCustomers = await db.getAll<Customer>('customers');
    setCustomers(allCustomers);
  };

  const filteredCustomers = customers.filter(customer =>
    customer.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    customer.mobile.includes(searchTerm)
  );

  const handleAddCustomer = async () => {
    if (!newCustomer.name || !newCustomer.mobile) return;

    const customer: Customer = {
      id: generateId(),
      name: newCustomer.name,
      mobile: newCustomer.mobile,
      age: newCustomer.age ? parseInt(newCustomer.age) : undefined,
      gender: newCustomer.gender,
      address: newCustomer.address || undefined,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    await db.add('customers', customer);
    await loadCustomers();
    setNewCustomer({ name: '', mobile: '', age: '', gender: 'male', address: '' });
    setShowAddForm(false);
    onSelect(customer);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Select Customer" size="lg">
      <div className="p-6">
        <div className="mb-4">
          <input
            type="text"
            placeholder="Search by name or mobile..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="mb-4">
          <Button
            onClick={() => setShowAddForm(!showAddForm)}
            variant="secondary"
            size="sm"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add New Customer
          </Button>
        </div>

        {showAddForm && (
          <div className="mb-6 p-4 border border-gray-200 rounded-lg bg-gray-50">
            <div className="grid grid-cols-2 gap-4">
              <input
                type="text"
                placeholder="Customer Name"
                value={newCustomer.name}
                onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
              <input
                type="tel"
                placeholder="Mobile Number"
                value={newCustomer.mobile}
                onChange={(e) => setNewCustomer({ ...newCustomer, mobile: e.target.value })}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
              <input
                type="number"
                placeholder="Age (optional)"
                value={newCustomer.age}
                onChange={(e) => setNewCustomer({ ...newCustomer, age: e.target.value })}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
              <select
                value={newCustomer.gender}
                onChange={(e) => setNewCustomer({ ...newCustomer, gender: e.target.value as any })}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="mt-4">
              <input
                type="text"
                placeholder="Address (optional)"
                value={newCustomer.address}
                onChange={(e) => setNewCustomer({ ...newCustomer, address: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="mt-4 flex space-x-2">
              <Button onClick={handleAddCustomer} size="sm">Add Customer</Button>
              <Button onClick={() => setShowAddForm(false)} variant="secondary" size="sm">Cancel</Button>
            </div>
          </div>
        )}

        <div className="max-h-64 overflow-y-auto">
          {filteredCustomers.map((customer) => (
            <div
              key={customer.id}
              onClick={() => onSelect(customer)}
              className="p-3 border border-gray-200 rounded-lg mb-2 cursor-pointer hover:bg-blue-50 hover:border-blue-300"
            >
              <div className="font-medium">{customer.name}</div>
              <div className="text-sm text-gray-600">{customer.mobile}</div>
              {customer.address && (
                <div className="text-sm text-gray-500">{customer.address}</div>
              )}
            </div>
          ))}
        </div>

        <div className="mt-4 pt-4 border-t">
          <Button
            onClick={() => onSelect({ id: '', name: 'Walk-in Customer', mobile: '', createdAt: new Date(), updatedAt: new Date() })}
            variant="secondary"
            className="w-full"
          >
            Continue as Walk-in Customer
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default function Billing() {
  const { user } = useAuth();
  const [billingItems, setBillingItems] = useState<BillingItem[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [filteredBatches, setFilteredBatches] = useState<Batch[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'upi' | 'wallet'>('cash');
  const [discount, setDiscount] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (searchTerm) {
      const filtered = batches.filter(batch => {
        const medicine = medicines.find(m => m.id === batch.medicineId);
        return medicine && (
          medicine.brandName.toLowerCase().includes(searchTerm.toLowerCase()) ||
          medicine.genericName.toLowerCase().includes(searchTerm.toLowerCase()) ||
          batch.batchNumber.toLowerCase().includes(searchTerm.toLowerCase())
        );
      });
      setFilteredBatches(filtered);
    } else {
      setFilteredBatches([]);
    }
  }, [searchTerm, medicines, batches]);

  const loadData = async () => {
    const [medicinesData, batchesData, settingsData] = await Promise.all([
      db.getAll<Medicine>('medicines'),
      db.getAll<Batch>('batches'),
      db.get<Settings>('settings', 'default'),
    ]);

    setMedicines(medicinesData);
    setBatches(batchesData.filter(b => b.stockQuantity > 0));
    setSettings(settingsData || null);
  };

  const addItemToBill = (batch: Batch) => {
    const medicine = medicines.find(m => m.id === batch.medicineId);
    if (!medicine) return;

    const existingItemIndex = billingItems.findIndex(item => item.batch.id === batch.id);
    
    if (existingItemIndex >= 0) {
      const updatedItems = [...billingItems];
      const item = updatedItems[existingItemIndex];
      if (item.quantity < batch.stockQuantity) {
        item.quantity += 1;
        updateItemCalculations(item);
        setBillingItems(updatedItems);
      }
    } else {
      const newItem: BillingItem = {
        batch,
        medicine,
        quantity: 1,
        rate: batch.sellingPrice,
        discount: 0,
        amount: 0,
        cgst: 0,
        sgst: 0,
        totalTax: 0,
      };
      updateItemCalculations(newItem);
      setBillingItems([...billingItems, newItem]);
    }
    setSearchTerm('');
  };

  const updateItemCalculations = (item: BillingItem) => {
    const baseAmount = item.quantity * item.rate;
    const discountAmount = (baseAmount * item.discount) / 100;
    const discountedAmount = baseAmount - discountAmount;
    
    const gst = calculateGST(discountedAmount, item.batch.gstPercentage);
    
    item.amount = discountedAmount;
    item.cgst = gst.cgst;
    item.sgst = gst.sgst;
    item.totalTax = gst.total;
  };

  const updateItemQuantity = (index: number, quantity: number) => {
    const updatedItems = [...billingItems];
    const item = updatedItems[index];
    
    if (quantity <= 0) {
      updatedItems.splice(index, 1);
    } else if (quantity <= item.batch.stockQuantity) {
      item.quantity = quantity;
      updateItemCalculations(item);
    }
    
    setBillingItems(updatedItems);
  };

  const updateItemDiscount = (index: number, discount: number) => {
    const updatedItems = [...billingItems];
    const item = updatedItems[index];
    item.discount = Math.max(0, Math.min(100, discount));
    updateItemCalculations(item);
    setBillingItems(updatedItems);
  };

  const removeItem = (index: number) => {
    const updatedItems = [...billingItems];
    updatedItems.splice(index, 1);
    setBillingItems(updatedItems);
  };

  const calculateTotals = () => {
    const subtotal = billingItems.reduce((sum, item) => sum + item.amount, 0);
    const totalTax = billingItems.reduce((sum, item) => sum + item.totalTax, 0);
    const discountAmount = (subtotal * discount) / 100;
    const grandTotal = subtotal + totalTax - discountAmount;

    return {
      subtotal: Math.round(subtotal * 100) / 100,
      totalTax: Math.round(totalTax * 100) / 100,
      discountAmount: Math.round(discountAmount * 100) / 100,
      grandTotal: Math.round(grandTotal * 100) / 100,
    };
  };

  const generateInvoice = async () => {
    if (billingItems.length === 0) return;

    setLoading(true);
    try {
      const totals = calculateTotals();
      const invoiceNumber = `${settings?.invoicePrefix || 'INV'}-${String((settings?.lastInvoiceNumber || 0) + 1).padStart(6, '0')}`;

      const invoice: Invoice = {
        id: generateId(),
        invoiceNumber,
        customerId: selectedCustomer?.id || undefined,
        items: billingItems.map(item => ({
          batchId: item.batch.id,
          quantity: item.quantity,
          rate: item.rate,
          amount: item.amount,
          cgst: item.cgst,
          sgst: item.sgst,
          totalTax: item.totalTax,
        })),
        subtotal: totals.subtotal,
        totalGST: totals.totalTax,
        discount: totals.discountAmount,
        grandTotal: totals.grandTotal,
        paymentMethod,
        paymentStatus: 'paid',
        createdAt: new Date(),
        createdBy: user?.id || '',
      };

      // Save invoice
      await db.add('invoices', invoice);

      // Update stock quantities
      for (const item of billingItems) {
        const batch = { ...item.batch };
        batch.stockQuantity -= item.quantity;
        batch.updatedAt = new Date();
        await db.update('batches', batch);
      }

      // Update settings
      if (settings) {
        const updatedSettings = { ...settings, lastInvoiceNumber: (settings.lastInvoiceNumber || 0) + 1 };
        await db.update('settings', { id: 'default', ...updatedSettings });
        setSettings(updatedSettings);
      }

      // Generate and print invoice
      generateInvoicePDF(invoice, totals);

      // Reset form
      setBillingItems([]);
      setSelectedCustomer(null);
      setDiscount(0);
      setPaymentMethod('cash');
      
      // Reload data
      await loadData();
    } catch (error) {
      console.error('Error generating invoice:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateInvoicePDF = (invoice: Invoice, totals: any) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const invoiceHTML = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Invoice ${invoice.invoiceNumber}</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 20px; }
          .header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 10px; margin-bottom: 20px; }
          .shop-name { font-size: 24px; font-weight: bold; color: #2563eb; }
          .invoice-details { display: flex; justify-content: space-between; margin-bottom: 20px; }
          .customer-details { margin-bottom: 20px; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
          th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
          th { background-color: #f5f5f5; }
          .text-right { text-align: right; }
          .totals { margin-top: 20px; }
          .grand-total { font-size: 18px; font-weight: bold; }
          .footer { margin-top: 30px; text-align: center; font-size: 12px; color: #666; }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="shop-name">${settings?.shopName || 'Srimona Medisoft'}</div>
          <div>${settings?.shopAddress || ''}</div>
          <div>Phone: ${settings?.phoneNumber || ''} | Email: ${settings?.email || ''}</div>
          <div>GSTIN: ${settings?.gstNumber || ''}</div>
        </div>

        <div class="invoice-details">
          <div>
            <strong>Invoice No:</strong> ${invoice.invoiceNumber}<br>
            <strong>Date:</strong> ${new Date(invoice.createdAt).toLocaleDateString('en-IN')}<br>
            <strong>Time:</strong> ${new Date(invoice.createdAt).toLocaleTimeString('en-IN')}
          </div>
          <div>
            <strong>Payment Method:</strong> ${invoice.paymentMethod.toUpperCase()}<br>
            <strong>Status:</strong> ${invoice.paymentStatus.toUpperCase()}
          </div>
        </div>

        ${selectedCustomer?.name !== 'Walk-in Customer' ? `
        <div class="customer-details">
          <strong>Customer Details:</strong><br>
          Name: ${selectedCustomer?.name || 'Walk-in Customer'}<br>
          Mobile: ${selectedCustomer?.mobile || 'N/A'}<br>
          ${selectedCustomer?.address ? `Address: ${selectedCustomer.address}<br>` : ''}
        </div>
        ` : ''}

        <table>
          <thead>
            <tr>
              <th>S.No</th>
              <th>Medicine</th>
              <th>Batch</th>
              <th>Qty</th>
              <th>Rate</th>
              <th>Amount</th>
              <th>CGST</th>
              <th>SGST</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            ${billingItems.map((item, index) => `
              <tr>
                <td>${index + 1}</td>
                <td>${item.medicine.brandName}<br><small>${item.medicine.genericName} ${item.medicine.strength}</small></td>
                <td>${item.batch.batchNumber}</td>
                <td>${item.quantity}</td>
                <td class="text-right">${formatCurrency(item.rate)}</td>
                <td class="text-right">${formatCurrency(item.amount)}</td>
                <td class="text-right">${formatCurrency(item.cgst)}</td>
                <td class="text-right">${formatCurrency(item.sgst)}</td>
                <td class="text-right">${formatCurrency(item.amount + item.totalTax)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div class="totals">
          <table style="width: 300px; margin-left: auto;">
            <tr><td>Subtotal:</td><td class="text-right">${formatCurrency(totals.subtotal)}</td></tr>
            <tr><td>Total GST:</td><td class="text-right">${formatCurrency(totals.totalTax)}</td></tr>
            ${totals.discountAmount > 0 ? `<tr><td>Discount:</td><td class="text-right">-${formatCurrency(totals.discountAmount)}</td></tr>` : ''}
            <tr class="grand-total"><td>Grand Total:</td><td class="text-right">${formatCurrency(totals.grandTotal)}</td></tr>
          </table>
        </div>

        <div style="margin-top: 20px;">
          <strong>Amount in Words:</strong> ${numberToWords(Math.floor(totals.grandTotal))} Rupees Only
        </div>

        <div class="footer">
          <p>Thank you for your business!</p>
          <p>This is a computer generated invoice.</p>
        </div>
      </body>
      </html>
    `;

    printWindow.document.write(invoiceHTML);
    printWindow.document.close();
    printWindow.print();
  };

  const totals = calculateTotals();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Billing</h1>
        <div className="flex space-x-2">
          <Button
            onClick={() => setShowCustomerModal(true)}
            variant="secondary"
            size="sm"
          >
            <User className="w-4 h-4 mr-2" />
            {selectedCustomer ? selectedCustomer.name : 'Select Customer'}
          </Button>
          <Button variant="secondary" size="sm">
            <Scan className="w-4 h-4 mr-2" />
            Scan Barcode
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Medicine Search */}
        <div className="lg:col-span-2">
          <Card title="Add Medicines">
            <div className="mb-4">
              <input
                type="text"
                placeholder="Search medicines by name, generic name, or batch number..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {filteredBatches.length > 0 && (
              <div className="max-h-64 overflow-y-auto border border-gray-200 rounded-lg">
                {filteredBatches.map((batch) => {
                  const medicine = medicines.find(m => m.id === batch.medicineId);
                  if (!medicine) return null;

                  return (
                    <div
                      key={batch.id}
                      onClick={() => addItemToBill(batch)}
                      className="p-3 border-b border-gray-100 cursor-pointer hover:bg-blue-50"
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="font-medium">{medicine.brandName}</div>
                          <div className="text-sm text-gray-600">
                            {medicine.genericName} {medicine.strength} | Batch: {batch.batchNumber}
                          </div>
                          <div className="text-sm text-gray-500">
                            Stock: {batch.stockQuantity} | Exp: {new Date(batch.expiryDate).toLocaleDateString('en-IN')}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-semibold">{formatCurrency(batch.sellingPrice)}</div>
                          <div className="text-sm text-gray-500">GST: {batch.gstPercentage}%</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Billing Items */}
          <Card title="Bill Items" className="mt-6">
            {billingItems.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <ShoppingCart className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                <p>No items added to bill</p>
                <p className="text-sm">Search and add medicines above</p>
              </div>
            ) : (
              <div className="space-y-3">
                {billingItems.map((item, index) => (
                  <div key={`${item.batch.id}-${index}`} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <div className="font-medium">{item.medicine.brandName}</div>
                        <div className="text-sm text-gray-600">
                          {item.medicine.genericName} {item.medicine.strength} | Batch: {item.batch.batchNumber}
                        </div>
                      </div>
                      <button
                        onClick={() => removeItem(index)}
                        className="text-red-600 hover:text-red-800"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-4 gap-4 items-center">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Quantity</label>
                        <div className="flex items-center">
                          <button
                            onClick={() => updateItemQuantity(index, item.quantity - 1)}
                            className="p-1 border border-gray-300 rounded-l-lg hover:bg-gray-50"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <input
                            type="number"
                            value={item.quantity}
                            onChange={(e) => updateItemQuantity(index, parseInt(e.target.value) || 0)}
                            className="w-16 px-2 py-1 border-t border-b border-gray-300 text-center"
                            min="1"
                            max={item.batch.stockQuantity}
                          />
                          <button
                            onClick={() => updateItemQuantity(index, item.quantity + 1)}
                            className="p-1 border border-gray-300 rounded-r-lg hover:bg-gray-50"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Rate</label>
                        <div className="text-sm font-semibold">{formatCurrency(item.rate)}</div>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Discount %</label>
                        <input
                          type="number"
                          value={item.discount}
                          onChange={(e) => updateItemDiscount(index, parseFloat(e.target.value) || 0)}
                          className="w-full px-2 py-1 border border-gray-300 rounded-lg text-sm"
                          min="0"
                          max="100"
                          step="0.1"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Total</label>
                        <div className="text-sm font-semibold">{formatCurrency(item.amount + item.totalTax)}</div>
                      </div>
                    </div>

                    <div className="mt-2 text-xs text-gray-500">
                      CGST: {formatCurrency(item.cgst)} | SGST: {formatCurrency(item.sgst)} | GST Total: {formatCurrency(item.totalTax)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Bill Summary */}
        <div>
          <Card title="Bill Summary">
            <div className="space-y-4">
              <div className="flex justify-between">
                <span>Subtotal:</span>
                <span>{formatCurrency(totals.subtotal)}</span>
              </div>
              
              <div className="flex justify-between">
                <span>Total GST:</span>
                <span>{formatCurrency(totals.totalTax)}</span>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Bill Discount %</label>
                <input
                  type="number"
                  value={discount}
                  onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  min="0"
                  max="100"
                  step="0.1"
                />
              </div>

              {totals.discountAmount > 0 && (
                <div className="flex justify-between text-red-600">
                  <span>Discount:</span>
                  <span>-{formatCurrency(totals.discountAmount)}</span>
                </div>
              )}

              <div className="border-t pt-4">
                <div className="flex justify-between text-lg font-bold">
                  <span>Grand Total:</span>
                  <span>{formatCurrency(totals.grandTotal)}</span>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Payment Method</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as any)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                >
                  <option value="cash">Cash</option>
                  <option value="card">Card</option>
                  <option value="upi">UPI</option>
                  <option value="wallet">Wallet</option>
                </select>
              </div>

              <div className="space-y-2">
                <Button
                  onClick={generateInvoice}
                  loading={loading}
                  disabled={billingItems.length === 0}
                  className="w-full"
                >
                  <Printer className="w-4 h-4 mr-2" />
                  Generate Invoice
                </Button>
                
                <Button
                  variant="secondary"
                  disabled={billingItems.length === 0}
                  className="w-full"
                >
                  <Save className="w-4 h-4 mr-2" />
                  Save Draft
                </Button>
              </div>
            </div>
          </Card>

          {selectedCustomer && (
            <Card title="Customer Details" className="mt-4">
              <div className="space-y-2 text-sm">
                <div><strong>Name:</strong> {selectedCustomer.name}</div>
                <div><strong>Mobile:</strong> {selectedCustomer.mobile}</div>
                {selectedCustomer.age && <div><strong>Age:</strong> {selectedCustomer.age}</div>}
                {selectedCustomer.address && <div><strong>Address:</strong> {selectedCustomer.address}</div>}
              </div>
            </Card>
          )}
        </div>
      </div>

      <CustomerModal
        isOpen={showCustomerModal}
        onClose={() => setShowCustomerModal(false)}
        onSelect={(customer) => {
          setSelectedCustomer(customer);
          setShowCustomerModal(false);
        }}
      />
    </div>
  );
}