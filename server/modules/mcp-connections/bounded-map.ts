/** Discovery is read-only and uses at most two of the four transport slots. */
export async function boundedMap<T, R>(
  items: readonly T[],
  work: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = [];
  for (let offset = 0; offset < items.length; offset += 2)
    results.push(
      ...(await Promise.all(items.slice(offset, offset + 2).map(work))),
    );
  return results;
}
