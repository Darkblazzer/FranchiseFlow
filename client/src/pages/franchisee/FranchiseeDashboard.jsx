import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Store,
  IndianRupee,
  TrendingUp,
  Users,
  ShoppingBag,
  Package,
  AlertTriangle,
  Percent,
  ShoppingCart,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { PageHeader, StatCard, StatusBadge, DashboardSkeleton, ErrorState } from '../../components/common/UI';
import { formatCurrency, formatDateTime, getApiError } from '../../utils/format';

export const FranchiseeDashboard = () => {
  const { selectedStoreId, stores, franchise } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/reports/dashboard', {
        params: selectedStoreId ? { storeId: selectedStoreId } : {},
      });
      setData(res.data.data);
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, [selectedStoreId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) return <DashboardSkeleton />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const { kpis, charts, recentSales } = data;
  const currentStore = stores.find((s) => s._id === selectedStoreId);

  return (
    <div className="space-y-6">
      <PageHeader
        title={currentStore ? currentStore.name : franchise?.businessName || 'Franchise Dashboard'}
        subtitle={
          currentStore
            ? `${currentStore.storeCode} · Outlet-scoped live analytics`
            : `Consolidated overview across ${kpis.totalStores} outlet(s) · Royalty rate ${franchise?.royaltyRate ?? 0}%`
        }
        actions={
          <Link to="/franchisee/pos" className="btn-primary !py-2">
            <ShoppingCart className="h-4 w-4" /> Open POS Billing
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title={currentStore ? 'Store Sales' : 'Combined Sales'}
          value={formatCurrency(kpis.combinedSales)}
          subtitle={`${kpis.salesCount} completed sales`}
          icon={IndianRupee}
          tone="indigo"
        />
        <StatCard title="Monthly Revenue" value={formatCurrency(kpis.monthlyRevenue)} subtitle="Current calendar month" icon={TrendingUp} tone="emerald" />
        <StatCard title="Inventory Value" value={formatCurrency(kpis.inventoryValue)} subtitle={`${kpis.lowStockAlerts} low-stock alert(s)`} icon={Package} tone="sky" />
        <StatCard title="Estimated Royalty" value={formatCurrency(kpis.estimatedRoyalty)} subtitle={`Outstanding: ${formatCurrency(kpis.outstandingRoyalty)}`} icon={Percent} tone="amber" />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard title="Stores Owned" value={kpis.totalStores} icon={Store} tone="slate" />
        <StatCard title="Employees" value={kpis.totalEmployees} icon={Users} tone="sky" />
        <StatCard title="Pending POs" value={kpis.pendingOrders} icon={ShoppingBag} tone="indigo" />
        <StatCard title="Low Stock Alerts" value={kpis.lowStockAlerts} icon={AlertTriangle} tone="rose" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h3 className="text-sm font-bold text-slate-900">Monthly Sales Trend</h3>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.monthlySales}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip formatter={(v) => formatCurrency(v)} />
                <Area type="monotone" dataKey="revenue" stroke="#4f46e5" strokeWidth={2.5} fill="#e0e7ff" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-6">
          <h3 className="text-sm font-bold text-slate-900">Store Performance Comparison</h3>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.storeComparison}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip formatter={(v) => formatCurrency(v)} />
                <Bar dataKey="revenue" fill="#10b981" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h3 className="text-sm font-bold text-slate-900">Recent Store Sales</h3>
          <Link to="/franchisee/sales" className="text-xs font-semibold text-indigo-600 hover:underline">
            View all & invoices →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-100 text-sm">
            <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
              <tr>
                <th className="px-5 py-2.5 text-left">TXN / Invoice</th>
                <th className="px-5 py-2.5 text-left">Store</th>
                <th className="px-5 py-2.5 text-left">Customer</th>
                <th className="px-5 py-2.5 text-left">Payment</th>
                <th className="px-5 py-2.5 text-left">Total</th>
                <th className="px-5 py-2.5 text-left">Status</th>
                <th className="px-5 py-2.5 text-left">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentSales.map((s) => (
                <tr key={s._id}>
                  <td className="px-5 py-3 font-mono text-xs font-semibold">{s.transactionId}</td>
                  <td className="px-5 py-3 text-xs">{s.storeId?.name}</td>
                  <td className="px-5 py-3 text-xs">{s.customerName}</td>
                  <td className="px-5 py-3 text-xs">{s.paymentMethod}</td>
                  <td className="px-5 py-3 font-semibold">{formatCurrency(s.totalAmount)}</td>
                  <td className="px-5 py-3"><StatusBadge status={s.status} /></td>
                  <td className="px-5 py-3 text-xs text-slate-500">{formatDateTime(s.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
