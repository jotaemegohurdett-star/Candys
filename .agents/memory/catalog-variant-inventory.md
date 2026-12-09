---
name: Catalog variant inventory
description: Candy's Pet inventory should track model, color, and size independently.
---

Track sellable inventory per product model × color × size. Selecting a color does not itself consume stock; the chosen variant should be reserved during checkout and decremented only when Mercado Pago confirms payment, with abandoned or failed reservations released.

Preserve every existing catalog color and its matching product photos when updating a model. Before changing a palette, compare it with the public catalog and existing images; do not remove valid colors or photos.

**Why:** The user chose five units for every color-and-size combination so the selected color's availability stays accurate, and explicitly asked that existing Sofia Simple colors remain available.

**How to apply:** Use this granularity when updating the storefront, admin inventory, and checkout. Populate quantities only from verified physical stock, and preserve legacy product/order records while resolving duplicates.
