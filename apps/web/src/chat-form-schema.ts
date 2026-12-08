export interface ChatOption {
  id: string;
  label: string;
  description?: string;
}
export interface ChatQuestion {
  id: string;
  label: string;
  description?: string;
  type: "single" | "multiple" | "text";
  required: boolean;
  options: ChatOption[];
  minSelections: number;
  maxSelections: number;
  maxLength: number;
  placeholder: string;
}
export interface ChatForm {
  requestId: string;
  title: string;
  description: string;
  submitLabel: string;
  questions: ChatQuestion[];
}
const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown, max: number) =>
  typeof v === "string" && v.length <= max ? v.trim() : "";
const id = (v: unknown) =>
  typeof v === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(v) ? v : "";
export function parseChatForm(source: string): ChatForm | null {
  try {
    const v: unknown = JSON.parse(source);
    if (
      !record(v) ||
      !id(v.requestId) ||
      !text(v.title, 120) ||
      !Array.isArray(v.questions) ||
      !v.questions.length ||
      v.questions.length > 5
    )
      return null;
    const questions: ChatQuestion[] = [];
    for (const q of v.questions) {
      if (
        !record(q) ||
        !id(q.id) ||
        !text(q.label, 180) ||
        !["single", "multiple", "text"].includes(String(q.type))
      )
        return null;
      const options: ChatOption[] = [];
      if (q.type !== "text") {
        if (
          !Array.isArray(q.options) ||
          q.options.length < 2 ||
          q.options.length > 8
        )
          return null;
        for (const o of q.options) {
          if (!record(o) || !id(o.id) || !text(o.label, 100)) return null;
          options.push({
            id: id(o.id),
            label: text(o.label, 100),
            description: text(o.description, 220),
          });
        }
        if (new Set(options.map((o) => o.id)).size !== options.length)
          return null;
      }
      const required = q.required !== false;
      const min =
        q.type === "multiple" ? (q.minSelections ?? (required ? 1 : 0)) : 0;
      const max =
        q.type === "multiple" ? (q.maxSelections ?? options.length) : 1;
      const length = q.maxLength ?? 300;
      if (
        !Number.isInteger(min) ||
        !Number.isInteger(max) ||
        Number(min) < 0 ||
        Number(max) < 1 ||
        Number(min) > Number(max) ||
        (q.type === "multiple" && Number(max) > options.length) ||
        !Number.isInteger(length) ||
        Number(length) < 1 ||
        Number(length) > 1000
      )
        return null;
      questions.push({
        id: id(q.id),
        label: text(q.label, 180),
        description: text(q.description, 300),
        type: q.type as ChatQuestion["type"],
        required,
        options,
        minSelections: Number(min),
        maxSelections: Number(max),
        maxLength: Number(length),
        placeholder: text(q.placeholder, 120),
      });
    }
    if (new Set(questions.map((q) => q.id)).size !== questions.length)
      return null;
    return {
      requestId: id(v.requestId),
      title: text(v.title, 120),
      description: text(v.description, 500),
      submitLabel: text(v.submitLabel, 40) || "Envoyer",
      questions,
    };
  } catch {
    return null;
  }
}
export function validateChatAnswers(
  form: ChatForm,
  answers: Record<string, string[]>,
): string | null {
  for (const q of form.questions) {
    const a = Object.hasOwn(answers, q.id) ? answers[q.id]! : [];
    if (!Array.isArray(a) || a.some((v) => typeof v !== "string"))
      return `Vérifie « ${q.label} ».`;
    if (q.type === "text") {
      if (
        a.length > 1 ||
        (q.required && !a[0]?.trim()) ||
        (a[0]?.length ?? 0) > q.maxLength
      )
        return `Vérifie « ${q.label} ».`;
    } else if (
      new Set(a).size !== a.length ||
      a.some((v) => !q.options.some((o) => o.id === v)) ||
      (q.type === "single" &&
        (a.length > 1 || (q.required && a.length !== 1))) ||
      (q.type === "multiple" &&
        (a.length < q.minSelections ||
          a.length > q.maxSelections ||
          (q.required && !a.length)))
    )
      return `Vérifie « ${q.label} »${q.type === "multiple" ? ` (${q.minSelections} à ${q.maxSelections} choix)` : ""}.`;
  }
  return null;
}
export const responseMarker = (mission: string, request: string) =>
  `<!-- nora-interaction-response:${mission}:${request} -->`;
