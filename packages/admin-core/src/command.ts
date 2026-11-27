import { execFile } from "node:child_process";
import { AdminError } from "./errors.js";
export type Command = (
  program: string,
  args: readonly string[],
) => Promise<string>;
// Only operator-owned adapters call this function, never a tool's raw arguments.
export const command: Command = (program, args) =>
  new Promise((resolve, reject) => {
    execFile(
      program,
      [...args],
      {
        encoding: "utf8",
        timeout: 5000,
        maxBuffer: 1024 * 1024,
        env: { PATH: "/usr/sbin:/usr/bin:/sbin:/bin", LANG: "C", LC_ALL: "C" },
        windowsHide: true,
      },
      (error, stdout) => {
        if (!error) return resolve(stdout);
        const code = (error as NodeJS.ErrnoException).code;
        reject(
          new AdminError(
            code === "EACCES" || code === "EPERM"
              ? "PERMISSION_DENIED"
              : "UNAVAILABLE",
            "Observation command failed; check the installed service. No command diagnostics are exposed.",
          ),
        );
      },
    );
  });
