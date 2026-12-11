# Expanded shop catalog

Run `node scripts/expand-menu.mjs` to preview, and add `--apply` to insert the twelve additional drinks into the configured PostgreSQL shop. Requires the existing shop categories and active recipe ingredients. The transaction validates dependencies first and skips existing product names, including archived names, rather than overwriting owner edits. A transaction-level advisory lock prevents duplicate concurrent runs of this script.

Each addition has a base price, recipe quantities, preparation instructions, four required sweetness choices, and a product creation audit entry. Oat drinks use oat milk directly in their base recipe; they do not charge a second milk substitution fee. Prices and formulas are editable starter catalog values and should be reviewed by the shop owner.

The script creates no orders, payments, stock receipts, sales statistics or bestseller claims. Existing quantities remain unchanged. New menus share the existing authentic, locally hosted photographs for their drink family; these illustrate the drink family rather than being photographs of each exact new recipe. Replace them with individual shop photographs in the menu editor when available. Original photograph provenance remains in `menu-photo-sources.json`.

The customer QR catalog and POS read the same product records, and the local menu helper automatically includes available additions. Coffee blends are placed in the coffee category so the helper excludes them when customers request non-coffee drinks. Do not infer allergy safety from the product names.
