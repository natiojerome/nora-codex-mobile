import { z } from "zod";
export const executionPolicySchema = z.enum([
  "read-only",
  "workspace-write",
  "yolo",
]);
