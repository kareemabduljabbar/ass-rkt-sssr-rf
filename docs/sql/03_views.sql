





CREATE OR REPLACE VIEW v_product_card AS
SELECT p.id,
       p.name,
       c.code                       AS class_code,
       c.name                       AS class_name,
       f.name                       AS family_name,
       co.name                      AS country,
       p.status,
       dev.short_name               AS developer,
       man.short_name               AS manufacturer,
       p.first_launch_year,
       p.service_start_year,
       p.service_end_year,
       l.launch_mass_t,
       l.length_m,
       l.diameter_m,
       l.stages_count,
       l.payload_leo_t,
       l.payload_geo_t,
       p.description,
       p.is_published,
       p.updated_at,
       (SELECT array_agg(a.alias ORDER BY a.alias)
          FROM product_alias a WHERE a.product_id = p.id)        AS aliases,
       (SELECT count(*) FROM product_source ps
         WHERE ps.product_id = p.id)                             AS sources_count,
       (SELECT count(*) FROM launch lc
         WHERE lc.launcher_id = p.id)                            AS launches_as_launcher,
       (SELECT count(*) FROM launch lc
         WHERE lc.payload_id = p.id)                             AS launches_as_payload,
       (SELECT min(lc.launch_date) FROM launch lc
         WHERE lc.launcher_id = p.id)                            AS first_launch_date,
       (SELECT max(lc.launch_date) FROM launch lc
         WHERE lc.launcher_id = p.id)                            AS last_launch_date
  FROM product p
  JOIN equipment_class c ON c.id = p.class_id
  JOIN country co        ON co.id = p.country_id
  LEFT JOIN family f        ON f.id = p.family_id
  LEFT JOIN organization dev ON dev.id = p.developer_org_id
  LEFT JOIN organization man ON man.id = p.manufacturer_org_id
  LEFT JOIN launcher l      ON l.product_id = p.id;


CREATE OR REPLACE VIEW v_public_product_card AS
SELECT * FROM v_product_card WHERE is_published;


CREATE OR REPLACE VIEW v_current_products AS
SELECT p.id,
       p.name,
       c.name  AS class_name,
       co.name AS country,
       p.status,
       p.first_launch_year,
       p.updated_at
  FROM product p
  JOIN equipment_class c ON c.id = p.class_id
  JOIN country co        ON co.id = p.country_id
 WHERE p.is_published
   AND p.status <> 'отменена';


CREATE OR REPLACE VIEW v_launch_stats AS
SELECT l.launcher_id,
       p.name                                            AS launcher_name,
       count(*)                                          AS launches_total,
       count(*) FILTER (WHERE l.result = 'успешный')      AS launches_success,
       count(*) FILTER (WHERE l.result = 'аварийный')     AS launches_failed,
       round(100.0 * count(*) FILTER (WHERE l.result = 'успешный')
             / count(*), 1)                              AS success_pct,
       min(l.launch_date)                                AS first_launch_date,
       max(l.launch_date)                                AS last_launch_date
  FROM launch l
  JOIN product p ON p.id = l.launcher_id
 GROUP BY l.launcher_id, p.name;


CREATE OR REPLACE VIEW v_editor_activity AS
SELECT u.id                                                   AS user_id,
       u.display_name,
       date_trunc('month', a.changed_at)::date                AS month,
       count(*) FILTER (WHERE a.action = 'UPDATE')            AS edits,
       count(*) FILTER (WHERE a.action = 'PUBLISH')           AS publications,
       count(*) FILTER (WHERE a.action = 'INSERT')            AS new_products
  FROM audit_log a
  JOIN app_user u ON u.id = a.user_id
 WHERE a.table_name = 'product'
 GROUP BY u.id, u.display_name, date_trunc('month', a.changed_at);


CREATE OR REPLACE VIEW v_daily_activity AS
SELECT d::date AS stat_date,
       (SELECT count(*) FROM product p
         WHERE p.created_at::date = d::date)                 AS new_products,
       (SELECT count(*) FROM audit_log a
         WHERE a.changed_at::date = d::date
           AND a.action = 'UPDATE')                          AS edits,
       (SELECT count(*) FROM audit_log a
         WHERE a.changed_at::date = d::date
           AND a.action = 'PUBLISH')                         AS publications,
       (SELECT count(*) FROM source s
         WHERE s.added_at::date = d::date)                   AS new_sources,
       (SELECT count(*) FROM app_user u
         WHERE u.created_at::date = d::date)                 AS new_users
  FROM generate_series(current_date - 90, current_date, interval '1 day') AS d;
