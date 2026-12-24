import { useEffect, useState, useCallback } from 'react';
import { Package, AlertTriangle, IndianRupee } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader, StatCard, StatusBadge, LoadingSkeleton } from '../../components/common/UI';
import { DataTable } from '../../components/common/DataTable';
import { Modal } from '../../components/common/Modal';
import { formatCurrency, formatNumber, formatDateTime, getApiError } from '../../utils/format';

export const StoreInventoryPage = () => {
  const { selectedStoreId } = useAuth();
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState({ totalUnits: 0, damagedUnits: 0, totalValue: 0, lowStockCount: 0 });
  const [movements, setMovements] = useState([]);
  const [tab, setTab] = useState('stock');
  const [lowOnly, setLowOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [dmgTarget, setDmgTarget] = useState(null);
  const [dmgQty, setDmgQty] = useState(1);
  const [dmgNote, setDmgNote] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (selectedStoreId) params.storeId = selectedStoreId;
      if (lowOnly) params.lowStockOnly = true;
      const [iRes, mRes] = await Promise.all([
        api.get('/inventory', { params }),
        api.get('/inventory/movements', { params: selectedStoreId ? { storeId: selectedStoreId } : {} }),
      ]);
      setItems(iRes.data.data || []);
      setSummary(iRes.data.meta?.summary || { totalUnits: 0, damagedUnits: 0, totalValue: 0, lowStockCount: 0 });
      setMovements(mRes.data.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStoreId, lowOnly]);

  useEffect(() => {
    load();
  }, [load]);

  const handleDamage = async (e) => {
    e.preventDefault();
    try {
      await api.post('/inventory/damaged', {
        storeId: dmgTarget.storeId._id,
        productId: dmgTarget.productId._id,
        quantity: Number(dmgQty),
        note: dmgNote,
      });
      toast.success('Damaged stock logged.');
      setDmgTarget(null);
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Store Inventory"
        subtitle="Track outlet-level stock balances, damaged items, and immutable stock movements."
        actions={
          <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
            <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} />
            Low-stock only
          </label>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard title="Available Units" value={formatNumber(summary.totalUnits)} icon={Package} tone="emerald" />
        <StatCard title="Retail Stock Value" value={formatCurrency(summary.totalValue)} icon={IndianRupee} tone="indigo" />
        <StatCard title="Low Stock Alerts" value={summary.lowStockCount} subtitle={`Damaged units: ${summary.damagedUnits}`} icon={AlertTriangle} tone="rose" />
      </div>

      <div className="flex gap-2">
        <button onClick={() => setTab('stock')} className={tab === 'stock' ? 'btn-primary !py-2' : 'btn-secondary !py-2'}>Current Stock</button>
        <button onClick={() => setTab('movements')} className={tab === 'movements' ? 'btn-primary !py-2' : 'btn-secondary !py-2'}>Movement Ledger</button>
      </div>

      {loading ? (
        <LoadingSkeleton />
      ) : tab === 'stock' ? (
        <DataTable
          rows={items}
          columns={[
            { label: 'Product', render: (r) => <div><p className="font-semibold">{r.productId?.name}</p><p className="font-mono text-[11px] text-slate-400">{r.productId?.sku}</p></div> },
            { label: 'Store', render: (r) => r.storeId?.name },
            { label: 'Available', render: (r) => <span className={`font-bold ${r.isLowStock ? 'text-rose-600' : 'text-emerald-700'}`}>{r.availableQty}</span> },
            { label: 'Damaged', key: 'damagedQty' },
            { label: 'Stock Value', render: (r) => formatCurrency(r.stockValue) },
            { label: 'Status', render: (r) => r.isLowStock ? <StatusBadge status="OVERDUE" label="LOW STOCK" /> : <StatusBadge status="ACTIVE" label="IN STOCK" /> },
            {
              label: 'Action',
              render: (r) => (
                <button onClick={() => { setDmgTarget(r); setDmgQty(1); setDmgNote(''); }} className="btn-secondary !px-2.5 !py-1 !text-xs">
                  Mark Damaged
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
            { label: 'Store', render: (r) => r.storeId?.name },
            { label: 'Product', render: (r) => r.productId?.name },
            { label: 'Type', render: (r) => <StatusBadge status="IN_PROGRESS" label={r.type} /> },
            { label: 'Qty', render: (r) => <span className={`font-bold ${r.quantity >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{r.quantity >= 0 ? `+${r.quantity}` : r.quantity}</span> },
            { label: 'Balance', key: 'balanceAfter' },
            { label: 'Note', key: 'note' },
          ]}
        />
      )}

      <Modal open={Boolean(dmgTarget)} onClose={() => setDmgTarget(null)} title="Record Damaged Stock" size="sm">
        <form onSubmit={handleDamage} className="space-y-4">
          <p className="text-xs text-slate-500">{dmgTarget?.productId?.name} · Available: {dmgTarget?.availableQty}</p>
          <div><label className="label">Quantity Damaged</label><input type="number" min="1" max={dmgTarget?.availableQty || 1} required className="input-field" value={dmgQty} onChange={(e) => setDmgQty(e.target.value)} /></div>
          <div><label className="label">Notes</label><input required className="input-field" value={dmgNote} onChange={(e) => setDmgNote(e.target.value)} placeholder="Leakage / expired / broken" /></div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDmgTarget(null)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-danger">Record Damaged</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
