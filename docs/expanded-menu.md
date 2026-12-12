# Expanded shop catalog

Run `node scripts/expand-menu.mjs` to preview, and add `--apply` to insert the twelve additional drinks into the configured PostgreSQL shop. Requires the existing shop categories and active recipe ingredients. The transaction validates dependencies first and skips existing product names, including archived names, rather than overwriting owner edits. A transaction-level advisory lock prevents duplicate concurrent runs of this script.

Each addition has a base price, recipe quantities, preparation instructions, four required sweetness choices, and a product creation audit entry. Oat drinks use oat milk directly in their base recipe; they do not charge a second milk substitution fee. Prices and formulas are editable starter catalog values and should be reviewed by the shop owner.

The script creates no orders, payments, stock receipts, sales statistics or bestseller claims. Existing quantities remain unchanged. Each of the twelve additions now has its own AI-generated illustrative product image, approved by the user. These illustrate the drink rather than showing the shop's actual preparation. Prompt, tool, generation date and asset hashes are recorded in `menu-generated-images.json`; the eight original real photographs retain their provenance in `menu-photo-sources.json`.

`node scripts/apply-menu-images.mjs` previews replacing the old shared starter pictures; add `--apply` to update them transactionally. Owner-uploaded/custom images are preserved, changes are audited, and running again creates no duplicate updates. Fresh catalog expansion uses the same dedicated images. The 640 × 640 JPEG assets are stored in `client/public/menu/*-ai.jpg`. To rebuild from the saved original generation files, run `node scripts/build-menu-images.mjs <generated-images-directory>`.

The customer QR catalog and POS read the same product records, and the local menu helper automatically includes available additions. Coffee blends are placed in the coffee category so the helper excludes them when customers request non-coffee drinks. Do not infer allergy safety from the product names.
