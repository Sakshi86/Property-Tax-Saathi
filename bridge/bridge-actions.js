// The reads this site shares with other agent sites, through its action bridge.
// The build names this file in bridge/agent-manifest.json. When another site's assistant
// calls this site, the bridge loads it in a hidden frame on this site's origin, which has
// no page. Only the names in the manifest's "actions.agentTools" reach a partner's agents.
// They are the page's own reads (lib/agent-actions.js): public city rules and calculators,
// with nothing from any one visitor. No write is shared.
import { readDefinitions } from "../lib/agent-actions.js";

/**
 * The sites allowed to call these reads, as exact origins.
 * Jan Saathi (Yojana Saathi) runs the errands desk that hands tax questions to this site.
 * Every read returns only what the public page shows, so the owner may widen this to
 * ["*"] to let any agent site ask.
 */
const CALLERS = [
  "https://yojana-saathi-rho.vercel.app",
];

/**
 * Register the shared reads.
 *
 * :param actions: The runtime registry facade with a register(definition) method.
 */
function registerActions(actions) {
  for (const definition of readDefinitions()) {
    actions.register({ ...definition, availability: "bridge", callerOrigins: CALLERS });
  }
}

export { registerActions };
