







CREATE OR REPLACE FUNCTION fn_card_completeness(p_product_id integer)
RETURNS TABLE (score numeric, missing text)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public, pg_temp AS $$
DECLARE
    v_product product%ROWTYPE;
    v_total   integer := 8;
    v_filled  integer := 0;
    v_missing text[] := '{}';
    v_has_spec boolean;
BEGIN
    SELECT * INTO v_product FROM product WHERE id = p_product_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Изделие % не найдено', p_product_id USING ERRCODE = '23503';
    END IF;

    IF v_product.description IS NOT NULL
       AND length(btrim(v_product.description)) > 40 THEN
        v_filled := v_filled + 1;
    ELSE
        v_missing := v_missing || ARRAY['описание'];
    END IF;

    IF v_product.family_id IS NOT NULL THEN
        v_filled := v_filled + 1;
    ELSE
        v_missing := v_missing || ARRAY['семейство'];
    END IF;

    IF v_product.developer_org_id IS NOT NULL THEN
        v_filled := v_filled + 1;
    ELSE
        v_missing := v_missing || ARRAY['разработчик'];
    END IF;

    IF v_product.manufacturer_org_id IS NOT NULL THEN
        v_filled := v_filled + 1;
    ELSE
        v_missing := v_missing || ARRAY['изготовитель'];
    END IF;

    IF v_product.first_launch_year IS NOT NULL THEN
        v_filled := v_filled + 1;
    ELSE
        v_missing := v_missing || ARRAY['год первого пуска'];
    END IF;

    IF EXISTS (SELECT 1 FROM product_alias a WHERE a.product_id = p_product_id) THEN
        v_filled := v_filled + 1;
    ELSE
        v_missing := v_missing || ARRAY['обозначения'];
    END IF;

    IF EXISTS (SELECT 1 FROM product_source ps WHERE ps.product_id = p_product_id) THEN
        v_filled := v_filled + 1;
    ELSE
        v_missing := v_missing || ARRAY['источники'];
    END IF;

    SELECT EXISTS (SELECT 1 FROM launcher   WHERE product_id = p_product_id)
        OR EXISTS (SELECT 1 FROM spacecraft WHERE product_id = p_product_id)
        OR EXISTS (SELECT 1 FROM upper_stage WHERE product_id = p_product_id)
        OR EXISTS (SELECT 1 FROM engine    WHERE product_id = p_product_id)
      INTO v_has_spec;

    IF v_has_spec THEN
        v_filled := v_filled + 1;
    ELSE
        v_missing := v_missing || ARRAY['характеристики'];
    END IF;

    score   := round(100.0 * v_filled / v_total, 1);
    missing := array_to_string(v_missing, ', ');
    RETURN NEXT;
END $$;




CREATE OR REPLACE VIEW v_card_quality AS
SELECT p.id,
       p.name,
       c.name  AS class_name,
       p.is_published,
       q.score,
       q.missing
  FROM product p
  JOIN equipment_class c ON c.id = p.class_id
 CROSS JOIN LATERAL fn_card_completeness(p.id) AS q;




CREATE OR REPLACE FUNCTION fn_editor_contribution(p_from date, p_to date)
RETURNS TABLE (
    editor        text,
    edits         bigint,
    publications  bigint,
    new_products  bigint,
    new_sources   bigint,
    share_pct     numeric)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp AS $$
    WITH activity AS (
        SELECT u.id AS user_id,
               u.display_name,
               count(*) FILTER (WHERE a.action = 'UPDATE')  AS edits,
               count(*) FILTER (WHERE a.action = 'PUBLISH') AS publications,
               count(*) FILTER (WHERE a.action = 'INSERT')  AS new_products,
               0::bigint                                    AS new_sources
          FROM audit_log a
          JOIN app_user u ON u.id = a.user_id
         WHERE a.table_name = 'product'
           AND a.changed_at::date BETWEEN p_from AND p_to
         GROUP BY u.id, u.display_name
        UNION ALL
        SELECT u.id,
               u.display_name,
               0, 0, 0, count(*)
          FROM source s
          JOIN app_user u ON u.id = s.added_by
         WHERE s.added_at::date BETWEEN p_from AND p_to
         GROUP BY u.id, u.display_name
    ),
    aggregated AS (
        SELECT user_id,
               display_name,
               sum(edits)        AS edits,
               sum(publications) AS publications,
               sum(new_products) AS new_products,
               sum(new_sources)  AS new_sources
          FROM activity
         GROUP BY user_id, display_name
    ),
    scored AS (
        SELECT *,
               (edits + publications * 2 + new_products * 3 + new_sources * 2) AS points
          FROM aggregated
    )
    SELECT display_name,
           edits,
           publications,
           new_products,
           new_sources,
           round(100.0 * points / NULLIF(sum(points) OVER (), 0), 1)
      FROM scored
     ORDER BY points DESC, display_name;
