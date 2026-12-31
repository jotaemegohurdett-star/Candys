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
    req.url = "/api/" + originalApiPath + (query ? "?" + query : "");
  }

  const app = await appPromise;
  return app(req, res);
}
