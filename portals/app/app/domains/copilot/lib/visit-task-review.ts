import type { VisitPlanContent } from "../../account/lib/visit";
import type { VisitAdvice, VisitAdviceCapability } from "./visit-advice";

export interface VisitTaskCatalog {
  subject?:string;
  account?: { id: string; name: string };
  contacts?: { id: string; name: string; title?: string | null; department?: string | null }[];
  opportunities?: { id: string; name: string }[];
  members?: { sub: string; name: string; status?: string }[];
  membersAvailable?: boolean;
  currentPlan?: { id: string; content: VisitPlanContent } | null;
  confirmedPlan?: { id: string; content: VisitPlanContent } | null;
  latestFeedback?: { id: string } | null;
  actions?: { id: string; statement: string; ownerSub: string; result: unknown | null }[];
  reports?: { id: string; capability: VisitAdviceCapability; current: boolean; content: VisitAdvice; plan: VisitPlanContent | null; createdAt: string }[];
}
