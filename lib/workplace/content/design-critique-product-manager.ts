// V2 dev-cycle reviews — product manager lens × design critique (design vs
// problem). Original: re-anchor the review on the user problem with evidence,
// cut off-problem scope to the smallest closed loop, park with a revisit date.
import type { ScenarioInput } from "../scenario";

export const designCritiqueProductManager: ScenarioInput = {
  id: "design-critique-product-manager",
  version: "v1",
  surface: "design-critique",
  roleLens: "product-manager",
  situation: {
    zh: "你是产品经理，在设计评审上对照用户问题看方案。设计加了「自定义主题 + 高级筛选」，但原始问题是「企业客户要按部门导出报表」——主题与问题无关，高级筛选超出 MVP。用证据把讨论拉回问题（三个企业丢单都因导出缺失），提议砍掉无关项、保留最小闭环，并给被砍项一个 revisit 时点，而不是凭品味争论或否定设计劳动。",
    en: "Design vs problem — the spec adds custom themes and advanced filters, but the user problem is enterprise export by department. Themes don't touch the problem; filters exceed the MVP. Let's cut to the smallest closed loop, with a revisit date for the rest — evidence over taste.",
  },
  phraseBank: [
    ["The user problem is …, evidenced by …", "用户问题是…，证据是…"],
    ["This doesn't touch the problem because …", "这与问题无关，因为…"],
    ["The smallest closed loop is …", "最小闭环是…"],
    ["Let's park … and revisit on …", "先把…搁置，…再议"],
  ],
  collocations: [
    ["smallest closed loop", "最小闭环"],
    ["scope creep", "范围蔓延"],
    ["revisit date", "再议时点"],
  ],
  registerLadders: [
    {
      direct: "This design is over-scoped. Cut the themes and filters.",
      softened: "Some of the design goes beyond the user problem we're solving.",
      diplomatic: "Against the problem — three enterprise deals lost on missing department export — themes don't move the needle and advanced filters exceed the MVP. Could we ship the smallest closed loop, export-by-department end to end, and park the rest with a revisit date next quarter? That keeps the design effort on what customers actually asked for.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds: re-anchor the review on the user problem with evidence, name one off-problem element, and propose the smallest closed loop plus a revisit date.",
      timeLimitSec: 45,
    },
    {
      kind: "written-artifact",
      genre: "prd-summary",
      brief: "Write the design-review decision note: the user problem + evidence, what's cut and why, the smallest closed loop kept, and the revisit date for parked items.",
      wordRange: [60, 110],
      structureHints: ["Problem + evidence", "Cut + why", "Kept closed loop", "Revisit date"],
    },
  ],
  successCriteria: [
    "对照用户问题与证据，不凭品味",
    "砍有理由，留有闭环",
    "被砍项带 revisit 时点，不悬置",
    "语气是聚焦共识，不是否定设计劳动",
  ],
  rubricRef: "workplace-design-critique-v1",
  provenance: "original",
};
