import type { ActionId } from "../../../authz/actions";
import type { CreationModule } from "./direct-creation";
export const targetOperation = <M extends CreationModule, P extends ActionId>(module:M, permission:P, fields:readonly string[]=[], required:readonly string[]=[]) => ({module,permission,fields,required,target:true as const});
import { readOperationParameters } from "./planning-operation";
interface Definition { readonly module: string; readonly fields: readonly string[] }
export function namedOperationIntent<D extends Record<string, Definition>>(input: string, perform: boolean, definitions: D, phrases: Record<string, keyof D & string>, edits: Record<string, readonly [keyof D & string, Record<string, string>]>) {
  const [head = "", ...tail] = input.split(/[;\n]/), text = head.trim();
  const build = (key: keyof D & string, ref: string, field?: string, value?: string) => {
    const spec = definitions[key]!, fields = readOperationParameters(tail.join(";"),spec.fields);
    if (!ref || ref.length > 255 || !fields || /[,?\uff1f]|(?:\u7136\u540e|\u540c\u65f6|\band\b|\bthen\b)/i.test(ref)) return null;
    if (value && /(?:\u7136\u540e|\u540c\u65f6|[,;]\s*(?:delete|publish|\u5220\u9664|\u53d1\u5e03))/i.test(value)) return null;
    return { module: spec.module as D[keyof D]["module"], perform, businessOperation: { key, originalTarget: ref, ...(field ? { field } : {}) }, fields: { ...fields, targetRef: ref, ...(field && value?.trim() ? { [field]: value.trim() } : {}) } };
  };
  for (const [phrase,key] of Object.entries(phrases)) if(text.startsWith(phrase)) return build(key,text.slice(phrase.length).trim());
  for (const [noun,[key,fields]] of Object.entries(edits)) {
    const prefix = text.replace(/^(?:\u628a|\u5c06)/, "");
    if(!prefix.startsWith(noun)) continue;
    for (const [label,field] of Object.entries(fields)) {
      const marker = `\u7684${label}`, at=prefix.lastIndexOf(marker);if(at < noun.length)continue;
      const value=/^(?:\u6539\u4e3a|\u4fee\u6539\u4e3a|\u8bbe\u4e3a)\s*([\s\S]*)$/.exec(prefix.slice(at+marker.length).trim());
      if(value) return build(key,prefix.slice(noun.length,at).trim(),field,value[1]);
    }
  }
  return null;
}
