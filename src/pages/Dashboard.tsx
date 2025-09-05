import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Package,
  Users,
  ShoppingCart,
  TrendingUp,
  AlertTriangle,
  Calendar,
  DollarSign,
  Activity,
} from 'lucide-react';
import Card from '../components/UI/Card';
import Button from '../components/UI/Button';
import { db } from '../services/database';
import { Medicine, Batch, Customer, Invoice } from '../types';
import { formatCurrency, isExpiringInDays } from '../utils/helpers';

interface DashboardStats {
  totalMedicines: number;
  totalBatches: number;
  totalCustomers: number;
  todaysSales: number;
  lowStockItems: number;
  expiringItems: number;
  recentInvoices: Invoice[];
}

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats>({
    totalMedicines: 0,
    totalBatches: 0,
    totalCustomers: 0,
    todaysSales: 0,
    lowStockItems: 0,
    expiringItems: 0,
    recentInvoices: [],
  });

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      const [medicines, batches, customers, invoices] = await Promise.all([
        db.getAll<Medicine>('medicines'),
        db.getAll<Batch>('batches'),
        db.getAll<Customer>('customers'),
        db.getAll<Invoice>('invoices'),
      ]);

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const todaysInvoices = invoices.filter(inv => {
        const invDate = new Date(inv.createdAt);
        invDate.setHours(0, 0, 0, 0);
        return invDate.getTime() === today.getTime();
      });

      const todaysSales = todaysInvoices.reduce((sum, inv) => sum + inv.grandTotal, 0);
      const lowStockItems = batches.filter(batch => batch.stockQuantity <= 10).length;
      const expiringItems = batches.filter(batch => isExpiringInDays(batch.expiryDate, 7)).length;

      setStats({
        totalMedicines: medicines.length,
        totalBatches: batches.length,
        totalCustomers: customers.length,
        todaysSales,
        lowStockItems,
        expiringItems,
        recentInvoices: invoices.slice(-5).reverse(),
      });
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    }
  };

  const quickActions = [
    { to: '/billing', icon: ShoppingCart, label: 'New Bill', color: 'blue' },
    { to: '/inventory', icon: Package, label: 'Add Medicine', color: 'green' },
    { to: '/customers', icon: Users, label: 'Add Customer', color: 'purple' },
    { to: '/reports', icon: TrendingUp, label: 'View Reports', color: 'orange' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-600 mt-1">Welcome to Srimona Medisoft</p>
        </div>
        <div className="text-right">
          <p className="text-sm text-gray-500">Today</p>
          <p className="text-lg font-semibold text-gray-900">
            {new Date().toLocaleDateString('en-IN', {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}
          </p>
        </div>
      </div>

      {/* Quick Actions */}
      <Card title="Quick Actions" className="mb-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {quickActions.map((action) => (
            <Link
              key={action.to}
              to={action.to}
              className="flex flex-col items-center p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <action.icon className={`w-8 h-8 mb-2 text-${action.color}-600`} />
              <span className="text-sm font-medium text-gray-700">{action.label}</span>
            </Link>
          ))}
        </div>
      </Card>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <div className="flex items-center">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Package className="w-6 h-6 text-blue-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Total Medicines</p>
              <p className="text-2xl font-bold text-gray-900">{stats.totalMedicines}</p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center">
            <div className="p-2 bg-green-100 rounded-lg">
              <Activity className="w-6 h-6 text-green-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Total Batches</p>
              <p className="text-2xl font-bold text-gray-900">{stats.totalBatches}</p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center">
            <div className="p-2 bg-purple-100 rounded-lg">
              <Users className="w-6 h-6 text-purple-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Total Customers</p>
              <p className="text-2xl font-bold text-gray-900">{stats.totalCustomers}</p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center">
            <div className="p-2 bg-orange-100 rounded-lg">
              <DollarSign className="w-6 h-6 text-orange-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Today's Sales</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(stats.todaysSales)}</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Alerts and Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="Alerts & Warnings">
          <div className="space-y-4">
            {stats.lowStockItems > 0 && (
              <div className="flex items-center p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                <AlertTriangle className="w-5 h-5 text-yellow-600 mr-3" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-yellow-800">Low Stock Alert</p>
                  <p className="text-sm text-yellow-600">{stats.lowStockItems} items are running low</p>
                </div>
                <Link to="/alerts">
                  <Button variant="secondary" size="sm">View</Button>
                </Link>
              </div>
            )}

            {stats.expiringItems > 0 && (
              <div className="flex items-center p-3 bg-red-50 border border-red-200 rounded-lg">
                <Calendar className="w-5 h-5 text-red-600 mr-3" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-red-800">Expiry Alert</p>
                  <p className="text-sm text-red-600">{stats.expiringItems} items expiring within 7 days</p>
                </div>
                <Link to="/alerts">
                  <Button variant="secondary" size="sm">View</Button>
                </Link>
              </div>
            )}

            {stats.lowStockItems === 0 && stats.expiringItems === 0 && (
              <p className="text-gray-500 text-center py-4">No active alerts</p>
            )}
          </div>
        </Card>

        <Card title="Recent Transactions">
          <div className="space-y-3">
            {stats.recentInvoices.length > 0 ? (
              stats.recentInvoices.map((invoice) => (
                <div key={invoice.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div>
                    <p className="text-sm font-medium text-gray-900">#{invoice.invoiceNumber}</p>
                    <p className="text-xs text-gray-500">
                      {new Date(invoice.createdAt).toLocaleDateString('en-IN')}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-gray-900">{formatCurrency(invoice.grandTotal)}</p>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      invoice.paymentStatus === 'paid'
                        ? 'bg-green-100 text-green-800'
                        : 'bg-yellow-100 text-yellow-800'
                    }`}>
                      {invoice.paymentStatus}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-gray-500 text-center py-4">No recent transactions</p>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}