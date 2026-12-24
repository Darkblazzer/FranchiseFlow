import { useEffect, useState, useCallback } from 'react';
import { Plus, Check, X, Truck, PackageCheck, Trash2 } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader, StatusBadge, LoadingSkeleton } from '../../components/common/UI';
import { DataTable } from '../../components/common/DataTable';
import { Modal } from '../../components/common/Modal';
import { formatCurrency, formatDateTime, getApiError } from '../../utils/format';

export const OrdersPage = ({ mode = 'brand' }) => {
  const { stores, selectedStoreId } = useAuth();
  const toast = useToast();
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');

  // Create PO modal
  const [createOpen, setCreateOpen] = useState(false);
  const [orderStoreId, setOrderStoreId] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [lines, setLines] = useState([{ productId: '', requestedQty: 10 }]);

  // Action modal
  const [actionOrder, setActionOrder] = useState(null);
  const [actionType, setActionType] = useState(''); // approve | reject | dispatch | receive
  const [actionQtyMap, setActionQtyMap] = useState({});
  const [rejectReason, setRejectReason] = useState('');
  const [dispatchInfo, setDispatchInfo] = useState({ carrier: '', trackingNumber: '', notes: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (statusFilter) params.status = statusFilter;
      if (mode === 'franchisee' && selectedStoreId) params.storeId = selectedStoreId;
      const [oRes, pRes] = await Promise.all([
        api.get('/orders', { params }),
        api.get('/products', { params: { isAvailable: true, limit: 100 } }),
      ]);
      setOrders(oRes.data.data || []);
      setProducts(pRes.data.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, mode, selectedStoreId]);

  useEffect(() => {
    load();
  }, [load]);

  const openAction = (order, type) => {
    setActionOrder(order);
    setActionType(type);
    const map = {};
    for (const item of order.items || []) {
      const pid = String(item.productId?._id || item.productId);
      if (type === 'approve') map[pid] = { qty: item.requestedQty };
      if (type === 'dispatch') map[pid] = { qty: Math.max(0, item.approvedQty - item.dispatchedQty) };
      if (type === 'receive') map[pid] = { accepted: Math.max(0, item.dispatchedQty - item.receivedQty - item.rejectedQty), rejected: 0 };
    }
    setActionQtyMap(map);
    setRejectReason('');
    setDispatchInfo({ carrier: '', trackingNumber: '', notes: '' });
  };

  const handleCreateOrder = async (e) => {
    e.preventDefault();
    try {
      const validLines = lines.filter((l) => l.productId && Number(l.requestedQty) > 0);
      await api.post('/orders', {
        storeId: orderStoreId || selectedStoreId || stores[0]?._id,
        notes: orderNotes,
        items: validLines.map((l) => ({ productId: l.productId, requestedQty: Number(l.requestedQty) })),
      });
      toast.success('Purchase order submitted to Central Warehouse.');
      setCreateOpen(false);
      setOrderNotes('');
      setLines([{ productId: '', requestedQty: 10 }]);
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleActionSubmit = async (e) => {
    e.preventDefault();
    try {
      const id = actionOrder._id;
      if (actionType === 'approve') {
        await api.post(`/orders/${id}/approve`, {
          items: Object.entries(actionQtyMap).map(([productId, v]) => ({ productId, approvedQty: Number(v.qty) })),
        });
        toast.success('Order approved & warehouse stock reserved.');
      } else if (actionType === 'reject') {
        await api.post(`/orders/${id}/reject`, { rejectionReason: rejectReason });
        toast.success('Order rejected.');
      } else if (actionType === 'dispatch') {
        await api.post(`/orders/${id}/dispatch`, {
          ...dispatchInfo,
          items: Object.entries(actionQtyMap).map(([productId, v]) => ({ productId, dispatchQty: Number(v.qty) })),
        });
        toast.success('Order dispatched. Store inventory awaits confirmed receipt.');
      } else if (actionType === 'receive') {
        await api.post(`/orders/${id}/receive`, {
          items: Object.entries(actionQtyMap).map(([productId, v]) => ({
            productId,
            acceptedQty: Number(v.accepted),
            rejectedQty: Number(v.rejected),
          })),
        });
        toast.success('Goods receipt confirmed. Store inventory updated!');
      }
      setActionOrder(null);
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleCancel = async (order) => {
    if (!window.confirm(`Cancel order ${order.orderNumber}?`)) return;
    try {
      await api.post(`/orders/${order._id}/cancel`);
      toast.success('Order cancelled.');
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Purchase Orders"
        subtitle={
          mode === 'brand'
            ? 'Approve requests, reserve central warehouse stock, and dispatch shipments.'
            : 'Order stock from the central catalog and confirm goods receipt on arrival.'
        }
        actions={
          <>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-field !w-auto !py-2">
              <option value="">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="PARTIALLY_DISPATCHED">Partially Dispatched</option>
              <option value="DISPATCHED">Dispatched</option>
              <option value="PARTIALLY_RECEIVED">Partially Received</option>
              <option value="RECEIVED">Received</option>
              <option value="REJECTED">Rejected</option>
            </select>
            {mode === 'franchisee' && (
              <button
                onClick={() => {
                  setOrderStoreId(selectedStoreId || stores.find((s) => s.status === 'ACTIVE')?._id || '');
                  setLines([{ productId: products[0]?._id || '', requestedQty: 10 }]);
                  setCreateOpen(true);
                }}
                className="btn-primary !py-2"
              >
                <Plus className="h-4 w-4" /> New Purchase Order
              </button>
            )}
          </>
        }
      />

      {loading ? (
        <LoadingSkeleton />
      ) : (
        <DataTable
          rows={orders}
          emptyTitle="No purchase orders"
          columns={[
            { label: 'Order #', render: (r) => <span className="font-mono text-xs font-bold">{r.orderNumber}</span> },
            {
              label: 'Outlet',
              render: (r) => (
                <div>
                  <p className="font-semibold text-slate-900">{r.storeId?.name}</p>
                  <p className="text-xs text-slate-500">{r.franchiseeId?.businessName}</p>
                </div>
              ),
            },
            { label: 'Items', render: (r) => `${r.items?.length || 0} SKU(s)` },
            { label: 'Total', render: (r) => <span className="font-semibold">{formatCurrency(r.totalAmount)}</span> },
            { label: 'Created', render: (r) => formatDateTime(r.createdAt) },
            { label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            {
              label: 'Workflow Actions',
              render: (r) => (
                <div className="flex flex-wrap gap-1.5">
                  {mode === 'brand' && r.status === 'PENDING' && (
                    <>
                      <button onClick={() => openAction(r, 'approve')} className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100">
                        <Check className="h-3.5 w-3.5" /> Approve
                      </button>
                      <button onClick={() => openAction(r, 'reject')} className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100">
                        <X className="h-3.5 w-3.5" /> Reject
                      </button>
                    </>
                  )}
                  {mode === 'brand' && ['APPROVED', 'PARTIALLY_DISPATCHED'].includes(r.status) && (
                    <button onClick={() => openAction(r, 'dispatch')} className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100">
                      <Truck className="h-3.5 w-3.5" /> Dispatch
                    </button>
                  )}
                  {mode === 'franchisee' && ['DISPATCHED', 'PARTIALLY_DISPATCHED', 'PARTIALLY_RECEIVED'].includes(r.status) && (
                    <button onClick={() => openAction(r, 'receive')} className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100">
                      <PackageCheck className="h-3.5 w-3.5" /> Confirm Receipt
                    </button>
                  )}
                  {mode === 'franchisee' && r.status === 'PENDING' && (
                    <button onClick={() => handleCancel(r)} className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-200">
                      Cancel
                    </button>
                  )}
                  <button onClick={() => openAction(r, 'view')} className="btn-secondary !px-2.5 !py-1 !text-xs">
                    Details
                  </button>
                </div>
              ),
            },
          ]}
        />
      )}

      {/* Create PO Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Purchase Order" size="lg">
        <form onSubmit={handleCreateOrder} className="space-y-4">
          <div>
            <label className="label">Destination Store</label>
            <select required className="input-field" value={orderStoreId} onChange={(e) => setOrderStoreId(e.target.value)}>
              <option value="">Select active store...</option>
              {stores.filter((s) => s.status === 'ACTIVE').map((s) => (
                <option key={s._id} value={s._id}>{s.name} ({s.storeCode})</option>
              ))}
            </select>
          </div>

          <div className="space-y-2.5">
            <label className="label">Order Line Items (Wholesale Pricing)</label>
            {lines.map((line, idx) => (
              <div key={idx} className="flex gap-2">
                <select
                  required
                  className="input-field flex-1"
                  value={line.productId}
                  onChange={(e) => {
                    const next = [...lines];
                    next[idx].productId = e.target.value;
                    setLines(next);
                  }}
                >
                  <option value="">Select product...</option>
                  {products.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} ({p.sku}) — {formatCurrency(p.wholesalePrice || p.price)} · WH: {p.warehouseAvailableQty}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  required
                  className="input-field !w-24"
                  value={line.requestedQty}
                  onChange={(e) => {
                    const next = [...lines];
                    next[idx].requestedQty = e.target.value;
                    setLines(next);
                  }}
                />
                {lines.length > 1 && (
                  <button type="button" onClick={() => setLines(lines.filter((_, i) => i !== idx))} className="rounded-xl border border-slate-200 p-2 text-rose-500 hover:bg-rose-50">
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
            <button type="button" onClick={() => setLines([...lines, { productId: '', requestedQty: 10 }])} className="btn-secondary !py-1.5 !text-xs">
              <Plus className="h-3.5 w-3.5" /> Add Row
            </button>
          </div>

          <div>
            <label className="label">Notes (optional)</label>
            <textarea rows={2} className="input-field" value={orderNotes} onChange={(e) => setOrderNotes(e.target.value)} />
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Submit Purchase Order</button>
          </div>
        </form>
      </Modal>

      {/* Action / Details Modal */}
      <Modal
        open={Boolean(actionOrder)}
        onClose={() => setActionOrder(null)}
        title={`PO ${actionOrder?.orderNumber} — ${actionType.toUpperCase()}`}
        subtitle={`${actionOrder?.storeId?.name} · Status: ${actionOrder?.status}`}
        size="lg"
      >
        {actionOrder && (
          <form onSubmit={handleActionSubmit} className="space-y-4">
            {actionType === 'reject' ? (
              <div>
                <label className="label">Rejection Reason</label>
                <textarea required rows={3} className="input-field" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
              </div>
            ) : (
              <>
                {actionType === 'dispatch' && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div><label className="label">Carrier</label><input className="input-field" value={dispatchInfo.carrier} onChange={(e) => setDispatchInfo((d) => ({ ...d, carrier: e.target.value }))} placeholder="BlueDart / Delhivery" /></div>
                    <div><label className="label">Tracking #</label><input className="input-field" value={dispatchInfo.trackingNumber} onChange={(e) => setDispatchInfo((d) => ({ ...d, trackingNumber: e.target.value }))} placeholder="AWB / Tracking ID" /></div>
                  </div>
                )}

                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="min-w-full divide-y divide-slate-100 text-sm">
                    <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-2 text-left">Product</th>
                        <th className="px-3 py-2 text-center">Req</th>
                        <th className="px-3 py-2 text-center">Appr</th>
                        <th className="px-3 py-2 text-center">Disp</th>
                        <th className="px-3 py-2 text-center">Rec / Rej</th>
                        {actionType !== 'view' && <th className="px-3 py-2 text-left">{actionType === 'receive' ? 'Accept / Reject' : 'Quantity'}</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(actionOrder.items || []).map((item) => {
                        const pid = String(item.productId?._id || item.productId);
                        return (
                          <tr key={pid}>
                            <td className="px-4 py-2.5"><p className="font-semibold">{item.productName}</p><p className="font-mono text-[11px] text-slate-400">{item.sku}</p></td>
                            <td className="px-3 py-2.5 text-center">{item.requestedQty}</td>
                            <td className="px-3 py-2.5 text-center">{item.approvedQty}</td>
                            <td className="px-3 py-2.5 text-center">{item.dispatchedQty}</td>
                            <td className="px-3 py-2.5 text-center">{item.receivedQty} / {item.rejectedQty}</td>
                            {actionType === 'approve' || actionType === 'dispatch' ? (
                              <td className="px-3 py-2.5">
                                <input
                                  type="number"
                                  min="0"
                                  className="input-field !w-20 !py-1"
                                  value={actionQtyMap[pid]?.qty ?? 0}
                                  onChange={(e) => setActionQtyMap((m) => ({ ...m, [pid]: { qty: e.target.value } }))}
                                />
                              </td>
                            ) : actionType === 'receive' ? (
                              <td className="px-3 py-2.5">
                                <div className="flex gap-1.5">
                                  <input
                                    type="number"
                                    min="0"
                                    placeholder="Acc"
                                    className="input-field !w-16 !py-1"
                                    value={actionQtyMap[pid]?.accepted ?? 0}
                                    onChange={(e) => setActionQtyMap((m) => ({ ...m, [pid]: { ...m[pid], accepted: e.target.value } }))}
                                  />
                                  <input
                                    type="number"
                                    min="0"
                                    placeholder="Rej"
                                    className="input-field !w-16 !py-1"
                                    value={actionQtyMap[pid]?.rejected ?? 0}
                                    onChange={(e) => setActionQtyMap((m) => ({ ...m, [pid]: { ...m[pid], rejected: e.target.value } }))}
                                  />
                                </div>
                              </td>
                            ) : null}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setActionOrder(null)} className="btn-secondary">Close</button>
              {actionType !== 'view' && (
                <button type="submit" className={actionType === 'reject' ? 'btn-danger' : 'btn-primary'}>
                  Confirm {actionType}
                </button>
              )}
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
