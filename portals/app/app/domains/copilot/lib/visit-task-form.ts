import { readVisitPlan, visitAttendees, visitId, visitIds, visitInstant, VisitInputError } from "../../account/lib/visit";
import { isChannel } from "../../account/lib/commitment";

export const VISIT_TASK_ACTIONS = ["create", "save_plan", "confirm_plan", "feedback", "correct_feedback", "schedule_action", "action_result", "publish_report"] as const;
export type VisitTaskAction = (typeof VISIT_TASK_ACTIONS)[number];
export const VISIT_TASK_ACTION_FIELDS = {
  create: ["action", "accountId", "subject", "plan", "sourceVisitId"],
  save_plan: ["action", "plan"],
  confirm_plan: ["action", "planRevisionId"],
  feedback: ["action", "occurredAt", "channel", "rawNote", "attendees", "memberSubs", "opportunityIds"],
  correct_feedback: ["action", "occurredAt", "channel", "rawNote", "attendees", "memberSubs", "opportunityIds", "correctsFeedbackId"],
  schedule_action: ["action", "statement", "dueAt", "opportunityId", "planRevisionId", "feedbackRevisionId"],
  action_result: ["action", "actionId", "result", "occurredAt"],
  publish_report: ["action", "reportId", "targetOpportunityId", "blockIds"],
} as const;
export const VISIT_TASK_FIELDS = [...new Set(Object.values(VISIT_TASK_ACTION_FIELDS).flat())];
export function visitTaskAction(fields: Record<string, unknown>): VisitTaskAction {
  if (!(VISIT_TASK_ACTIONS as readonly unknown[]).includes(fields.action)) throw Error("invalid_form_action");
  return fields.action as VisitTaskAction;
}
export const visitTaskOperation = (fields: Record<string, unknown>): "save" | "publish" => visitTaskAction(fields) === "publish_report" ? "publish" : "save";
function invalid(): never { throw Error("invalid_form_fields"); }
function text(value: unknown, maximum: number, required = false) {
  if (typeof value !== "string" || value.length > maximum || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(value) || (required && !value.trim())) invalid();
}

/** Partial private patches stay partial; final preparation requires exactly one
 * registered native command. Identity/revision/request IDs are server-derived. */
export function validateVisitTaskFields(fields: Record<string, unknown>, ready = false): void {
  try {
    if (Object.keys(fields).some(key => !(VISIT_TASK_FIELDS as readonly string[]).includes(key))) invalid();
    if (fields.action !== undefined || ready) {
      const action = visitTaskAction(fields), allowed: readonly string[] = VISIT_TASK_ACTION_FIELDS[action];
      if (Object.keys(fields).some(key => !allowed.includes(key))) throw Error("form_action_fields_mixed");
    }
    for (const [key, max] of [["subject", 255], ["rawNote", 20000], ["statement", 2000], ["result", 10000]] as const) if (fields[key] !== undefined) text(fields[key], max, true);
    for (const key of ["accountId", "sourceVisitId", "planRevisionId", "feedbackRevisionId", "correctsFeedbackId", "actionId", "reportId", "opportunityId", "targetOpportunityId"]) if (fields[key] !== undefined && fields[key] !== null) visitId(fields[key], key);
    for (const key of ["occurredAt", "dueAt"]) if (fields[key] !== undefined) visitInstant(fields[key], key);
    if (fields.plan !== undefined) readVisitPlan(fields.plan);
    if (fields.attendees !== undefined) visitAttendees(fields.attendees);
    if (fields.opportunityIds !== undefined) visitIds(fields.opportunityIds, "opportunityIds");
    if (fields.channel !== undefined && !isChannel(String(fields.channel))) invalid();
    if (fields.memberSubs !== undefined) {
      if (!Array.isArray(fields.memberSubs) || fields.memberSubs.length > 20 || new Set(fields.memberSubs).size !== fields.memberSubs.length) invalid();
      for (const sub of fields.memberSubs) text(sub, 128, true);
    }
    if (fields.blockIds !== undefined && (!Array.isArray(fields.blockIds) || fields.blockIds.length > 30 || new Set(fields.blockIds).size !== fields.blockIds.length || fields.blockIds.some(id => typeof id !== "string" || !id || id.length > 180 || /[\x00-\x1f]/.test(id)))) invalid();
    if (!ready) return;
    const action = visitTaskAction(fields);
    const required = {
      create: ["accountId", "subject"], save_plan: ["plan"], confirm_plan: ["planRevisionId"],
      feedback: ["occurredAt", "channel", "rawNote", "attendees", "opportunityIds"],
      correct_feedback: ["occurredAt", "channel", "rawNote", "attendees", "opportunityIds", "correctsFeedbackId"],
      schedule_action: ["statement", "dueAt"], action_result: ["actionId", "result", "occurredAt"], publish_report: ["reportId", "blockIds"],
    } as const;
    if (required[action].some(key => fields[key] === undefined || fields[key] === null)) invalid();
    if ((action === "feedback" || action === "correct_feedback") && (fields.attendees as unknown[]).length + ((fields.memberSubs ?? []) as unknown[]).length === 0) invalid();
    if (action === "schedule_action" && Number(fields.planRevisionId != null) + Number(fields.feedbackRevisionId != null) !== 1) throw Error("visit_action_basis_required");
  } catch (error) {
    if (error instanceof VisitInputError) throw Error(error.code);
    throw error;
  }
}
