---
name: Vercel monorepo API entry
description: Deployment constraint for the Candy's Pet Express API in the Vercel-hosted pnpm monorepo
---

Use a JavaScript Vercel function entry with a dynamic import of the prebuilt Express bundle when deploying this monorepo to Vercel.

**Why:** Vercel's function typecheck followed stricter Node ESM resolution than the local TypeScript project and rejected extensionless imports plus CJS interop even though the local build and typecheck passed. A static import of the `.mjs` bundle is then compiled to CommonJS and fails with `ERR_REQUIRE_ESM`; dynamic import works in that runtime.

**How to apply:** Keep the Vercel build command generating the API bundle before the storefront build, keep the function entry pointed at that bundle, and load it with `import()` rather than a static import. Validate both the local API typecheck and a live `/api/catalog` request after deployment.

When the API project uses `rootDirectory: api`, Vercel may still read the root `vercel.json` build command but execute it from `api`; provide a wrapper there that changes back to the repository root. Check the API project's output directory too, and verify `/api/healthz` and `/api/catalog` return JSON rather than trusting `READY` alone.

**Why:** Vercel's project root changes the build command's working directory and expected output folder; a deployment can be marked ready while serving the storefront fallback instead of API data.

**How to apply:** Before changing the API project's root directory, confirm the build script path and output directory for that root, then test both production API endpoints.