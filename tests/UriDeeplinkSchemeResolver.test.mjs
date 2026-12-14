// node --test tests/*.test.mjs
// Links por esquema (`<scheme>://account/...`) sem Eitri: dependências viram stubs.
import { registerHooks } from "node:module";
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";

const calls = [];
globalThis.__stubs = {
  openEitriApp: (slug, params) => calls.push(["openEitriApp", slug, params]),
  noop: () => calls.push(["noop"]),
};

const STUBS = {
  "eitri-bifrost": "export default {};",
  "./ProductService": "export const getProductById = async () => null, getProductBySlug = async () => null;",
  "./NavigationService":
    "const { openEitriApp, noop } = globalThis.__stubs; export { openEitriApp }; export const openBrowser = noop, openProduct = noop, openLandingPage = noop, closeEitriApp = noop;",
  "./DeeplinkResolver": "export const resolveDeeplinkFromRemoteConfig = async () => false, landingPageExistsInCms = async () => false;",
  "./UtilService": "export const delay = async () => {};",
  "eitri-shopping-vtex-shared": "export const App = { configs: {} };",
};
registerHooks({
  resolve: (specifier, context, next) =>
    specifier in STUBS
      ? { url: `stub:${specifier}`, shortCircuit: true }
      : // imports relativos sem extensão (como o bundler da Eitri resolve)
        next(/^\.\.?\//.test(specifier) && !/\.\w+$/.test(specifier) ? `${specifier}.js` : specifier, context),
  load: (url, context, next) =>
    url.startsWith("stub:") ? { format: "module", source: STUBS[url.slice(5)], shortCircuit: true } : next(url, context),
});

const root = new URL("../src/services/", import.meta.url);
const { resolveUriDeeplinkScheme } = await import(new URL("UriDeeplinkSchemeResolver.js", root).href);

beforeEach(() => {
  calls.length = 0;
});

test("account repassa os parâmetros do link para a tela (preview do Studio com data)", async () => {
  await resolveUriDeeplinkScheme("montecarlo-dev://account/StudioPreview/abc_-1/%2F?at=2026-12-01T12%3A00%3A00Z");
  assert.deepEqual(calls, [["openEitriApp", "account", { at: "2026-12-01T12:00:00Z", route: "StudioPreview/abc_-1/%2F" }]]);
});

test("account sem parâmetros abre só a route, como antes", async () => {
  await resolveUriDeeplinkScheme("montecarlo://account/OrderList");
  assert.deepEqual(calls, [["openEitriApp", "account", { route: "OrderList" }]]);
});

test("um parâmetro route no link não troca a tela aberta", async () => {
  await resolveUriDeeplinkScheme("montecarlo://account/Wishlist?route=SignIn&x=1");
  assert.deepEqual(calls, [["openEitriApp", "account", { route: "Wishlist", x: "1" }]]);
});
