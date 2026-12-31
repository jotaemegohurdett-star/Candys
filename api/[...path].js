export const config = {
  api: {
    bodyParser: false,
  },
};

// Vercel compiles this entry to CommonJS. Load the prebuilt ESM bundle
// dynamically so the runtime does not try to require a .mjs file.
const appPromise = import("./vercel-bundle.mjs").then(
  (module) => module.default,
);

export default async function handler(req, res) {
  const originalApiPath = req.query?.__apiPath;
  if (typeof originalApiPath === "string") {
    const rewrittenUrl = new URL(req.url || "/", "http://vercel.local");
    rewrittenUrl.searchParams.delete("__apiPath");
    const query = rewrittenUrl.searchParams.toString();
    req.url = `/api/${originalApiPath}${query ? `?${query}` : ""}`;
  }

  const requestUrl = new URL(req.url || "/", "http://vercel.local");
  const isTemporaryReplitRead =
    requestUrl.pathname === "/api/catalog" ||
    requestUrl.pathname === "/api/stock" ||
    requestUrl.pathname.startsWith("/api/storage/objects/uploads/");
  if (
    req.method === "GET" &&
    isTemporaryReplitRead
  ) {
    try {
      const upstreamUrl = new URL(
        `https://candy-pet.replit.app${requestUrl.pathname}`,
      );
      upstreamUrl.search = requestUrl.search;
      const upstream = await fetch(upstreamUrl);
      const contentType = upstream.headers.get("content-type");
      if (contentType) res.setHeader("Content-Type", contentType);
      res.setHeader("Cache-Control", "no-store");
      res.statusCode = upstream.status;
      res.end(Buffer.from(await upstream.arrayBuffer()));
      return;
    } catch {
      res.statusCode = 502;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      res.end(JSON.stringify({ error: "CATALOG_SOURCE_UNAVAILABLE" }));
      return;
    }
  }

  const app = await appPromise;
  return app(req, res);
}
