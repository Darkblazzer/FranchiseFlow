import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ClipboardList, Clock, AlertCircle, LogIn, LogOut, Store } from 'lucide-react';
import dayjs from 'dayjs';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { StatCard, StatusBadge, DashboardSkeleton, ErrorState } from '../../components/common/UI';
import { formatDate, getApiError } from '../../utils/format';

export const EmployeeDashboard = () => {
  const { user, employee } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/reports/dashboard');
      setData(res.data.data);
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleClock = async (type) => {
    try {
      await api.post(`/attendance/${type}`);
      toast.success(type === 'clock-in' ? 'Clocked in!' : 'Clocked out!');
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  if (loading && !data) return <DashboardSkeleton />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const { kpis, todayAttendance, upcomingTasks } = data;

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl bg-gradient-to-r from-navy-900 to-indigo-900 p-6 text-white shadow-soft sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
            {dayjs().format('dddd, DD MMMM YYYY')}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Welcome back, {user?.name}!</h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-300">
            <Store className="h-4 w-4 text-indigo-300" /> {employee?.storeId?.name || 'Assigned Store'} · {employee?.designation}
          </p>
        </div>
        <div>
          {!todayAttendance?.clockIn ? (
            <button onClick={() => handleClock('clock-in')} className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-navy-900 shadow transition hover:bg-indigo-50">
              <LogIn className="h-4 w-4" /> Clock In Now
            </button>
          ) : !todayAttendance?.clockOut ? (
            <button onClick={() => handleClock('clock-out')} className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-5 py-2.5 text-sm font-bold text-white shadow transition hover:bg-rose-400">
              <LogOut className="h-4 w-4" /> Clock Out
            </button>
          ) : (
            <span className="inline-flex items-center gap-2 rounded-xl bg-emerald-500/20 px-4 py-2 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-400/30">
              <CheckCircle2 className="h-4 w-4" /> Shift completed today
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard title="Pending Tasks" value={kpis.pendingTasks} subtitle={`${kpis.todayTasks} due today`} icon={ClipboardList} tone="indigo" />
        <StatCard title="Completed Tasks" value={kpis.completedTasks} icon={CheckCircle2} tone="emerald" />
        <StatCard title="Present (Month)" value={kpis.presentDays} subtitle={`${kpis.lateDays} late arrival(s)`} icon={Clock} tone="sky" />
        <StatCard title="Overdue Tasks" value={kpis.overdueTasks} subtitle={`${kpis.pendingLeaves} pending leave(s)`} icon={AlertCircle} tone="rose" />
      </div>

      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h3 className="text-sm font-bold text-slate-900">Upcoming Assigned Tasks</h3>
          <Link to="/employee/tasks" className="text-xs font-semibold text-indigo-600 hover:underline">View all →</Link>
        </div>
        <div className="divide-y divide-slate-100">
          {upcomingTasks.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">All caught up! No pending tasks.</p>
          ) : (
            upcomingTasks.map((t) => (
              <div key={t._id} className="flex flex-wrap items-center justify-between gap-2 px-6 py-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{t.title}</p>
                  <p className="text-xs text-slate-500">Due: {formatDate(t.dueDate)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={t.priority} />
                  <StatusBadge status={t.status} />
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
