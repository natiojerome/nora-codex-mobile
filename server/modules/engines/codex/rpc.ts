import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
export interface RpcMessage {
  id?: string | number;
  method?: string;
  params?: unknown;
  result?: unknown;
  error?: unknown;
}
export interface RpcOptions {
  command: string;
  args: string[];
  env: NodeJS.ProcessEnv;
  cwd: string;
  timeoutMs: number;
  maxFrameBytes: number;
  uid?: number;
  gid?: number;
}
export class RpcFailure extends Error {
  constructor(readonly code: "CLOSED" | "TIMEOUT" | "PROTOCOL" | "REJECTED") {
    super("Codex transport: " + code);
  }
}
export class CodexRpc {
  private readonly process: ChildProcessWithoutNullStreams;
  private next = 0;
  private buffer = "";
  private closed = false;
  private closing = false;
  private closeWork: Promise<void> | undefined;
  private readonly pending = new Map<
    string,
    {
      resolve: (value: unknown) => void;
      reject: (error: Error) => void;
      timer: ReturnType<typeof setTimeout>;
    }
  >();
  private readonly listeners = new Set<(message: RpcMessage) => void>();
  private readonly failures = new Set<(error: Error) => void>();
  constructor(private readonly options: RpcOptions) {
    this.process = spawn(options.command, options.args, {
      env: options.env,
      cwd: options.cwd,
      stdio: ["pipe", "pipe", "pipe"],
      detached: process.platform !== "win32",
      ...(options.uid === undefined ? {} : { uid: options.uid }),
      ...(options.gid === undefined ? {} : { gid: options.gid }),
    });
    this.process.stdout.setEncoding("utf8");
    this.process.stdout.on("data", (chunk: string) => {
      this.buffer += chunk;
      let i: number;
      while ((i = this.buffer.indexOf("\n")) >= 0) {
        const line = this.buffer.slice(0, i);
        this.buffer = this.buffer.slice(i + 1);
        if (!line.trim()) continue;
        if (Buffer.byteLength(line) > options.maxFrameBytes) {
          this.fail(new RpcFailure("PROTOCOL"));
          void this.close();
          return;
        }
        let message: RpcMessage;
        try {
          const value: unknown = JSON.parse(line);
          if (!value || typeof value !== "object" || Array.isArray(value))
            throw Error();
          message = value as RpcMessage;
        } catch {
          this.fail(new RpcFailure("PROTOCOL"));
          void this.close();
          return;
        }
        if (message.method) {
          for (const listener of this.listeners) listener(message);
        } else if (message.id !== undefined) {
          const call = this.pending.get(String(message.id));
          if (!call) continue;
          clearTimeout(call.timer);
          this.pending.delete(String(message.id));
          message.error
            ? call.reject(new RpcFailure("REJECTED"))
            : call.resolve(message.result);
        }
      }
      if (Buffer.byteLength(this.buffer) > options.maxFrameBytes) {
        this.fail(new RpcFailure("PROTOCOL"));
        void this.close();
      }
    });
    // Consume diagnostics without logging provider responses, credentials or local file contents.
    this.process.stderr.on("data", () => {});
    this.process.stdin.on("error", () => this.fail(new RpcFailure("CLOSED")));
    this.process.on("error", () => this.fail(new RpcFailure("CLOSED")));
    this.process.on("close", () => {
      this.closed = true;
      this.fail(new RpcFailure("CLOSED"));
    });
  }
  onMessage(listener: (message: RpcMessage) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  onFailure(listener: (error: Error) => void) {
    this.failures.add(listener);
    return () => this.failures.delete(listener);
  }
  private fail(error: Error) {
    for (const p of this.pending.values()) {
      clearTimeout(p.timer);
      p.reject(error);
    }
    this.pending.clear();
    if (!this.closing) for (const listener of this.failures) listener(error);
  }
  notify(method: string, params?: unknown) {
    this.write({ method, ...(params === undefined ? {} : { params }) });
  }
  reply(id: string | number, result: unknown) {
    this.write({ id, result });
  }
  reject(id: string | number) {
    this.write({
      id,
      error: { code: -32601, message: "Unsupported interactive request" },
    });
  }
  private write(value: unknown) {
    if (this.closed || this.closing) throw new RpcFailure("CLOSED");
    this.process.stdin.write(JSON.stringify(value) + "\n");
  }
  call<T = unknown>(method: string, params: unknown): Promise<T> {
    const id = "nora-" + ++this.next;
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new RpcFailure("TIMEOUT"));
      }, this.options.timeoutMs);
      this.pending.set(id, {
        resolve: (value) => resolve(value as T),
        reject,
        timer,
      });
      try {
        this.write({ id, method, params });
      } catch (error) {
        clearTimeout(timer);
        this.pending.delete(id);
        reject(error);
      }
    });
  }
  close(): Promise<void> {
    if (this.closeWork) return this.closeWork;
    this.closeWork = this.stop();
    return this.closeWork;
  }
  private async stop() {
    this.closing = true;
    this.fail(new RpcFailure("CLOSED"));
    if (this.closed) return;
    const kill = (signal: NodeJS.Signals) => {
      try {
        if (process.platform !== "win32" && this.process.pid)
          process.kill(-this.process.pid, signal);
        else this.process.kill(signal);
      } catch {}
    };
    this.process.stdin.end();
    kill("SIGTERM");
    await new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        kill("SIGKILL");
        resolve();
      }, 1500);
      this.process.once("close", () => {
        clearTimeout(timer);
        resolve();
      });
    });
  }
}
