import type { Pool } from "pg";
import { VoiceFailure } from "../../../contracts/voice.js";
/** Same gate as claims: one bounded voice capture excludes backing runs. */
export async function reserveVoice(pool: Pool) {
  const client = await pool.connect();
  const lost = new AbortController();
  let locked = false,
    released = false,
    broken = false;
  const failed = () => {
    broken = true;
    lost.abort();
  };
  client.on("error", failed);
  const release = async () => {
    if (released) return;
    released = true;
    let destroy = broken;
    try {
      if (locked && !broken)
        await client.query(
          "SELECT pg_advisory_unlock(hashtextextended('nora-runtime-queue-v1',0))",
        );
    } catch (error) {
      destroy = true;
      throw error;
    } finally {
      client.removeListener("error", failed);
      client.release(destroy);
    }
  };
  try {
    locked = (
      await client.query(
        "SELECT pg_try_advisory_lock(hashtextextended('nora-runtime-queue-v1',0)) AS locked",
      )
    ).rows[0].locked;
    if (
      !locked ||
      (
        await client.query(
          "SELECT EXISTS(SELECT 1 FROM nora_runtime.missions WHERE status IN ('queued','running')) AS busy",
        )
      ).rows[0].busy
    )
      throw new VoiceFailure("VOICE_BUSY");
    return { release, lost: lost.signal };
  } catch (error) {
    await release();
    throw error;
  }
}
