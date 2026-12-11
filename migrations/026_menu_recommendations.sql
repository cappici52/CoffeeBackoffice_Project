ALTER TABLE products ADD COLUMN is_featured boolean NOT NULL DEFAULT false;

-- Independent test observations never create orders, payments or stock movements.
CREATE TABLE menu_demo_sales (
 id uuid PRIMARY KEY,
 product_id uuid NOT NULL REFERENCES products(id),
 sale_date date NOT NULL,
 qty integer NOT NULL CHECK(qty BETWEEN 1 AND 10000),
 note text NOT NULL CHECK(length(note) BETWEEN 1 AND 1000),
 created_by uuid NOT NULL REFERENCES users(id),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT,INSERT ON menu_demo_sales TO coffee_branch_runtime;
CREATE INDEX menu_demo_sales_date_idx ON menu_demo_sales(sale_date,product_id);
