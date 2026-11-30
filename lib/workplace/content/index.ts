// V2 workplace scenario content registry — original/synthetic packs authored for
// the day-to-day communication of technical engineers. Seeded to a learner's
// catalog via publish_scenario. M1: full-stack×standup. M2: +qa×triage.
import type { ScenarioInput } from "../scenario";
import { standupFullstack } from "./standup-fullstack";
import { triageQa } from "./triage-qa";

export const workplaceContent: ScenarioInput[] = [standupFullstack, triageQa];
export { standupFullstack, triageQa };
