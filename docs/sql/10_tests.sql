



\pset pager off




DO $$
DECLARE
    v_editor  integer;
    v_product integer;
    v_ok      boolean := false;
BEGIN
    SELECT id INTO v_editor FROM app_user WHERE login = 'editor';
    SELECT id INTO v_product FROM product WHERE name = '«Зенит-2»';
    BEGIN
        CALL sp_publish_product(v_product, v_editor, true);
    EXCEPTION WHEN others THEN
        v_ok := true;
        RAISE NOTICE 'TC-01 пройден: SQLSTATE=%, сообщение=%', SQLSTATE, SQLERRM;
    END;
    IF NOT v_ok THEN
        RAISE EXCEPTION 'TC-01 не пройден: публикация без источника разрешена';
    END IF;
END $$;




DO $$
DECLARE
    v_editor integer;
    v_ok     boolean := false;
BEGIN
    SELECT id INTO v_editor FROM app_user WHERE login = 'editor';
    BEGIN
        CALL sp_publish_product(999999, v_editor, true);
    EXCEPTION WHEN others THEN
        v_ok := true;
        RAISE NOTICE 'TC-02 пройден: SQLSTATE=%, сообщение=%', SQLSTATE, SQLERRM;
    END;
    IF NOT v_ok THEN
        RAISE EXCEPTION 'TC-02 не пройден: публикация несуществующего изделия разрешена';
    END IF;
END $$;




DO $$
DECLARE
    v_user    integer;
    v_product integer;
    v_ok      boolean := false;
BEGIN
    SELECT id INTO v_user FROM app_user WHERE login = 'user_smirnov';
    SELECT id INTO v_product FROM product WHERE name = 'Р-7';
    BEGIN
        CALL sp_publish_product(v_product, v_user, false);
    EXCEPTION WHEN others THEN
        v_ok := true;
        RAISE NOTICE 'TC-03 пройден: SQLSTATE=%, сообщение=%', SQLSTATE, SQLERRM;
    END;
    IF NOT v_ok THEN
        RAISE EXCEPTION 'TC-03 не пройден: публикация доступна пользователю без прав';
    END IF;
END $$;




DO $$
DECLARE
    v_collection integer;
    v_owner      integer;
    v_product    integer;
    v_position   smallint;
    v_ok         boolean := false;
BEGIN
    SELECT id, user_id INTO v_collection, v_owner
      FROM collection WHERE title = 'Пионеры космонавтики';
    SELECT id INTO v_product FROM product WHERE name = '«Ангара-А5»';

    UPDATE collection SET items_count = 50 WHERE id = v_collection;

    BEGIN
        CALL sp_add_to_collection(v_owner, v_collection, v_product, NULL, v_position);
    EXCEPTION WHEN others THEN
        v_ok := true;
        RAISE NOTICE 'TC-04 пройден: SQLSTATE=%, сообщение=%', SQLSTATE, SQLERRM;
    END;

    UPDATE collection
       SET items_count = (SELECT count(*) FROM collection_item
                           WHERE collection_id = v_collection)
     WHERE id = v_collection;

    IF NOT v_ok THEN
        RAISE EXCEPTION 'TC-04 не пройден: добавление сверх лимита разрешено';
    END IF;
END $$;




DO $$
DECLARE
    v_collection integer;
    v_owner      integer;
    v_product    integer;
    v_position   smallint;
    v_ok         boolean := false;
BEGIN
    SELECT id, user_id INTO v_collection, v_owner
      FROM collection WHERE title = 'Пионеры космонавтики';
    SELECT id INTO v_product FROM product WHERE name = '«Спутник-1»';

    BEGIN
        CALL sp_add_to_collection(v_owner, v_collection, v_product, NULL, v_position);
    EXCEPTION WHEN others THEN
        v_ok := true;
        RAISE NOTICE 'TC-05 пройден: SQLSTATE=%, сообщение=%', SQLSTATE, SQLERRM;
    END;
    IF NOT v_ok THEN
        RAISE EXCEPTION 'TC-05 не пройден: повторное добавление разрешено';
    END IF;
END $$;




DO $$
DECLARE
    v_collection integer;
    v_owner      integer;
    v_stranger   integer;
    v_product    integer;
    v_position   smallint;
    v_ok         boolean := false;
