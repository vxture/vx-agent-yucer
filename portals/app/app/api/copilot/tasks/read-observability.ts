import { LoginStateUnavailableError } from "../../../auth/lib/login-state";
import { TASK_OBJECT_KINDS } from "../../../domains/copilot/lib/task-contract";
import type { TaskContext } from "../../../domains/copilot/task-service";

export type TaskReadOperation = "detail" | "list" | "inheritance";
export type TaskReadOutcome = "success" | "denied" | "refused" | "unavailable";
const SOURCE_PHASES = TASK_OBJECT_KINDS.map(kind => `source_${kind}` as const);
export const TASK_READ_PHASES = [
  "context", "identity", "store_list", "store_load", "store_record", "store_system",
  "deps_memory", "deps_knowledge", "memory_get", "knowledge_get", "receipt", "describe",
  ...SOURCE_PHASES, "source_other",
] as const;
export type TaskReadPhase = (typeof TASK_READ_PHASES)[number];
type ErrorKind = "authorization" | "database" | "type" | "syntax" | "range" | "unexpected";
interface PhaseNumbers { count: number; sumMs: number; maxMs: number }
export interface TaskReadObservation {
  version: "task-read/1";
  operation: TaskReadOperation;
  outcome: TaskReadOutcome;
  wallMs: number;
  inclusive: true;
  phases: Array<{ phase: TaskReadPhase } & PhaseNumbers>;
  failure?: { phase: TaskReadPhase | "read"; kind: ErrorKind };
}
export interface TaskReadObserverOptions {
  now?: () => number;
  log?: (value: TaskReadObservation) => void;
}
const MAX_MS = 600000, MAX_COUNT = 100000;
const phaseSet: ReadonlySet<string> = new Set(TASK_READ_PHASES);
const bounded = (value: number, max: number) => Number.isFinite(value) ? Math.min(max, Math.max(0, Math.round(value))) : 0;
function errorKind(error: unknown): ErrorKind {
  try {
    if (error instanceof LoginStateUnavailableError) return "authorization";
    if (error && typeof error === "object" && "code" in error && typeof error.code === "string" && /^P\d{4}$/.test(error.code)) return "database";
    if (error instanceof TypeError) return "type";
    if (error instanceof SyntaxError) return "syntax";
    if (error instanceof RangeError) return "range";
  } catch { /* Observability must not evaluate an untrusted error further. */ }
  return "unexpected";
}
function sourcePhase(args: unknown[]): TaskReadPhase {
  try {
    const kind = (args[0] as { kind?: unknown } | undefined)?.kind;
    if (typeof kind === "string" && (TASK_OBJECT_KINDS as readonly string[]).includes(kind)) return `source_${kind}` as TaskReadPhase;
  } catch { /* Unknown argument shapes share one fixed numeric bucket. */ }
  return "source_other";
}
export function readDiagnosticsRequested(request?: Request): boolean {
  try {
    if (request?.method !== "GET") return false;
    const values = new URL(request.url).searchParams.getAll("readDiagnostics");
    return values.length === 1 && values[0] === "1";
  } catch { return false; }
}

/** Request-local, inclusive timings only. No arguments, results or error text
 * enter the observation; measuring never supplies authority or caches a read. */
