import mongoose from "mongoose";
import logger from "../logging/logger.js";

mongoose.set("transactionAsyncLocalStorage", true);

let supported = null;
const UNSUPPORTED = /Transaction numbers are only allowed|replica set|IllegalOperation/i;

/**
 * Çoklu koleksiyon yazmaları (içerik + revizyon) için transaction.
 * Session AsyncLocalStorage ile taşınır; içerideki Mongoose çağrıları otomatik katılır.
 * Replica set olmayan yerel Mongo'da (ve bağlantısız birim testte) düz çalışır.
 */
export const inTransaction = async (task) => {
  if (mongoose.connection.readyState !== 1 || supported === false) return task();
  try {
    const result = await mongoose.connection.transaction(task);
    supported = true;
    return result;
  } catch (error) {
    if (supported === null && UNSUPPORTED.test(error?.message ?? "")) {
      supported = false;
      logger.warn("MongoDB transaction desteklenmiyor; işlemler transaction'sız sürecek.");
      return task();
    }
    throw error;
  }
};

export default inTransaction;
