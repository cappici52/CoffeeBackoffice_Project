# Revision 9

This revision extends the retained Revision 8 report. The previous report remains available.

Changes cover the customer carousel, local rule-based menu helper, temporary preference structure, a processing diagram, twelve additional recipe-backed drinks, five passing automated test groups, and three current customer screenshots. The existing single-shop POS, QR ordering, KDS, inventory, recipes, reports, authentication, and data-separation chapters remain in place. The four-paragraph background and Thai paragraph layout are preserved.

The helper is implemented in `client/menu-advisor.ts` and `client/components/MenuHelper.tsx`. It filters the current catalog in the browser, does not call an external LLM, does not persist chat messages, and does not claim a measured increase in sales. Public-dataset forecasting evaluation is outside the current application scope.

Verification on 11 December 2026: all five `tests/menu-advisor.test.ts` test groups pass. A read-only Edge session at 390 × 844 pixels captured the customer catalog, a preference-and-budget response, and the standard item editor opened from a recommendation. No customer order was submitted during capture.

Rebuild using the bundled document Python with `scripts/revise-menu-helper-report.py`, after capturing screenshots with `node scripts/capture-menu-helper-report.mjs <customer-table-url>`. `scripts/render-menu-helper-report.ps1` refreshes Word numbering and automatic contents and exports a review PDF. Original source Rev8 and the retained `.local/word` working files are required to reproduce the full manuscript. The new sections reuse native multilevel numbering and SEQ caption fields. Contents leaders remain disabled; no zero-width spaces are introduced.

Adviser, academic year and the author's English name remain blank as requested. User trials with real customers and physical receipt-printer verification remain unperformed. The twelve dedicated new-menu AI images were completed after the report screenshots were captured; retained screenshots represent the capture version rather than the newer artwork.

Word refreshed all three automatic lists and reported 78 pages. Structural checks found no zero-width spaces or dot leaders. On 12 December 2026 the retained Rev9 DOCX was exported successfully using explicit Word PDF options. All 78 PDF pages render and contain extractable text, and the output is unencrypted. Page overviews were checked for layout, with enlarged checks of the cover, Thai body text, helper diagram and customer instructions. The PDF preserves the content and screenshots in Rev9, including the older five-group helper test results recorded at that revision. It does not incorporate later application changes. The export uses print-oriented settings without PDF accessibility tags.
