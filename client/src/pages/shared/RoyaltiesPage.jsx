import { useEffect, useState, useCallback } from 'react';
import { Download, IndianRupee, CheckCircle2, AlertCircle, Plus, TrendingUp } from 'lucide-react';
import dayjs from 'dayjs';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { PageHeader, StatCard, StatusBadge, LoadingSkeleton } from '../../components/common/UI';
import { DataTable } from '../../components/common/DataTable';
import { Modal } from '../../components/common/Modal';
import { formatCurrency, formatDateTime, getApiError, downloadBlob } from '../../utils/format';

export const RoyaltiesPage = ({ mode = 'brand' }) => {
  const toast = useToast();
  const [summary, setSummary] = useState(null);
  const [records, setRecords] = useState([]);
  const [settlements, setSettlements] = useState([]);
  const [franchises, setFranchises] = useState([]);
  const [tab, setTab] = useState('statements');
  const [loading, setLoading] = useState(true);
  const [payModal, setPayModal] = useState(false);
  const [payForm, setPayForm] = useState({
    franchiseeId: '',
    period: dayjs().format('YYYY-MM'),
    amountPaid: '',
    paymentMethod: 'BANK_TRANSFER',
    referenceNumber: '',
    notes: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, rRes, stRes, fRes] = await Promise.all([
        api.get('/royalties/summary'),
        api.get('/royalties/records'),
        api.get('/royalties/settlements'),
        mode === 'brand' ? api.get('/franchises') : Promise.resolve({ data: { data: [] } }),
      ]);
      setSummary(sRes.data.data);
      setRecords(rRes.data.data || []);
      setSettlements(stRes.data.data || []);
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

  const handleExport = async () => {
    const res = await api.get('/royalties/export', { responseType: 'blob' });
    downloadBlob(res.data, 'royalty-ledger.csv');
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    try {
      await api.post('/royalties/settlements', {
        ...payForm,
        amountPaid: Number(payForm.amountPaid),
      });
      toast.success('Royalty settlement recorded.');
      setPayModal(false);
      setPayForm((f) => ({ ...f, amountPaid: '', referenceNumber: '', notes: '' }));
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  if (loading && !summary) return <LoadingSkeleton />;

  const { totals, statements } = summary;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Royalty Management"
        subtitle="Formula: Eligible Net Sales (excl. GST − Discounts − Refunds) × Snapshotted Royalty Rate."
        actions={
          <>
            <button onClick={handleExport} className="btn-secondary !py-2">
              <Download className="h-4 w-4" /> Export CSV
            </button>
            {mode === 'brand' && (
              <button
                onClick={() => {
                  setPayForm((f) => ({ ...f, franchiseeId: franchises[0]?._id || '' }));
                  setPayModal(true);
                }}
                className="btn-primary !py-2"
              >
                <Plus className="h-4 w-4" /> Record Payment
              </button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Eligible Net Sales" value={formatCurrency(totals.eligibleNetSales)} subtitle="Excl. GST & discounts" icon={TrendingUp} tone="sky" />
        <StatCard title="Royalty Generated" value={formatCurrency(totals.royaltyGenerated)} subtitle="Total immutable accrual" icon={IndianRupee} tone="indigo" />
        <StatCard title="Royalty Settled" value={formatCurrency(totals.amountPaid)} subtitle="Recorded payments" icon={CheckCircle2} tone="emerald" />
        <StatCard
          title="Outstanding Balance"
          value={formatCurrency(totals.outstandingAmount)}
          subtitle={totals.unappliedCredit > 0 ? `Includes ${formatCurrency(totals.unappliedCredit)} credit` : 'Pending settlement'}
          icon={AlertCircle}
          tone="amber"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <button onClick={() => setTab('statements')} className={tab === 'statements' ? 'btn-primary !py-2' : 'btn-secondary !py-2'}>Monthly Statements</button>
        <button onClick={() => setTab('records')} className={tab === 'records' ? 'btn-primary !py-2' : 'btn-secondary !py-2'}>Transaction Ledger</button>
        <button onClick={() => setTab('settlements')} className={tab === 'settlements' ? 'btn-primary !py-2' : 'btn-secondary !py-2'}>Payment History</button>
      </div>

      {tab === 'statements' && (
        <DataTable
          rows={statements}
          columns={[
            { label: 'Period', render: (r) => <span className="font-mono font-semibold">{r.period}</span> },
            { label: 'Franchise', render: (r) => <div><p className="font-semibold">{r.franchiseName}</p><p className="text-xs text-slate-500">{r.franchiseCode} · {r.currentRoyaltyRate}% current</p></div> },
            { label: 'Eligible Sales', render: (r) => formatCurrency(r.eligibleNetSales) },
            { label: 'GST Excl.', render: (r) => formatCurrency(r.gstExcluded) },
            { label: 'Generated', render: (r) => <span className="font-semibold">{formatCurrency(r.royaltyGenerated)}</span> },
            { label: 'Paid', render: (r) => <span className="text-emerald-700 font-semibold">{formatCurrency(r.amountPaid)}</span> },
            { label: 'Outstanding', render: (r) => <span className="font-bold text-amber-700">{formatCurrency(r.outstandingAmount)}</span> },
            { label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
        />
      )}

      {tab === 'records' && (
        <DataTable
          rows={records}
          columns={[
            { label: 'Ref', render: (r) => <span className="font-mono text-xs">{r.referenceCode}</span> },
            { label: 'Type', render: (r) => <StatusBadge status={r.entryType} /> },
            { label: 'Store', render: (r) => r.storeId?.name },
            { label: 'TXN', render: (r) => <span className="font-mono text-xs">{r.transactionId}</span> },
            { label: 'Net Sales', render: (r) => formatCurrency(r.eligibleNetSales) },
            { label: 'Rate Used', render: (r) => <span className="font-semibold">{r.royaltyRateUsed}%</span> },
            { label: 'Royalty', render: (r) => <span className={`font-bold ${r.royaltyAmount < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>{formatCurrency(r.royaltyAmount)}</span> },
            { label: 'Calculated', render: (r) => formatDateTime(r.calculatedAt) },
          ]}
        />
      )}

      {tab === 'settlements' && (
        <DataTable
          rows={settlements}
          emptyTitle="No royalty settlements recorded yet"
          columns={[
            { label: 'Settlement #', render: (r) => <span className="font-mono text-xs font-semibold">{r.settlementNumber}</span> },
            { label: 'Franchise', render: (r) => r.franchiseeId?.businessName },
            { label: 'Period', key: 'period' },
            { label: 'Amount Paid', render: (r) => <span className="font-bold text-emerald-700">{formatCurrency(r.amountPaid)}</span> },
            { label: 'Method', key: 'paymentMethod' },
            { label: 'Reference', key: 'referenceNumber' },
            { label: 'Date', render: (r) => formatDateTime(r.paymentDate) },
          ]}
        />
      )}

      <Modal open={payModal} onClose={() => setPayModal(false)} title="Record Royalty Settlement" size="sm">
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div>
            <label className="label">Franchisee</label>
            <select required className="input-field" value={payForm.franchiseeId} onChange={(e) => setPayForm((f) => ({ ...f, franchiseeId: e.target.value }))}>
              {franchises.map((fr) => <option key={fr._id} value={fr._id}>{fr.businessName}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Period (YYYY-MM)</label><input required className="input-field" value={payForm.period} onChange={(e) => setPayForm((f) => ({ ...f, period: e.target.value }))} /></div>
            <div><label className="label">Amount (INR)</label><input type="number" step="0.01" min="0.01" required className="input-field" value={payForm.amountPaid} onChange={(e) => setPayForm((f) => ({ ...f, amountPaid: e.target.value }))} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Method</label>
              <select className="input-field" value={payForm.paymentMethod} onChange={(e) => setPayForm((f) => ({ ...f, paymentMethod: e.target.value }))}>
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="UPI">UPI</option>
                <option value="CHEQUE">Cheque</option>
                <option value="CASH">Cash</option>
              </select>
            </div>
            <div><label className="label">UTR / Ref #</label><input className="input-field" value={payForm.referenceNumber} onChange={(e) => setPayForm((f) => ({ ...f, referenceNumber: e.target.value }))} /></div>
          </div>
          <div><label className="label">Notes</label><textarea rows={2} className="input-field" value={payForm.notes} onChange={(e) => setPayForm((f) => ({ ...f, notes: e.target.value }))} /></div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPayModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save Settlement</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
