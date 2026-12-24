import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Archive, Tag } from 'lucide-react';
import { api } from '../../services/api';
import { PageHeader, StatusBadge, LoadingSkeleton } from '../../components/common/UI';
import { DataTable } from '../../components/common/DataTable';
import { Modal } from '../../components/common/Modal';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, getApiError } from '../../utils/format';

const EMPTY = { sku: '', name: '', categoryId: '', price: '', wholesalePrice: '', gstRate: 18, unit: 'pcs', lowStockThreshold: 10, initialStock: 50, description: '', isAvailable: true };

export const ProductsPage = () => {
  const toast = useToast();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [catModal, setCatModal] = useState(false);
  const [catName, setCatName] = useState('');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [imageFile, setImageFile] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, cRes] = await Promise.all([
        api.get('/products', { params: search ? { search } : {} }),
        api.get('/categories'),
      ]);
      setProducts(pRes.data.data || []);
      setCategories(cRes.data.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        if (editing && k === 'initialStock') return;
        fd.append(k, String(v));
      });
      if (imageFile) fd.append('image', imageFile);

      if (editing) {
        await api.patch(`/products/${editing._id}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
        toast.success('Product updated.');
      } else {
        await api.post('/products', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
        toast.success('Product added to central catalog.');
      }
      setModalOpen(false);
      setEditing(null);
      setImageFile(null);
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleArchive = async (id) => {
    if (!window.confirm('Archive this product? It will no longer be orderable.')) return;
    try {
      await api.delete(`/products/${id}`);
      toast.success('Product archived.');
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleAddCategory = async (e) => {
    e.preventDefault();
    try {
      await api.post('/categories', { name: catName });
      toast.success('Category created.');
      setCatName('');
      setCatModal(false);
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Central Product Catalog"
        subtitle="Control SKUs, retail & wholesale pricing, GST slabs, and product availability."
        actions={
          <>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or SKU..."
              className="input-field !w-52 !py-2"
            />
            <button onClick={() => setCatModal(true)} className="btn-secondary !py-2">
              <Tag className="h-4 w-4" /> New Category
            </button>
            <button
              onClick={() => {
                setEditing(null);
                setForm({ ...EMPTY, categoryId: categories[0]?._id || '' });
                setImageFile(null);
                setModalOpen(true);
              }}
              className="btn-primary !py-2"
            >
              <Plus className="h-4 w-4" /> Add Product
            </button>
          </>
        }
      />

      {loading ? (
        <LoadingSkeleton />
      ) : (
        <DataTable
          rows={products}
          columns={[
            {
              label: 'Product',
              render: (r) => (
                <div className="flex items-center gap-3">
                  {r.imageUrl ? (
                    <img src={r.imageUrl} alt={r.name} className="h-10 w-10 rounded-lg object-cover ring-1 ring-slate-200" />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-xs font-bold text-indigo-600">
                      {r.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <p className="font-semibold text-slate-900">{r.name}</p>
                    <p className="font-mono text-[11px] text-slate-500">{r.sku} · {r.categoryId?.name}</p>
                  </div>
                </div>
              ),
            },
            { label: 'Retail Price', render: (r) => formatCurrency(r.price) },
            { label: 'Wholesale', render: (r) => formatCurrency(r.wholesalePrice) },
            { label: 'GST', render: (r) => `${r.gstRate}%` },
            { label: 'WH Stock', render: (r) => <span className={`font-semibold ${r.warehouseAvailableQty <= 20 ? 'text-rose-600' : 'text-slate-900'}`}>{r.warehouseAvailableQty} {r.unit}</span> },
            { label: 'Status', render: (r) => <StatusBadge status={r.isAvailable ? 'ACTIVE' : 'INACTIVE'} label={r.isAvailable ? 'Available' : 'Hidden'} /> },
            {
              label: 'Actions',
              render: (r) => (
                <div className="flex gap-1.5">
                  <button
                    onClick={() => {
                      setEditing(r);
                      setForm({
                        sku: r.sku,
                        name: r.name,
                        categoryId: r.categoryId?._id || '',
                        price: r.price,
                        wholesalePrice: r.wholesalePrice,
                        gstRate: r.gstRate,
                        unit: r.unit,
                        lowStockThreshold: r.lowStockThreshold,
                        description: r.description || '',
                        isAvailable: r.isAvailable,
                      });
                      setModalOpen(true);
                    }}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button onClick={() => handleArchive(r._id)} className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600">
                    <Archive className="h-4 w-4" />
                  </button>
                </div>
              ),
            },
          ]}
        />
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit ${editing.sku}` : 'Add Catalog Product'} size="lg">
        <form onSubmit={handleSaveProduct} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div><label className="label">SKU</label><input required className="input-field" value={form.sku} onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))} /></div>
            <div className="sm:col-span-2"><label className="label">Product Name</label><input required className="input-field" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="label">Category</label>
              <select required className="input-field" value={form.categoryId} onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}>
                <option value="">Select category...</option>
                {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </div>
            <div><label className="label">Retail Price (INR)</label><input type="number" step="0.01" required className="input-field" value={form.price} onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))} /></div>
            <div><label className="label">Wholesale Price (INR)</label><input type="number" step="0.01" className="input-field" value={form.wholesalePrice} onChange={(e) => setForm((f) => ({ ...f, wholesalePrice: e.target.value }))} /></div>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div><label className="label">GST (%)</label><input type="number" min="0" max="28" className="input-field" value={form.gstRate} onChange={(e) => setForm((f) => ({ ...f, gstRate: e.target.value }))} /></div>
            <div><label className="label">Unit</label><input className="input-field" value={form.unit} onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value }))} /></div>
            <div><label className="label">Low Stock Alert</label><input type="number" min="0" className="input-field" value={form.lowStockThreshold} onChange={(e) => setForm((f) => ({ ...f, lowStockThreshold: e.target.value }))} /></div>
            {!editing && (
              <div><label className="label">Opening WH Stock</label><input type="number" min="0" className="input-field" value={form.initialStock} onChange={(e) => setForm((f) => ({ ...f, initialStock: e.target.value }))} /></div>
            )}
          </div>
          <div>
            <label className="label">Product Image (optional)</label>
            <input type="file" accept="image/*" className="input-field" onChange={(e) => setImageFile(e.target.files?.[0] || null)} />
          </div>
          <div><label className="label">Description</label><textarea rows={2} className="input-field" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} /></div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={form.isAvailable} onChange={(e) => setForm((f) => ({ ...f, isAvailable: e.target.checked }))} />
            Available for franchisee ordering & POS
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">{editing ? 'Update Product' : 'Create Product'}</button>
          </div>
        </form>
      </Modal>

      <Modal open={catModal} onClose={() => setCatModal(false)} title="Create Product Category" size="sm">
        <form onSubmit={handleAddCategory} className="space-y-4">
          <div><label className="label">Category Name</label><input required className="input-field" value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="e.g. Seasonal Specials" /></div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCatModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Create</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