export function taskReadObservation(operation: TaskReadOperation, options: TaskReadObserverOptions = {}) {
  const safeOperation: TaskReadOperation = ["detail", "list", "inheritance"].includes(operation) ? operation : "detail";
  const clock = () => { try { const now = (options.now ?? (() => performance.now()))(); return Number.isFinite(now) ? now : 0; } catch { return 0; } };
  const started = clock(), phases = new Map<TaskReadPhase, PhaseNumbers>();
  const contexts = new WeakMap<TaskContext, TaskContext>();
  const ports = new WeakMap<object, Map<string, object>>();
  let failure: TaskReadObservation["failure"];
  const safePhase = (phase: TaskReadPhase): TaskReadPhase => phaseSet.has(phase) ? phase : "source_other";
  async function measure<T>(phase: TaskReadPhase, work: () => T | Promise<T>): Promise<T> {
    const key = safePhase(phase), begin = clock();
    try { return await work(); }
    catch (error) {
      try { failure ??= { phase: key, kind: errorKind(error) }; } catch { /* Keep the original error. */ }
      throw error;
    } finally {
      try {
        const elapsed = bounded(clock() - begin, MAX_MS), row = phases.get(key) ?? { count: 0, sumMs: 0, maxMs: 0 };
        phases.set(key, { count: bounded(row.count + 1, MAX_COUNT), sumMs: bounded(row.sumMs + elapsed, MAX_MS), maxMs: Math.max(row.maxMs, elapsed) });
      } catch { /* Timing failures cannot change the measured operation. */ }
    }
  }
  function port<T extends object>(target: T, role: "store" | "memory" | "knowledge" | "continuity"): T {
    let roles = ports.get(target);
    if (!roles) { roles = new Map(); ports.set(target, roles); }
    const existing = roles.get(role);
    if (existing) return existing as T;
    let names: Record<string, TaskReadPhase>;
    if (role === "store") names = { list: "store_list", load: "store_load", record: "store_record", systemDrafts: "store_system" };
    else if (role === "memory") names = { dependencies: "deps_memory", get: "memory_get" };
    else if (role === "knowledge") names = { dependencies: "deps_knowledge", get: "knowledge_get" };
    else names = { readReceipts: "receipt" };
    const methods = new Map<PropertyKey, { value: unknown; wrapped: unknown }>();
    const wrapped = new Proxy(target, { get(original, key) {
      const value = Reflect.get(original, key, original);
      if (typeof value !== "function") return value;
      const previous = methods.get(key);
      if (previous?.value === value) return previous.wrapped;
      const phase = typeof key === "string" && Object.hasOwn(names, key) ? names[key] : undefined;
      const fn = phase ? (...args: unknown[]) => measure(phase, () => Reflect.apply(value, original, args))
        : (...args: unknown[]) => Reflect.apply(value, original, args);
      methods.set(key, { value, wrapped: fn });
      return fn;
    } });
    roles.set(role, wrapped);
    return wrapped;
  }
  function context(target: TaskContext): TaskContext {
    const existing = contexts.get(target);
    if (existing) return existing;
    const methods = new Map<PropertyKey, { value: unknown; wrapped: unknown }>();
    const wrapped = new Proxy(target, { get(original, key) {
      const value = Reflect.get(original, key, original);
      if ((key === "store" || key === "memory" || key === "knowledge" || key === "continuity") && value && typeof value === "object") return port(value, key);
      if (typeof value !== "function") return value;
      const previous = methods.get(key);
      if (previous?.value === value) return previous?.wrapped;
      let fn: (...args: unknown[]) => unknown;
      if (key === "refresh") {
        fn = (...args: unknown[]) => measure("identity", async () => {
          const fresh = await Reflect.apply(value, original, args) as TaskContext | null;
          return fresh ? context(fresh) : null;
        });
      } else if (key === "source") fn = (...args: unknown[]) => measure(sourcePhase(args), () => Reflect.apply(value, original, args));
      else if (key === "describe") fn = (...args: unknown[]) => measure("describe", () => Reflect.apply(value, original, args));
      else fn = (...args: unknown[]) => Reflect.apply(value, original, args);
      methods.set(key, { value, wrapped: fn });
      return fn;
    } });
    contexts.set(target, wrapped);
    contexts.set(wrapped, wrapped);
    return wrapped;
  }
  function snapshot(outcome: TaskReadOutcome): TaskReadObservation {
    return { version: "task-read/1", operation: safeOperation, outcome, wallMs: bounded(clock() - started, MAX_MS), inclusive: true,
      phases: TASK_READ_PHASES.flatMap(phase => { const row = phases.get(phase); return row ? [{ phase, ...row }] : []; }),
      ...(failure ? { failure: { ...failure } } : {}),
    };
  }
  async function finish(response: Response, outcome: TaskReadOutcome, diagnostics = false): Promise<Response> {
    try {
      const observed = snapshot(outcome);
      try { (options.log ?? (value => console.info("[xiaoyu-task-read]", JSON.stringify(value))))(structuredClone(observed)); } catch { /* Logging is best effort. */ }
      if (!diagnostics) return response;
      const headers = new Headers(response.headers);
      headers.set("Cache-Control", "private, no-store");
      headers.set("x-yucer-task-read-outcome", outcome);
      headers.set("Server-Timing", [`read_wall;dur=${observed.wallMs}`, ...(outcome === "success" ? observed.phases.map(row => `${row.phase};dur=${row.sumMs};count=${row.count};max=${row.maxMs}`) : [])].join(", "));
      const data = await response.clone().json();
      const readDiagnostics = { version: observed.version, operation: safeOperation, outcome, wallMs: observed.wallMs, inclusive: true,
        ...(outcome === "success" ? { phases: observed.phases } : {}),
      };
      return Response.json({ data, readDiagnostics }, { status: response.status, statusText: response.statusText, headers });
    } catch { return response; }
  }
  function failed(error: unknown) {
    try { failure ??= { phase: "read", kind: errorKind(error) }; } catch { /* Preserve the original safe response. */ }
  }
  return { measure, context, finish, failed };
}
