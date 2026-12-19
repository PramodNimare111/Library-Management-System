/*
 * Tiny in-process keyed mutex. Serialises operations for the same borrower,
 * book or request so check-then-write limits cannot race in a single Node
 * process (the app is deployed as one Render web service).
 */
const tails = new Map();

export const withLock = async (key, fn) => {
  const previous = tails.get(key) || Promise.resolve();
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const tail = previous.then(() => gate);
  tails.set(key, tail);
  await previous;
  try {
    return await fn();
  } finally {
    release();
    if (tails.get(key) === tail) {
      tails.delete(key);
    }
  }
};

export const withUserLock = (userId, fn) => withLock(`user:${userId}`, fn);
export const withBookLock = (bookId, fn) => withLock(`book:${bookId}`, fn);
export const withTransactionLock = (transactionId, fn) =>
  withLock(`txn:${transactionId}`, fn);
