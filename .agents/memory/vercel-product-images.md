---
name: Vercel product images
description: Asset tracking requirements for Candy's Pet storefront deployments.
---

Storefront images needed by Vercel must live in a tracked artifact asset directory, not only in `attached_assets`.

**Why:** The workspace-wide ignore rule excludes `attached_assets`, so local Vite builds can succeed while a Git-based Vercel build cannot find the uploaded file.

**How to apply:** Before importing an uploaded image into storefront code, check whether Git tracks it. Copy required assets into the artifact's `src/assets` directory and verify the full production build before pushing.
