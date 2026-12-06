import { Parser } from "htmlparser2";

/** Read visible text nodes for SSR assertions. This is a test projection, never
 * an HTML sanitizer or content returned to a browser. Attributes and inert
 * script/style content do not belong to the rendered control's readable text. */
export function ssrText(html: string): string {
  const text: string[] = [];
  let inert = 0;
  const parser = new Parser({
    onopentag(name) { if (name === "script" || name === "style") inert++; },
    onclosetag(name) { if (name === "script" || name === "style") inert--; },
    ontext(value) { if (inert === 0) text.push(value); },
  }, { decodeEntities: true });
  parser.end(html);
  return text.join("");
}
