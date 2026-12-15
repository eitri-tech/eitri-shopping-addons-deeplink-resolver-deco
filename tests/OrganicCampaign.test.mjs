// node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { organicCampaignDetails } from "../src/services/UtmService.js";

const organic = (source) => ({ source, medium: "organic", campaign: "(organic)" });

test("Google orgânico (web ou app do Google) vira google / organic", () => {
  assert.deepEqual(organicCampaignDetails({ queryString: undefined, referrer: "https://www.google.com/" }), organic("google"));
  assert.deepEqual(organicCampaignDetails({ queryString: "", referrer: "https://www.google.com.br/" }), organic("google"));
  assert.deepEqual(
    organicCampaignDetails({ queryString: "", referrer: "android-app://com.google.android.googlequicksearchbox/https/www.google.com" }),
    organic("google"),
  );
});

test("outros buscadores viram <buscador> / organic", () => {
  assert.deepEqual(organicCampaignDetails({ referrer: "https://www.bing.com/" }), organic("bing"));
  assert.deepEqual(organicCampaignDetails({ referrer: "https://duckduckgo.com/" }), organic("duckduckgo"));
  assert.deepEqual(organicCampaignDetails({ referrer: "https://br.search.yahoo.com/" }), organic("yahoo"));
});

test("site que não é buscador vira <host> / referral", () => {
  assert.deepEqual(organicCampaignDetails({ referrer: "https://www.instagram.com/" }), {
    source: "instagram.com",
    medium: "referral",
    campaign: "(referral)",
  });
});

test("entrada com campanha não manda nada (o Firebase já atribui pelo link)", () => {
  const referrer = "https://www.google.com/";
  for (const queryString of ["utm_source=google&utm_medium=cpc", "gclid=abc", "gbraid=xyz", "utm_campaign=bf"]) {
    assert.equal(organicCampaignDetails({ queryString, referrer }), null, queryString);
  }
});

test("sem origem externa não manda nada", () => {
  for (const referrer of ["https://www.montecarlo.com.br/", "android-app://com.android.chrome", "", null, undefined]) {
    assert.equal(organicCampaignDetails({ queryString: "", referrer, storeHost: "www.montecarlo.com.br" }), null, String(referrer));
  }
  assert.equal(organicCampaignDetails({ referrer: "https://www.newbalance.com.br/", storeHost: "www.newbalance.com.br" }), null);
});

test("domínio parecido com buscador não é tratado como buscador", () => {
  assert.equal(organicCampaignDetails({ referrer: "https://notgoogle.com/" }).medium, "referral");
});

test("google.<outro domínio> não passa por Google", () => {
  assert.equal(organicCampaignDetails({ referrer: "https://google.evil.com/" }).medium, "referral");
  assert.equal(organicCampaignDetails({ referrer: "https://www.google.co.uk/" }).source, "google");
});

test("páginas de terceiros em *.google.com ficam como referral", () => {
  assert.deepEqual(organicCampaignDetails({ referrer: "https://sites.google.com/view/x" }), {
    source: "sites.google.com",
    medium: "referral",
    campaign: "(referral)",
  });
  assert.equal(organicCampaignDetails({ referrer: "https://google.com/" }).source, "google");
});

test("Yahoo Japão conta como buscador", () => {
  assert.equal(organicCampaignDetails({ referrer: "https://search.yahoo.co.jp/" }).medium, "organic");
});

test("rede social vira <host> / referral (GA4 classifica como Organic Social pelo source)", () => {
  assert.deepEqual(organicCampaignDetails({ referrer: "https://l.instagram.com/" }), {
    source: "l.instagram.com",
    medium: "referral",
    campaign: "(referral)",
  });
});
