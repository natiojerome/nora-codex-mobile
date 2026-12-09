import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { DataFailure, type RemoteData } from "../../contracts/remote-data.js";
const id = z.uuid(),
  text = z.string().max(256),
  date = z.string().datetime({ offset: true });
const wallet = z.object({
  id,
  label: text,
  family: z.enum(["evm", "ed25519", "watch"]),
  addresses: z.array(z.object({ networkId: text, address: text })).max(128),
  signing: z.array(text).max(4),
});
const backup = z.object({
  id,
  revision: id,
  sourceLabel: text,
  createdAt: date,
  verifiedAt: date.nullable(),
  status: z.enum(["received", "verified"]),
  walletCount: z.number().int().nonnegative(),
  networkCount: z.number().int().nonnegative(),
  archived: z.boolean(),
  version: z.number().int().positive(),
});
const network = z.object({
  id: text,
  label: text,
  family: z.enum(["evm", "solana", "xrpl", "xpr"]),
  chainId: z.number().int().positive().optional(),
  native: z.object({ symbol: text, decimals: z.number().int() }).nullable(),
  tokens: z
    .array(
      z.object({
        address: text,
        symbol: text,
        decimals: z.number().int().optional(),
      }),
    )
    .optional(),
});
const entry = wallet.extend({
  archived: z.boolean().default(false),
  version: z.number().int().positive().default(1),
  networks: z.array(network).max(128).default([]),
  backupId: id,
  verifiedAt: date,
  sourceLabel: text,
});
const publicValue = <T extends z.ZodType>(
  schema: T,
  value: unknown,
): z.output<T> => {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new DataFailure("DATA_UNAVAILABLE");
  return parsed.data;
};
const page = <T extends z.ZodType>(item: T) =>
  z.object({
    items: z.array(item).max(50),
    nextCursor: z.string().max(256).nullable(),
  });
const pagination = {
  cursor: z.string().max(256).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
};
/** Closed, read-only public projections. Never forwards recovery envelopes. */
export function registerWallets(app: FastifyInstance, data: RemoteData) {
  app.get("/ui/wallets", async (req) =>
    publicValue(
      page(entry),
      await data.call(
        "wallets_list",
        z
          .strictObject({
            ...pagination,
            query: z.string().max(120).optional(),
            family: z.enum(["evm", "ed25519", "watch"]).optional(),
            archived: z
              .enum(["true", "false"])
              .default("false")
              .transform((v) => v === "true"),
          })
          .parse(req.query),
      ),
    ),
  );
  app.get("/ui/wallets/backups", async (req) =>
    publicValue(
      page(backup),
      await data.call(
        "wallets_backups_list",
        z
          .strictObject({
            ...pagination,
            archived: z
              .enum(["true", "false"])
              .default("false")
              .transform((v) => v === "true"),
          })
          .parse(req.query),
      ),
    ),
  );
  app.get("/ui/wallets/:id/assets", async (req) =>
    publicValue(
      z.object({
        walletId: id,
        networks: z
          .array(
            z.object({
              networkId: text,
              networkLabel: text,
              status: z.enum(["available", "stale", "unavailable"]),
              observedAt: date.nullable(),
              coverage: z.string().max(600),
              error: z.string().max(300).optional(),
              assets: z
                .array(
                  z.object({
                    usd: z
                      .object({
                        price: z
                          .string()
                          .max(600)
                          .regex(/^\d+(?:\.\d+)?$/),
                        value: z
                          .string()
                          .max(1200)
                          .regex(/^-?\d+(?:\.\d+)?$/),
                        source: z.literal("DefiLlama"),
                        asOf: date,
                      })
                      .nullable()
                      .optional(),
                    id: text,
                    symbol: text,
                    raw: z
                      .string()
                      .max(256)
                      .regex(/^-?\d+$/),
                    decimals: z.number().int().min(0).max(255),
                    amount: z
                      .string()
                      .max(600)
                      .regex(/^-?\d+(?:\.\d+)?$/),
                  }),
                )
                .max(2000),
            }),
          )
          .max(128),
      }),
      await data.call("wallets_assets", {
        ...z.object({ id }).parse(req.params),
        ...z
          .strictObject({
            networkId: z.string().min(1).max(120).optional(),
            refresh: z
              .enum(["true", "false"])
              .default("false")
              .transform((v) => v === "true"),
          })
          .parse(req.query),
      }),
    ),
  );
  const backupDetail = backup.extend({
    catalogue: z.object({
      wallets: z.array(wallet).max(256),
      networks: z.array(network).max(128),
    }),
  });
  app.get("/ui/wallets/backups/:id", async (req) =>
    publicValue(
      backupDetail,
      await data.call("wallets_backup_get", z.object({ id }).parse(req.params)),
    ),
  );
  app.get("/ui/wallets/:id", async (req) =>
    publicValue(
      entry,
      await data.call("wallets_get", z.object({ id }).parse(req.params)),
    ),
  );
}
