/** Bound independent reads within one verification pass. Every started read
 * settles before returning or refusing; callers still run each later pass. */
export async function readSourceBatches<T, R>(items: readonly T[], read: (item: T) => Promise<R>): Promise<R[]> {
  const values: R[] = [];
  for (let offset = 0; offset < items.length; offset += 4) {
    const batch = await Promise.allSettled(items.slice(offset, offset + 4).map(item => Promise.resolve().then(() => read(item))));
    for (const result of batch) {
      if (result.status === "rejected") throw result.reason;
      values.push(result.value);
    }
  }
  return values;
}
