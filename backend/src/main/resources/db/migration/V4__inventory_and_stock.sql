CREATE TABLE inventory_balances (
    warehouse_id uuid NOT NULL REFERENCES warehouses(id),
    sku_id uuid NOT NULL REFERENCES skus(id),
    on_hand bigint NOT NULL DEFAULT 0 CHECK (on_hand BETWEEN 0 AND 9007199254740991),
    minimum_stock bigint CHECK (minimum_stock BETWEEN 0 AND 9007199254740991),
    version bigint NOT NULL DEFAULT 0 CHECK (version >= 0),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (warehouse_id, sku_id)
);
CREATE INDEX balances_sku ON inventory_balances(sku_id, warehouse_id);

CREATE TABLE stock_documents (
    id uuid PRIMARY KEY,
    warehouse_id uuid NOT NULL REFERENCES warehouses(id),
    direction text NOT NULL CHECK (direction IN ('IN','OUT')),
    status text NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','POSTED')),
    version bigint NOT NULL DEFAULT 0 CHECK (version >= 0),
    created_by uuid NOT NULL REFERENCES users(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    posted_by uuid REFERENCES users(id),
    posted_at timestamptz,
    CHECK ((status='DRAFT' AND posted_at IS NULL AND posted_by IS NULL)
        OR (status='POSTED' AND posted_at IS NOT NULL AND posted_by IS NOT NULL))
);
CREATE INDEX documents_status ON stock_documents(warehouse_id,status,id);
CREATE INDEX documents_posted ON stock_documents(warehouse_id,posted_at DESC,id) WHERE status='POSTED';

CREATE TABLE stock_document_items (
    id uuid PRIMARY KEY,
    stock_document_id uuid NOT NULL REFERENCES stock_documents(id),
    sku_id uuid NOT NULL REFERENCES skus(id),
    quantity bigint NOT NULL CHECK (quantity BETWEEN 1 AND 9007199254740991),
    UNIQUE (stock_document_id, sku_id)
);
CREATE INDEX items_sku ON stock_document_items(sku_id,stock_document_id);

CREATE TABLE stock_movements (
    id uuid PRIMARY KEY,
    stock_document_item_id uuid NOT NULL UNIQUE REFERENCES stock_document_items(id),
    direction text NOT NULL CHECK (direction IN ('IN','OUT')),
    quantity bigint NOT NULL CHECK (quantity BETWEEN 1 AND 9007199254740991)
);

GRANT SELECT, INSERT, UPDATE(on_hand,version,updated_at) ON inventory_balances TO supplyflow_runtime;
GRANT SELECT, INSERT, UPDATE(warehouse_id,status,version,updated_at,posted_by,posted_at)
    ON stock_documents TO supplyflow_runtime;
GRANT SELECT, INSERT, DELETE ON stock_document_items TO supplyflow_runtime;
GRANT SELECT, INSERT ON stock_movements TO supplyflow_runtime;
