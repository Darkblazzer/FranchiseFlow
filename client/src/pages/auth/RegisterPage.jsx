import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { CheckCircle2, ArrowLeft } from 'lucide-react';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { BrandLogo } from '../../components/common/BrandLogo';
import { getApiError } from '../../utils/format';

export const RegisterPage = () => {
  const toast = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [submittedApp, setSubmittedApp] = useState(null);

  const { register, handleSubmit, formState: { errors } } = useForm();

  const onSubmit = async (values) => {
    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/register-franchise', values);
      setSubmittedApp(data.data.application);
      toast.success('Application submitted successfully!');
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-2xl">
        <div className="mb-8 flex items-center justify-between">
          <Link to="/"><BrandLogo /></Link>
          <Link to="/login" className="btn-secondary !py-2">
            <ArrowLeft className="h-4 w-4" /> Back to login
          </Link>
        </div>

        <div className="card p-7 sm:p-9">
          {submittedApp ? (
            <div className="py-8 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h2 className="mt-4 text-2xl font-bold text-slate-900">Application Submitted!</h2>
              <p className="mt-2 text-sm text-slate-600">
                Reference <span className="font-semibold text-slate-900">{submittedApp.applicationNumber}</span> for{' '}
                <span className="font-semibold">{submittedApp.businessName}</span> is now{' '}
                <span className="font-semibold text-amber-600">PENDING</span> brand owner review.
              </p>
              <p className="mt-2 text-xs text-slate-500">
                Once approved, you can sign in immediately with the email and password you registered.
              </p>
              <Link to="/login" className="btn-primary mt-6">Go to Login</Link>
            </div>
          ) : (
            <>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">Apply for a Franchise</h1>
              <p className="mt-1 text-sm text-slate-500">
                Public registration submits a franchise application for brand owner verification.
              </p>

              <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label">Owner Full Name</label>
                    <input className="input-field" {...register('ownerName', { required: true })} placeholder="Full name" />
                    {errors.ownerName && <p className="mt-1 text-xs text-rose-600">Required</p>}
                  </div>
                  <div>
                    <label className="label">Business / Franchise Name</label>
                    <input className="input-field" {...register('businessName', { required: true })} placeholder="e.g. Horizon Foods LLP" />
                    {errors.businessName && <p className="mt-1 text-xs text-rose-600">Required</p>}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label">Email Address</label>
                    <input type="email" className="input-field" {...register('email', { required: true })} placeholder="owner@business.com" />
                  </div>
                  <div>
                    <label className="label">Phone Number</label>
                    <input className="input-field" {...register('phone', { required: true })} placeholder="+91 98XXXXXXXX" />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label">Password (min 8 chars)</label>
                    <input type="password" className="input-field" {...register('password', { required: true, minLength: 8 })} placeholder="Create a strong password" />
                  </div>
                  <div>
                    <label className="label">Investment Budget (INR)</label>
                    <input type="number" className="input-field" {...register('investmentBudget')} placeholder="e.g. 2500000" />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label">City</label>
                    <input className="input-field" {...register('city', { required: true })} placeholder="City" />
                  </div>
                  <div>
                    <label className="label">State</label>
                    <input className="input-field" {...register('state', { required: true })} placeholder="State" />
                  </div>
                </div>

                <div>
                  <label className="label">Proposed Outlet Address</label>
                  <input className="input-field" {...register('proposedAddress', { required: true })} placeholder="Street address, landmark" />
                </div>

                <div>
                  <label className="label">Prior Retail / Business Experience</label>
                  <textarea rows={3} className="input-field" {...register('experienceSummary')} placeholder="Briefly share your relevant experience..." />
                </div>

                <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
                  {submitting ? 'Submitting application...' : 'Submit Franchise Application'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
