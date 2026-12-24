// Registers this website's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
// Every action is a read that wraps a function in lib/tax.js, the same functions the
// page's calculators use. None changes the page, so none needs a confirmation dialog.
import { readDefinitions } from "./lib/agent-actions.js";

/**
 * Register every site action with the runtime.
 *
 * :param actions: The runtime registry facade with a register(definition) method.
 */
function registerActions(actions) {
  for (const definition of readDefinitions()) {
    actions.register(definition);
  }
}

export { registerActions };
