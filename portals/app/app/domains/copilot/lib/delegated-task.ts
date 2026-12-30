import type { BusinessForm } from "./business-form";
import type { TaskObject } from "./task-contract";
/** Only a fresh human execution request may dispatch its newly prepared forms.
 * Analysis, quoted material, restored drafts and new unbound targets stay private. */
export function delegatedTaskScope(question: string, form: BusinessForm, targets: readonly TaskObject[]): boolean {
  const text = question.normalize("NFKC").trim();
  if (!text || text.length > 4000 || /["\u201c\u201d]|(?:\u4e0d\u8981|\u5148\u4e0d|\u5148\u522b|\u522b\u4fdd\u5b58|\u8349\u7a3f|\u5982\u679c|\u600e\u4e48|\u5982\u4f55|\u539f\u6587|\u6750\u6599|do not|don't|draft only|\bif\b|\bhow\b)/i.test(text)) return false;
  if (!/^(?:\u8bf7)?(?:\u6267\u884c|\u5904\u7406|\u843d\u5b9e|\u66f4\u65b0|\u8865\u5168|\u7ef4\u62a4)|^(?:please\s+)?(?:execute|carry out|update|complete)\b/i.test(text)) return false;
  if (!form.targetId || form.manualFields.length) return false;
  return targets.some(target => target.id === form.targetId && target.kind === form.module);
}
