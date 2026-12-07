import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import i18next from "i18next";
import { initReactI18next } from "react-i18next";

let server, PeriodTraffic, Tag;
before(async () => {
  await i18next.use(initReactI18next).init({ showSupportNotice: false, lng: "en", resources: { en: { translation: {
    format: { trafficLimitInfinite: "Unlimited" },
  } } } });
  globalThis.window = { DStatusTheme: { format: {
    bytes: value => ({ text: value == null ? "—" : value + " B" }),
    percent: value => ({ text: Number(value.toFixed(1)) + "%" }),
    ratio: value => ({ text: value == null ? "—" : Number((value * 100).toFixed(1)) + "%" }),
    trafficState: traffic => ({ text: traffic.readState }),
  } } };
  server = await createServer({
    configFile: false, server: { middlewareMode: true, hmr: false }, appType: "custom",
    optimizeDeps: { noDiscovery: true, include: [] },
    esbuild: { jsx: "automatic" }, resolve: { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } },
  });
  ({ PeriodTraffic } = await server.ssrLoadModule("/src/components/sections/PeriodTraffic.tsx"));
  ({ Tag } = await server.ssrLoadModule("/src/components/ui/tag.tsx"));
});
after(async () => { await server?.close(); delete globalThis.window; });

for (const style of ["linear", "circular"]) {
  test(style + " period quota distinguishes zero, unlimited and unreadable", () => {
    const base = { availability: "ok", readState: "ok", used: 7, limit: 100, usage: 7, unlimited: false };
    const render = change => renderToStaticMarkup(createElement(PeriodTraffic, { traffic: { ...base, ...change }, style }));
    assert.match(render({}), /7 B \/ 100 B/);
    assert.match(render({ used: 0, usage: 0 }), /0%/);
    const small = render({ used: 26_815_884_284, limit: 27_487_790_694_400, usage: 0, usedToLimitRatio: 0 });
    assert.match(small, /0\.1%/);
    assert.match(render({ used: 1, limit: 1_000_000, usage: 0 }), /&lt;0\.1%/);
    assert.match(render({ used: 150, limit: 100, usage: 100, usedToLimitRatio: 1 }), /150%/);
    assert.match(render({ used: null, limit: null, usage: 100, usedToLimitRatio: 1.75 }), /175%/);
    const unlimited = render({ limit: null, usage: null, unlimited: true });
    assert.match(unlimited, /7 B \/ Unlimited/);
    assert.doesNotMatch(unlimited, /%|<svg/);
    const unreadable = render({ readState: "error" });
    assert.match(unreadable, /error/);
    assert.doesNotMatch(unreadable, /7 B|%|<svg/);
  });
}

test("guest tag keeps its link, window target and literal punctuation", () => {
  const html = renderToStaticMarkup(createElement(Tag, { tags: [
    { name: "Buy; here", href: "/go/example", newWindow: true },
  ] }));
  assert.match(html, /Buy; here/);
  assert.match(html, /href="\/go\/example"/);
  assert.match(html, /target="_blank"/);
  assert.match(html, /rel="noopener noreferrer"/);
});
