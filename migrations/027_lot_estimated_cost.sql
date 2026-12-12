-- Keep the distinction between entered lot prices and approved reference estimates.
ALTER TABLE inventory_lots ADD COLUMN cost_estimated boolean NOT NULL DEFAULT false;
ALTER TABLE inventory_lots ADD CONSTRAINT estimated_cost_requires_price
 CHECK (NOT cost_estimated OR unit_cost_satang IS NOT NULL);
