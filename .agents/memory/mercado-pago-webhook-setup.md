---
name: Mercado Pago webhook setup
description: Production Webhooks dashboard setup, endpoint behavior, and safe signing-key rotation.
---

For Candy's Pet Checkout Pro, configure the production webhook on the existing Mercado Pago developer application. Select the payment event (`Pagos (legacy)` in the current Chilean dashboard) and avoid unrelated events. The webhook endpoint accepts POST notifications; opening it in a browser sends GET and may show a 404, which does not establish that the webhook URL is wrong.

The Mercado Pago dashboard's `Restablecer` action can rotate the signing key and clear the production URL field. After rotating, re-enter the production URL and save the configuration again. If a signing key is ever visible in a screenshot or chat, treat it as compromised, rotate it, and store only the replacement in Replit Secrets as `MP_WEBHOOK_SECRET`; never put its value in chat.

**Why:** The mobile developer panel's reset flow cleared the entered URL, and a revealed key was included in screenshots while the endpoint's browser GET response looked like a URL error.

**How to apply:** Before activation, check the production URL and payment event, rotate any exposed key, save the settings, then update Replit Secrets. Verify the backend health and catalog routes after publishing; do not make a live payment just to test the webhook setup.
