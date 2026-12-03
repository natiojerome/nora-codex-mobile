import type { DataMethod } from "../../../contracts/remote-data.js";
export const writes = new Set<DataMethod>([
  "conversations_update",
  "conversations_create",
  "conversations_append",
  "conversations_turn_start",
  "conversations_turn_finish",
  "memory_create",
  "memory_update",
  "memory_forget",
  "projects_create",
  "projects_update",
  "projects_item_create",
  "projects_item_update",
]);
export { dataMethods as known } from "../../../contracts/remote-data.js";
