import mongoose from 'mongoose';
import { isTransactionSupported } from '../config/db.js';

/**
 * Runs an async callback inside a MongoDB transaction when supported (replica set / mongos).
 * Falls back cleanly to running without a session on standalone local MongoDB instances.
 */
export const withTransaction = async (fn) => {
  if (!isTransactionSupported()) {
    return fn(null);
  }

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } catch (err) {
    if (
      err?.message?.includes('Transaction numbers are only allowed on a replica set') ||
      err?.code === 20
    ) {
      return fn(null);
    }
    throw err;
  } finally {
    await session.endSession();
  }
};

export const sessionOpt = (session) => (session ? { session } : {});
