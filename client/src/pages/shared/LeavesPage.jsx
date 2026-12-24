import { useEffect, useState, useCallback } from 'react';
import { Plus, Check, X } from 'lucide-react';
import dayjs from 'dayjs';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader, StatusBadge, LoadingSkeleton } from '../../components/common/UI';
import { DataTable } from '../../components/common/DataTable';
import { Modal } from '../../components/common/Modal';
import { formatDate, getApiError } from '../../utils/format';

export const LeavesPage = ({ mode = 'employee' }) => {
  const { selectedStoreId } = useAuth();
  const toast = useToast();
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    leaveType: 'CASUAL',
    startDate: dayjs().add(3, 'day').format('YYYY-MM-DD'),
    endDate: dayjs().add(4, 'day').format('YYYY-MM-DD'),
    reason: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/leaves', {
        params: mode !== 'employee' && selectedStoreId ? { storeId: selectedStoreId } : {},
      });
      setLeaves(res.data.data || []);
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

  const handleApply = async (e) => {
    e.preventDefault();
    try {
      await api.post('/leaves', form);
      toast.success('Leave application submitted.');
      setModalOpen(false);
      setForm((f) => ({ ...f, reason: '' }));
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleReview = async (id, decision) => {
    try {
      await api.post(`/leaves/${id}/review`, { decision });
      toast.success(`Leave ${decision.toLowerCase()}.`);
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Leave Applications"
        subtitle={mode === 'employee' ? 'Apply for time off and track approval status.' : 'Review and approve or reject employee leave requests.'}
        actions={
          mode === 'employee' && (
            <button onClick={() => setModalOpen(true)} className="btn-primary">
              <Plus className="h-4 w-4" /> Apply for Leave
            </button>
          )
        }
      />

      {loading ? (
        <LoadingSkeleton />
      ) : (
        <DataTable
          rows={leaves}
          emptyTitle="No leave applications"
          columns={[
            ...(mode !== 'employee' ? [{ label: 'Employee', render: (r) => <div><p className="font-semibold">{r.employeeId?.name}</p><p className="text-xs text-slate-400">{r.storeId?.name}</p></div> }] : []),
            { label: 'Type', key: 'leaveType' },
            { label: 'Period', render: (r) => `${formatDate(r.startDate)} → ${formatDate(r.endDate)} (${r.totalDays}d)` },
            { label: 'Reason', key: 'reason', cellClass: '!whitespace-normal max-w-xs text-xs' },
            { label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            ...(mode !== 'employee'
              ? [
                  {
                    label: 'Decision',
                    render: (r) =>
                      r.status === 'PENDING' ? (
                        <div className="flex gap-1.5">
                          <button onClick={() => handleReview(r._id, 'APPROVED')} className="rounded-lg bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100" title="Approve">
                            <Check className="h-4 w-4" />
                          </button>
                          <button onClick={() => handleReview(r._id, 'REJECTED')} className="rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100" title="Reject">
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Reviewed</span>
                      ),
                  },
                ]
              : []),
          ]}
        />
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Apply for Leave" size="sm">
        <form onSubmit={handleApply} className="space-y-4">
          <div>
            <label className="label">Leave Type</label>
            <select className="input-field" value={form.leaveType} onChange={(e) => setForm((f) => ({ ...f, leaveType: e.target.value }))}>
              <option value="CASUAL">Casual</option>
              <option value="SICK">Sick</option>
              <option value="ANNUAL">Annual</option>
              <option value="EMERGENCY">Emergency</option>
              <option value="UNPAID">Unpaid</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Start Date</label><input type="date" required className="input-field" value={form.startDate} onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))} /></div>
            <div><label className="label">End Date</label><input type="date" required className="input-field" value={form.endDate} onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))} /></div>
          </div>
          <div><label className="label">Reason</label><textarea required rows={3} className="input-field" value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} /></div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Submit Application</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
