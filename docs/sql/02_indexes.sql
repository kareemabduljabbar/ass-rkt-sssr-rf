





CREATE INDEX idx_product_class_status
    ON product (class_id, status);


CREATE INDEX idx_product_developer ON product (developer_org_id);
CREATE INDEX idx_product_manufacturer ON product (manufacturer_org_id);


CREATE INDEX idx_product_family ON product (family_id) WHERE family_id IS NOT NULL;


CREATE INDEX idx_product_name_trgm
    ON product USING gin (name gin_trgm_ops);


CREATE INDEX idx_product_published
    ON product (id) WHERE is_published;


CREATE INDEX idx_alias_trgm
    ON product_alias USING gin (lower(alias) gin_trgm_ops);
CREATE INDEX idx_alias_type ON product_alias (alias_type);


CREATE INDEX idx_launcher_mass ON launcher (launch_mass_t);
CREATE INDEX idx_launcher_stages ON launcher (stages_count);


CREATE INDEX idx_launcher_propellant_prop ON launcher_propellant (propellant_id);


CREATE INDEX idx_stage_engine_engine ON stage_engine (engine_id);


CREATE INDEX idx_product_link_related ON product_link (related_product_id);


CREATE INDEX idx_product_designer_person ON product_designer (person_id);


CREATE INDEX idx_launch_launcher_date
    ON launch (launcher_id, launch_date DESC);
CREATE INDEX idx_launch_date ON launch (launch_date DESC);
CREATE INDEX idx_launch_payload ON launch (payload_id) WHERE payload_id IS NOT NULL;
CREATE INDEX idx_launch_site ON launch (site_id);


CREATE INDEX idx_event_date ON event (event_date DESC);
CREATE INDEX idx_event_product ON event (product_id) WHERE product_id IS NOT NULL;


CREATE INDEX idx_product_source_source ON product_source (source_id);


CREATE INDEX idx_product_source_next_check
    ON product_source (next_check_on) WHERE next_check_on IS NOT NULL;


CREATE INDEX idx_source_type_year ON source (source_type_id, year DESC);
CREATE INDEX idx_source_added_at ON source (added_at DESC);


CREATE INDEX idx_collection_user ON collection (user_id);
CREATE INDEX idx_collection_item_product ON collection_item (product_id);
CREATE INDEX idx_favorite_product ON favorite (product_id);


CREATE INDEX idx_user_role ON app_user (role_id);


CREATE INDEX idx_audit_table_record ON audit_log (table_name, record_id);
CREATE INDEX idx_audit_changed_at ON audit_log (changed_at DESC);
CREATE INDEX idx_audit_user ON audit_log (user_id, changed_at DESC);


CREATE INDEX idx_archive_class ON archive_product (class_id);


CREATE INDEX idx_org_type_country ON organization (org_type, country_id);
CREATE INDEX idx_org_name_trgm ON organization USING gin (name gin_trgm_ops);
