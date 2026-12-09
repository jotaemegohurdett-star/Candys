---
name: Catalog variant inventory
description: Candy's Pet inventory should track model, color, and size independently.
---

Track sellable inventory per product model × color × size. Selecting a color does not itself consume stock; the chosen variant should be reserved during checkout and decremented only when Mercado Pago confirms payment, with abandoned or failed reservations released.

Preserve catalog colors and their matching photos when they are valid for the real product. Remove colors the user confirms are not offered, and check the remaining palette and gallery for duplicates.

**Why:** The user chose five units for every color-and-size combination and clarified that Ocre is not an offered Sofia Simple color.

**How to apply:** Keep storefront, admin, and checkout palettes aligned. Populate quantities only from verified physical stock, preserve legacy product/order records, and remove duplicate options without deleting stored records.