$$;




CREATE OR REPLACE FUNCTION fn_top_editors(
    p_from  date,
    p_to    date,
    p_limit integer DEFAULT 5)
RETURNS TABLE (
    editor        text,
    points        numeric,
    edits         bigint,
    publications  bigint,
    new_products  bigint,
    new_sources   bigint)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp AS $$
    SELECT c.editor,
           (c.edits + c.publications * 2 + c.new_products * 3 + c.new_sources * 2)::numeric AS points,
           c.edits,
           c.publications,
           c.new_products,
           c.new_sources
      FROM fn_editor_contribution(p_from, p_to) c
     ORDER BY points DESC, c.editor
     LIMIT p_limit;
$$;




CREATE OR REPLACE PROCEDURE sp_publish_product(
    p_product_id integer,
    p_user_id    integer,
    p_publish    boolean DEFAULT true)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp AS $$
DECLARE
    v_user    app_user%ROWTYPE;
    v_role    varchar(24);
    v_product product%ROWTYPE;
BEGIN
    SELECT * INTO v_user FROM app_user WHERE id = p_user_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Пользователь % не найден', p_user_id USING ERRCODE = '23503';
    END IF;
    IF NOT v_user.is_active THEN
        RAISE EXCEPTION 'Учётная запись "%" заблокирована', v_user.login USING ERRCODE = '23514';
    END IF;

    SELECT code INTO v_role FROM role WHERE id = v_user.role_id;
    IF v_role NOT IN ('editor', 'admin') THEN
        RAISE EXCEPTION 'Публикация доступна только редактору или администратору'
            USING ERRCODE = '42501';
    END IF;

    SELECT * INTO v_product FROM product WHERE id = p_product_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Изделие % не найдено', p_product_id USING ERRCODE = '23503';
    END IF;
    IF v_product.is_published = p_publish THEN
        RAISE EXCEPTION 'Карточка уже находится в состоянии is_published = %', p_publish
            USING ERRCODE = '23514';
    END IF;

    PERFORM set_config('ass_rkt.user_id', p_user_id::text, true);

    UPDATE product SET is_published = p_publish WHERE id = p_product_id;
END $$;




CREATE OR REPLACE PROCEDURE sp_create_collection(
    p_user_id        integer,
    p_title          varchar,
    p_is_public      boolean DEFAULT false,
    INOUT p_collection_id integer DEFAULT NULL)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp AS $$
DECLARE
    v_user  app_user%ROWTYPE;
    v_count integer;
BEGIN
    SELECT * INTO v_user FROM app_user WHERE id = p_user_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Пользователь % не найден', p_user_id USING ERRCODE = '23503';
    END IF;
    IF NOT v_user.is_active THEN
        RAISE EXCEPTION 'Учётная запись "%" заблокирована', v_user.login USING ERRCODE = '23514';
    END IF;

    SELECT count(*) INTO v_count FROM collection WHERE user_id = p_user_id;
    IF v_count >= 20 THEN
        RAISE EXCEPTION 'Достигнут предел числа подборок пользователя (20)'
            USING ERRCODE = '23514';
    END IF;

    INSERT INTO collection (user_id, title, is_public)
    VALUES (p_user_id, p_title, p_is_public)
    RETURNING id INTO p_collection_id;
END $$;




CREATE OR REPLACE PROCEDURE sp_add_to_collection(
    p_user_id        integer,
    p_collection_id  integer,
    p_product_id     integer,
    p_note           varchar DEFAULT NULL,
    INOUT p_position smallint DEFAULT NULL)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp AS $$
DECLARE
    v_owner integer;
    v_count smallint;
BEGIN
    SELECT user_id, items_count INTO v_owner, v_count
      FROM collection WHERE id = p_collection_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Подборка % не найдена', p_collection_id USING ERRCODE = '23503';
    END IF;
    IF v_owner <> p_user_id THEN
        RAISE EXCEPTION 'Подборка принадлежит другому пользователю' USING ERRCODE = '42501';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM product WHERE id = p_product_id) THEN
        RAISE EXCEPTION 'Изделие % не найдено', p_product_id USING ERRCODE = '23503';
    END IF;
    IF EXISTS (SELECT 1 FROM collection_item
                WHERE collection_id = p_collection_id
                  AND product_id = p_product_id) THEN
        RAISE EXCEPTION 'Изделие уже входит в подборку' USING ERRCODE = '23505';
    END IF;
    IF v_count >= 50 THEN
        RAISE EXCEPTION 'Подборка заполнена: не более 50 объектов' USING ERRCODE = '23514';
    END IF;

    p_position := (v_count + 1)::smallint;

    INSERT INTO collection_item (collection_id, product_id, position, note)
    VALUES (p_collection_id, p_product_id, p_position, p_note);