BEGIN
    SELECT id, user_id INTO v_collection, v_owner
      FROM collection WHERE title = 'Пионеры космонавтики';
    SELECT id INTO v_stranger FROM app_user WHERE login = 'user_orlov';
    SELECT id INTO v_product FROM product WHERE name = '«Ангара-А5»';

    BEGIN
        CALL sp_add_to_collection(v_stranger, v_collection, v_product, NULL, v_position);
    EXCEPTION WHEN others THEN
        v_ok := true;
        RAISE NOTICE 'TC-06 пройден: SQLSTATE=%, сообщение=%', SQLSTATE, SQLERRM;
    END;
    IF NOT v_ok THEN
        RAISE EXCEPTION 'TC-06 не пройден: изменение чужой подборки разрешено';
    END IF;
END $$;




DO $$
DECLARE
    v_ok boolean := false;
BEGIN
    BEGIN
        INSERT INTO product_alias (product_id, alias, alias_type)
        VALUES ((SELECT id FROM product WHERE name = 'Р-7'), '8К71', 'индекс разработчика');
    EXCEPTION WHEN others THEN
        v_ok := true;
        RAISE NOTICE 'TC-07 пройден: SQLSTATE=%, сообщение=%', SQLSTATE, SQLERRM;
    END;
    IF NOT v_ok THEN
        RAISE EXCEPTION 'TC-07 не пройден: дубль обозначения разрешен';
    END IF;
END $$;




DO $$
DECLARE
    v_ok boolean := false;
BEGIN
    BEGIN
        UPDATE product SET first_launch_year = 1950 WHERE name = '«Союз-2.1а»';
    EXCEPTION WHEN others THEN
        v_ok := true;
        RAISE NOTICE 'TC-08 пройден: SQLSTATE=%, сообщение=%', SQLSTATE, SQLERRM;
    END;
    IF NOT v_ok THEN
        RAISE EXCEPTION 'TC-08 не пройден: нарушение хронологии допущено';
    END IF;
END $$;




DO $$
DECLARE
    v_ok boolean := false;
BEGIN
    BEGIN
        INSERT INTO launch (launch_date, launcher_id, payload_id, site_id, result)
        VALUES (DATE '2020-01-01',
                (SELECT product_id FROM launcher
                  WHERE product_id = (SELECT id FROM product WHERE name = '«Протон-М»')),
                (SELECT id FROM product WHERE name = '«Союз-2.1б»'),
                (SELECT id FROM launch_site WHERE name = 'Байконур'),
                'успешный');
    EXCEPTION WHEN others THEN
        v_ok := true;
        RAISE NOTICE 'TC-09 пройден: SQLSTATE=%, сообщение=%', SQLSTATE, SQLERRM;
    END;
    IF NOT v_ok THEN
        RAISE EXCEPTION 'TC-09 не пройден: нагрузка недопустимого класса принята';
    END IF;
END $$;




DO $$
DECLARE
    v_ok boolean := false;
BEGIN
    BEGIN
        INSERT INTO launch (launch_date, launcher_id, payload_designation, site_id, result)
        VALUES (DATE '1965-01-01',
                (SELECT product_id FROM launcher
                  WHERE product_id = (SELECT id FROM product WHERE name = 'Р-7')),
                'Тестовая нагрузка',
                (SELECT id FROM launch_site WHERE name = 'Байконур'),
                'успешный');
    EXCEPTION WHEN others THEN
        v_ok := true;
        RAISE NOTICE 'TC-10 пройден: SQLSTATE=%, сообщение=%', SQLSTATE, SQLERRM;
    END;
    IF NOT v_ok THEN
        RAISE EXCEPTION 'TC-10 не пройден: пуск после снятия с эксплуатации разрешен';
    END IF;
END $$;




DO $$
DECLARE
    v_ok boolean := false;
BEGIN
    BEGIN
        DELETE FROM product WHERE name = '«Протон-М»';
    EXCEPTION WHEN others THEN
        v_ok := true;
        RAISE NOTICE 'TC-11 пройден: SQLSTATE=%, сообщение=%', SQLSTATE, SQLERRM;
    END;
    IF NOT v_ok THEN
        RAISE EXCEPTION 'TC-11 не пройден: удаление изделия с пусками разрешено';
    END IF;
END $$;




DO $$
DECLARE
    v_product integer;
    v_actor   integer;
    v_ok      boolean := false;
