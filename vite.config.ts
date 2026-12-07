import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import { nativeDev } from "./scripts/native-dev.ts";

const target = process.env.DSTATUS_TARGET || "http://127.0.0.1:5555";
export default defineConfig({
  base: "./",
  plugins: [
    react(), tailwindcss(), nativeDev(target),
    {
      name: "purcarte-license",
      generateBundle() {
        this.emitFile({ type: "asset", fileName: "LICENSE.txt", source: readFileSync("LICENSE", "utf8") });
        const packages = new Set<string>();
        for (const modulePath of this.getModuleIds()) {
          const dependency = modulePath.split("/node_modules/").pop();
          if (!dependency || dependency === modulePath) continue;
          const parts = dependency.split("/");
          packages.add(parts[0].startsWith("@") ? parts.slice(0, 2).join("/") : parts[0]);
        }
        const notices: string[] = [];
        for (const name of [...packages].sort()) {
          const dir = join("node_modules", name);
          if (!existsSync(join(dir, "package.json"))) continue;
          const licenses = readdirSync(dir, { withFileTypes: true })
            .filter(f => f.isFile() && /^(licen[sc]e|copying|notice)([.-]|$)/i.test(f.name));
          for (const file of licenses) notices.push(name + " / " + file.name + "\n" + readFileSync(join(dir, file.name), "utf8"));
        }
        this.emitFile({ type: "asset", fileName: "licenses/dependencies.txt", source: notices.join("\n\n") });
      },
    },
  ],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  build: {
    rollupOptions: { output: { chunkFileNames: "assets/chunk-[name]-[hash].js" } },
  },
});
