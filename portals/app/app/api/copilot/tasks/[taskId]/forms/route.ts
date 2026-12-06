import { taskRequestContext } from "../../context";
import { formReviewHttp,formReviewPreviewHttp } from "./handler";
export const dynamic="force-dynamic";
export const runtime="nodejs";
type Route={params:Promise<{taskId:string}>};
export async function GET(_request:Request,route:Route):Promise<Response>{
  return formReviewHttp((await route.params).taskId,taskRequestContext);
}
export async function POST(request:Request,route:Route):Promise<Response>{
  return formReviewPreviewHttp(request,(await route.params).taskId,taskRequestContext);
}
