import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Store,
  FileText,
  Users,
  Package,
  IndianRupee,
  TrendingUp,
  AlertCircle,
  Warehouse,
  Download,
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
import { PageHeader, StatCard, StatusBadge, DashboardSkeleton, ErrorState } from '../../components/common/UI';
import { formatCurrency, formatNumber, formatDate, getApiError, downloadBlob } from '../../utils/format';

export const BrandDashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [preset, setPreset] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/reports/dashboard', { params: preset ? { preset } : {} });
      setData(res.data.data);
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, [preset]);

  useEffect(() => {
    load();
  }, [load]);

  const handleExport = async () => {
    const res = await api.get('/reports/sales/export', {
      params: preset ? { preset } : {},
      responseType: 'blob',
    });
    downloadBlob(res.data, `network-sales-${preset || 'all'}.csv`);
  };

  if (loading && !data) return <DashboardSkeleton />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const { kpis, charts, recentSales, recentApplications } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Brand Command Center"
        subtitle="Real-time consolidated metrics across every franchisee, outlet, and warehouse."
        actions={
          <>
            <select
              value={preset}
              onChange={(e) => setPreset(e.target.value)}
              className="input-field !w-auto !py-2"
            >
              <option value="">All Time</option>
              <option value="today">Today</option>
              <option value="yesterday">Yesterday</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="this_month">This Month</option>
              <option value="last_month">Previous Month</option>
            </select>
            <button onClick={handleExport} className="btn-secondary !py-2">
              <Download className="h-4 w-4" /> Export Sales CSV
            </button>
          </>
        }
      />

      {/* Primary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Network Sales"
          value={formatCurrency(kpis.totalNetworkSales)}
          subtitle={`${formatNumber(kpis.totalTransactions)} completed orders`}
          icon={IndianRupee}
          tone="indigo"
        />
        <StatCard
          title="Total Royalty Generated"
          value={formatCurrency(kpis.totalRoyaltyGenerated)}
          subtitle={`Paid: ${formatCurrency(kpis.paidRoyalty)}`}
          icon={TrendingUp}
          tone="emerald"
        />
        <StatCard
          title="Pending Settlements"
          value={formatCurrency(kpis.pendingRoyaltySettlements)}
          subtitle="Outstanding franchise dues"
          icon={AlertCircle}
          tone="amber"
        />
        <StatCard
          title="Warehouse Available"
          value={formatNumber(kpis.warehouseStock)}
          subtitle={`Reserved: ${formatNumber(kpis.warehouseReserved)} units`}
          icon={Warehouse}
          tone="sky"
        />
      </div>

      {/* Secondary KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard title="Franchisees" value={kpis.totalFranchisees} icon={Building2} tone="slate" />
        <StatCard title="Active Stores" value={kpis.activeStores} icon={Store} tone="emerald" />
        <StatCard title="Pending Apps" value={kpis.pendingApplications} icon={FileText} tone="amber" />
        <StatCard title="Employees" value={kpis.totalEmployees} icon={Users} tone="sky" />
        <StatCard title="Catalog SKUs" value={kpis.totalProducts} icon={Package} tone="indigo" />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h3 className="text-sm font-bold text-slate-900">Monthly Network Sales</h3>
          <p className="text-xs text-slate-500">Completed sales revenue (INR)</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.monthlySales}>
                <defs>
                  <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip formatter={(v) => formatCurrency(v)} />
                <Area type="monotone" dataKey="revenue" stroke="#4f46e5" strokeWidth={2.5} fill="url(#salesGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-6">
          <h3 className="text-sm font-bold text-slate-900">Monthly Royalty Generated</h3>
          <p className="text-xs text-slate-500">GST-excluded eligible net sales accrual</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.monthlyRoyalty}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip formatter={(v) => formatCurrency(v)} />
                <Bar dataKey="royalty" fill="#10b981" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-6">
          <h3 className="text-sm font-bold text-slate-900">Franchise Revenue Comparison</h3>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.franchiseComparison} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 11, fill: '#334155' }} />
                <Tooltip formatter={(v) => formatCurrency(v)} />
                <Bar dataKey="revenue" fill="#6366f1" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-6">
          <h3 className="text-sm font-bold text-slate-900">Top-Selling Products</h3>
          <div className="mt-4 divide-y divide-slate-100">
            {charts.topProducts.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-400">No sales recorded yet.</p>
            ) : (
              charts.topProducts.map((p) => (
                <div key={p._id} className="flex items-center justify-between py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">{p.name}</p>
                    <p className="text-xs text-slate-500">{p.sku} · {p.qtySold} units sold</p>
                  </div>
                  <span className="text-sm font-bold text-slate-900">{formatCurrency(p.revenue)}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Bottom Tables */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="card overflow-hidden lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <h3 className="text-sm font-bold text-slate-900">Recent Transactions</h3>
            <Link to="/brand/royalties" className="text-xs font-semibold text-indigo-600 hover:underline">
              View royalty ledger →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100 text-sm">
              <thead className="bg-slate-50/70 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-2.5 text-left">TXN</th>
                  <th className="px-5 py-2.5 text-left">Store</th>
                  <th className="px-5 py-2.5 text-left">Amount</th>
                  <th className="px-5 py-2.5 text-left">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentSales.map((s) => (
                  <tr key={s._id}>
                    <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-700">{s.transactionId}</td>
                    <td className="px-5 py-3 text-xs text-slate-600">{s.storeId?.name}</td>
                    <td className="px-5 py-3 font-semibold text-slate-900">{formatCurrency(s.totalAmount)}</td>
                    <td className="px-5 py-3"><StatusBadge status={s.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card overflow-hidden lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <h3 className="text-sm font-bold text-slate-900">Recent Applications</h3>
            <Link to="/brand/applications" className="text-xs font-semibold text-indigo-600 hover:underline">
              Review all →
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recentApplications.map((a) => (
              <div key={a._id} className="flex items-center justify-between px-6 py-3.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">{a.businessName}</p>
                  <p className="text-xs text-slate-500">{a.city}, {a.state} · {formatDate(a.createdAt)}</p>
                </div>
                <StatusBadge status={a.status} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
