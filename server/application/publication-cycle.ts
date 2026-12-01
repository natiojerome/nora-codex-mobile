/** Discovery failures cannot block previously queued publication work. */
export async function runPublicationCycle(
  sync: { once(): Promise<{ failed: number }> },
  publication: { once(): Promise<boolean> },
  report: (
    event:
      | "profile_sync_failed"
      | "profile_sync_discovery_failed"
      | "shared_publication_iteration_failed",
    count: number,
  ) => void,
) {
  try {
    const { failed } = await sync.once();
    if (failed) report("profile_sync_failed", failed);
  } catch {
    report("profile_sync_discovery_failed", 1);
  }
  try {
    return await publication.once();
  } catch {
    report("shared_publication_iteration_failed", 1);
    return false;
  }
}
