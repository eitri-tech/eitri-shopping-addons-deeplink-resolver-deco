// node --test tests/*.test.mjs
// Pipeline de URLs do resolveDeeplinkPath: link de outro domínio vai para o navegador,
// não vira vitrine de categoria. Pacotes do Eitri e serviços vizinhos viram stubs.
import { registerHooks } from "node:module";
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";

const calls = [];
globalThis.__stubs = {
  configs: { providerInfo: { host: "https://www.loja.com.br" } },
  nav: (name) => (...args) => calls.push([name, ...args]),
};

const NAV = ["closeEitriApp", "openEitriApp", "openHome", "openLandingPage", "openProductBySlug", "openRedirectLinkBrowser", "openWebFlow"];
const STUBS = {
  "eitri-bifrost": "export default { http: { get: async () => { throw new Error('404'); } } };",
  "eitri-shopping-vtex-shared":
    "export const App = { get configs() { return globalThis.__stubs.configs; } }; export const Vtex = { cms: { getPagesByName: async () => [] } };",
  "./NavigationService": NAV.map((n) => `export const ${n} = globalThis.__stubs.nav(${JSON.stringify(n)});`).join("\n"),
  "./UtilService": "export const delay = async () => {};",
  "./SitePageResolver": "export const resolveDeeplinkFromSitePages = async () => false;",
  "./AppSitePages": "export const resolveDeeplinkToAppSitePage = () => false;",
};
registerHooks({
  resolve: (specifier, context, next) =>
    specifier in STUBS ? { url: `stub:${specifier}`, shortCircuit: true } : next(specifier, context),
  load: (url, context, next) =>
    url.startsWith("stub:") ? { format: "module", source: STUBS[url.slice(5)], shortCircuit: true } : next(url, context),
});

const { resolveDeeplinkPath } = await import(new URL("../src/services/DeeplinkResolver.js", import.meta.url).href);

beforeEach(() => {
  calls.length = 0;
});

test("link de outro domínio abre no navegador, não vira vitrine", async () => {
  await resolveDeeplinkPath("https://www.instagram.com/loja");
  assert.equal(calls.some(([name]) => name === "openEitriApp"), false);
  assert.deepEqual(calls.at(-1)[0], "openRedirectLinkBrowser");
});

test("caminho do domínio da loja continua virando vitrine de categoria", async () => {
  await resolveDeeplinkPath("https://www.loja.com.br/feminino/corrida");
  const catalog = calls.find(([name, slug]) => name === "openEitriApp" && slug === "home");
  assert.deepEqual(catalog?.[2]?.params?.facets, [
    { key: "category-1", value: "feminino" },
    { key: "category-2", value: "corrida" },
  ]);
});
