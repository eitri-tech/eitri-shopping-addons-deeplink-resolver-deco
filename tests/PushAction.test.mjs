// node --test tests/*.test.mjs
import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";

const STUBS = {
  "eitri-bifrost": "export default {};",
  "./NavigationService":
    "const noop = () => {}; export const closeEitriApp = noop, navigateHome = noop, navigateSearch = noop, navigateToCategory = noop, openProductBySlug = noop;",
};
registerHooks({
  resolve: (specifier, context, next) =>
    specifier in STUBS ? { url: `stub:${specifier}`, shortCircuit: true } : next(specifier, context),
  load: (url, context, next) =>
    url.startsWith("stub:") ? { format: "module", source: STUBS[url.slice(5)], shortCircuit: true } : next(url, context),
});

const { pushActionContent } = await import(new URL("../src/services/NotificationDeepLinkService.js", import.meta.url).href);

test("push search com utm_*: o termo fica limpo", () => {
  assert.deepEqual(pushActionContent({ action: "search", value: "shirts", utm_source: "push", utm_campaign: "bf" }), {
    action: "search", value: "shirts", title: "",
  });
});

test("push product/collection não recebem dados extras da push", () => {
  assert.equal(pushActionContent({ action: "product", value: "tenis-x", foo: "1" }).value, "tenis-x");
  assert.equal(pushActionContent({ action: "collection", value: "123", title: "Ofertas", foo: "1" }).value, "123");
});

test("push category mantém a query extra, sem UTMs", () => {
  assert.deepEqual(pushActionContent({ action: "category", value: "/calcados?map=c", order: "OrderByPriceASC", utmi_cp: "v1", title: "T" }), {
    action: "category", value: "/calcados?map=c&order=OrderByPriceASC", title: "T",
  });
});