BEGIN
    SELECT id INTO v_product FROM product WHERE name = '«Ангара-А5»';
    SELECT id INTO v_actor FROM app_user WHERE login = 'admin';
    BEGIN
        CALL sp_archive_product(v_product, v_actor, 'проверка');
    EXCEPTION WHEN others THEN
        v_ok := true;
        RAISE NOTICE 'TC-12 пройден: SQLSTATE=%, сообщение=%', SQLSTATE, SQLERRM;
    END;
    IF NOT v_ok THEN
        RAISE EXCEPTION 'TC-12 не пройден: архивация эксплуатируемого изделия разрешена';
    END IF;
END $$;




DO $$
DECLARE
    v_ok boolean := false;
BEGIN
    BEGIN
        INSERT INTO source (source_type_id, title, authors)
        VALUES ((SELECT id FROM source_type WHERE code = 'web'),
                'Веб-ресурс без адреса', 'Тестовый автор');
    EXCEPTION WHEN others THEN
        v_ok := true;
        RAISE NOTICE 'TC-13 пройден: SQLSTATE=%, сообщение=%', SQLSTATE, SQLERRM;
    END;
    IF NOT v_ok THEN
        RAISE EXCEPTION 'TC-13 не пройден: веб-источник без URL принят';
    END IF;
END $$;




DO $$
DECLARE
    v_product integer;
    v_archive integer;
    v_actor   integer;
BEGIN
    INSERT INTO product (name, class_id, family_id, country_id, status,
                         developer_org_id, manufacturer_org_id,
                         design_start_year, first_launch_year,
                         service_start_year, service_end_year, description)
    VALUES ('Тестовое изделие для архивации',
            (SELECT id FROM equipment_class WHERE code = 'RN'),
            NULL,
            (SELECT id FROM country WHERE code = 'SUN'),
            'снята с эксплуатации',
            (SELECT id FROM organization WHERE short_name = 'ЦНИИмаш'),
            (SELECT id FROM organization WHERE short_name = 'ЦНИИмаш'),
            1970, 1975, 1975, 1980,
            'Временная запись, создаваемая тестом архивации.')
    RETURNING id INTO v_product;

    INSERT INTO product_alias (product_id, alias, alias_type)
    VALUES (v_product, 'ТЕСТ-1', 'индекс разработчика');

    SELECT id INTO v_actor FROM app_user WHERE login = 'admin';
    CALL sp_archive_product(v_product, v_actor, 'проверка архивации');

    SELECT id INTO v_archive FROM archive_product WHERE product_id = v_product;
    IF v_archive IS NULL THEN
        RAISE EXCEPTION 'TC-14 не пройден: запись архива не создана';
    END IF;
    IF EXISTS (SELECT 1 FROM product WHERE id = v_product) THEN
        RAISE EXCEPTION 'TC-14 не пройден: изделие осталось в основной таблице';
    END IF;
    RAISE NOTICE 'TC-14 пройден: изделие перенесено в архив (id архива = %), ключей в снимке: %',
        v_archive,
        (SELECT count(*) FROM jsonb_object_keys(
            (SELECT snapshot FROM archive_product WHERE id = v_archive)));
END $$;




\echo === Проверка согласованности данных ===
SELECT 'изделия с расхождением числа ступеней' AS check_name, count(*) AS violations
  FROM launcher l
 WHERE l.stages_count <> (SELECT count(*) FROM stage s WHERE s.product_id = l.product_id)
UNION ALL
SELECT 'опубликованные изделия без источников', count(*)
  FROM product p
 WHERE p.is_published
   AND NOT EXISTS (SELECT 1 FROM product_source ps WHERE ps.product_id = p.id)
UNION ALL
SELECT 'подборки с расхождением счётчика объектов', count(*)
  FROM collection c
 WHERE c.items_count <> (SELECT count(*) FROM collection_item i
                          WHERE i.collection_id = c.id)
UNION ALL
SELECT 'подборки с превышением лимита объектов', count(*)
  FROM collection c WHERE c.items_count > 50
UNION ALL
SELECT 'пуски позже года снятия с эксплуатации', count(*)
  FROM launch l
  JOIN product p ON p.id = l.launcher_id
 WHERE p.service_end_year IS NOT NULL
   AND extract(year FROM l.launch_date) > p.service_end_year;
