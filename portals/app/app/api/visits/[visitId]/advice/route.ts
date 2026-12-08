import { createVisitAdviceHandlers } from "../../advice-handler";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const handlers = createVisitAdviceHandlers();
export const GET = handlers.GET;
export const POST = handlers.POST;
