import { Layers } from 'lucide-react';

export const BrandLogo = ({ dark = false, collapsed = false }) => (
  <div className="flex items-center gap-2.5">
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm">
      <Layers className="h-5 w-5" />
    </div>
    {!collapsed && (
      <div className="leading-none">
        <span className={`text-[15px] font-bold tracking-tight ${dark ? 'text-white' : 'text-slate-900'}`}>
          Franchise<span className={dark ? 'text-indigo-400' : 'text-indigo-600'}>Flow</span>
        </span>
        <p className={`mt-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
          Enterprise ERP
        </p>
      </div>
    )}
  </div>
);
