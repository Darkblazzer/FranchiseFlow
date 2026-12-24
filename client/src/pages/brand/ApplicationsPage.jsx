import { useEffect, useState, useCallback } from 'react';
import { Check, X, Eye } from 'lucide-react';
import { api } from '../../services/api';
import { PageHeader, StatusBadge, LoadingSkeleton } from '../../components/common/UI';
import { DataTable } from '../../components/common/DataTable';
import { Modal } from '../../components/common/Modal';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, formatDate, getApiError } from '../../utils/format';

export const ApplicationsPage = () => {
  const toast = useToast();
  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [selected, setSelected] = useState(null);
  const [decision, setDecision] = useState('APPROVE');
  const [royaltyRate, setRoyaltyRate] = useState(8);
  const [rejectionReason, setRejectionReason] = useState('');
  const [initialStoreName, setInitialStoreName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/franchise-applications', {
        params: statusFilter ? { status: statusFilter } : {},
      });
      setApps(res.data.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const handleReview = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post(`/franchise-applications/${selected._id}/review`, {
        decision,
        royaltyRate: Number(royaltyRate),
        rejectionReason,
        initialStoreName,
      });
      toast.success(`Application ${decision === 'APPROVE' ? 'approved' : 'rejected'} successfully.`);
      setSelected(null);
      setRejectionReason('');
      load();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Franchise Applications"
        subtitle="Review incoming prospective franchisees, configure royalty rates, and activate accounts."
        actions={
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-field !w-auto !py-2">
            <option value="">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
        }
      />

      {loading ? (
        <LoadingSkeleton />
      ) : (
        <DataTable
          rows={apps}
          emptyTitle="No franchise applications"
          emptyDesc="Prospective franchisee submissions will appear here."
          columns={[
            { label: 'App #', render: (r) => <span className="font-mono text-xs font-semibold">{r.applicationNumber}</span> },
            {
              label: 'Business / Applicant',
              render: (r) => (
                <div>
                  <p className="font-semibold text-slate-900">{r.businessName}</p>
                  <p className="text-xs text-slate-500">{r.ownerName} · {r.email}</p>
                </div>
              ),
            },
            { label: 'Location', render: (r) => `${r.city}, ${r.state}` },
            { label: 'Budget', render: (r) => formatCurrency(r.investmentBudget) },
            { label: 'Submitted', render: (r) => formatDate(r.createdAt) },
            { label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            {
              label: 'Action',
              render: (r) => (
                <button
                  onClick={() => {
                    setSelected(r);
                    setDecision('APPROVE');
                    setRoyaltyRate(8);
                    setInitialStoreName(`${r.businessName} — ${r.city} Flagship`);
                  }}
                  className="btn-secondary !px-3 !py-1.5 !text-xs"
                >
                  <Eye className="h-3.5 w-3.5" /> {r.status === 'PENDING' ? 'Review' : 'View'}
                </button>
              ),
            },
          ]}
        />
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.businessName}
        subtitle={`Application ${selected?.applicationNumber}`}
      >
        {selected && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-sm">
              <div><p className="text-xs text-slate-500">Owner</p><p className="font-semibold">{selected.ownerName}</p></div>
              <div><p className="text-xs text-slate-500">Phone</p><p className="font-semibold">{selected.phone}</p></div>
              <div><p className="text-xs text-slate-500">Email</p><p className="font-semibold">{selected.email}</p></div>
              <div><p className="text-xs text-slate-500">Budget</p><p className="font-semibold">{formatCurrency(selected.investmentBudget)}</p></div>
              <div className="col-span-2"><p className="text-xs text-slate-500">Proposed Address</p><p className="font-medium">{selected.proposedAddress}, {selected.city}, {selected.state}</p></div>
              {selected.experienceSummary && (
                <div className="col-span-2"><p className="text-xs text-slate-500">Experience</p><p className="text-slate-700">{selected.experienceSummary}</p></div>
              )}
            </div>

            {selected.status === 'PENDING' ? (
              <form onSubmit={handleReview} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setDecision('APPROVE')}
                    className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-semibold transition ${
                      decision === 'APPROVE'
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <Check className="h-4 w-4" /> Approve Franchise
                  </button>
                  <button
                    type="button"
                    onClick={() => setDecision('REJECT')}
                    className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-semibold transition ${
                      decision === 'REJECT'
                        ? 'border-rose-500 bg-rose-50 text-rose-700'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <X className="h-4 w-4" /> Reject Application
                  </button>
                </div>

                {decision === 'APPROVE' ? (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="label">Royalty Rate (%)</label>
                      <input type="number" step="0.5" min="0" max="50" className="input-field" value={royaltyRate} onChange={(e) => setRoyaltyRate(e.target.value)} />
                    </div>
                    <div>
                      <label className="label">Initial Flagship Store Name</label>
                      <input className="input-field" value={initialStoreName} onChange={(e) => setInitialStoreName(e.target.value)} />
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="label">Rejection Reason</label>
                    <textarea required rows={3} className="input-field" value={rejectionReason} onChange={(e) => setRejectionReason(e.target.value)} placeholder="Explain why this application is rejected..." />
                  </div>
                )}

                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setSelected(null)} className="btn-secondary">Cancel</button>
                  <button type="submit" disabled={submitting} className={decision === 'APPROVE' ? 'btn-primary' : 'btn-danger'}>
                    {submitting ? 'Processing...' : decision === 'APPROVE' ? 'Confirm Approval' : 'Confirm Rejection'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex items-center justify-between rounded-xl border border-slate-200 p-4">
                <div>
                  <p className="text-xs text-slate-500">Decision Status</p>
                  {selected.rejectionReason && <p className="mt-1 text-sm text-rose-600">Reason: {selected.rejectionReason}</p>}
                </div>
                <StatusBadge status={selected.status} />
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
