import { useEffect, useState, useCallback } from 'react';
import { Plus } from 'lucide-react';
import dayjs from 'dayjs';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader, StatusBadge, LoadingSkeleton } from '../../components/common/UI';
import { DataTable } from '../../components/common/DataTable';
import { Modal } from '../../components/common/Modal';
import { formatDate, getApiError } from '../../utils/format';

export const TasksPage = ({ mode = 'franchisee' }) => {
  const { stores, selectedStoreId } = useAuth();
  const toast = useToast();
  const [tasks, setTasks] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [updateTarget, setUpdateTarget] = useState(null);
  const [remarks, setRemarks] = useState('');
  const [nextStatus, setNextStatus] = useState('IN_PROGRESS');
  const [form, setForm] = useState({ storeId: '', assignedTo: '', title: '', description: '', priority: 'MEDIUM', dueDate: dayjs().add(2, 'day').format('YYYY-MM-DD') });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [tRes, eRes] = await Promise.all([
        api.get('/tasks', { params: mode !== 'employee' && selectedStoreId ? { storeId: selectedStoreId } : {} }),
        mode !== 'employee' ? api.get('/employees', { params: selectedStoreId ? { storeId: selectedStoreId } : {} }) : Promise.resolve({ data: { data: [] } }),
      ]);
      setTasks(tRes.data.data || []);
      setEmployees(eRes.data.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, selectedStoreId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const emp = employees.find((x) => x._id === form.assignedTo);
      await api.post('/tasks', {
        ...form,
        storeId: form.storeId || emp?.storeId?._id || selectedStoreId || stores[0]?._id,
      });
      toast.success('Task assigned successfully.');
      setCreateOpen(false);
      setForm({ storeId: '', assignedTo: '', title: '', description: '', priority: 'MEDIUM', dueDate: dayjs().add(2, 'day').format('YYYY-MM-DD') });
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleStatusUpdate = async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/tasks/${updateTarget._id}/status`, { status: nextStatus, completionRemarks: remarks });
      toast.success('Task updated.');
      setUpdateTarget(null);
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <div>
      <PageHeader
        title={mode === 'employee' ? 'My Assigned Tasks' : 'Task Management'}
        subtitle={mode === 'employee' ? 'Update progress and add completion remarks for your tasks.' : 'Assign prioritized tasks and monitor store execution.'}
        actions={
          mode !== 'employee' && (
            <button onClick={() => { setForm((f) => ({ ...f, storeId: selectedStoreId || stores[0]?._id || '', assignedTo: employees[0]?._id || '' })); setCreateOpen(true); }} className="btn-primary">
              <Plus className="h-4 w-4" /> Assign Task
            </button>
          )
        }
      />

      {loading ? (
        <LoadingSkeleton />
      ) : (
        <DataTable
          rows={tasks}
          emptyTitle="No tasks found"
          columns={[
            { label: 'Task', render: (r) => <div><p className="font-semibold text-slate-900">{r.title}</p><p className="text-xs text-slate-500 line-clamp-1">{r.description || r.completionRemarks}</p></div> },
            ...(mode !== 'employee' ? [{ label: 'Assigned To', render: (r) => <div><p className="font-medium">{r.assignedTo?.name}</p><p className="text-xs text-slate-400">{r.storeId?.name}</p></div> }] : []),
            { label: 'Priority', render: (r) => <StatusBadge status={r.priority} /> },
            { label: 'Due Date', render: (r) => formatDate(r.dueDate) },
            { label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            {
              label: 'Action',
              render: (r) => (
                <button
                  onClick={() => {
                    setUpdateTarget(r);
                    setNextStatus(r.status === 'PENDING' ? 'IN_PROGRESS' : 'COMPLETED');
                    setRemarks(r.completionRemarks || '');
                  }}
                  className="btn-secondary !px-3 !py-1 !text-xs"
                >
                  Update
                </button>
              ),
            },
          ]}
        />
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Assign New Task">
        <form onSubmit={handleCreate} className="space-y-4">
          <div><label className="label">Task Title</label><input required className="input-field" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} /></div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Assign To Employee</label>
              <select required className="input-field" value={form.assignedTo} onChange={(e) => setForm((f) => ({ ...f, assignedTo: e.target.value }))}>
                <option value="">Select employee...</option>
                {employees.map((em) => <option key={em._id} value={em._id}>{em.name} ({em.storeId?.name})</option>)}
              </select>
            </div>
            <div>
              <label className="label">Priority</label>
              <select className="input-field" value={form.priority} onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}>
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="URGENT">URGENT</option>
              </select>
            </div>
          </div>
          <div><label className="label">Due Date</label><input type="date" required className="input-field" value={form.dueDate} onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))} /></div>
          <div><label className="label">Description</label><textarea rows={3} className="input-field" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} /></div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Assign Task</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(updateTarget)} onClose={() => setUpdateTarget(null)} title={updateTarget?.title} size="sm">
        <form onSubmit={handleStatusUpdate} className="space-y-4">
          <div>
            <label className="label">Status</label>
            <select className="input-field" value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
              <option value="PENDING">PENDING</option>
              <option value="IN_PROGRESS">IN PROGRESS</option>
              <option value="COMPLETED">COMPLETED</option>
            </select>
          </div>
          <div><label className="label">Completion / Progress Remarks</label><textarea rows={3} className="input-field" value={remarks} onChange={(e) => setRemarks(e.target.value)} /></div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setUpdateTarget(null)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save Update</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
