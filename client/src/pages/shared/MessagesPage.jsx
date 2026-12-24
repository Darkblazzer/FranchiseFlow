import { useEffect, useState, useCallback } from 'react';
import { Send, Megaphone, CheckCircle2 } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader, StatusBadge, LoadingSkeleton, EmptyState } from '../../components/common/UI';
import { formatDateTime, getApiError } from '../../utils/format';

export const MessagesPage = () => {
  const { user } = useAuth();
  const toast = useToast();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    kind: user?.role === 'BRAND_OWNER' ? 'ANNOUNCEMENT' : user?.role === 'FRANCHISEE_OWNER' ? 'SUPPORT' : 'DIRECT',
    scope: user?.role === 'BRAND_OWNER' ? 'ALL_FRANCHISEES' : 'USER',
    subject: '',
    body: '',
    priority: 'NORMAL',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/messages');
      setMessages(res.data.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSend = async (e) => {
    e.preventDefault();
    try {
      await api.post('/messages', form);
      toast.success('Message sent!');
      setForm((f) => ({ ...f, subject: '', body: '' }));
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleResolve = async (id) => {
    await api.patch(`/messages/${id}/resolve`);
    toast.success('Support request resolved.');
    load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Communication & Announcements"
        subtitle="Broadcast updates, submit support requests, and message your team."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="card p-6 lg:col-span-5">
          <h3 className="text-sm font-bold text-slate-900">Compose Message</h3>
          <form onSubmit={handleSend} className="mt-4 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Type</label>
                <select className="input-field" value={form.kind} onChange={(e) => setForm((f) => ({ ...f, kind: e.target.value }))}>
                  {user?.role === 'BRAND_OWNER' && <option value="ANNOUNCEMENT">Announcement</option>}
                  <option value="DIRECT">Direct Message</option>
                  <option value="SUPPORT">Support Request</option>
                </select>
              </div>
              <div>
                <label className="label">Priority</label>
                <select className="input-field" value={form.priority} onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}>
                  <option value="NORMAL">Normal</option>
                  <option value="IMPORTANT">Important</option>
                  <option value="URGENT">Urgent</option>
                </select>
              </div>
            </div>
            <div>
              <label className="label">Subject</label>
              <input required className="input-field" value={form.subject} onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))} placeholder="Headline..." />
            </div>
            <div>
              <label className="label">Message</label>
              <textarea required rows={4} className="input-field" value={form.body} onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))} placeholder="Write your message..." />
            </div>
            <button type="submit" className="btn-primary w-full">
              <Send className="h-4 w-4" /> Send
            </button>
          </form>
        </div>

        <div className="space-y-3 lg:col-span-7">
          {loading ? (
            <LoadingSkeleton />
          ) : messages.length === 0 ? (
            <EmptyState icon={Megaphone} title="No messages yet" description="Announcements and direct messages will appear here." />
          ) : (
            messages.map((m) => (
              <div key={m._id} className="card p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={m.kind === 'ANNOUNCEMENT' ? 'DISPATCHED' : m.status} label={m.kind} />
                      <h4 className="text-sm font-bold text-slate-900">{m.subject || 'Message'}</h4>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      From <strong className="text-slate-700">{m.senderId?.name}</strong> ({m.senderRole}) · {formatDateTime(m.createdAt)}
                    </p>
                  </div>
                  {user?.role === 'BRAND_OWNER' && m.kind === 'SUPPORT' && m.status === 'OPEN' && (
                    <button onClick={() => handleResolve(m._id)} className="btn-secondary !py-1 !text-xs">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Mark Resolved
                    </button>
                  )}
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-700">{m.body}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
