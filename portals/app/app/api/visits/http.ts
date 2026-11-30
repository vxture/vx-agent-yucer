import { violationEnvelope } from "../../platform/envelope";
import type { RuleResult } from "../../domains/shared/result";
export { privateRequest, readTaskBody } from "../copilot/tasks/http";
export function visitResponse<T>(result: RuleResult<T>): Response {
  if(result.ok) return Response.json(result.value,{headers:{"Cache-Control":"private, no-store"}});
  const code=result.violations[0]?.code??"visit_refused";
  const status=/not_found|scope_unavailable/.test(code)?404:/permission|no_.*access|not_owner|feature_not/.test(code)?403:/conflict|changed|frozen/.test(code)?409:/model_failed/.test(code)?502:/unavailable|required_store|directory_required/.test(code)?503:400;
  const message="visit request refused";
  return Response.json(violationEnvelope(code,message,"VISIT",false),{status,headers:{"Cache-Control":"private, no-store"}});
}
