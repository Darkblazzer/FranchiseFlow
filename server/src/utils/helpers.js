import crypto from 'crypto';
import dayjs from 'dayjs';

export const generateCode = (prefix = 'REF', includeDate = true) => {
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  if (includeDate) {
    return `${prefix}-${dayjs().format('YYMMDD')}-${rand}`;
  }
  return `${prefix}-${rand}`;
};

export const generateSlug = (text) =>
  String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const roundMoney = (val) => Math.round((Number(val) + Number.EPSILON) * 100) / 100;

export const toCsv = (rows, columns) => {
  const escape = (val) => {
    if (val === null || val === undefined) return '';
    const str = String(val);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const header = columns.map((c) => escape(c.label)).join(',');
  const body = rows.map((row) =>
    columns
      .map((c) => {
        const value = typeof c.value === 'function' ? c.value(row) : row[c.key];
        return escape(value);
      })
      .join(',')
  );
  return [header, ...body].join('\n');
};

export const getDateRange = (query = {}) => {
  const { preset, startDate, endDate } = query;
  const now = dayjs();

  if (startDate || endDate) {
    return {
      start: startDate ? dayjs(startDate).startOf('day').toDate() : dayjs('2000-01-01').toDate(),
      end: endDate ? dayjs(endDate).endOf('day').toDate() : now.endOf('day').toDate(),
    };
  }

  switch (preset) {
    case 'today':
      return { start: now.startOf('day').toDate(), end: now.endOf('day').toDate() };
    case 'yesterday':
      return {
        start: now.subtract(1, 'day').startOf('day').toDate(),
        end: now.subtract(1, 'day').endOf('day').toDate(),
      };
    case '7d':
      return { start: now.subtract(6, 'day').startOf('day').toDate(), end: now.endOf('day').toDate() };
    case '30d':
      return { start: now.subtract(29, 'day').startOf('day').toDate(), end: now.endOf('day').toDate() };
    case 'this_month':
      return { start: now.startOf('month').toDate(), end: now.endOf('month').toDate() };
    case 'last_month': {
      const prev = now.subtract(1, 'month');
      return { start: prev.startOf('month').toDate(), end: prev.endOf('month').toDate() };
    }
    default:
      return { start: null, end: null };
  }
};
