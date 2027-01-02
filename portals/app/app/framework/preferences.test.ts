import { test } from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { createDisplayPreferenceAdapter, displayPreferences, DISPLAY_PREFERENCE_NAMESPACE as KEY, LEGACY_DISPLAY_KEYS } from "./preferences";
import { displayPreferenceBootstrap } from "./preference-bootstrap";

const initial = displayPreferences("zh-CN");
test("server rejects corrupt preferences, retaining authoritative language and account-local width", () => {
  for (const raw of [null, "", "%", "[]", "{}", "x".repeat(4097), JSON.stringify({ ...initial, density: "tiny" })]) assert.deepEqual(displayPreferences("zh-CN", raw), initial);
  assert.deepEqual(displayPreferences("en-US", encodeURIComponent(JSON.stringify({ ...initial, mode: "dark", contentWidth: "wide" }))), { ...initial, locale: "en-US", mode: "dark", contentWidth: "default" });
});
function host(blocked = false) {
  const saved = new Map<string, string>(), cookies: string[] = [], locales: string[] = [];
  let listener: ((key: string | null) => void) | undefined;
  const adapter = createDisplayPreferenceAdapter(initial, {
    storage: {
      getItem: key => { if (blocked) throw Error("storage disabled"); return saved.get(key) ?? null; },
      setItem: (key, value) => { if (blocked) throw Error("quota exceeded"); saved.set(key, value); },
    },
    events: { subscribe: receive => { listener = receive; return () => { listener = undefined; }; } },
    writeCookie: raw => cookies.push(raw), onLocaleChange: locale => locales.push(locale),
  });
  return { adapter, saved, cookies, locales, receive: (key: string | null) => listener?.(key), subscribed: () => !!listener };
}
test("official adapter emits updates, persists SSR cookie and legacy rollback values", () => {
  const h = host(), values: string[] = [];
  const unsubscribe = h.adapter.subscribe(value => values.push(value.mode));
  h.adapter.write({ ...initial, mode: "dark", density: "compact", fontSize: "large", contentWidth: "wide" });
  assert.deepEqual(values, ["dark"]);
  for (const [field, key] of Object.entries(LEGACY_DISPLAY_KEYS)) assert.equal(h.saved.get(key), { mode: "dark", density: "compact", fontSize: "large" }[field]);
  assert.equal(displayPreferences("zh-CN", h.cookies[0]).mode, "dark");
  assert.equal(h.adapter.read().contentWidth, "default");
  assert.deepEqual(h.locales, []);
  unsubscribe(); assert.equal(h.subscribed(), false); h.adapter.dispose();
});
test("blocked storage cannot prevent immediate preference changes or locale navigation", () => {
  const h = host(true);
  h.adapter.write({ ...initial, locale: "en-US", mode: "dark" });
  assert.equal(h.adapter.read().mode, "dark");
  assert.deepEqual(h.locales, ["en-US"]);
  assert.equal(displayPreferences("en-US", h.cookies[0]).mode, "dark");
  h.adapter.dispose();
});
test("cross-tab changes ignore unrelated keys and retain last valid values after corrupt writes", () => {
  const h = host(); let count = 0;
  const unsubscribe = h.adapter.subscribe(() => count++);
  h.saved.set(KEY, JSON.stringify({ ...initial, locale: "en-US", mode: "dark" }));
  h.receive("other-product"); assert.equal(count, 0);
  h.receive(KEY); assert.equal(h.adapter.read().mode, "dark"); assert.equal(h.adapter.read().locale, "zh-CN");
  h.saved.set(KEY, "{"); h.receive(null); assert.equal(h.adapter.read().mode, "dark"); assert.equal(count, 2);
  unsubscribe(); h.adapter.dispose();
});
function bootstrap(saved: Map<string, string>, systemDark = false, blocked = false) {
  const classes = new Set(["density-default", "vx-font-default", "product-host"]), properties = new Map<string, string>();
  const dataset: Record<string, string> = {};
  const style = { colorScheme: "", setProperty: (key: string, value: string) => properties.set(key, value) };
  const classList = {
    [Symbol.iterator]: () => classes.values(),
    toggle: (key: string, enabled: boolean) => enabled ? classes.add(key) : classes.delete(key),
    remove: (key: string) => classes.delete(key), add: (...keys: string[]) => keys.forEach(key => classes.add(key)),
  };
  runInNewContext(displayPreferenceBootstrap(initial), {
    document: { documentElement: { classList, style, dataset } }, window: { matchMedia: () => ({ matches: systemDark }) },
    localStorage: {
      getItem: (key: string) => { if (blocked) throw Error("disabled"); return saved.get(key) ?? null; },
      setItem: (key: string, value: string) => saved.set(key, value),
    },
  });
  return { classes, style, properties, dataset };
}
test("actual pre-paint bootstrap migrates legacy preferences once and follows system dark mode", () => {
  const saved = new Map<string, string>([[LEGACY_DISPLAY_KEYS.mode, "system"], [LEGACY_DISPLAY_KEYS.density, "compact"], [LEGACY_DISPLAY_KEYS.fontSize, "large"]]);
  const rendered = bootstrap(saved, true);
  for (const name of ["dark", "density-compact", "vx-font-large", "product-host"]) assert.ok(rendered.classes.has(name));
  assert.equal(rendered.style.colorScheme, "dark"); assert.equal(rendered.dataset.vxFontSize, "large"); assert.ok(rendered.properties.has("--vx-content-width-boot"));
  saved.set(KEY, JSON.stringify({ ...initial, mode: "light" })); assert.equal(bootstrap(saved, true).classes.has("dark"), false);
});
test("actual pre-paint bootstrap tolerates corrupt, invalid and unavailable storage", () => {
  for (const saved of [new Map([[KEY, "{"]]), new Map([[LEGACY_DISPLAY_KEYS.mode, "invalid"]])]) assert.ok(bootstrap(saved).classes.has("density-default"));
  assert.equal(bootstrap(new Map(), false, true).style.colorScheme, "light");
});
