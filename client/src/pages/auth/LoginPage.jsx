import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useAuth, ROLE_HOME } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { BrandLogo } from '../../components/common/BrandLogo';
import { getApiError } from '../../utils/format';

const DEMO_ACCOUNTS = [
  { label: 'Brand Owner', email: 'admin@franchiseflow.erp', pass: 'Admin@123' },
  { label: 'Franchisee A', email: 'owner.a@franchiseflow.erp', pass: 'Owner@123' },
  { label: 'Employee A1', email: 'employee.a1@franchiseflow.erp', pass: 'Employee@123' },
];

export const LoginPage = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const { register, handleSubmit, setValue, formState: { errors } } = useForm({
    defaultValues: { email: '', password: '', rememberMe: true },
  });

  const onSubmit = async (values) => {
    setSubmitting(true);
    try {
      const user = await login(values);
      toast.success(`Welcome back, ${user.name}!`);
      navigate(ROLE_HOME[user.role] || '/');
    } catch (err) {
      toast.error(getApiError(err, 'Invalid credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-12">
      {/* Left Brand Panel */}
      <div className="hidden flex-col justify-between bg-navy-900 p-10 text-white lg:col-span-5 lg:flex">
        <Link to="/">
          <BrandLogo dark />
        </Link>
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-indigo-200">
            <ShieldCheck className="h-3.5 w-3.5" /> Multi-Tenant RBAC Protected
          </span>
          <h1 className="mt-5 text-3xl font-bold leading-tight tracking-tight">
            One unified command center for HQ, franchisees, and store teams.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            Real-time POS sales, warehouse-to-store purchase orders, GST-excluded royalty ledgers, and staff attendance — isolated per tenant.
          </p>
        </div>
        <p className="text-xs text-slate-400">FranchiseFlow ERP · MongoDB · Express · React · Node.js</p>
      </div>

      {/* Right Form */}
      <div className="flex flex-col items-center justify-center bg-slate-50 p-6 sm:p-10 lg:col-span-7">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Link to="/">
              <BrandLogo />
            </Link>
          </div>
          <div className="card p-7 sm:p-8">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">Sign in to workspace</h2>
            <p className="mt-1 text-sm text-slate-500">Enter your credentials to access your role dashboard.</p>

            <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
              <div>
                <label htmlFor="login-email" className="label">Email Address</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="off"
                    className="input-field pl-10"
                    placeholder="name@company.com"
                    {...register('email', { required: 'Email is required' })}
                  />
                </div>
                {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="login-password" className="label !mb-0">Password</label>
                  <Link to="/forgot-password" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700">
                    Forgot password?
                  </Link>
                </div>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="login-password"
                    type={showPw ? 'text' : 'password'}
                    autoComplete="current-password"
                    className="input-field pl-10 pr-10"
                    placeholder="••••••••"
                    {...register('password', { required: 'Password is required' })}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>}
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-600">
                <input type="checkbox" className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" {...register('rememberMe')} />
                Remember me on this device
              </label>

              <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
                {submitting ? 'Signing in...' : 'Sign In'} <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {/* Quick demo fillers */}
            <div className="mt-6 border-t border-slate-100 pt-5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Quick-fill seeded demo accounts</p>
              <div className="mt-2.5 grid grid-cols-3 gap-2">
                {DEMO_ACCOUNTS.map((d) => (
                  <button
                    key={d.email}
                    type="button"
                    onClick={() => {
                      setValue('email', d.email);
                      setValue('password', d.pass);
                    }}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <p className="mt-6 text-center text-sm text-slate-600">
            Want to open a franchise outlet?{' '}
            <Link to="/register" className="font-semibold text-indigo-600 hover:text-indigo-700">
              Submit an application
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
