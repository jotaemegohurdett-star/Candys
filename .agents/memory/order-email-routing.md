---
name: Order email routing
description: Candy's Pet's intended recipient and reply-to behavior for order notifications.
---

The owner needs order notifications delivered to the inbox she actively checks. Use that same address as the reply-to destination, while keeping the verified branded address as the sender.

**Why:** The owner said the branded contact address is not available to her as an inbox on her phone, so routing notifications there would add friction.

**How to apply:** Configure the active owner inbox through environment settings, not by hardcoding it into notification code. Do not assume a verified sending domain also receives mail.
