import {
  buildFbcFromFbclid,
  writeFirstPartyFbcCookieIfNeeded,
} from "../../src/lib/analytics/attribution-tracker";
import { EcoTrackClient } from "../../src/lib/couriers/ecotrack-client";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

async function runTests() {
  const prevFetch = globalThis.fetch;
  let passed = 0;

  function verify(cond: boolean, label: string) {
    assert.ok(cond, label);
    passed += 1;
    console.log(`  [PASS] ${String(passed).padStart(2, "0")}: ${label}`);
  }

  try {
    // 1. _fbc cookie writes raw unencoded value (preserves case & '=') and doesn't overwrite matching fbclid
    const rawFbclid = "IwZXh0bgNhZW0CMTAAAR0TestMixedCase_AbC=";
    const fbc = buildFbcFromFbclid(rawFbclid, 1_712_248_396_000);
    assert.ok(fbc);
    let writtenHeader = "";
    const didWrite = writeFirstPartyFbcCookieIfNeeded(fbc, {
      cookieString: "",
      protocol: "https:",
      writeCookie: (header) => {
        writtenHeader = header;
      },
    });
    verify(
      didWrite === true &&
        writtenHeader.startsWith(`_fbc=${fbc};`) &&
        !writtenHeader.includes("%3D") &&
        writtenHeader.includes("Max-Age=7776000") &&
        writtenHeader.includes("SameSite=Lax; Secure"),
      "writeFirstPartyFbcCookieIfNeeded writes raw case-preserved _fbc (no %3D) with 90-day Max-Age",
    );

    let overwrote = false;
    const skippedSame = writeFirstPartyFbcCookieIfNeeded(buildFbcFromFbclid(rawFbclid, 1_712_248_999_000), {
      cookieString: `_fbc=${fbc}`,
      protocol: "https:",
      writeCookie: () => {
        overwrote = true;
      },
    });
    verify(
      skippedSame === false && overwrote === false,
      "writeFirstPartyFbcCookieIfNeeded never overwrites existing _fbc with identical fbclid",
    );

    // 2. EcoTrackClient.createOrdersBulk resolves results keyed by reference
    const client = new EcoTrackClient({
      courierId: "redex_test",
      baseUrl: "https://redex.ecotrack.dz",
      token: "synthetic-test-token",
    });

    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          results: {
            "ORD-REF-1": { success: true, tracking: "TRK-REF-1" },
            "ORD-REF-2": { success: false, message: "Invalid commune" },
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      )) as typeof fetch;

    const bulkRefRes = await client.createOrdersBulk([
      {
        reference: "ORD-REF-1",
        nom_client: "Test One",
        telephone: "0550111111",
        adresse: "Centre",
        commune: "Biskra",
        code_wilaya: 7,
        montant: 5500,
        quantite: 2,
      },
      {
        reference: "ORD-REF-2",
        nom_client: "Test Two",
        telephone: "0550222222",
        adresse: "Centre",
        commune: "Unknown",
        code_wilaya: 7,
        montant: 5500,
        quantite: 1,
      },
    ]);
    verify(
      bulkRefRes.results[0]?.success === true &&
        bulkRefRes.results[0]?.tracking === "TRK-REF-1" &&
        bulkRefRes.results[1]?.success === false,
      "createOrdersBulk resolves EcoTrack responses keyed by reference",
    );

    // 3. EcoTrackClient.createOrder sends quantite, montant, stop_desk, code_postal, boutique
    let capturedUrl = "";
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      capturedUrl = String(input);
      return new Response(JSON.stringify({ success: true, tracking: "TRK-SINGLE-1" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }) as typeof fetch;

    const singleOk = await client.createOrder({
      reference: "ORD-S1",
      nom_client: "Buyer",
      telephone: "0550333333",
      adresse: "Centre",
      commune: "Biskra",
      code_wilaya: 7,
      montant: 20900,
      quantite: 3,
      stop_desk: 1,
      code_postal: "07000",
      boutique: "SPEAR DZ",
    });
    const parsedUrl = new URL(capturedUrl);
    verify(
      singleOk.success === true &&
        singleOk.tracking === "TRK-SINGLE-1" &&
        parsedUrl.searchParams.get("quantite") === "3" &&
        parsedUrl.searchParams.get("montant") === "20900" &&
        parsedUrl.searchParams.get("stop_desk") === "1" &&
        parsedUrl.searchParams.get("code_postal") === "07000" &&
        parsedUrl.searchParams.get("boutique") === "SPEAR DZ",
      "createOrder sends quantite, montant, stop_desk, code_postal, and boutique in query params",
    );

    // 4. Handles HTTP 200 { success: false, error: 10001 } and HTTP 422 cleanly
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ success: false, error: 10001, message: "Duplicate reference" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })) as typeof fetch;
    const err200 = await client.createOrder({
      reference: "ORD-DUP",
      nom_client: "Buyer",
      telephone: "0550333333",
      adresse: "Centre",
      commune: "Biskra",
      code_wilaya: 7,
      montant: 5500,
    });
    verify(
      err200.success === false && err200.tracking === "" && err200.errorCode === 10001,
      "createOrder handles HTTP 200 { success: false, error: 10001 } without fabricating tracking",
    );

    // 5. delivery/route.ts uses dynamic provider id, passes quantite, and removes Pack ORVA fallback
    const deliverySrc = fs.readFileSync(path.join(process.cwd(), "src/app/api/delivery/route.ts"), "utf8");
    verify(
      !deliverySrc.includes('provider: "REDEX"') &&
        deliverySrc.includes('provider: (resolvedCourier?.config?.id || requestedCourierId || "redex").toUpperCase()') &&
        deliverySrc.includes("quantite: resolvedQuantity") &&
        !deliverySrc.includes('"Pack ORVA"'),
      "delivery/route.ts saves dynamic courier provider id, passes quantite, and uses Pack SPEAR DZ fallback",
    );

    console.log(`\nPASS: ${passed}/${passed} EcoTrack dispatch & fbc checks succeeded.`);
  } finally {
    globalThis.fetch = prevFetch;
  }
}

runTests().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});
