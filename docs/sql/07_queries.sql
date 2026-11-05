



\pset pager off

\echo === Q1. Пуски позже года снятия носителя с эксплуатации (BR-06) ===
SELECT l.id, p.name AS launcher, l.launch_date, p.service_end_year
  FROM launch l
  JOIN product p ON p.id = l.launcher_id
 WHERE p.service_end_year IS NOT NULL
   AND extract(year FROM l.launch_date) > p.service_end_year
 ORDER BY l.launch_date;

\echo === Q2. Топ-5 редакторов за последние 30 дней (BR-16) ===
SELECT * FROM fn_top_editors(current_date - 30, current_date, 5);

\echo === Q3. Вклад редакторов за последние 30 дней (BR-16) ===
SELECT * FROM fn_editor_contribution(current_date - 30, current_date);

\echo === Q4. Изделия без указания источника ===
SELECT p.name, c.name AS class_name, p.status
  FROM product p
  JOIN equipment_class c ON c.id = p.class_id
 WHERE NOT EXISTS (SELECT 1 FROM product_source ps WHERE ps.product_id = p.id)
 ORDER BY p.name;

\echo === Q5. Расхождение счётчика ступеней с фактическим составом ===
SELECT l.product_id, p.name, l.stages_count,
       (SELECT count(*) FROM stage s WHERE s.product_id = l.product_id) AS actual_stages
  FROM launcher l
  JOIN product p ON p.id = l.product_id
 WHERE l.stages_count <> (SELECT count(*) FROM stage s WHERE s.product_id = l.product_id);

\echo === Q6. Поиск по наименованию и альтернативным обозначениям ===
SELECT p.id, p.name, c.name AS class_name, a.alias, a.alias_type
  FROM product p
  JOIN equipment_class c ON c.id = p.class_id
  LEFT JOIN product_alias a ON a.product_id = p.id
 WHERE p.name ILIKE '%союз%'
    OR a.alias ILIKE '%союз%'
 ORDER BY p.name, a.alias;

\echo === Q7. Сравнение характеристик трех носителей ===
SELECT name, class_name, country, status, first_launch_year,
       launch_mass_t, length_m, diameter_m, stages_count, payload_leo_t
  FROM v_product_card
 WHERE name IN ('Р-7', '«Союз-2.1б»', '«Ангара-А5»')
 ORDER BY first_launch_year;

\echo === Q8. Хронология событий ===
SELECT e.event_date, et.name AS event_type, e.title, p.name AS product
  FROM event e
  JOIN event_type et ON et.id = e.event_type_id
  LEFT JOIN product p ON p.id = e.product_id
 ORDER BY e.event_date;

\echo === Q9. Статистика по семействам техники ===
SELECT f.name                       AS family,
       count(DISTINCT p.id)         AS products,
       count(l.id)                  AS launches
  FROM family f
  LEFT JOIN product p ON p.family_id = f.id
  LEFT JOIN launch l  ON l.launcher_id = p.id
 GROUP BY f.name
 ORDER BY launches DESC, products DESC
 LIMIT 12;

\echo === Q10. Карточки с наименьшей полнотой ===
SELECT id, name, class_name, score, missing
  FROM v_card_quality
 ORDER BY score, name
 LIMIT 10;

\echo === Q11. Активность базы по дням (представление) ===
SELECT stat_date, new_products, edits, publications, new_sources, new_users
  FROM v_daily_activity
 WHERE new_products > 0 OR edits > 0 OR publications > 0 OR new_sources > 0
 ORDER BY stat_date DESC
 LIMIT 10;

\echo === Q12. Проверка публикации: карточки без источников среди опубликованных ===
SELECT count(*) AS published_without_sources
  FROM product p
 WHERE p.is_published
   AND NOT EXISTS (SELECT 1 FROM product_source ps WHERE ps.product_id = p.id);
