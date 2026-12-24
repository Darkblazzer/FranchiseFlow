import { useEffect, useState, useCallback } from 'react';
import { LogIn, LogOut, Calendar, Clock, CheckCircle2, AlertTriangle } from 'lucide-react';
import dayjs from 'dayjs';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader, StatCard, StatusBadge, LoadingSkeleton } from '../../components/common/UI';
import { DataTable } from '../../components/common/DataTable';
import { getApiError } from '../../utils/format';

export const AttendancePage = ({ mode = 'employee' }) => {
  const { selectedStoreId } = useAuth();
  const toast = useToast();
  const [month, setMonth] = useState(dayjs().format('YYYY-MM'));
  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState({ present: 0, late: 0, absent: 0, leave: 0, totalMinutes: 0 });
  const [todayRecord, setTodayRecord] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = { month };
      if (mode !== 'employee' && selectedStoreId) params.storeId = selectedStoreId;
      const res = await api.get('/attendance', { params });
      setRecords(res.data.data || []);
      setSummary(res.data.meta?.summary || { present: 0, late: 0, absent: 0, leave: 0, totalMinutes: 0 });
      setTodayRecord(res.data.meta?.todayRecord || null);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month, mode, selectedStoreId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleClockIn = async () => {
    try {
      await api.post('/attendance/clock-in');
      toast.success('Clocked in for today!');
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleClockOut = async () => {
    try {
      await api.post('/attendance/clock-out');
      toast.success('Clocked out successfully!');
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance"
        subtitle={mode === 'employee' ? 'Mark daily clock-in / clock-out and inspect your monthly calendar.' : 'Monitor staff punctuality and attendance across your stores.'}
        actions={
          <>
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="input-field !w-auto !py-2" />
            {mode === 'employee' && !todayRecord?.clockIn && (
              <button onClick={handleClockIn} className="btn-primary !py-2"><LogIn className="h-4 w-4" /> Clock In</button>
            )}
            {mode === 'employee' && todayRecord?.clockIn && !todayRecord?.clockOut && (
              <button onClick={handleClockOut} className="btn-danger !py-2"><LogOut className="h-4 w-4" /> Clock Out</button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard title="Present Days" value={summary.present} icon={CheckCircle2} tone="emerald" />
        <StatCard title="Late Arrivals" value={summary.late} icon={AlertTriangle} tone="amber" />
        <StatCard title="Approved Leave" value={summary.leave} icon={Calendar} tone="indigo" />
        <StatCard title="Hours Logged" value={`${(summary.totalMinutes / 60).toFixed(1)}h`} icon={Clock} tone="sky" />
      </div>

      {loading ? (
        <LoadingSkeleton />
      ) : (
        <DataTable
          rows={records}
          emptyTitle="No attendance logs for this month"
          columns={[
            { label: 'Date', render: (r) => <span className="font-mono font-semibold">{r.date}</span> },
            ...(mode !== 'employee' ? [{ label: 'Employee', render: (r) => <div><p className="font-semibold">{r.employeeId?.name}</p><p className="text-xs text-slate-400">{r.storeId?.name}</p></div> }] : []),
            { label: 'Clock In', render: (r) => (r.clockIn ? dayjs(r.clockIn).format('hh:mm A') : '—') },
            { label: 'Clock Out', render: (r) => (r.clockOut ? dayjs(r.clockOut).format('hh:mm A') : '—') },
            { label: 'Duration', render: (r) => (r.workMinutes ? `${(r.workMinutes / 60).toFixed(1)} hrs` : '—') },
            { label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
        />
      )}
    </div>
  );
};
