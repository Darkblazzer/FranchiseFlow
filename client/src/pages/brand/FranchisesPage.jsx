import { useEffect, useState, useCallback } from 'react';
import { Settings2 } from 'lucide-react';
import { api } from '../../services/api';
import { PageHeader, StatusBadge, LoadingSkeleton } from '../../components/common/UI';
import { DataTable } from '../../components/common/DataTable';
import { Modal } from '../../components/common/Modal';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, getApiError } from '../../utils/format';

export const FranchisesPage = () => {
  const toast = useToast();
  const [franchises, setFranchises] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ royaltyRate: 8, status: 'ACTIVE', notes: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/franchises');
      setFranchises(res.data.data || []);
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

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/franchises/${editing._id}`, {
        royaltyRate: Number(form.royaltyRate),
        status: form.status,
        notes: form.notes,
      });
      toast.success('Franchise updated. Future sales will use the updated royalty rate.');
      setEditing(null);
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Franchisees"
        subtitle="Manage approved franchise partners, status controls, and individual royalty percentages."
      />
      {loading ? (
        <LoadingSkeleton />
      ) : (
        <DataTable
          rows={franchises}
          columns={[
            {
              label: 'Franchise',
              render: (r) => (
                <div>
                  <p className="font-semibold text-slate-900">{r.businessName}</p>
                  <p className="font-mono text-[11px] text-slate-500">{r.franchiseCode} · {r.city}, {r.state}</p>
                </div>
              ),
            },
            {
              label: 'Owner',
              render: (r) => (
                <div>
                  <p className="text-sm text-slate-800">{r.ownerUserId?.name}</p>
                  <p className="text-xs text-slate-500">{r.contactEmail}</p>
                </div>
              ),
            },
            { label: 'Stores', render: (r) => `${r.activeStoreCount} / ${r.storeCount}` },
            { label: 'Employees', key: 'employeeCount' },
            { label: 'Royalty Rate', render: (r) => <span className="font-semibold text-indigo-700">{r.royaltyRate}%</span> },
            { label: 'Total Sales', render: (r) => <span className="font-semibold">{formatCurrency(r.totalSales)}</span> },
            { label: 'Royalty Gen.', render: (r) => formatCurrency(r.royaltyGenerated) },
            { label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            {
              label: 'Manage',
              render: (r) => (
                <button
                  onClick={() => {
                    setEditing(r);
                    setForm({ royaltyRate: r.royaltyRate, status: r.status, notes: r.notes || '' });
                  }}
                  className="btn-secondary !px-3 !py-1.5 !text-xs"
                >
                  <Settings2 className="h-3.5 w-3.5" /> Configure
                </button>
              ),
            },
          ]}
        />
      )}

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={`Configure ${editing?.businessName}`} size="sm">
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="label">Royalty Rate (%)</label>
            <input type="number" step="0.5" min="0" max="50" required className="input-field" value={form.royaltyRate} onChange={(e) => setForm((f) => ({ ...f, royaltyRate: e.target.value }))} />
            <p className="mt-1 text-[11px] text-slate-500">Applies to future sales only. Historical royalty statements remain immutable.</p>
          </div>
          <div>
            <label className="label">Account Status</label>
            <select className="input-field" value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}>
              <option value="ACTIVE">ACTIVE</option>
              <option value="SUSPENDED">SUSPENDED</option>
              <option value="INACTIVE">INACTIVE</option>
            </select>
          </div>
          <div>
            <label className="label">Admin Notes</label>
            <textarea rows={3} className="input-field" value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditing(null)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save Changes</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
