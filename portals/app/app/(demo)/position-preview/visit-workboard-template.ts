// PO-00 workboard fixtures. Explicit local button payloads, not model parsing.
// A future adapter must use registered services and validate its schema.
// Do not infer focus or steps by matching local conversation keywords.
export type VisitBlockId = "background" | "arrangement" | "goals" | "goal-preparation" | "materials" | "feedback" | "goal-comparison" | "settlement" | "actions";
export type VisitBlock = { id: VisitBlockId; kind: VisitBlockId; templateVersion: 1; title: string; source: "visit-draft" | "confirmed-feedback" | "fixture" };
export const VISIT_BLOCKS: Readonly<Record<VisitBlockId, VisitBlock>> = {
  background: { id: "background", kind: "background", templateVersion: 1, title: "\u62dc\u8bbf\u80cc\u666f", source: "fixture" },
  "arrangement": {
    "id": "arrangement",
    "kind": "arrangement",
    "templateVersion": 1,
    "title": "\u63d0\u524d\u8ba1\u5212\u6709\u51c6\u5907",
    "source": "visit-draft"
  },
  "goals": {
    "id": "goals",
    "kind": "goals",
    "templateVersion": 1,
    "title": "\u5b9a\u597d\u76ee\u6807\u548c\u9884\u671f",
    "source": "visit-draft"
  },
  "goal-preparation": {
    "id": "goal-preparation",
    "kind": "goal-preparation",
    "templateVersion": 1,
    "title": "\u56f4\u7ed5\u76ee\u6807\u505a\u51c6\u5907",
    "source": "fixture"
  },
  "materials": {
    "id": "materials",
    "kind": "materials",
    "templateVersion": 1,
    "title": "\u968f\u624b\u8d44\u6599\u8981\u5230\u4f4d",
    "source": "fixture"
  },
  "feedback": {
    "id": "feedback",
    "kind": "feedback",
    "templateVersion": 1,
    "title": "\u5b9e\u9645\u62dc\u8bbf\u53cd\u9988",
    "source": "confirmed-feedback"
  },
  "goal-comparison": {
    "id": "goal-comparison",
    "kind": "goal-comparison",
    "templateVersion": 1,
    "title": "\u76ee\u6807\u4e0e\u5b9e\u9645\u6210\u679c\u5bf9\u7167",
    "source": "confirmed-feedback"
  },
  "settlement": {
    "id": "settlement",
    "kind": "settlement",
    "templateVersion": 1,
    "title": "\u5f85\u590d\u6838\u4e0e\u4e1a\u52a1\u6c89\u6dc0",
    "source": "fixture"
  },
  "actions": {
    "id": "actions",
    "kind": "actions",
    "templateVersion": 1,
    "title": "\u540e\u7eed\u884c\u52a8\u4e0e\u7ed3\u679c",
    "source": "fixture"
  }
};
export type VisitFocus = "all" | "goals" | "talk" | "materials";
export function preparationBlocks(focus: VisitFocus): readonly VisitBlock[] {
  switch (focus) {
    case "goals": return [VISIT_BLOCKS.arrangement, VISIT_BLOCKS.goals];
    case "talk": return [VISIT_BLOCKS["goal-preparation"]];
    case "materials": return [VISIT_BLOCKS.materials];
    default: return [VISIT_BLOCKS.arrangement, VISIT_BLOCKS.goals, VISIT_BLOCKS["goal-preparation"], VISIT_BLOCKS.materials];
  }
}
export const REVIEW_DEMONSTRATIONS: readonly { id: string; label: string; message: string; focus: VisitFocus; step: "prepare" }[] = [
  {
    "id": "prepare-all",
    "label": "\u6574\u4f53\u51c6\u5907",
    "message": "\u5148\u5e2e\u6211\u628a\u8fd9\u6b21\u62dc\u8bbf\u6574\u4f53\u51c6\u5907\u5c55\u5f00\uff0c\u6211\u60f3\u4e00\u8d77\u6838\u5bf9\u5b89\u6392\u3001\u76ee\u6807\u3001\u8bdd\u672f\u548c\u8d44\u6599\u3002",
    "focus": "all",
    "step": "prepare"
  },
  {
    "id": "prepare-goals",
    "label": "\u53ea\u770b\u76ee\u6807",
    "message": "\u5148\u53ea\u770b\u672c\u6b21\u76ee\u6807\u548c\u9884\u671f\u6210\u679c\uff0c\u786e\u8ba4\u5e0c\u671b\u5e26\u56de\u4ec0\u4e48\uff0c\u4ee5\u53ca\u54ea\u4e9b\u4e8b\u9879\u53ef\u4ee5\u540e\u7eed\u8865\u9f50\u3002",
    "focus": "goals",
    "step": "prepare"
  },
  {
    "id": "prepare-talk",
    "label": "\u805a\u7126\u8bdd\u672f",
    "message": "\u73b0\u5728\u805a\u7126\u6bcf\u9879\u76ee\u6807\u5bf9\u5e94\u7684\u5f00\u573a\u3001\u95ee\u9898\u548c\u5e94\u5bf9\uff0c\u8d44\u6599\u90e8\u5206\u5148\u6536\u8d77\u3002",
    "focus": "talk",
    "step": "prepare"
  },
  {
    "id": "prepare-materials",
    "label": "\u6574\u7406\u8d44\u6599",
    "message": "\u628a\u8fd9\u6b21\u5efa\u8bae\u5e26\u53bb\u7684\u8d44\u6599\u5355\u72ec\u5217\u51fa\u6765\uff0c\u6211\u5148\u6838\u5bf9\u6bcf\u4efd\u8d44\u6599\u7684\u7528\u9014\u3002",
    "focus": "materials",
    "step": "prepare"
  }
];
