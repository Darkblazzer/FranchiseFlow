import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';

dayjs.extend(relativeTime);

export const formatCurrency = (val = 0) => {
  const num = Number(val) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(num);
};

export const formatNumber = (val = 0) => new Intl.NumberFormat('en-IN').format(Number(val) || 0);

export const formatDate = (date, fmt = 'DD MMM YYYY') => (date ? dayjs(date).format(fmt) : '—');

export const formatDateTime = (date) => (date ? dayjs(date).format('DD MMM YYYY, hh:mm A') : '—');

export const formatRelative = (date) => (date ? dayjs(date).fromNow() : '');

export const getApiError = (err, fallback = 'Something went wrong. Please try again.') => {
  if (err?.response?.data?.details?.length) {
    return err.response.data.details.map((d) => `${d.field ? d.field + ': ' : ''}${d.message}`).join(' · ');
  }
  return err?.response?.data?.message || err?.message || fallback;
};

export const downloadBlob = (data, filename, mime = 'text/csv') => {
  const blob = new Blob([data], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};
