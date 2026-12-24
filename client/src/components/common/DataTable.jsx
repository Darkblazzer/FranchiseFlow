import { EmptyState } from './UI';

export const DataTable = ({ columns, rows = [], keyField = '_id', emptyTitle = 'No data available', emptyDesc, onRowClick }) => {
  if (!rows.length) {
    return <EmptyState title={emptyTitle} description={emptyDesc} />;
  }

  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-100 text-left text-sm">
          <thead className="bg-slate-50/80">
            <tr>
              {columns.map((col, idx) => (
                <th
                  key={idx}
                  className={`whitespace-nowrap px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 ${
                    col.className || ''
                  }`}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {rows.map((row, rIdx) => (
              <tr
                key={row[keyField] || rIdx}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`transition ${onRowClick ? 'cursor-pointer hover:bg-indigo-50/35' : 'hover:bg-slate-50/60'}`}
              >
                {columns.map((col, cIdx) => (
                  <td key={cIdx} className={`whitespace-nowrap px-5 py-3.5 text-slate-700 ${col.cellClass || ''}`}>
                    {col.render ? col.render(row) : row[col.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
