// Map tools (what-if, AOI drawing): while `store.tool` is set, map clicks go to the tool instead of target picking.
const tools = new Map();
export const registerTool = (name, fn) => tools.set(name, fn);
export const runTool = (name, e) => tools.get(name)?.(e);
