import { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { PageHeader, StatusBadge, LoadingSkeleton } from '../../components/common/UI';
import { DataTable } from '../../components/common/DataTable';
import { formatDateTime } from '../../utils/format';

export const AuditLogsPage = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/audit-logs').then((res) => setLogs(res.data.data || [])).finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <PageHeader title="Audit Logs" subtitle="Immutable chronological trail of security and operational events." />
      {loading ? (
        <LoadingSkeleton />
      ) : (
        <DataTable
          rows={logs}
          columns={[
            { label: 'Timestamp', render: (r) => formatDateTime(r.createdAt) },
            { label: 'Actor', render: (r) => <div><p className="font-semibold text-xs">{r.actorEmail || 'System'}</p><p className="text-[11px] text-slate-400">{r.actorRole}</p></div> },
            { label: 'Action', render: (r) => <StatusBadge status="IN_PROGRESS" label={r.action} /> },
            { label: 'Resource', key: 'resourceType' },
            { label: 'Summary', key: 'summary', cellClass: '!whitespace-normal max-w-md text-xs' },
          ]}
        />
      )}
    </div>
  );
};
