import { useEffect, useState, useCallback } from 'react';
import { Package, Lock, Truck, AlertTriangle, PlusCircle } from 'lucide-react';
import { api } from '../../services/api';
import { PageHeader, StatCard, StatusBadge, LoadingSkeleton } from '../../components/common/UI';
import { DataTable } from '../../components/common/DataTable';
import { Modal } from '../../components/common/Modal';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, formatNumber, formatDateTime, getApiError } from '../../utils/format';

export const WarehousePage = () => {
  const toast = useToast();
  const [overview, setOverview] = useState(null);
  const [movements, setMovements] = useState([]);
  const [tab, setTab] = useState('stock');
  const [loading, setLoading] = useState(true);
  const [adjustTarget, setAdjustTarget] = useState(null);
  const [form, setForm] = useState({ deltaQty: 10, type: 'RECEIVED', note: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [oRes, mRes] = await Promise.all([
        api.get('/warehouse/overview'),
        api.get('/warehouse/movements'),
      ]);
      setOverview(oRes.data.data);
      setMovements(mRes.data.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleAdjust = async (e) => {
    e.preventDefault();
    try {
      await api.post('/warehouse/adjust', {
        productId: adjustTarget.productId._id,
        deltaQty: Number(form.deltaQty),
        type: form.type,
        note: form.note,
      });
      toast.success('Warehouse stock ledger updated.');
      setAdjustTarget(null);
      setForm({ deltaQty: 10, type: 'RECEIVED', note: '' });
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  if (loading && !overview) return <LoadingSkeleton />;

  const { warehouse, summary, items } = overview;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Central Warehouse"
        subtitle={`${warehouse?.name} (${warehouse?.warehouseCode}) · ${warehouse?.city}, ${warehouse?.state}`}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Available Stock" value={formatNumber(summary.availableStock)} subtitle={`Value: ${formatCurrency(summary.inventoryValue)}`} icon={Package} tone="emerald" />
        <StatCard title="Reserved (POs)" value={formatNumber(summary.reservedStock)} subtitle="Held for approved orders" icon={Lock} tone="amber" />
        <StatCard title="Total Dispatched" value={formatNumber(summary.dispatchedStock)} subtitle="Shipped to outlets" icon={Truck} tone="indigo" />
        <StatCard title="Low Stock SKUs" value={summary.lowStockCount} subtitle="Below threshold" icon={AlertTriangle} tone="rose" />
      </div>

      <div className="flex gap-2">
        <button onClick={() => setTab('stock')} className={tab === 'stock' ? 'btn-primary !py-2' : 'btn-secondary !py-2'}>Inventory Levels</button>
        <button onClick={() => setTab('movements')} className={tab === 'movements' ? 'btn-primary !py-2' : 'btn-secondary !py-2'}>Movement Ledger</button>
      </div>

      {tab === 'stock' ? (
        <DataTable
          rows={items}
          columns={[
            {
              label: 'Product',
              render: (r) => (
                <div>
                  <p className="font-semibold text-slate-900">{r.productId?.name}</p>
                  <p className="font-mono text-[11px] text-slate-500">{r.productId?.sku} · {r.productId?.categoryId?.name}</p>
                </div>
              ),
            },
            { label: 'Total', key: 'totalQty' },
            { label: 'Available', render: (r) => <span className={`font-bold ${r.isLowStock ? 'text-rose-600' : 'text-emerald-700'}`}>{r.availableQty}</span> },
            { label: 'Reserved', render: (r) => <span className="font-semibold text-amber-600">{r.reservedQty}</span> },
            { label: 'Dispatched', key: 'dispatchedQty' },
            { label: 'Alert', render: (r) => r.isLowStock ? <StatusBadge status="OVERDUE" label="LOW STOCK" /> : <StatusBadge status="ACTIVE" label="HEALTHY" /> },
            {
              label: 'Adjust',
              render: (r) => (
                <button onClick={() => setAdjustTarget(r)} className="btn-secondary !px-3 !py-1.5 !text-xs">
                  <PlusCircle className="h-3.5 w-3.5" /> Adjust
                </button>
              ),
            },
          ]}
        />
      ) : (
        <DataTable
          rows={movements}
          columns={[
            { label: 'When', render: (r) => formatDateTime(r.createdAt) },
            { label: 'Product', render: (r) => <span className="font-semibold">{r.productId?.name}</span> },
            { label: 'Type', render: (r) => <StatusBadge status={r.type === 'RECEIVED' ? 'ACTIVE' : r.type === 'RESERVED' ? 'PENDING' : 'DISPATCHED'} label={r.type} /> },
            { label: 'Delta', render: (r) => <span className={`font-bold ${r.quantity >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{r.quantity >= 0 ? `+${r.quantity}` : r.quantity}</span> },
            { label: 'Balance After', key: 'balanceAfter' },
            { label: 'Note', key: 'note' },
            { label: 'By', render: (r) => r.performedBy?.name || 'System' },
          ]}
        />
      )}

      <Modal open={Boolean(adjustTarget)} onClose={() => setAdjustTarget(null)} title={`Adjust Stock — ${adjustTarget?.productId?.name}`} size="sm">
        <form onSubmit={handleAdjust} className="space-y-4">
          <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
            Current available: <strong>{adjustTarget?.availableQty}</strong> · Reserved: <strong>{adjustTarget?.reservedQty}</strong>
          </div>
          <div>
            <label className="label">Movement Type</label>
            <select className="input-field" value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}>
              <option value="RECEIVED">Stock Received (+)</option>
              <option value="ADJUSTED">Manual Adjustment (+/-)</option>
              <option value="DAMAGED">Damaged Write-Off (-)</option>
            </select>
          </div>
          <div>
            <label className="label">Quantity Delta (use negative to reduce)</label>
            <input type="number" required className="input-field" value={form.deltaQty} onChange={(e) => setForm((f) => ({ ...f, deltaQty: e.target.value }))} />
          </div>
          <div>
            <label className="label">Reason / Note</label>
            <input required className="input-field" value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} placeholder="Supplier batch #..." />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAdjustTarget(null)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Apply Adjustment</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
