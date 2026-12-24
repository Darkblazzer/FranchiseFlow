import mongoose from 'mongoose';
import { env } from './env.js';

let supportsTransactions = false;

export const isTransactionSupported = () => supportsTransactions;

export const connectDB = async (uri = env.mongoUri) => {
  mongoose.set('strictQuery', true);
  const conn = await mongoose.connect(uri);

  try {
    const admin = mongoose.connection.db.admin();
    const hello = await admin.command({ hello: 1 });
    supportsTransactions = Boolean(hello.setName || hello.msg === 'isdbgrid');
  } catch {
    supportsTransactions = false;
  }

  if (env.nodeEnv !== 'test') {
    console.log(
      `[DB] Connected to MongoDB (${conn.connection.host}/${conn.connection.name}) | Transactions: ${supportsTransactions ? 'ENABLED' : 'FALLBACK'}`
    );
  }

  return conn;
};

export const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};
