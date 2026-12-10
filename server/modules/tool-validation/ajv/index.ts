import { createHash } from "node:crypto";
import type { ValidateFunction, SchemaObject } from "ajv";
import { Ajv } from "ajv";
import { Ajv2020 } from "ajv/dist/2020.js";
import { Ajv2019 } from "ajv/dist/2019.js";
import { createRequire } from "node:module";
import type { FormatsPlugin } from "ajv-formats";
const formats = createRequire(import.meta.url)("ajv-formats") as FormatsPlugin;
import type { ValidateToolArguments } from "../../../contracts/tool-capabilities.js";
/** JSON Schema validation without coercion, defaults or property removal. */
export function toolArgumentsValidator(): ValidateToolArguments {
  const options = {
    strict: false,
    allErrors: true,
    validateFormats: true,
    coerceTypes: false,
    useDefaults: false,
    removeAdditional: false,
  };
  const validators = [
    new Ajv(options),
    new Ajv2020(options),
    new Ajv2019(options),
  ];
  for (const a of validators) formats(a);
  const cache = new Map<
    string,
    {
      validate: ValidateFunction;
      ajv: Ajv | Ajv2020 | Ajv2019;
      schema: SchemaObject;
    }
  >();
  return (schema, input) => {
    try {
      const dialect = String(schema.$schema ?? "");
      const ajv =
        validators[
          dialect.includes("2020-12") ? 1 : dialect.includes("2019-09") ? 2 : 0
        ]!;
      if (schema.$async === true)
        return {
          valid: false,
          errors: ["Un contrat d’outil doit être synchrone."],
        };
      const key = createHash("sha256")
        .update(JSON.stringify(schema))
        .digest("hex");
      let entry = cache.get(key);
      if (!entry) {
        entry = { validate: ajv.compile(schema), ajv, schema };
        cache.set(key, entry);
        if (cache.size > 256) {
          const oldest = cache.keys().next().value!;
          const previous = cache.get(oldest)!;
          previous.ajv.removeSchema(previous.schema);
          cache.delete(oldest);
        }
      }
      const validate = entry.validate;
      const valid = validate(input) === true;
      return {
        valid,
        errors: valid
          ? []
          : (validate.errors ?? [])
              .slice(0, 8)
              .map((e) => (e.instancePath || "/") + ": " + e.message),
      };
    } catch {
      return {
        valid: false,
        errors: [
          "Contrat JSON Schema non pris en charge ; ne pas exécuter sans validation.",
        ],
      };
    }
  };
}
