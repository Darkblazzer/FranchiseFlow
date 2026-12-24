import { useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { BrandLogo } from '../../components/common/BrandLogo';
import { getApiError } from '../../utils/format';

export const ForgotPasswordPage = () => {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);
  const [devToken, setDevToken] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      setDone(true);
      if (data.data?.resetToken) setDevToken(data.data.resetToken);
      toast.success('Reset instructions generated.');
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center"><Link to="/"><BrandLogo /></Link></div>
        <div className="card p-7">
          <h1 className="text-xl font-bold text-slate-900">Forgot your password?</h1>
          <p className="mt-1 text-sm text-slate-500">Enter your email to receive a password reset link.</p>
          {done ? (
            <div className="mt-5 space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              <p>If that email exists, reset instructions have been sent.</p>
              {devToken && (
                <Link to={`/reset-password?token=${devToken}`} className="block font-semibold text-indigo-700 underline">
                  Development shortcut: Reset password now →
                </Link>
              )}
            </div>
          ) : (
            <form onSubmit={submit} className="mt-5 space-y-4">
              <div>
                <label className="label">Email</label>
                <input type="email" required className="input-field" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <button type="submit" className="btn-primary w-full">Send Reset Link</button>
            </form>
          )}
          <div className="mt-5 text-center text-xs">
            <Link to="/login" className="font-semibold text-indigo-600 hover:underline">Back to sign in</Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ResetPasswordPage = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [token, setToken] = useState(params.get('token') || '');
  const [newPassword, setNewPassword] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/auth/reset-password', { token, newPassword });
      toast.success('Password reset successfully. Please sign in.');
      navigate('/login');
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center"><Link to="/"><BrandLogo /></Link></div>
        <div className="card p-7">
          <h1 className="text-xl font-bold text-slate-900">Set a new password</h1>
          <form onSubmit={submit} className="mt-5 space-y-4">
            <div>
              <label className="label">Reset Token</label>
              <input required className="input-field" value={token} onChange={(e) => setToken(e.target.value)} />
            </div>
            <div>
              <label className="label">New Password (min 8 chars)</label>
              <input type="password" required minLength={8} className="input-field" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            </div>
            <button type="submit" className="btn-primary w-full">Reset Password</button>
          </form>
        </div>
      </div>
    </div>
  );
};
