import { randomUUID } from "node:crypto";
import {
  libraryHash,
  libraryCanonical,
  libraryBytes,
  validateLibrary,
} from "../core/library.js";
import {
  LibraryFailure,
  type LibraryLocal,
  type LibraryRemote,
  type LibraryState,
  type LibraryStatus,
  type LibraryManifest,
  type LibraryArtifact,
  type LibraryJob,
  type LibraryPreview,
  type LibraryIndex,
} from "../contracts/library.js";
// One instance per authenticated profile. All operations share this admission queue.
export class AccountLibrary {
  private tail: Promise<unknown> = Promise.resolve();
  private saving = false;
  constructor(
    private readonly state: LibraryState,
    private readonly local: LibraryLocal,
    private readonly remote: LibraryRemote,
    private readonly label = "Nora",
  ) {}
  private exclusive<T>(work: () => Promise<T>): Promise<T> {
    const result = this.tail.then(work);
    this.tail = result.catch(() => undefined);
    return result;
  }
  async status(): Promise<LibraryStatus> {
    const s = await this.state.read(),
      job =
        (s.activeJob ?? s.jobs.at(-1))
          ? await this.state.readJob((s.activeJob ?? s.jobs.at(-1))!)
          : undefined;
    return {
      state:
        job?.status === "running" || job?.status === "queued"
          ? "restoring"
          : !this.remote.available()
            ? "not_connected"
            : this.saving
              ? "saving"
              : s.error
                ? "error"
                : s.dirty || s.pending
                  ? "pending"
                  : s.confirmed
                    ? "saved"
                    : "pending",
      ...(s.confirmed
        ? { lastSavedAt: s.confirmed.createdAt, lastSnapshotId: s.confirmed.id }
        : {}),
      ...(s.error ? { error: s.error } : {}),
      ...(job ? { job } : {}),
    };
  }
  close() {
    return this.tail.then(() => undefined);
  }
  async resume() {
    const s = await this.state.read();
    if (s.activeJob)
      return this.exclusive(async () =>
        this.runJob(await this.state.readJob(s.activeJob!)),
      );
  }
  async startRestore(input: Parameters<AccountLibrary["restore"]>[0]) {
    const job = await this.restore(input, false);
    void this.exclusive(() => this.runJob(job)).catch(() => undefined);
    return job;
  }
  private async collect(s: LibraryIndex, manifest?: LibraryManifest) {
    const jobs = await Promise.all(s.jobs.map((id) => this.state.readJob(id)));
    const retained = jobs
      .filter(
        (j) =>
          j.id === s.activeJob ||
          !["completed", "cancelled"].includes(j.status),
      )
      .concat(
        jobs
          .filter(
            (j) =>
              j.id !== s.activeJob &&
              ["completed", "cancelled"].includes(j.status),
          )
          .slice(-20),
      );
    s.jobs = retained.map((j) => j.id);
    const previewIds = new Set([
      ...s.previews.slice(-30),
      ...retained.map((j) => j.previewId),
    ]);
    s.previews = s.previews.filter((id) => previewIds.has(id));
    await this.state.write(s);
    const previews = await Promise.all(
      s.previews.map((id) => this.state.readPreview(id)),
    );
    const digests = new Set(
      [
        ...(manifest?.artifacts ?? []),
        ...(s.pending?.manifest.artifacts ?? []),
        ...previews.flatMap((p) => p.manifest.artifacts),
      ].flatMap((a) => a.files.map((f) => f.digest)),
    );
    await this.state.collect({
      previews: s.previews,
      jobs: s.jobs,
      digests: [...digests],
    });
  }
  sync() {
    return this.exclusive(() => this.backup());
  }
  private async backup() {
    this.saving = true;
    try {
      let s = await this.state.read();
      // An unknown publication keeps its exact operation and content across retries.
      if (s.pending) await this.publish(s);
      s = await this.state.read();
      const entries = await this.local.capture();
      if (new Set(entries.map((e) => e.key)).size !== entries.length)
        throw new LibraryFailure("INVALID");
      for (const entry of entries) s.identities[entry.key] ??= randomUUID();
      const artifacts: LibraryArtifact[] = [];
      for (const e of entries) {
        const files = [];
        for (const file of [...e.files].sort((a, b) =>
          a.path < b.path ? -1 : a.path > b.path ? 1 : 0,
        )) {
          const bytes = libraryBytes(file.base64),
            digest = libraryHash(bytes);
          await this.state.putBlob(digest, file.base64);
          files.push({ path: file.path, digest, size: bytes.length });
        }
        artifacts.push({
          id: s.identities[e.key]!,
          kind: e.kind,
          name: e.name,
          scope: e.scope,
          ...(e.projectId ? { projectId: e.projectId } : {}),
          metadata: e.metadata,
          dependencies: e.dependencies.map((key) =>
            key.startsWith("builtin:") ? key : (s.identities[key] ?? "missing"),
          ),
          files,
        });
      }
      artifacts.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
      const manifest: LibraryManifest = {
        schema: "nora-library/v1",
        artifacts,
      };
      validateLibrary(manifest);
      const digest = libraryHash(libraryCanonical(manifest));
      s.dirty = digest !== s.confirmed?.digest;
      delete s.error;
      if (s.dirty)
        s.pending = {
          operationId: randomUUID(),
          sourceLabel: this.label,
          expectedRevision: s.confirmed?.revision ?? 0,
          digest,
          manifest,
        };
      await this.state.write(s);
      if (s.pending) await this.publish(s);
      await this.collect(await this.state.read(), manifest);
      return (await this.state.read()).confirmed;
    } catch (e) {
      const s = await this.state.read();
      s.dirty = true;
      s.error = e instanceof LibraryFailure ? e.code : "UNAVAILABLE";
      await this.state.write(s);
      throw e;
    } finally {
      this.saving = false;
    }
  }
  private async publish(s: LibraryIndex) {
    const p = s.pending!;
    if (!this.remote.available())
      throw new LibraryFailure("CONNECTION_REQUIRED");
    let receipt = await this.remote.receipt(p.operationId);
    if (!receipt) {
      for (const digest of new Set(
        p.manifest.artifacts.flatMap((a) => a.files.map((f) => f.digest)),
      ))
        await this.remote.putBlob(digest, await this.state.getBlob(digest));
      receipt = await this.remote.commit({
        operationId: p.operationId,
        installationId: s.installationId,
        sourceLabel: p.sourceLabel,
        expectedRevision: p.expectedRevision,
        manifest: p.manifest,
      });
    }
    if (
      receipt.digest !== p.digest ||
      receipt.installationId !== s.installationId
    )
      throw new LibraryFailure("OUTCOME_UNKNOWN");
    s.confirmed = receipt;
    delete s.pending;
    delete s.error;
    s.dirty = false;
    await this.state.write(s);
  }
  manifest(id: string) {
    return this.remote.get(id);
  }
  async blob(snapshotId: string, digest: string) {
    const snapshot = await this.remote.get(snapshotId);
    if (
      !snapshot.manifest.artifacts.some((a) =>
        a.files.some((f) => f.digest === digest),
      )
    )
      throw new LibraryFailure("NOT_FOUND");
    const base64 = (
      await this.files({
        id: "",
        kind: "assistant",
        name: "",
        scope: "profile",
        metadata: {},
        dependencies: [],
        files: [
          snapshot.manifest.artifacts
            .flatMap((a) => a.files)
            .find((f) => f.digest === digest)!,
        ],
      })
    )[0]!.base64;
    return { digest, base64 };
  }
  job(id: string) {
    return this.state.readJob(id);
  }
  async discard() {
    return this.exclusive(async () => {
      const s = await this.state.read();
      if (s.activeJob) {
        const job = await this.state.readJob(s.activeJob);
        if (job.status !== "completed") {
          job.status = "cancelled";
          await this.state.writeJob(job);
        }
        delete s.activeJob;
        await this.state.write(s);
      }
    });
  }
  list(cursor?: string) {
    return this.remote.list(cursor);
  }
  private async files(a: LibraryArtifact) {
    const files = [];
    for (const f of a.files) {
      let base64: string;
      try {
        base64 = await this.state.getBlob(f.digest);
      } catch {
        base64 = (await this.remote.getBlob(f.digest)).base64;
        await this.state.putBlob(f.digest, base64);
      }
      const bytes = libraryBytes(base64);
      if (bytes.length !== f.size || libraryHash(bytes) !== f.digest)
        throw new LibraryFailure("INVALID");
      files.push({ path: f.path, base64 });
    }
    return files;
  }
  preview(id: string) {
    return this.exclusive(async () => {
      const snapshot = await this.remote.get(id),
        manifest = snapshot.manifest;
      validateLibrary(manifest);
      if (libraryHash(libraryCanonical(manifest)) !== snapshot.digest)
        throw new LibraryFailure("INVALID");
      const items = [];
      for (const a of manifest.artifacts)
        items.push({
          id: a.id,
          name: a.name,
          kind: a.kind,
          scope: a.scope,
          ...(a.projectId ? { projectId: a.projectId } : {}),
          ...(await this.local.inspect(a, await this.files(a))),
        });
      const s = await this.state.read();
      if (s.previews.length >= 90) await this.collect(s);
      const { manifest: _, ...summary } = snapshot;
      void _;
      const preview: LibraryPreview = {
        id: randomUUID(),
        snapshot: summary,
        manifest,
        items,
        expiresAt: new Date(Date.now() + 1800000).toISOString(),
      };
      await this.state.writePreview(preview);
      s.previews.push(preview.id);
      await this.state.write(s);
      return preview;
    });
  }
  restore(
    input: {
      id: string;
      previewId: string;
      selected: string[];
      replacements: string[];
    },
    wait = true,
  ) {
    return this.exclusive(async () => {
      const s = await this.state.read();
      if (s.jobs.includes(input.id)) {
        const job = await this.state.readJob(input.id);
        if (
          job.previewId !== input.previewId ||
          libraryCanonical(job.selected) !== libraryCanonical(input.selected) ||
          libraryCanonical(job.replacements) !==
            libraryCanonical(input.replacements)
        )
          throw new LibraryFailure("CONFLICT");
        return wait ? this.runJob(job) : job;
      }
      if (s.activeJob) {
        const active = await this.state.readJob(s.activeJob);
        if (active.status !== "completed") throw new LibraryFailure("BUSY");
      }
      const p = await this.state.readPreview(input.previewId);
      if (
        Date.parse(p.expiresAt) < Date.now() ||
        !input.selected.length ||
        new Set(input.selected).size !== input.selected.length ||
        input.replacements.some((id) => !input.selected.includes(id))
      )
        throw new LibraryFailure("INVALID");
      for (const id of input.selected) {
        const item = p.items.find((i) => i.id === id);
        if (
          !item ||
          item.action === "unavailable" ||
          (item.action === "conflict" && !input.replacements.includes(id))
        )
          throw new LibraryFailure("CONFLICT");
        for (const dep of p.manifest.artifacts.find((a) => a.id === id)!
          .dependencies)
          if (
            !dep.startsWith("builtin:") &&
            !input.selected.includes(dep) &&
            p.items.find((i) => i.id === dep)?.action !== "same"
          )
            throw new LibraryFailure("INVALID");
      }
      if (s.jobs.length >= 100) throw new LibraryFailure("LIMIT");
      const job: LibraryJob = {
        ...input,
        snapshotId: p.snapshot.id,
        status: "queued",
        createdAt: new Date().toISOString(),
        applied: [],
      };
      await this.state.writeJob(job);
      s.jobs.push(job.id);
      s.activeJob = job.id;
      await this.state.write(s);
      return wait ? this.runJob(job) : job;
    });
  }
  private async runJob(job: LibraryJob) {
    if (job.status === "completed" || job.status === "cancelled") return job;
    try {
      const p = await this.state.readPreview(job.previewId);
      // Validate and cache every resource before any local mutation.
      for (const a of p.manifest.artifacts.filter((a) =>
        job.selected.includes(a.id),
      ))
        await this.files(a);
      if (!job.checkpointId) {
        const saved = await this.backup();
        if (!saved) throw new LibraryFailure("UNAVAILABLE");
        job.checkpointId = saved.id;
        await this.state.writeJob(job);
      }
      job.status = "running";
      delete job.error;
      await this.state.writeJob(job);
      const artifacts = p.manifest.artifacts
        .filter((a) => job.selected.includes(a.id))
        .sort(
          (a, b) => (a.kind === "skill" ? 0 : 1) - (b.kind === "skill" ? 0 : 1),
        );
      for (const a of artifacts) {
        if (job.applied.some((item) => item.id === a.id)) continue;
        const item = p.items.find((i) => i.id === a.id)!;
        const restored = await this.local.restore(a, await this.files(a), {
          operationId:
            libraryHash(job.id + ":" + a.id).slice(0, 8) +
            "-" +
            libraryHash(job.id + ":" + a.id).slice(8, 12) +
            "-4" +
            libraryHash(job.id + ":" + a.id).slice(13, 16) +
            "-a" +
            libraryHash(job.id + ":" + a.id).slice(17, 20) +
            "-" +
            libraryHash(job.id + ":" + a.id).slice(20, 32),
          expectedFingerprint: item.fingerprint,
        });
        const s = await this.state.read();
        s.identities[restored.key] = a.id;
        s.dirty = true;
        await this.state.write(s);
        job.applied.push({ id: a.id, key: restored.key });
        await this.state.writeJob(job);
      }
      job.status = "completed";
      await this.state.writeJob(job);
      const s = await this.state.read();
      delete s.activeJob;
      await this.state.write(s);
      return job;
    } catch (e) {
      job.status = "failed";
      job.error = e instanceof LibraryFailure ? e.code : "UNAVAILABLE";
      await this.state.writeJob(job);
      return job;
    }
  }
}
