CREATE SEQUENCE product_code_seq;

-- PostgreSQL evaluates the volatile default once per existing or new row.
-- Keep all digits when the sequence exceeds 99999.
CREATE FUNCTION next_product_code() RETURNS text
LANGUAGE sql VOLATILE AS $$
    SELECT 'SP-' || lpad(n, greatest(5, length(n)), '0')
    FROM (SELECT nextval('public.product_code_seq')::text AS n) AS code
$$;

ALTER TABLE products ADD COLUMN product_code text NOT NULL DEFAULT next_product_code()
    UNIQUE CHECK (product_code ~ '^SP-[0-9]{5,}$');
ALTER SEQUENCE product_code_seq OWNED BY products.product_code;

CREATE FUNCTION prevent_product_code_change() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Product code is immutable' USING ERRCODE = '23514';
END;
$$;

CREATE TRIGGER products_code_immutable BEFORE UPDATE OF product_code ON products
    FOR EACH ROW WHEN (OLD.product_code IS DISTINCT FROM NEW.product_code)
    EXECUTE FUNCTION prevent_product_code_change();

REVOKE INSERT ON products FROM supplyflow_runtime;
GRANT INSERT (id, name, version) ON products TO supplyflow_runtime;
REVOKE EXECUTE ON FUNCTION next_product_code() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION next_product_code() TO supplyflow_runtime;
GRANT USAGE ON SEQUENCE product_code_seq TO supplyflow_runtime;
