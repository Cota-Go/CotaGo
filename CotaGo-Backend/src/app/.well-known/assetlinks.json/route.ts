export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  const packageName = process.env.ANDROID_APP_PACKAGE?.trim();
  const fingerprint = process.env.ANDROID_APP_SHA256_CERT_FINGERPRINT?.trim();

  const validPackage = packageName && /^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*)+$/.test(packageName);
  const validFingerprint = fingerprint && /^(?:[A-Fa-f0-9]{2}:){31}[A-Fa-f0-9]{2}$/.test(fingerprint);
  if (!validPackage || !validFingerprint) {
    return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  }

  return Response.json([{
    relation: ["delegate_permission/common.handle_all_urls", "delegate_permission/common.get_login_creds"],
    target: {
      namespace: "android_app",
      package_name: packageName,
      sha256_cert_fingerprints: [fingerprint.toUpperCase()],
    },
  }], { headers: { "Cache-Control": "no-store" } });
}
