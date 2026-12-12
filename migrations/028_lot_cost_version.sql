ALTER TABLE inventory_lots ADD COLUMN cost_version integer NOT NULL DEFAULT 1 CHECK(cost_version>0);
