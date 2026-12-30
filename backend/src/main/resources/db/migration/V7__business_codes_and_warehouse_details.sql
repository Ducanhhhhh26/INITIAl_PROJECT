-- No inferred address or operating status. Legacy sites without a known region use KHO-NNN.
ALTER TABLE warehouses
    ADD COLUMN region_code text CHECK (region_code ~ '^[A-Z][A-Z0-9]{1,7}$'),
    ADD COLUMN address text CHECK (btrim(address) <> ''),
    ADD COLUMN active boolean,
    ADD COLUMN warehouse_code text;
ALTER TABLE suppliers ADD COLUMN supplier_code text;
ALTER TABLE purchase_orders ADD COLUMN order_code text;
ALTER TABLE stock_documents ADD COLUMN document_code text;

UPDATE warehouses SET region_code = CASE name
    WHEN 'Kho Hà Nội' THEN 'HN'
    WHEN 'Kho Đà Nẵng' THEN 'DN'
    WHEN 'Kho TP.HCM' THEN 'HCM'
END;

-- One transactional counter per warehouse region or document type and local day.
CREATE TABLE business_code_counters (
    prefix text PRIMARY KEY,
    last_number bigint NOT NULL CHECK (last_number > 0)
);

CREATE FUNCTION allocate_business_code(p_prefix text, digits integer) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE n text;
BEGIN
    INSERT INTO public.business_code_counters AS c (prefix, last_number) VALUES (p_prefix, 1)
        ON CONFLICT (prefix) DO UPDATE SET last_number = c.last_number + 1
        RETURNING last_number::text INTO n;
    RETURN p_prefix || '-' || lpad(n, greatest(digits, length(n)), '0');
END;
$$;
REVOKE EXECUTE ON FUNCTION allocate_business_code(text, integer) FROM PUBLIC;

CREATE FUNCTION assign_business_code() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE prefix text;
BEGIN
    IF TG_TABLE_NAME = 'warehouses' THEN
        NEW.warehouse_code := public.allocate_business_code('KHO' || coalesce('-' || NEW.region_code, ''), 3);
    ELSIF TG_TABLE_NAME = 'suppliers' THEN
        NEW.supplier_code := public.allocate_business_code('NCC', 5);
    ELSE
        IF TG_TABLE_NAME = 'purchase_orders' THEN
            prefix := 'PO';
        ELSE
            prefix := CASE NEW.direction WHEN 'IN' THEN 'PN' ELSE 'PX' END;
        END IF;
        prefix := prefix || '-' || to_char(NEW.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYYMMDD');
        IF TG_TABLE_NAME = 'purchase_orders' THEN
            NEW.order_code := public.allocate_business_code(prefix, 3);
        ELSE
            NEW.document_code := public.allocate_business_code(prefix, 3);
        END IF;
    END IF;
    RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION assign_business_code() FROM PUBLIC;

-- Install insert-only triggers after assigning existing rows in a stable order.
DO $$
DECLARE r record;
BEGIN
    FOR r IN SELECT id, region_code FROM warehouses ORDER BY id LOOP
        UPDATE warehouses SET warehouse_code = allocate_business_code('KHO' || coalesce('-' || r.region_code,''),3)
            WHERE id = r.id;
    END LOOP;
    FOR r IN SELECT id FROM suppliers ORDER BY id LOOP
        UPDATE suppliers SET supplier_code = allocate_business_code('NCC',5) WHERE id = r.id;
    END LOOP;
    FOR r IN SELECT id, created_at FROM purchase_orders ORDER BY created_at,id LOOP
        UPDATE purchase_orders SET order_code = allocate_business_code(
            'PO-' || to_char(r.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh','YYYYMMDD'),3) WHERE id = r.id;
    END LOOP;
    FOR r IN SELECT id, created_at, direction FROM stock_documents ORDER BY created_at,id LOOP
        UPDATE stock_documents SET document_code = allocate_business_code(
            CASE r.direction WHEN 'IN' THEN 'PN-' ELSE 'PX-' END ||
            to_char(r.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh','YYYYMMDD'),3) WHERE id = r.id;
    END LOOP;
END;
$$;

CREATE FUNCTION reject_business_code_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Business code is immutable' USING ERRCODE = '23514';
END;
$$;

ALTER TABLE warehouses ALTER COLUMN warehouse_code SET NOT NULL, ADD UNIQUE (warehouse_code);
CREATE TRIGGER warehouses_assign_code BEFORE INSERT ON warehouses
    FOR EACH ROW EXECUTE FUNCTION assign_business_code();
CREATE TRIGGER warehouses_protect_code BEFORE UPDATE OF warehouse_code, region_code ON warehouses
    FOR EACH ROW WHEN (OLD.warehouse_code IS DISTINCT FROM NEW.warehouse_code OR OLD.region_code IS DISTINCT FROM NEW.region_code)
    EXECUTE FUNCTION reject_business_code_change();

ALTER TABLE suppliers ALTER COLUMN supplier_code SET NOT NULL, ADD UNIQUE (supplier_code);
CREATE TRIGGER suppliers_assign_code BEFORE INSERT ON suppliers
    FOR EACH ROW EXECUTE FUNCTION assign_business_code();
CREATE TRIGGER suppliers_protect_code BEFORE UPDATE OF supplier_code ON suppliers
    FOR EACH ROW WHEN (OLD.supplier_code IS DISTINCT FROM NEW.supplier_code)
    EXECUTE FUNCTION reject_business_code_change();

ALTER TABLE purchase_orders ALTER COLUMN order_code SET NOT NULL, ADD UNIQUE (order_code);
CREATE TRIGGER purchase_orders_assign_code BEFORE INSERT ON purchase_orders
    FOR EACH ROW EXECUTE FUNCTION assign_business_code();
CREATE TRIGGER purchase_orders_protect_code BEFORE UPDATE OF order_code ON purchase_orders
    FOR EACH ROW WHEN (OLD.order_code IS DISTINCT FROM NEW.order_code)
    EXECUTE FUNCTION reject_business_code_change();

ALTER TABLE stock_documents ALTER COLUMN document_code SET NOT NULL, ADD UNIQUE (document_code);
CREATE TRIGGER stock_documents_assign_code BEFORE INSERT ON stock_documents
    FOR EACH ROW EXECUTE FUNCTION assign_business_code();
CREATE TRIGGER stock_documents_protect_code BEFORE UPDATE OF document_code ON stock_documents
    FOR EACH ROW WHEN (OLD.document_code IS DISTINCT FROM NEW.document_code)
    EXECUTE FUNCTION reject_business_code_change();

GRANT UPDATE(address,active) ON warehouses TO supplyflow_runtime;
