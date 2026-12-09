---
name: Catalog variant inventory
description: Candy's Pet inventory should track model, color, and size independently.
---

Track sellable inventory per product model × color × size. Selecting a color does not itself consume stock; the chosen variant should be reserved during checkout and decremented only when Mercado Pago confirms payment, with abandoned or failed reservations released.

Sofía simple's valid color order is Mostaza, Verde botella, Celeste cielo, Beige, Turquesa, Lila, Fucsia; show one matching photo per color and do not surface duplicate gallery photos.

**Why:** The user specified these seven actual Sofía simple colors, asked to remove repeated choices/photos, and clarified that Ocre is not offered.

**How to apply:** Keep storefront, admin, and checkout palettes aligned. Populate quantities only from verified physical stock, preserve legacy product/order and image records, and remove duplicates from the visible catalog without deleting stored data.
