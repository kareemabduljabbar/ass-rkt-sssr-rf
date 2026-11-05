





\pset pager off
\timing off




ALTER TABLE launch DISABLE TRIGGER USER;

WITH c AS (
    SELECT (SELECT l.product_id
              FROM launcher l
              JOIN product p ON p.id = l.product_id
             WHERE p.name = '«Союз-2.1б»')                       AS launcher_id,
           (SELECT id FROM launch_site WHERE name = 'Байконур')  AS site_id
)
INSERT INTO launch (launch_date, launcher_id, payload_designation, site_id, result, orbit)
SELECT DATE '1957-10-04' + (g % 25000),
       c.launcher_id,
       'Тестовая нагрузка ' || g,
       c.site_id,
       'успешный',
       'НОО'
  FROM generate_series(1, 200000) AS g
 CROSS JOIN c;

ALTER TABLE launch ENABLE TRIGGER USER;
ANALYZE launch;

SELECT count(*) AS launches_total FROM launch;




DROP INDEX IF EXISTS idx_launch_launcher_date;
DROP INDEX IF EXISTS idx_launch_date;
ANALYZE launch;

EXPLAIN (ANALYZE, BUFFERS, COSTS OFF)
SELECT count(*) AS launches,
       min(launch_date) AS first_launch,
       max(launch_date) AS last_launch
  FROM launch
 WHERE launcher_id = (SELECT l.product_id
                        FROM launcher l
                        JOIN product p ON p.id = l.product_id
                       WHERE p.name = '«Союз-2.1б»')
   AND launch_date BETWEEN DATE '2010-01-01' AND DATE '2020-12-31';




CREATE INDEX idx_launch_launcher_date ON launch (launcher_id, launch_date DESC);
CREATE INDEX idx_launch_date ON launch (launch_date DESC);
VACUUM (ANALYZE) launch;

EXPLAIN (ANALYZE, BUFFERS, COSTS OFF)
SELECT count(*) AS launches,
       min(launch_date) AS first_launch,
       max(launch_date) AS last_launch
  FROM launch
 WHERE launcher_id = (SELECT l.product_id
                        FROM launcher l
                        JOIN product p ON p.id = l.product_id
                       WHERE p.name = '«Союз-2.1б»')
   AND launch_date BETWEEN DATE '2010-01-01' AND DATE '2020-12-31';




DROP TABLE IF EXISTS bench_alias;
CREATE TABLE bench_alias (id integer, alias varchar(200));
INSERT INTO bench_alias
SELECT g, 'Ракета-носитель «Союз» модификация ' || g
  FROM generate_series(1, 100000) AS g;
ANALYZE bench_alias;

EXPLAIN (ANALYZE, BUFFERS, COSTS OFF)
SELECT count(*) FROM bench_alias
 WHERE lower(alias) LIKE '%модификация 1975%';

CREATE INDEX bench_alias_trgm ON bench_alias USING gin (lower(alias) gin_trgm_ops);
ANALYZE bench_alias;

EXPLAIN (ANALYZE, BUFFERS, COSTS OFF)
SELECT count(*) FROM bench_alias
 WHERE lower(alias) LIKE '%модификация 1975%';




EXPLAIN (ANALYZE, BUFFERS, COSTS OFF)
SELECT p.name, a.alias
  FROM product p
  JOIN product_alias a ON a.product_id = p.id
 WHERE a.alias ILIKE '%8К71%';




DROP TABLE bench_alias;
DELETE FROM launch WHERE payload_designation LIKE 'Тестовая нагрузка%';
ANALYZE launch;
SELECT count(*) AS launches_after_cleanup FROM launch;
