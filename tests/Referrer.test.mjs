// node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { nextUtmParams, normalizeReferrer, isExternalOrigin } from "../src/services/UtmService.js";

const google = "https://www.google.com/";

test("orgânico (link sem UTM vindo do Google) grava o referrer no utmi_part", () => {
  assert.deepEqual(nextUtmParams({ queryString: undefined, referrer: google }), {
    utm_source: null, utm_medium: null, utm_campaign: null, utmi_part: google,
  });
});

test("referrer do app do Google (android-app://) vira a URL web", () => {
  assert.equal(normalizeReferrer("android-app://com.google.android.googlequicksearchbox/https/www.google.com"), google);
  assert.equal(normalizeReferrer({ referrer: "https://www.bing.com" }), "https://www.bing.com/");
  assert.equal(normalizeReferrer(null), null);
});

const storeHost = "www.montecarlo.com.br";

test("origem interna, de app sem URL web ou vazia não grava nada", () => {
  for (const referrer of ["https://www.montecarlo.com.br/", "android-app://com.android.chrome", "", null]) {
    assert.equal(nextUtmParams({ queryString: "", referrer, storeHost }), null, String(referrer));
  }
  assert.equal(isExternalOrigin("https://evilmontecarlo.com.br/", storeHost), true);
});

test("domínio interno vem do providerInfo.host da loja, não fixo", () => {
  const nb = "https://www.newbalance.com.br";
  assert.equal(isExternalOrigin("https://www.newbalance.com.br/tenis", nb), false);
  assert.equal(isExternalOrigin("https://secure.newbalance.com.br/checkout", "newbalance.com.br"), false);
  assert.equal(isExternalOrigin("https://www.montecarlo.com.br/", nb), true);
  assert.equal(isExternalOrigin("https://www.newbalance.com.br/", undefined), true);
  const stored = { utm_source: "push_app" };
  assert.equal(nextUtmParams({ queryString: "", referrer: "https://www.newbalance.com.br/", stored, storeHost: nb }), null);
});

const cleared = { utm_source: null, utm_medium: null, utm_campaign: null };

test("orgânico com origem guardada diferente: vale a última (last click)", () => {
  const stored = { utm_ipart: "https://www.bing.com/" };
  assert.deepEqual(nextUtmParams({ queryString: "srsltid=abc", referrer: google, stored }), { ...cleared, utmi_part: google });
});

test("orgânico com campanha guardada (push): zera a campanha com null explícito", () => {
  const stored = { utm_source: "push_app", utm_medium: "salesforce", utm_campaign: "20261130_push" };
  assert.deepEqual(nextUtmParams({ queryString: undefined, referrer: google, stored }), { ...cleared, utmi_part: google });
});

test("orgânico igual ao já guardado (com campanha zerada) não regrava", () => {
  const stored = { ...cleared, utm_ipart: google };
  assert.equal(nextUtmParams({ queryString: "srsltid=abc", referrer: google, stored }), null);
});

test("só a origem guardada, sem os null (gravada pela versão antiga), regrava para zerar a campanha", () => {
  assert.deepEqual(nextUtmParams({ queryString: "", referrer: google, stored: { utm_ipart: google } }), { ...cleared, utmi_part: google });
});

test("entrada por campanha troca tudo: UTMs do link, origem da entrada, null no que falta", () => {
  const stored = { utm_source: "crmback", utm_medium: "email", utm_campaign: "natal", utm_ipart: "https://www.bing.com/" };
  assert.deepEqual(nextUtmParams({ queryString: "utm_source=google&utm_medium=cpc", referrer: null, stored }), {
    utm_source: "google", utm_medium: "cpc", utm_campaign: null, utmi_part: null,
  });
  assert.deepEqual(nextUtmParams({ queryString: "gclid=abc", referrer: google, stored }), { ...cleared, utmi_part: google });
  assert.deepEqual(nextUtmParams({ queryString: "gclid=abc", referrer: null, stored }), { ...cleared, utmi_part: null });
});

test("link com UTM igual ao guardado regrava (renova a janela)", () => {
  const stored = { utm_source: "push", utm_medium: null, utm_campaign: "x", utm_ipart: null };
  assert.deepEqual(nextUtmParams({ queryString: "utm_source=push&utm_campaign=x", referrer: null, stored }), {
    utm_source: "push", utm_medium: null, utm_campaign: "x", utmi_part: null,
  });
});

test("direta ou link interno não apaga nem renova a campanha guardada", () => {
  const stored = { utm_source: "push_app", utm_medium: "salesforce" };
  for (const referrer of [null, "", "https://www.montecarlo.com.br/aneis"]) {
    assert.equal(nextUtmParams({ queryString: "", referrer, stored, storeHost }), null, String(referrer));
    assert.equal(nextUtmParams({ queryString: "srsltid=abc&sort=price", referrer, stored, storeHost }), null, String(referrer));
  }
});

test("link interno só com utmi_* mescla sem apagar a campanha guardada", () => {
  const stored = { utm_source: "push_app", utm_medium: "salesforce", utm_ipart: google };
  assert.deepEqual(nextUtmParams({ queryString: "utmi_cp=V123", referrer: null, stored }), { ...stored, utmi_cp: "V123" });
});

test("utm_campaign sem utm_source e sem referrer não é clique novo", () => {
  const stored = { utm_source: "google", utm_medium: "cpc" };
  assert.deepEqual(nextUtmParams({ queryString: "utm_campaign=x", referrer: null, stored }), { ...stored, utm_campaign: "x" });
});
