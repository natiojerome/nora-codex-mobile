import { AsyncLocalStorage } from "node:async_hooks";
import type { Pool } from "pg";
import type { ProfileScope } from "../../../contracts/profile-scope.js";
export class RequestProfile implements ProfileScope {
  private readonly local = new AsyncLocalStorage<string | undefined>();
  current() {
    return this.local.getStore();
  }
  run(id: string | undefined, next: () => void) {
    this.local.run(id, next);
  }
}
/** A borrowed connection keeps its request scope until reset before reuse. */
export function profilePool(pool: Pool, scope: ProfileScope): Pool {
  const connect = async () => {
    const client = await pool.connect();
    try {
      await client.query("SELECT set_config('nora.profile',$1,false)", [
        scope.current() ?? "",
      ]);
    } catch (e) {
      client.release(true);
      throw e;
    }
    let released = false;
    return new Proxy(client, {
      get(target, key) {
        if (key === "release")
          return (error?: Error | boolean) => {
            if (released) return;
            released = true;
            if (error) {
              target.release(error);
              return;
            }
            void target
              .query("SELECT set_config('nora.profile','',false)")
              .then(
                () => target.release(),
                () => target.release(true),
              );
          };
        const value = Reflect.get(target, key);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
  };
  return new Proxy(pool, {
    get(target, key) {
      if (key === "connect") return connect;
      if (key === "query")
        return async (...args: unknown[]) => {
          const client = await connect();
          try {
            return await Reflect.apply(client.query, client, args);
          } finally {
            client.release();
          }
        };
      const value = Reflect.get(target, key);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}
