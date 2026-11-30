// Formal D4 visit inputs. Private assistant drafts are not business records.
export const VISIT_SCHEMA_VERSION = 1;
export const VISIT_EXPECTATIONS = ["full", "mostly", "partial", "explore"] as const;
export type VisitExpectation = typeof VISIT_EXPECTATIONS[number];
export type VisitStatus = "draft" | "scheduled" | "occurred" | "closed" | "cancelled";
export interface VisitGoal {
  id: string;
  text: string;
  opportunityId: string | null;
  expectation: VisitExpectation;
  expectedResult: string;
}
export interface VisitAttendee {
  contactId: string | null;
  externalName: string | null;
  roleAtTime: string | null;
}
export interface VisitPlanContent {
  schemaVersion: 1;
  opportunityIds: string[];
  goals: VisitGoal[];
  attendees: VisitAttendee[];
  plannedAt: string | null;
  timeZone: "Asia/Shanghai";
  durationMinutes: number;
  mode: "solo" | "partner";
  partners: { memberSub: string; role: string }[];
  location: string | null;
}
export class VisitInputError extends Error {
  constructor(readonly code: string, readonly field?: string) { super(code); }
}
export const VISIT_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function visitDemand(value: unknown, code: string, field?: string): asserts value {
  if (!value) throw new VisitInputError(code, field);
}
export function visitObject(value: unknown, keys: readonly string[]): Record<string, unknown> {
  visitDemand(value && typeof value === "object" && !Array.isArray(value), "invalid_visit_input");
  const record = value as Record<string, unknown>;
  visitDemand(Object.keys(record).every(key => keys.includes(key)), "invalid_visit_input");
  return record;
}
export function visitText(value: unknown, maximum: number, field: string, required = false): string {
  visitDemand(typeof value === "string" && value.length <= maximum && !value.includes("\0"), "invalid_visit_input", field);
  const text = value.trim();
  visitDemand(!required || text.length > 0, "visit_field_required", field);
  return text;
}
export function visitId(value: unknown, field: string): string {
  visitDemand(typeof value === "string" && VISIT_UUID.test(value), "invalid_visit_input", field);
  return value.toLowerCase();
}
export function visitInstant(value: unknown, field: string): string {
  visitDemand(typeof value === "string" && /(?:Z|[+-]\d{2}:\d{2})$/i.test(value) && Number.isFinite(Date.parse(value)), "invalid_visit_time", field);
  return new Date(value).toISOString();
}
export function visitIds(value: unknown, field: string, limit = 20): string[] {
  visitDemand(Array.isArray(value) && value.length <= limit, "invalid_visit_input", field);
  const ids = value.map(id => visitId(id, field));
  visitDemand(new Set(ids).size === ids.length, "visit_duplicate_scope", field);
  return ids;
}
export function visitAttendees(value: unknown): VisitAttendee[] {
  visitDemand(Array.isArray(value) && value.length <= 50, "invalid_visit_input", "attendees");
  const rows = value.map(input => {
    const row = visitObject(input, ["contactId", "externalName", "roleAtTime"]);
    const contactId = row.contactId == null ? null : visitId(row.contactId, "attendees");
    const externalName = row.externalName == null ? null : visitText(row.externalName, 100, "attendees", true);
    visitDemand((contactId !== null) !== (externalName !== null), "invalid_visit_attendee", "attendees");
    return { contactId, externalName, roleAtTime: row.roleAtTime == null ? null : visitText(row.roleAtTime, 100, "attendees") };
  });
  visitDemand(new Set(rows.map(row => row.contactId ?? `external:${row.externalName}`)).size === rows.length, "visit_duplicate_attendee", "attendees");
  return rows;
}
export function readVisitPlan(value: unknown, confirmed = false): VisitPlanContent {
  const v = visitObject(value, ["schemaVersion", "opportunityIds", "goals", "attendees", "plannedAt", "timeZone", "durationMinutes", "mode", "partners", "location"]);
  visitDemand(v.schemaVersion === 1 && v.timeZone === "Asia/Shanghai", "invalid_visit_input");
  const opportunityIds = visitIds(v.opportunityIds, "opportunityIds");
  visitDemand(Array.isArray(v.goals) && v.goals.length <= 30, "invalid_visit_input", "goals");
  const goals = v.goals.map(input => {
    const goal = visitObject(input, ["id", "text", "opportunityId", "expectation", "expectedResult"]);
    const opportunityId = goal.opportunityId == null ? null : visitId(goal.opportunityId, "goals");
    visitDemand(opportunityId === null || opportunityIds.includes(opportunityId), "visit_goal_outside_scope", "goals");
    visitDemand(VISIT_EXPECTATIONS.includes(goal.expectation as VisitExpectation), "invalid_visit_expectation", "goals");
    return { id: visitId(goal.id, "goals"), text: visitText(goal.text, 1000, "goals", confirmed), opportunityId,
      expectation: goal.expectation as VisitExpectation, expectedResult: visitText(goal.expectedResult, 2000, "goals", confirmed) };
  });
  visitDemand(new Set(goals.map(goal => goal.id)).size === goals.length, "visit_duplicate_goal", "goals");
  const attendees = visitAttendees(v.attendees);
  const plannedAt = v.plannedAt == null ? null : visitInstant(v.plannedAt, "plannedAt");
  visitDemand(Number.isSafeInteger(v.durationMinutes) && Number(v.durationMinutes) >= 15 && Number(v.durationMinutes) <= 480, "invalid_visit_duration", "durationMinutes");
  visitDemand(v.mode === "solo" || v.mode === "partner", "invalid_visit_input", "mode");
  visitDemand(Array.isArray(v.partners) && v.partners.length <= 20, "invalid_visit_input", "partners");
  const partners = v.partners.map(input => {
    const partner = visitObject(input, ["memberSub", "role"]);
    return { memberSub: visitText(partner.memberSub, 128, "partners", true), role: visitText(partner.role, 1000, "partners", confirmed) };
  });
  visitDemand(new Set(partners.map(partner => partner.memberSub)).size === partners.length, "visit_duplicate_partner", "partners");
  visitDemand(v.mode === "partner" || partners.length === 0, "invalid_visit_partners", "partners");
  if (confirmed) visitDemand(goals.length && attendees.length && plannedAt && (v.mode !== "partner" || partners.length), "visit_confirmation_incomplete");
  const plan: VisitPlanContent = { schemaVersion: 1, opportunityIds, goals, attendees, plannedAt, timeZone: "Asia/Shanghai",
    durationMinutes: Number(v.durationMinutes), mode: v.mode, partners, location: v.location == null ? null : visitText(v.location, 500, "location") };
  visitDemand(JSON.stringify(plan).length <= 60000, "visit_plan_too_large");
  return plan;
}
