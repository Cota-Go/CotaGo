import { afterEach, expect, test } from "@jest/globals";
import { GET } from "../src/app/.well-known/assetlinks.json/route";

const oldPackage = process.env.ANDROID_APP_PACKAGE;
const oldFingerprint = process.env.ANDROID_APP_SHA256_CERT_FINGERPRINT;

afterEach(() => {
  if (oldPackage === undefined) delete process.env.ANDROID_APP_PACKAGE;
  else process.env.ANDROID_APP_PACKAGE = oldPackage;
  if (oldFingerprint === undefined) delete process.env.ANDROID_APP_SHA256_CERT_FINGERPRINT;
  else process.env.ANDROID_APP_SHA256_CERT_FINGERPRINT = oldFingerprint;
});

test("publica a associação Android configurada no ambiente", async () => {
  process.env.ANDROID_APP_PACKAGE = "com.example.cotago";
  process.env.ANDROID_APP_SHA256_CERT_FINGERPRINT = Array(32).fill("ab").join(":");

  const response = GET();
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("application/json");
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.json()).toEqual([{
    relation: ["delegate_permission/common.handle_all_urls", "delegate_permission/common.get_login_creds"],
    target: {
      namespace: "android_app",
      package_name: "com.example.cotago",
      sha256_cert_fingerprints: [Array(32).fill("AB").join(":")],
    },
  }]);
});

test.each([
  [undefined, undefined],
  ["com.example.cotago", undefined],
  [undefined, Array(32).fill("AA").join(":")],
  ["invalid-package", Array(32).fill("AA").join(":")],
  ["com.example.cotago", "invalid-fingerprint"],
  ["com.example.cotago", Array(31).fill("AA").join(":")],
])("não associa quando a configuração é ausente ou inválida", (packageName, fingerprint) => {
  if (packageName === undefined) delete process.env.ANDROID_APP_PACKAGE;
  else process.env.ANDROID_APP_PACKAGE = packageName;
  if (fingerprint === undefined) delete process.env.ANDROID_APP_SHA256_CERT_FINGERPRINT;
  else process.env.ANDROID_APP_SHA256_CERT_FINGERPRINT = fingerprint;
  const response = GET();
  expect(response.status).toBe(404);
  expect(response.headers.get("cache-control")).toBe("no-store");
});
