import type { VisitBundle } from "../visit-store";
import type { VisitAdviceReportView } from "../../copilot/visit-advice-store";
const labels={full:"\u5b8c\u5168\u8fbe\u6210",mostly:"\u57fa\u672c\u8fbe\u6210",partial:"\u90e8\u5206\u8fbe\u6210",explore:"\u5148\u63a2\u7d22",unknown:"\u8fd8\u9700\u6838\u5b9e",none:"\u5c1a\u672a\u8fbe\u6210",explored:"\u5df2\u6709\u63a2\u7d22\u6536\u83b7"};
export function visitMarkdown(bundle:VisitBundle,report?:VisitAdviceReportView):string {
 const planId=report?report.planRevisionId:bundle.visit.confirmedPlanId??bundle.visit.currentPlanId;
 const plan=planId?bundle.plans.find(p=>p.id===planId):undefined;
 const lines=[`# ${bundle.visit.subject}`,``, `\u62dc\u8bbf\u7f16\u53f7: ${bundle.visit.visitNo}`,`\u8d44\u6599\u7248\u672c: ${report?.id??plan?.id??bundle.visit.revision}`];
 if(report)lines.push(`\u5206\u6790\u72b6\u6001: ${report.current?"\u5f53\u524d\u7248\u672c":"\u5386\u53f2\u7248\u672c\uff08\u6765\u6e90\u5df2\u53d8\u5316\uff09"}`,`\u6765\u6e90\u6307\u7eb9: ${report.sourceFingerprint}`);
 lines.push("","## \u76ee\u6807\u4e0e\u9884\u671f");
 for(const goal of plan?.content.goals??[])lines.push(`### ${goal.text}`,`\u4e8b\u524d\u9884\u671f: ${labels[goal.expectation]}`,`\u671f\u671b\u7ed3\u679c: ${goal.expectedResult}`,`\u5173\u8054\u5546\u673a: ${goal.opportunityId??"\u5ba2\u6237\u7ecf\u8425"}`,"");
 if(plan)lines.push("## \u62dc\u8bbf\u5b89\u6392",`\u65f6\u95f4: ${plan.content.plannedAt??"\u5f85\u5b89\u6392"}`,`\u65f6\u533a: ${plan.content.timeZone}`,`\u9884\u8ba1: ${plan.content.durationMinutes} \u5206\u949f`,"");
 if(report?.content.capability==="account.visit.prepare")for(const block of report.content.blocks){
 lines.push(`## ${plan?.content.goals.find(g=>g.id===block.goalId)?.text??block.goalId}`,"### \u76ee\u6807\u91cd\u70b9",...block.focus.map(x=>`- ${x}`),"### \u5efa\u8bae\u5f00\u573a",block.opening,"### \u91cd\u70b9\u8ffd\u95ee",...block.questions.map(x=>`- ${x}`),"### \u63d0\u524d\u5907\u597d",...block.prepare.map(x=>`- ${x}`),"### \u6536\u53e3\u4e0e\u5907\u9009",block.fallback,"### \u4f9d\u636e",...block.sources.map(x=>`> ${x.quote}\n\n\u6765\u6e90: ${x.sourceId} / ${x.sourceRevision}`),"");}
 if(report?.content.capability==="account.visit.review"){
 lines.push("## \u76ee\u6807\u4e0e\u5b9e\u9645\u7ed3\u679c");for(const block of report.content.blocks)lines.push(`### ${plan?.content.goals.find(g=>g.id===block.goalId)?.text??block.goalId}`,`\u5b9e\u9645\u7ed3\u679c: ${labels[block.actual]}`,block.summary,...block.evidence.map(x=>`> ${x.quote}\n\n\u6765\u6e90: ${x.sourceId} / ${x.sourceRevision}`),"");
 for(const [title,items] of [["\u503c\u5f97\u80af\u5b9a\u7684\u5730\u65b9",report.content.positive],["\u8fd8\u53ef\u6539\u8fdb\u7684\u5730\u65b9",report.content.gaps],["\u9700\u8981\u7559\u610f\u7684\u5931\u8bef",report.content.mistakes],["\u4ecd\u9700\u6838\u5b9e\u7684\u4fe1\u606f",report.content.uncertain],["\u540e\u7eed\u884c\u52a8\u5efa\u8bae",report.content.actions]] as const)lines.push(`## ${title}`,...items.flatMap(x=>[x.text,...x.evidence.map(e=>`> ${e.quote}\n\n\u6765\u6e90: ${e.sourceId} / ${e.sourceRevision}`)]),"");
 }
 return lines.join("\n");
}
