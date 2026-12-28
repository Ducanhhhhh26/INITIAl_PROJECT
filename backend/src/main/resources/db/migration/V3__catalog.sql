CREATE TABLE products (
 id uuid PRIMARY KEY, name text NOT NULL CHECK (btrim(name) <> ''),
 version bigint NOT NULL DEFAULT 0 CHECK(version >= 0)
);
CREATE TABLE skus (
 id uuid PRIMARY KEY, product_id uuid NOT NULL REFERENCES products(id),
 code text NOT NULL UNIQUE CHECK (btrim(code) <> ''),
 unit text NOT NULL CHECK (btrim(unit) <> ''),
 barcode text UNIQUE CHECK (barcode IS NULL OR (barcode=btrim(barcode) AND barcode <> '')),
 version bigint NOT NULL DEFAULT 0 CHECK(version >= 0)
);
CREATE INDEX sku_product ON skus(product_id,id);
CREATE TABLE audit_logs (
 id uuid PRIMARY KEY, actor_id uuid REFERENCES users(id), warehouse_id uuid REFERENCES warehouses(id),
 action text NOT NULL, object_type text NOT NULL, object_id uuid NOT NULL,
 occurred_at timestamptz NOT NULL DEFAULT now(), result text NOT NULL CHECK(result='SUCCESS')
);
GRANT SELECT,INSERT,UPDATE(name,version) ON products TO supplyflow_runtime;
GRANT SELECT,INSERT,UPDATE(code,unit,barcode,version) ON skus TO supplyflow_runtime;
GRANT INSERT,UPDATE(name,version) ON warehouses TO supplyflow_runtime;
GRANT INSERT,UPDATE(role,locked,version) ON users TO supplyflow_runtime;
GRANT INSERT,DELETE ON user_warehouses TO supplyflow_runtime;
GRANT INSERT ON audit_logs TO supplyflow_runtime;
CREATE INDEX audit_object ON audit_logs(object_type,object_id,occurred_at);
