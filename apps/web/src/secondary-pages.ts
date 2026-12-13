import type { Screen } from "./catalog.js";
import { route } from "./router.js";
type Wallets = typeof import("./wallets.js");
type Private = typeof import("./private-values.js");
let wallets: Wallets | undefined, privateValues: Private | undefined;
export async function prepareWallets(id: string, render: () => void) {
  if (["S157", "S158"].includes(id)) wallets ??= await import("./wallets.js");
  if (id === route().id) await wallets?.prepareWallets(id, render);
}
export async function preparePrivateValues(id: string, render: () => void) {
  if (["S159", "S160"].includes(id))
    privateValues ??= await import("./private-values.js");
  if (id === route().id) await privateValues?.preparePrivateValues(id, render);
}
const pending = '<p role="status">Ouverture…</p>';
export const privateValuesPage = (meta: Screen) =>
  privateValues?.privateValuesPage(meta) ?? pending;
export const walletsPage = (meta: Screen) =>
  wallets?.walletsPage(meta) ?? pending;
export const resetWallets = () => wallets?.resetWallets();
export const resetPrivateValues = () => privateValues?.resetPrivateValues();
export const walletsAction = async (
  ...args: Parameters<Wallets["walletsAction"]>
) => wallets?.walletsAction(...args);
export const walletsSubmit = async (
  ...args: Parameters<Wallets["walletsSubmit"]>
) => wallets?.walletsSubmit(...args);
export const privateValuesAction = async (
  ...args: Parameters<Private["privateValuesAction"]>
) => privateValues?.privateValuesAction(...args);
export const privateValuesSubmit = async (
  ...args: Parameters<Private["privateValuesSubmit"]>
) => privateValues?.privateValuesSubmit(...args);
