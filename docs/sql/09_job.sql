





DO $$
DECLARE
    v_stat_id integer;
BEGIN
    CALL sp_build_daily_stat(current_date - 1, v_stat_id);
    RAISE NOTICE 'Сформирована суточная статистика, id = %', v_stat_id;
END $$;

\copy (SELECT stat_date, new_products, edits, publications, new_sources, new_users FROM daily_stat WHERE stat_date = current_date - 1) TO 'reports/daily_stat.csv' WITH (FORMAT csv, HEADER true, DELIMITER ';', ENCODING 'UTF8')

UPDATE daily_stat
   SET file_path = 'reports/daily_stat.csv'
 WHERE stat_date = current_date - 1;

SELECT stat_date, new_products, edits, publications, new_sources, new_users, file_path
  FROM daily_stat
 WHERE stat_date = current_date - 1;
