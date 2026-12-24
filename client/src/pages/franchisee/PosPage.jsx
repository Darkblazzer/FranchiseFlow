import { useEffect, useState, useCallback, useMemo } from 'react';
import { Search, Plus, Minus, Trash2, ShoppingCart, Printer, CheckCircle2 } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/UI';
import { Modal } from '../../components/common/Modal';
import { formatCurrency, formatDateTime, getApiError } from '../../utils/format';

export const PosPage = () => {
  const { stores, selectedStoreId } = useAuth();
  const toast = useToast();

  const activeStores = stores.filter((s) => s.status === 'ACTIVE');
  const [storeId, setStoreId] = useState(selectedStoreId || activeStores[0]?._id || '');
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [catFilter, setCatFilter] = useState('');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState([]);
  const [discountPercent, setDiscountPercent] = useState(0);
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [paymentReference, setPaymentReference] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState(null);

  useEffect(() => {
    if (selectedStoreId) setStoreId(selectedStoreId);
    else if (!storeId && activeStores[0]?._id) setStoreId(activeStores[0]._id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStoreId, stores]);

  const loadProducts = useCallback(async () => {
    if (!storeId) return;
    try {
      const [pRes, cRes] = await Promise.all([
        api.get('/products', { params: { storeId, isAvailable: true, limit: 100 } }),
        api.get('/categories'),
      ]);
      setProducts(pRes.data.data || []);
      setCategories(cRes.data.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      const matchCat = !catFilter || p.categoryId?._id === catFilter;
      const q = search.trim().toLowerCase();
      const matchQ = !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [products, catFilter, search]);

  const addToCart = (product) => {
    const avail = product.storeAvailableQty || 0;
    if (avail <= 0) return toast.error(`Out of stock for ${product.name}`);
    setCart((prev) => {
      const found = prev.find((i) => i.product._id === product._id);
      if (found) {
        if (found.qty >= avail) {
          toast.error(`Only ${avail} units available in store.`);
          return prev;
        }
        return prev.map((i) => (i.product._id === product._id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { product, qty: 1 }];
    });
  };

  const updateQty = (productId, delta) => {
    setCart((prev) =>
      prev
        .map((i) => {
          if (i.product._id !== productId) return i;
          const next = i.qty + delta;
          if (next > (i.product.storeAvailableQty || 0)) {
            toast.error('Exceeds available store inventory.');
            return i;
          }
          return { ...i, qty: next };
        })
        .filter((i) => i.qty > 0)
    );
  };

  // Preview calculation (authoritative total is always recomputed server-side)
  const totals = useMemo(() => {
    const subtotal = cart.reduce((sum, i) => sum + i.product.price * i.qty, 0);
    const discount = (subtotal * (Number(discountPercent) || 0)) / 100;
    const gst = cart.reduce((sum, i) => {
      const lineSub = i.product.price * i.qty;
      const afterDisc = lineSub * (1 - (Number(discountPercent) || 0) / 100);
      return sum + (afterDisc * i.product.gstRate) / 100;
    }, 0);
    const grand = subtotal - discount + gst;
    return { subtotal, discount, gst, grand };
  }, [cart, discountPercent]);

  const handleCheckout = async () => {
    if (!storeId) return toast.error('Select a store first.');
    if (!cart.length) return toast.error('Cart is empty.');
    setSubmitting(true);
    try {
      const { data } = await api.post('/sales', {
        storeId,
        customerName,
        customerPhone,
        discountPercent: Number(discountPercent) || 0,
        paymentMethod,
        paymentReference,
        items: cart.map((i) => ({ productId: i.product._id, quantity: i.qty })),
      });
      setReceipt(data.data);
      setCart([]);
      setDiscountPercent(0);
      setPaymentReference('');
      toast.success('Sale completed & invoice generated!');
      loadProducts();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Point of Sale (POS)"
        subtitle="Fast billing with atomic inventory deduction, GST invoicing, and royalty accrual."
        actions={
          <select value={storeId} onChange={(e) => { setStoreId(e.target.value); setCart([]); }} className="input-field !w-auto !py-2">
            {activeStores.map((s) => (
              <option key={s._id} value={s._id}>{s.name} ({s.storeCode})</option>
            ))}
          </select>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Product Grid */}
        <div className="space-y-4 lg:col-span-8">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search product name or SKU..." className="input-field pl-9" />
            </div>
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              <button onClick={() => setCatFilter('')} className={`shrink-0 rounded-xl px-3 py-2 text-xs font-semibold ${!catFilter ? 'bg-navy-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}>All</button>
              {categories.map((c) => (
                <button key={c._id} onClick={() => setCatFilter(c._id)} className={`shrink-0 rounded-xl px-3 py-2 text-xs font-semibold ${catFilter === c._id ? 'bg-navy-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}>{c.name}</button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((p) => {
              const out = (p.storeAvailableQty || 0) <= 0;
              return (
                <button
                  key={p._id}
                  onClick={() => addToCart(p)}
                  disabled={out}
                  className={`card flex flex-col justify-between p-4 text-left transition ${
                    out ? 'cursor-not-allowed opacity-50' : 'hover:border-indigo-300 hover:shadow-soft'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-[10px] font-semibold text-slate-400">{p.sku}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${out ? 'bg-rose-50 text-rose-600' : p.storeAvailableQty <= 10 ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>
                        {p.storeAvailableQty || 0} in stock
                      </span>
                    </div>
                    <h4 className="mt-2 text-sm font-bold text-slate-900">{p.name}</h4>
                    <p className="mt-0.5 text-xs text-slate-500">GST {p.gstRate}% · per {p.unit}</p>
                  </div>
                  <div className="mt-4 flex items-center justify-between">
                    <span className="text-base font-extrabold text-indigo-700">{formatCurrency(p.price)}</span>
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                      <Plus className="h-4 w-4" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Cart & Checkout */}
        <div className="lg:col-span-4">
          <div className="card sticky top-20 p-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <ShoppingCart className="h-4 w-4 text-indigo-600" /> Current Bill ({cart.reduce((s, i) => s + i.qty, 0)})
              </h3>
              {cart.length > 0 && (
                <button onClick={() => setCart([])} className="text-xs font-semibold text-rose-600 hover:underline">Clear</button>
              )}
            </div>

            <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto py-2">
              {cart.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-400">Tap a product card to add items.</p>
              ) : (
                cart.map(({ product, qty }) => (
                  <div key={product._id} className="flex items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900">{product.name}</p>
                      <p className="text-[11px] text-slate-500">{formatCurrency(product.price)} × {qty}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button onClick={() => updateQty(product._id, -1)} className="rounded-lg border border-slate-200 p-1 hover:bg-slate-50"><Minus className="h-3 w-3" /></button>
                      <span className="w-6 text-center text-xs font-bold">{qty}</span>
                      <button onClick={() => updateQty(product._id, 1)} className="rounded-lg border border-slate-200 p-1 hover:bg-slate-50"><Plus className="h-3 w-3" /></button>
                      <button onClick={() => setCart((c) => c.filter((x) => x.product._id !== product._id))} className="ml-1 rounded-lg p-1 text-rose-500 hover:bg-rose-50"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-3 border-t border-slate-100 pt-3">
              <div className="grid grid-cols-2 gap-2">
                <input className="input-field !py-2 !text-xs" value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Customer name" />
                <input className="input-field !py-2 !text-xs" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="Phone (optional)" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-semibold uppercase text-slate-500">Discount %</label>
                  <input type="number" min="0" max="50" className="input-field !py-1.5 !text-xs" value={discountPercent} onChange={(e) => setDiscountPercent(e.target.value)} />
                </div>
                <div>
                  <label className="text-[10px] font-semibold uppercase text-slate-500">Payment</label>
                  <select className="input-field !py-1.5 !text-xs" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                    <option value="UPI">UPI</option>
                    <option value="CARD">Card</option>
                    <option value="CASH">Cash</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
              </div>
              {paymentMethod !== 'CASH' && (
                <input className="input-field !py-1.5 !text-xs" value={paymentReference} onChange={(e) => setPaymentReference(e.target.value)} placeholder="UPI / Card Ref # (optional)" />
              )}

              <div className="space-y-1.5 rounded-xl bg-slate-50 p-3 text-xs">
                <div className="flex justify-between text-slate-600"><span>Subtotal</span><span>{formatCurrency(totals.subtotal)}</span></div>
                <div className="flex justify-between text-slate-600"><span>Discount ({discountPercent || 0}%)</span><span>−{formatCurrency(totals.discount)}</span></div>
                <div className="flex justify-between text-slate-600"><span>Applicable GST</span><span>{formatCurrency(totals.gst)}</span></div>
                <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-extrabold text-slate-900">
                  <span>Total Payable</span><span>{formatCurrency(totals.grand)}</span>
                </div>
              </div>

              <button onClick={handleCheckout} disabled={submitting || !cart.length} className="btn-primary w-full py-3">
                {submitting ? 'Completing Sale...' : `Complete Sale · ${formatCurrency(totals.grand)}`}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Invoice Modal */}
      <Modal open={Boolean(receipt)} onClose={() => setReceipt(null)} title="Tax Invoice Generated" subtitle={receipt?.invoice?.invoiceNumber} size="md">
        {receipt && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
              <CheckCircle2 className="h-5 w-5" /> Sale {receipt.sale.transactionId} completed! Inventory & royalty updated.
            </div>
            <div className="text-xs text-slate-600">
              <p><strong>Customer:</strong> {receipt.sale.customerName} {receipt.sale.customerPhone}</p>
              <p><strong>Date:</strong> {formatDateTime(receipt.sale.createdAt)} · <strong>Payment:</strong> {receipt.sale.paymentMethod}</p>
            </div>
            <table className="w-full divide-y divide-slate-100 text-xs">
              <thead><tr className="text-left text-slate-500"><th className="py-1.5">Item</th><th className="py-1.5 text-right">Qty</th><th className="py-1.5 text-right">GST</th><th className="py-1.5 text-right">Total</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {receipt.items.map((it) => (
                  <tr key={it._id}>
                    <td className="py-2 font-medium">{it.productName}</td>
                    <td className="py-2 text-right">{it.quantity}</td>
                    <td className="py-2 text-right">{formatCurrency(it.gstAmount)}</td>
                    <td className="py-2 text-right font-semibold">{formatCurrency(it.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="space-y-1 border-t border-slate-200 pt-3 text-xs">
              <div className="flex justify-between"><span>Subtotal</span><span>{formatCurrency(receipt.sale.subtotal)}</span></div>
              <div className="flex justify-between"><span>Discount</span><span>−{formatCurrency(receipt.sale.discountAmount)}</span></div>
              <div className="flex justify-between"><span>GST</span><span>{formatCurrency(receipt.sale.gstAmount)}</span></div>
              <div className="flex justify-between text-base font-bold text-slate-900"><span>Grand Total</span><span>{formatCurrency(receipt.sale.totalAmount)}</span></div>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => window.print()} className="btn-secondary"><Printer className="h-4 w-4" /> Print</button>
              <button onClick={() => setReceipt(null)} className="btn-primary">New Sale</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
