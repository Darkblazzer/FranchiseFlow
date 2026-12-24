import { useEffect, useState, useCallback } from 'react';
import { Plus, Power } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader, StatusBadge, LoadingSkeleton } from '../../components/common/UI';
import { DataTable } from '../../components/common/DataTable';
import { Modal } from '../../components/common/Modal';
import { getApiError } from '../../utils/format';

export const EmployeesPage = () => {
  const { stores, selectedStoreId } = useAuth();
  const toast = useToast();
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', storeId: '', designation: 'Store Associate', salary: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/employees', { params: selectedStoreId ? { storeId: selectedStoreId } : {} });
      setEmployees(res.data.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStoreId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/employees', {
        ...form,
        storeId: form.storeId || selectedStoreId || stores[0]?._id,
        salary: Number(form.salary) || 0,
      });
      toast.success('Employee account created and assigned to store.');
      setModalOpen(false);
      setForm({ name: '', email: '', password: '', phone: '', storeId: '', designation: 'Store Associate', salary: '' });
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const toggleStatus = async (emp) => {
    const next = emp.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await api.patch(`/employees/${emp._id}`, { status: next });
      toast.success(`Employee marked ${next}.`);
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Employee Management"
        subtitle="Create store-scoped employee accounts and monitor tasks & attendance."
        actions={
          <button onClick={() => { setForm((f) => ({ ...f, storeId: selectedStoreId || stores[0]?._id || '' })); setModalOpen(true); }} className="btn-primary">
            <Plus className="h-4 w-4" /> Add Employee
          </button>
        }
      />

      {loading ? (
        <LoadingSkeleton />
      ) : (
        <DataTable
          rows={employees}
          columns={[
            { label: 'Employee', render: (r) => <div><p className="font-semibold text-slate-900">{r.name}</p><p className="text-xs text-slate-500">{r.employeeCode} · {r.email}</p></div> },
            { label: 'Store', render: (r) => r.storeId?.name },
            { label: 'Designation', key: 'designation' },
            { label: 'Tasks (Done/Total)', render: (r) => `${r.taskCompleted} / ${r.taskTotal}` },
            { label: 'Present Days', key: 'presentDays' },
            { label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            {
              label: 'Action',
              render: (r) => (
                <button onClick={() => toggleStatus(r)} className="btn-secondary !px-2.5 !py-1 !text-xs">
                  <Power className="h-3.5 w-3.5" /> {r.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                </button>
              ),
            },
          ]}
        />
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Employee Account">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div><label className="label">Full Name</label><input required className="input-field" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></div>
            <div><label className="label">Email</label><input type="email" required className="input-field" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} /></div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div><label className="label">Temporary Password (min 8)</label><input type="password" minLength={8} required className="input-field" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} /></div>
            <div><label className="label">Phone</label><input className="input-field" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} /></div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="label">Assigned Store</label>
              <select required className="input-field" value={form.storeId} onChange={(e) => setForm((f) => ({ ...f, storeId: e.target.value }))}>
                {stores.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </div>
            <div><label className="label">Designation</label><input className="input-field" value={form.designation} onChange={(e) => setForm((f) => ({ ...f, designation: e.target.value }))} /></div>
            <div><label className="label">Monthly Salary</label><input type="number" className="input-field" value={form.salary} onChange={(e) => setForm((f) => ({ ...f, salary: e.target.value }))} /></div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Create Employee</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
