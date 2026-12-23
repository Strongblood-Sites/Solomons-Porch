// Isolated source tests: resolve extensionless TypeScript and Vite's raw SQL
// imports without starting a Worker, opening a listener, or using credentials.
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith(".") && specifier.endsWith("?raw"))
      return { url: new URL(specifier, context.parentURL).href, shortCircuit: true };
    try { return next(specifier, context); } catch (error) {
      if (error.code === "ERR_MODULE_NOT_FOUND" && specifier.startsWith(".") && !/\.[\w]+$/.test(specifier))
        return next(specifier + ".ts", context);
      throw error;
    }
  },
  load(url, context, next) {
    if (url.endsWith("?raw"))
      return { format: "module", source: "export default " + JSON.stringify(readFileSync(new URL(url.replace(/\?raw$/, "")), "utf8")), shortCircuit: true };
    return next(url, context);
  },
});
