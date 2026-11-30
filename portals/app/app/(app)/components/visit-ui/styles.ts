/** Local preview framing and shared business atoms retain both CSS-module scopes. */
export function mergeVisitStyles(shared:Readonly<Record<string,string>>,local:Readonly<Record<string,string>>):Record<string,string> {
  return Object.fromEntries([...new Set([...Object.keys(shared),...Object.keys(local)])]
    .map(key=>[key,[shared[key],local[key]].filter(Boolean).join(" ")]));
}
