CREATE TABLE users (
 id uuid PRIMARY KEY, username text NOT NULL UNIQUE CHECK (btrim(username)<>''),
 password_hash text NOT NULL CHECK (btrim(password_hash)<>''),
 role text NOT NULL CHECK(role IN ('ADMIN','MANAGER','STAFF')),
 locked boolean NOT NULL DEFAULT false, version bigint NOT NULL DEFAULT 0 CHECK(version>=0)
);
CREATE TABLE warehouses (
 id uuid PRIMARY KEY, name text NOT NULL CHECK(btrim(name)<>''),
 version bigint NOT NULL DEFAULT 0 CHECK(version>=0)
);
CREATE TABLE user_warehouses (
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 warehouse_id uuid NOT NULL REFERENCES warehouses(id) ON DELETE RESTRICT,
 PRIMARY KEY(user_id,warehouse_id)
);
CREATE TABLE auth_sessions (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 issued_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL,
 revoked_at timestamptz, CHECK(expires_at>issued_at), CHECK(revoked_at>=issued_at)
);
CREATE INDEX auth_active ON auth_sessions(user_id,expires_at) WHERE revoked_at IS NULL;
GRANT SELECT ON users, warehouses, user_warehouses TO supplyflow_runtime;
GRANT SELECT, INSERT, UPDATE(revoked_at) ON auth_sessions TO supplyflow_runtime;
CREATE INDEX grants_by_warehouse ON user_warehouses(warehouse_id,user_id);
