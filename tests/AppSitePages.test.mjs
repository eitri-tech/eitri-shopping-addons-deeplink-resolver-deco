// node --test tests/*.test.mjs
// Modo `"sitePages": { "enabled": true }`: links do site e de esquema viram a URL do site na home.
import { registerHooks } from "node:module";
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";

const calls = [];
globalThis.__stubs = {
  configs: {},
  openEitriApp: (slug, params) => calls.push(["openEitriApp", slug, params]),
  navigateToCategory: (value, title) => calls.push(["navigateToCategory", value, title]),
  noop: () => calls.push(["noop"]),
};

const STUBS = {
  "eitri-bifrost": "export default {};",
  "eitri-shopping-vtex-shared": "export const App = { get configs() { return globalThis.__stubs.configs; } };",
  "./ProductService": "export const getProductById = async () => null, getProductBySlug = async () => null;",
  "./NavigationService":
    "const { openEitriApp, navigateToCategory, noop } = globalThis.__stubs; export { openEitriApp, navigateToCategory }; export const openBrowser = noop, openProduct = noop, openLandingPage = noop, closeEitriApp = noop, navigateHome = noop, navigateSearch = noop, openProductBySlug = noop;",
  "./DeeplinkResolver": "export const resolveDeeplinkFromRemoteConfig = async () => false, landingPageExistsInCms = async () => false;",
  "./UtilService": "export const delay = async () => {};",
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
const { resolveDeeplinkToAppSitePage, siteListingQuery } = await import(new URL("AppSitePages.js", root).href);
const { deeplinkActionsExecutor } = await import(new URL("NotificationDeepLinkService.js", root).href);

const APP_MODE = {
  deeplinkResolver: { slug: "deeplink-resolver" },
  sitePages: { enabled: true },
  providerInfo: { host: "https://www.loja.com.br" },
};
const home = (deeplink) => ["openEitriApp", "home", { deeplink }];

beforeEach(() => {
  calls.length = 0;
  globalThis.__stubs.configs = APP_MODE;
});

test("link http da loja vai inteiro para a home", () => {
  assert.equal(resolveDeeplinkToAppSitePage("https://www.loja.com.br/lancamentos?order=OrderByPriceASC&utm_source=push"), true);
  assert.equal(resolveDeeplinkToAppSitePage("www.loja.com.br/corrida"), true);
  assert.deepEqual(calls, [
    home("https://www.loja.com.br/lancamentos?order=OrderByPriceASC&utm_source=push"),
    home("https://www.loja.com.br/corrida"),
  ]);
});

test("link de outro domínio segue o pipeline", () => {
  assert.equal(resolveDeeplinkToAppSitePage("https://instagram.com/loja"), false);
  assert.deepEqual(calls, []);
});

test("formato anterior deeplinkResolver.sitePages: \"app\" segue aceito", () => {
  globalThis.__stubs.configs = {
    deeplinkResolver: { slug: "deeplink-resolver", sitePages: "app" },
    providerInfo: APP_MODE.providerInfo,
  };
  assert.equal(resolveDeeplinkToAppSitePage("https://www.loja.com.br/lancamentos"), true);
  assert.deepEqual(calls, [home("https://www.loja.com.br/lancamentos")]);
});

test("sitePages.enabled false nada muda", () => {
  globalThis.__stubs.configs = { ...APP_MODE, sitePages: { enabled: false } };
  assert.equal(resolveDeeplinkToAppSitePage("https://www.loja.com.br/lancamentos"), false);
});

test("sem sitePages nada muda", () => {
  globalThis.__stubs.configs = { providerInfo: APP_MODE.providerInfo };
  assert.equal(resolveDeeplinkToAppSitePage("https://www.loja.com.br/lancamentos"), false);
  deeplinkActionsExecutor({ action: "category", value: "corrida", title: "Corrida" });
  assert.deepEqual(calls, [["navigateToCategory", "corrida", "Corrida"]]);
});

test("category da doc da Eitri: filtro em JSON vira filter.<chave>, ordenação e UTM seguem", async () => {
  await resolveUriDeeplinkScheme(
    "loja://category/corrida/tenis?filters=%7B%22cor%22%3A%20%22preta%22%2C%22tamanho%22%3A%5B%2240%22%2C%2241%22%5D%7D&order=OrderByPriceASC&title=Corrida&utm_source=push",
  );
  assert.deepEqual(calls, [
    home("https://www.loja.com.br/corrida/tenis?filter.cor=preta&filter.tamanho=40&filter.tamanho=41&order=OrderByPriceASC&utm_source=push"),
  ]);
});

test("landingpage e path sem prefixo abrem a página do site", async () => {
  await resolveUriDeeplinkScheme("loja://landingpage/calendario-nb");
  await resolveUriDeeplinkScheme("loja://lancamentos?O=OrderByReleaseDateDESC");
  assert.deepEqual(calls, [
    home("https://www.loja.com.br/calendario-nb"),
    home("https://www.loja.com.br/lancamentos?O=OrderByReleaseDateDESC"),
  ]);
});

test("collection, search e account continuam como antes", async () => {
  await resolveUriDeeplinkScheme("loja://collection?filter=577&order=OrderByPriceDESC");
  await resolveUriDeeplinkScheme("loja://account/EditProfile");
  assert.equal(calls.length, 2);
  assert.equal(calls[0][2].route, "ProductCatalog");
  assert.deepEqual(calls[0][2].params.facets, [{ key: "productClusterIds", value: "577" }]);
  assert.equal(calls[0][2].params.sort, "OrderByPriceDESC");
  assert.deepEqual(calls[1], ["openEitriApp", "account", { route: "EditProfile" }]);
});

test("push category: path com query da push", () => {
  deeplinkActionsExecutor({ action: "category", value: "lancamentos&order=OrderByPriceASC&utm_campaign=natal" });
  deeplinkActionsExecutor({ action: "category", value: "/feminino/corrida?filter.tamanho=37" });
  assert.deepEqual(calls, [
    home("https://www.loja.com.br/lancamentos?order=OrderByPriceASC&utm_campaign=natal"),
    home("https://www.loja.com.br/feminino/corrida?filter.tamanho=37"),
  ]);
});

test("filtro JSON inválido é ignorado", () => {
  assert.equal(siteListingQuery("filter=5454&order=OrderByPriceASC"), "order=OrderByPriceASC");
  assert.equal(siteListingQuery(""), "");
});

test("link só com query (sem path) não vira página", async () => {
  await resolveUriDeeplinkScheme("loja://?utm_source=push");
  // nenhuma tela aberta: o pipeline segue e fecha o resolver (closeEitriApp)
  assert.deepEqual(calls, [["noop"]]);
});

test("fragmento (#) do link por esquema não gruda no último parâmetro", async () => {
  await resolveUriDeeplinkScheme("loja://category/corrida?order=OrderByPriceASC#topo");
  assert.deepEqual(calls, [home("https://www.loja.com.br/corrida?order=OrderByPriceASC")]);
});

test("domínio sem www e caminho com caractere codificado chegam como vieram", () => {
  assert.equal(resolveDeeplinkToAppSitePage("https://loja.com.br/t%C3%AAnis?utm_source=email"), true);
  assert.deepEqual(calls, [home("https://loja.com.br/t%C3%AAnis?utm_source=email")]);
});

test("push category com a URL inteira do site no value", () => {
  deeplinkActionsExecutor({ action: "category", value: "https://www.loja.com.br/corrida&order=OrderByPriceASC" });
  assert.deepEqual(calls, [home("https://www.loja.com.br/corrida?order=OrderByPriceASC")]);
});

test("push category com URL de outro domínio segue o fluxo antigo", () => {
  deeplinkActionsExecutor({ action: "category", value: "https://instagram.com/loja", title: "x" });
  assert.deepEqual(calls, [["navigateToCategory", "https://instagram.com/loja", "x"]]);
});

test("account/favorites (doc da Eitri) segue para o app de conta, com ou sem sitePages", async () => {
  await resolveUriDeeplinkScheme("loja://account/favorites");
  globalThis.__stubs.configs = { providerInfo: APP_MODE.providerInfo };
  await resolveUriDeeplinkScheme("loja://account/favorites?utm_source=push");
  assert.deepEqual(calls, [
    ["openEitriApp", "account", { route: "favorites" }],
    ["openEitriApp", "account", { utm_source: "push", route: "favorites" }],
  ]);
});
