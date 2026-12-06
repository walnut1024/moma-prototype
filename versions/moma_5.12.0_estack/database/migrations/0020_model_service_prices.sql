CREATE TABLE IF NOT EXISTS model_service_prices (service_id TEXT PRIMARY KEY NOT NULL REFERENCES new_model_services(id), revision INTEGER NOT NULL CHECK(revision>0), prices_json TEXT NOT NULL CHECK(json_valid(prices_json) AND json_type(prices_json)='array'));
UPDATE db_state SET schema_version=20 WHERE id=1 AND schema_version=19;
