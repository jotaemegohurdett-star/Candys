---
name: OpenAPI regex escaping
description: Avoid double-escaping regular expressions in YAML schemas that generate Zod validators.
---

In single-quoted OpenAPI YAML scalars, write regex escapes such as `\s` and `\.` with one backslash. Doubling them survives YAML parsing and can produce an over-escaped JavaScript `RegExp`, rejecting otherwise valid inputs.

**Why:** An over-escaped generated email validator blocked checkout preference creation before Mercado Pago was called.

**How to apply:** After changing an OpenAPI regex, regenerate the client/server schemas and test the generated validator with valid and invalid examples.
