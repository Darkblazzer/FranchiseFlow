import { useEffect, useState, useCallback } from 'react';
import { Plus, Check, Ban } from 'lucide-react';
import { api } from '../../services/api';
import { PageHeader, StatusBadge, LoadingSkeleton } from '../../components/common/UI';
import { DataTable } from '../../components/common/DataTable';
import { Modal } from '../../components/common/Modal';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, getApiError } from '../../utils/format';

export const StoresPage = ({ mode = 'brand' }) => {
  const toast = useToast();
  const [stores, setStores] = useState([]);
  const [franchises, setFranchises] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ name: '', franchiseeId: '', address: '', city: '', state: '', phone: '', gstNumber: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, fRes] = await Promise.all([
        api.get('/stores'),
        mode === 'brand' ? api.get('/franchises') : Promise.resolve({ data: { data: [] } }),
      ]);
      setStores(sRes.data.data || []);
      setFranchises(fRes.data.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...form };
      if (mode !== 'brand') delete payload.franchiseeId;
      await api.post('/stores', payload);
      toast.success(mode === 'brand' ? 'Store created.' : 'Store request submitted for approval.');
      setModalOpen(false);
      setForm({ name: '', franchiseeId: '', address: '', city: '', state: '', phone: '', gstNumber: '' });
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleStatus = async (storeId, status) => {
    try {
      await api.patch(`/stores/${storeId}/status`, { status });
      toast.success(`Store marked ${status}.`);
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <div>
      <PageHeader
        title={mode === 'brand' ? 'Store Outlets' : 'My Store Outlets'}
        subtitle={mode === 'brand' ? 'Monitor and approve outlets across the franchise network.' : 'Manage your outlets or request a new store location.'}
        actions={
          <button onClick={() => setModalOpen(true)} className="btn-primary">
            <Plus className="h-4 w-4" /> {mode === 'brand' ? 'Add Store' : 'Request New Outlet'}
          </button>
        }
      />

      {loading ? (
        <LoadingSkeleton />
      ) : (
        <DataTable
          rows={stores}
          emptyTitle="No store outlets found"
          columns={[
            {
              label: 'Store',
              render: (r) => (
                <div>
                  <p className="font-semibold text-slate-900">{r.name}</p>
                  <p className="font-mono text-[11px] text-slate-500">{r.storeCode} · {r.city}, {r.state}</p>
                </div>
              ),
            },
            ...(mode === 'brand'
              ? [{ label: 'Franchisee', render: (r) => r.franchiseeId?.businessName || '—' }]
              : []),
            { label: 'Employees', key: 'employeeCount' },
            { label: 'Inventory Units', key: 'inventoryUnits' },
            { label: 'Revenue', render: (r) => <span className="font-semibold">{formatCurrency(r.revenue)}</span> },
            { label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            ...(mode === 'brand'
              ? [
                  {
                    label: 'Actions',
                    render: (r) => (
                      <div className="flex gap-1.5">
                        {r.status !== 'ACTIVE' && (
                          <button onClick={() => handleStatus(r._id, 'ACTIVE')} className="rounded-lg bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100" title="Approve / Activate">
                            <Check className="h-4 w-4" />
                          </button>
                        )}
                        {r.status === 'ACTIVE' && (
                          <button onClick={() => handleStatus(r._id, 'SUSPENDED')} className="rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100" title="Suspend">
                            <Ban className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ),
                  },
                ]
              : []),
          ]}
        />
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={mode === 'brand' ? 'Create New Store' : 'Request Additional Outlet'}>
        <form onSubmit={handleCreate} className="space-y-4">
          {mode === 'brand' && (
            <div>
              <label className="label">Franchisee</label>
              <select required className="input-field" value={form.franchiseeId} onChange={(e) => setForm((f) => ({ ...f, franchiseeId: e.target.value }))}>
                <option value="">Select franchisee...</option>
                {franchises.map((fr) => (
                  <option key={fr._id} value={fr._id}>{fr.businessName} ({fr.franchiseCode})</option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="label">Store Name</label>
            <input required className="input-field" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Andheri West Express" />
          </div>
          <div>
            <label className="label">Street Address</label>
            <input required className="input-field" value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div><label className="label">City</label><input required className="input-field" value={form.city} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))} /></div>
            <div><label className="label">State</label><input required className="input-field" value={form.state} onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))} /></div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div><label className="label">Phone</label><input className="input-field" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} /></div>
            <div><label className="label">GSTIN</label><input className="input-field" value={form.gstNumber} onChange={(e) => setForm((f) => ({ ...f, gstNumber: e.target.value }))} /></div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">{mode === 'brand' ? 'Create Store' : 'Submit Request'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
