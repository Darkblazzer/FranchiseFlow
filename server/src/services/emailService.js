import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let transporter = null;

const getTransporter = () => {
  if (transporter) return transporter;
  if (env.smtp.host && env.smtp.user) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.port === 465,
      auth: { user: env.smtp.user, pass: env.smtp.pass },
    });
  }
  return transporter;
};

export const sendEmail = async ({ to, subject, text, html }) => {
  const tx = getTransporter();
  if (!tx) {
    if (env.nodeEnv !== 'test') {
      console.log(`[EMAIL:DEV] To: ${to} | Subject: ${subject}`);
    }
    return { mocked: true };
  }
  return tx.sendMail({ from: env.smtp.from, to, subject, text, html });
};
