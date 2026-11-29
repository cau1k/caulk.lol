import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Plugin } from "vite";

/**
 * Start produces the links shell after Vite has bundled the Worker. Give the
 * entry a sibling ES module that prerender can fill before the build completes.
 * A cold request can then read the shell without an ASSETS subrequest.
 */
export function linksTemplatePlugin() {
  const id = "virtual:links-template";
  const fileName = "links-template.js";
  let output: string;
  const plugin: Plugin = {
    name: "links-document-template",
    applyToEnvironment: (environment) => environment.config.consumer === "server",
    resolveId(source) {
      if (source === id)
        return this.environment.mode === "build"
          ? { id: "./" + fileName, external: true }
          : "\0" + id;
    },
    load(source) {
      if (source === "\0" + id) return "export default null;";
    },
    generateBundle(options) {
      if (!options.dir) throw new Error("Missing server output directory");
      output = resolve(options.dir, fileName);
      this.emitFile({ type: "asset", fileName, source: "export default null;" });
    },
  };
  return {
    plugin,
    capture({ page, html }: { page: { path: string }; html: string }) {
      if (page.path !== "/links") return;
      writeFileSync(output, `export default ${JSON.stringify(compileLinksTemplate(html))};\n`);
    },
  };
}

/** Split only our two adjacent template elements. Everything else, including
 * the router's hydration scripts, stays byte-for-byte as Start rendered it. */
export function compileLinksTemplate(html: string) {
  const slots =
    /<template id="links-empty">([\s\S]*?)<\/template><template id="links-unavailable">([\s\S]*?)<\/template>/.exec(
      html,
    );
  if (!slots) throw new Error("Missing links document slots in prerendered HTML");
  return {
    before: html.slice(0, slots.index),
    empty: slots[1],
    unavailable: slots[2],
    after: html.slice(slots.index + slots[0].length),
  };
}
