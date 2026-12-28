CREATE TABLE suppliers (
    id uuid PRIMARY KEY,
    name text NOT NULL CHECK (btrim(name) <> ''),
    version bigint NOT NULL DEFAULT 0 CHECK (version >= 0)
);
CREATE TABLE purchase_orders (
    id uuid PRIMARY KEY,
    supplier_id uuid NOT NULL REFERENCES suppliers(id),
    warehouse_id uuid NOT NULL REFERENCES warehouses(id),
    created_by uuid NOT NULL REFERENCES users(id),
    approved_by uuid REFERENCES users(id),
    status text NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','PENDING_APPROVAL','APPROVED','RECEIVED')),
    version bigint NOT NULL DEFAULT 0 CHECK (version >= 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CHECK ((status IN ('APPROVED','RECEIVED')) = (approved_by IS NOT NULL))
);
CREATE INDEX orders_scope ON purchase_orders(warehouse_id,status,id);
CREATE INDEX orders_supplier ON purchase_orders(supplier_id,id);
CREATE TABLE purchase_order_items (
    id uuid PRIMARY KEY,
    purchase_order_id uuid NOT NULL REFERENCES purchase_orders(id),
    sku_id uuid NOT NULL REFERENCES skus(id),
    quantity bigint NOT NULL CHECK (quantity BETWEEN 1 AND 9007199254740991),
    UNIQUE (purchase_order_id,sku_id)
);
CREATE INDEX ordered_sku ON purchase_order_items(sku_id);
ALTER TABLE stock_documents ADD COLUMN purchase_order_id uuid UNIQUE REFERENCES purchase_orders(id),
    ADD CHECK (purchase_order_id IS NULL OR direction='IN');
ALTER TABLE stock_document_items ADD COLUMN purchase_order_item_id uuid UNIQUE REFERENCES purchase_order_items(id);
GRANT SELECT, INSERT, UPDATE(name,version) ON suppliers TO supplyflow_runtime;
GRANT SELECT, INSERT, UPDATE(supplier_id,warehouse_id,approved_by,status,version,updated_at)
    ON purchase_orders TO supplyflow_runtime;
GRANT SELECT, INSERT, DELETE ON purchase_order_items TO supplyflow_runtime;
