import { useEffect, useState, useCallback } from 'react';
import { RotateCcw, Eye, Download } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader, StatusBadge, LoadingSkeleton } from '../../components/common/UI';
import { DataTable } from '../../components/common/DataTable';
import { Modal } from '../../components/common/Modal';
import { formatCurrency, formatDateTime, getApiError, downloadBlob } from '../../utils/format';

export const SalesHistoryPage = () => {
  const { selectedStoreId } = useAuth();
  const toast = useToast();
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState(null);
  const [refundMode, setRefundMode] = useState(false);
  const [reason, setReason] = useState('');
  const [restock, setRestock] = useState(true);
  const [refundQty, setRefundQty] = useState({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/sales', { params: selectedStoreId ? { storeId: selectedStoreId } : {} });
      setSales(res.data.data || []);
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

  const openSale = async (id, withRefund = false) => {
    try {
      const res = await api.get(`/sales/${id}`);
      setDetail(res.data.data);
      setRefundMode(withRefund);
      const qm = {};
      for (const it of res.data.data.items) qm[it.productId] = 0;
      setRefundQty(qm);
      setReason('');
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleRefund = async (e) => {
    e.preventDefault();
    const items = Object.entries(refundQty)
      .filter(([, qty]) => Number(qty) > 0)
      .map(([productId, qty]) => ({ productId, quantity: Number(qty) }));
    if (!items.length) return toast.error('Select at least one item quantity to refund.');
    try {
      await api.post(`/sales/${detail.sale._id}/refund`, { reason, restock, items });
      toast.success('Refund processed with inventory & royalty adjustment.');
      setDetail(null);
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleExport = async () => {
    const res = await api.get('/reports/sales/export', {
      params: selectedStoreId ? { storeId: selectedStoreId } : {},
      responseType: 'blob',
    });
    downloadBlob(res.data, 'store-sales-report.csv');
  };

  return (
    <div>
      <PageHeader
        title="Sales & Invoices"
        subtitle="Inspect completed POS transactions, tax invoices, and process refunds with automatic royalty adjustment."
        actions={
          <button onClick={handleExport} className="btn-secondary !py-2">
            <Download className="h-4 w-4" /> Export CSV
          </button>
        }
      />

      {loading ? (
        <LoadingSkeleton />
      ) : (
        <DataTable
          rows={sales}
          columns={[
            { label: 'TXN / Invoice', render: (r) => <div><p className="font-mono text-xs font-bold">{r.transactionId}</p><p className="font-mono text-[11px] text-slate-400">{r.invoiceNumber}</p></div> },
            { label: 'Store', render: (r) => r.storeId?.name },
            { label: 'Customer', key: 'customerName' },
            { label: 'Payment', key: 'paymentMethod' },
            { label: 'Total', render: (r) => <span className="font-bold">{formatCurrency(r.totalAmount)}</span> },
            { label: 'Refunded', render: (r) => (r.refundedTotalAmount > 0 ? <span className="text-rose-600 font-semibold">−{formatCurrency(r.refundedTotalAmount)}</span> : '—') },
            { label: 'Date', render: (r) => formatDateTime(r.createdAt) },
            { label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            {
              label: 'Actions',
              render: (r) => (
                <div className="flex gap-1.5">
                  <button onClick={() => openSale(r._id, false)} className="btn-secondary !px-2.5 !py-1 !text-xs"><Eye className="h-3.5 w-3.5" /> View</button>
                  {['COMPLETED', 'PARTIALLY_REFUNDED'].includes(r.status) && (
                    <button onClick={() => openSale(r._id, true)} className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100">
                      <RotateCcw className="h-3.5 w-3.5" /> Refund
                    </button>
                  )}
                </div>
              ),
            },
          ]}
        />
      )}

      <Modal open={Boolean(detail)} onClose={() => setDetail(null)} title={refundMode ? `Process Refund — ${detail?.sale?.transactionId}` : `Invoice ${detail?.invoice?.invoiceNumber}`} size="lg">
        {detail && (
          <form onSubmit={handleRefund} className="space-y-4">
            <div className="grid grid-cols-3 gap-3 rounded-xl bg-slate-50 p-3.5 text-xs">
              <div><p className="text-slate-500">Customer</p><p className="font-semibold">{detail.sale.customerName}</p></div>
              <div><p className="text-slate-500">Payment</p><p className="font-semibold">{detail.sale.paymentMethod}</p></div>
              <div><p className="text-slate-500">Grand Total</p><p className="font-bold text-slate-900">{formatCurrency(detail.sale.totalAmount)}</p></div>
            </div>

            <table className="w-full divide-y divide-slate-100 text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-3 py-2 text-left">Product</th>
                  <th className="px-3 py-2 text-center">Sold</th>
                  <th className="px-3 py-2 text-center">Refunded</th>
                  <th className="px-3 py-2 text-right">Line Total</th>
                  {refundMode && <th className="px-3 py-2 text-left">Refund Qty</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {detail.items.map((it) => {
                  const maxRef = it.quantity - it.refundedQty;
                  return (
                    <tr key={it._id}>
                      <td className="px-3 py-2.5 font-semibold">{it.productName}</td>
                      <td className="px-3 py-2.5 text-center">{it.quantity}</td>
                      <td className="px-3 py-2.5 text-center">{it.refundedQty}</td>
                      <td className="px-3 py-2.5 text-right">{formatCurrency(it.lineTotal)}</td>
                      {refundMode && (
                        <td className="px-3 py-2.5">
                          <input
                            type="number"
                            min="0"
                            max={maxRef}
                            disabled={maxRef <= 0}
                            className="input-field !w-20 !py-1"
                            value={refundQty[it.productId] ?? 0}
                            onChange={(e) => setRefundQty((m) => ({ ...m, [it.productId]: e.target.value }))}
                          />
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {refundMode && (
              <>
                <div><label className="label">Refund Reason</label><input required className="input-field" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Customer return / damaged seal..." /></div>
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} />
                  Return refunded units back to store inventory
                </label>
              </>
            )}

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDetail(null)} className="btn-secondary">Close</button>
              {refundMode && <button type="submit" className="btn-danger">Confirm Refund & Royalty Adjustment</button>}
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