END $$;




CREATE OR REPLACE PROCEDURE sp_remove_from_collection(
    p_user_id       integer,
    p_collection_id integer,
    p_product_id    integer)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp AS $$
DECLARE
    v_owner integer;
BEGIN
    SELECT user_id INTO v_owner FROM collection WHERE id = p_collection_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Подборка % не найдена', p_collection_id USING ERRCODE = '23503';
    END IF;
    IF v_owner <> p_user_id THEN
        RAISE EXCEPTION 'Подборка принадлежит другому пользователю' USING ERRCODE = '42501';
    END IF;

    DELETE FROM collection_item
     WHERE collection_id = p_collection_id
       AND product_id = p_product_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Изделие не входит в подборку' USING ERRCODE = '23503';
    END IF;
END $$;




CREATE OR REPLACE PROCEDURE sp_archive_product(
    p_product_id integer,
    p_actor_id   integer DEFAULT NULL,
    p_reason     varchar DEFAULT 'снято с эксплуатации')
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp AS $$
DECLARE
    v_product  product%ROWTYPE;
    v_snapshot jsonb;
BEGIN
    SELECT * INTO v_product FROM product WHERE id = p_product_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Изделие % не найдено', p_product_id USING ERRCODE = '23503';
    END IF;

    IF v_product.status <> 'снята с эксплуатации' THEN
        RAISE EXCEPTION 'Архивировать можно только изделие со статусом "снята с эксплуатации" (текущий: "%")',
            v_product.status USING ERRCODE = '23514';
    END IF;

    SELECT jsonb_build_object(
        'product', to_jsonb(v_product),
        'aliases', (SELECT coalesce(jsonb_agg(to_jsonb(a)), '[]'::jsonb)
                      FROM product_alias a WHERE a.product_id = p_product_id),
        'stages',  (SELECT coalesce(jsonb_agg(jsonb_build_object(
                              'stage', to_jsonb(s),
                              'engines', (SELECT coalesce(jsonb_agg(to_jsonb(se)), '[]'::jsonb)
                                            FROM stage_engine se WHERE se.stage_id = s.id))), '[]'::jsonb)
                      FROM stage s WHERE s.product_id = p_product_id),
        'launches', (SELECT coalesce(jsonb_agg(to_jsonb(l)), '[]'::jsonb)
                       FROM launch l WHERE l.launcher_id = p_product_id),
        'sources',  (SELECT coalesce(jsonb_agg(to_jsonb(ps)), '[]'::jsonb)
                       FROM product_source ps WHERE ps.product_id = p_product_id)
    ) INTO v_snapshot;

    INSERT INTO archive_product (product_id, name, class_id, archived_by, reason, snapshot)
    VALUES (p_product_id, v_product.name, v_product.class_id, p_actor_id, p_reason, v_snapshot);

    PERFORM set_config('ass_rkt.archiving', 'on', true);

    DELETE FROM launch WHERE launcher_id = p_product_id;
    DELETE FROM product_source WHERE product_id = p_product_id;
    DELETE FROM product WHERE id = p_product_id;

    PERFORM set_config('ass_rkt.archiving', 'off', true);
END $$;




CREATE OR REPLACE PROCEDURE sp_build_daily_stat(
    p_date      date DEFAULT current_date,
    INOUT p_stat_id integer DEFAULT NULL)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp AS $$
BEGIN
    INSERT INTO daily_stat (stat_date, new_products, edits, publications,
                            new_sources, new_users)
    SELECT p_date,
           (SELECT count(*) FROM product p
             WHERE p.created_at::date = p_date),
           (SELECT count(*) FROM audit_log a
             WHERE a.changed_at::date = p_date AND a.action = 'UPDATE'),
           (SELECT count(*) FROM audit_log a
             WHERE a.changed_at::date = p_date AND a.action = 'PUBLISH'),
           (SELECT count(*) FROM source s
             WHERE s.added_at::date = p_date),
           (SELECT count(*) FROM app_user u
             WHERE u.created_at::date = p_date)
    ON CONFLICT (stat_date) DO UPDATE
       SET new_products = excluded.new_products,
           edits        = excluded.edits,
           publications = excluded.publications,
           new_sources  = excluded.new_sources,
           new_users    = excluded.new_users,
           created_at   = now()
    RETURNING id INTO p_stat_id;
END $$;
