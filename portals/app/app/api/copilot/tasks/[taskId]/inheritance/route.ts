import { taskRequestContext } from "../../context";
import { inheritanceGet, inheritancePost } from "./handler";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
type Route = { params: Promise<{ taskId: string }> };
const context = async () => (await taskRequestContext())?.context ?? null;
export async function GET(request: Request, route: Route): Promise<Response> {
  return inheritanceGet((await route.params).taskId, context, request);
}
export async function POST(request: Request, route: Route): Promise<Response> {
  return inheritancePost(request, (await route.params).taskId, context);
}
