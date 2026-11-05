







CREATE OR REPLACE FUNCTION fn_touch_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END $$;

CREATE TRIGGER trg_product_touch
    BEFORE UPDATE ON product
    FOR EACH ROW EXECUTE FUNCTION fn_touch_updated_at();




CREATE OR REPLACE FUNCTION fn_product_validate() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    v_current_year integer := extract(year FROM current_date)::integer;
BEGIN
    IF NEW.first_launch_year IS NOT NULL AND NEW.first_launch_year > v_current_year THEN
        RAISE EXCEPTION 'Год первого пуска (%) не может быть позже текущего (%)',
            NEW.first_launch_year, v_current_year USING ERRCODE = '23514';
    END IF;

    IF NEW.service_end_year IS NOT NULL AND NEW.service_end_year > v_current_year THEN
        RAISE EXCEPTION 'Год окончания эксплуатации (%) не может быть позже текущего (%)',
            NEW.service_end_year, v_current_year USING ERRCODE = '23514';
    END IF;

    IF NEW.status = 'снята с эксплуатации' AND NEW.service_end_year IS NULL THEN
        RAISE EXCEPTION 'Для изделия "%" со статусом "снята с эксплуатации" требуется год окончания эксплуатации',
            NEW.name USING ERRCODE = '23514';
    END IF;

    IF NEW.is_published THEN
        IF TG_OP = 'INSERT' THEN
            RAISE EXCEPTION 'Публикация изделия "%" без источника запрещена', NEW.name
                USING ERRCODE = '23514';
        ELSIF NOT EXISTS (SELECT 1 FROM product_source ps WHERE ps.product_id = NEW.id) THEN
            RAISE EXCEPTION 'Публикация изделия "%" без источника запрещена', NEW.name
                USING ERRCODE = '23514';
        END IF;
    END IF;

    RETURN NEW;
END $$;

CREATE TRIGGER trg_product_validate
    BEFORE INSERT OR UPDATE ON product
    FOR EACH ROW EXECUTE FUNCTION fn_product_validate();




CREATE OR REPLACE FUNCTION fn_stage_sync_count() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE launcher
           SET stages_count = (SELECT count(*) FROM stage WHERE product_id = NEW.product_id)
         WHERE product_id = NEW.product_id;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE launcher
           SET stages_count = (SELECT count(*) FROM stage WHERE product_id = OLD.product_id)
         WHERE product_id = OLD.product_id;
    ELSE
        UPDATE launcher
           SET stages_count = (SELECT count(*) FROM stage WHERE product_id = NEW.product_id)
         WHERE product_id = NEW.product_id;
        IF NEW.product_id <> OLD.product_id THEN
            UPDATE launcher
               SET stages_count = (SELECT count(*) FROM stage WHERE product_id = OLD.product_id)
             WHERE product_id = OLD.product_id;
        END IF;
    END IF;
    RETURN NULL;
END $$;

CREATE TRIGGER trg_stage_sync_count
    AFTER INSERT OR UPDATE OR DELETE ON stage
    FOR EACH ROW EXECUTE FUNCTION fn_stage_sync_count();




CREATE OR REPLACE FUNCTION fn_source_validate() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    v_code varchar(24);
BEGIN
    SELECT code INTO v_code FROM source_type WHERE id = NEW.source_type_id;
    IF v_code = 'web' AND (NEW.url IS NULL OR btrim(NEW.url) = '') THEN
        RAISE EXCEPTION 'Для веб-ресурса обязателен URL' USING ERRCODE = '23514';
    END IF;
    IF v_code = 'book' AND NEW.isbn IS NULL AND NEW.publisher IS NULL THEN
        RAISE EXCEPTION 'Для печатного издания обязательны ISBN или издательство'
            USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER trg_source_validate
    BEFORE INSERT OR UPDATE ON source
    FOR EACH ROW EXECUTE FUNCTION fn_source_validate();





CREATE OR REPLACE FUNCTION fn_launch_validate() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.launch_date > current_date THEN
        RAISE EXCEPTION 'Дата пуска не может быть в будущем' USING ERRCODE = '23514';
    END IF;

    IF EXISTS (
        SELECT 1 FROM product p
         WHERE p.id = NEW.launcher_id
           AND p.status = 'отменена'
    ) THEN
        RAISE EXCEPTION 'Пуск отменённого изделия невозможен' USING ERRCODE = '23514';
    END IF;

    IF EXISTS (
        SELECT 1 FROM product p
         WHERE p.id = NEW.launcher_id
           AND p.service_end_year IS NOT NULL
           AND extract(year FROM NEW.launch_date) > p.service_end_year
    ) THEN
        RAISE EXCEPTION 'Дата пуска позже года снятия носителя с эксплуатации'
            USING ERRCODE = '23514';
    END IF;

    IF NEW.payload_id IS NOT NULL AND NOT EXISTS (
        SELECT 1
          FROM product p
          JOIN equipment_class c ON c.id = p.class_id
         WHERE p.id = NEW.payload_id
           AND c.code IN ('KA', 'RB', 'PK', 'OS')
    ) THEN
        RAISE EXCEPTION 'Полезной нагрузкой может быть только КА, РБ, ПК или ОС'
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END $$;

CREATE TRIGGER trg_launch_validate
    BEFORE INSERT OR UPDATE ON launch
    FOR EACH ROW EXECUTE FUNCTION fn_launch_validate();





CREATE OR REPLACE FUNCTION fn_product_source_fill() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    NEW.next_check_on := (NEW.verified_on + interval '12 months')::date;
    RETURN NEW;
END $$;

CREATE TRIGGER trg_product_source_fill
    BEFORE INSERT OR UPDATE ON product_source
    FOR EACH ROW EXECUTE FUNCTION fn_product_source_fill();




CREATE OR REPLACE FUNCTION fn_collection_item_validate() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    v_count smallint;
    v_limit smallint := 50;
BEGIN
    SELECT items_count INTO v_count FROM collection WHERE id = NEW.collection_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Подборка % не найдена', NEW.collection_id USING ERRCODE = '23503';
    END IF;

    IF TG_OP = 'INSERT' AND v_count >= v_limit THEN
        RAISE EXCEPTION 'Подборка заполнена: не более % объектов', v_limit
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END $$;

CREATE TRIGGER trg_collection_item_validate
    BEFORE INSERT OR UPDATE ON collection_item
    FOR EACH ROW EXECUTE FUNCTION fn_collection_item_validate();




CREATE OR REPLACE FUNCTION fn_collection_item_sync() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    v_collection_id integer := coalesce(NEW.collection_id, OLD.collection_id);
BEGIN
    UPDATE collection c
       SET items_count = (SELECT count(*) FROM collection_item i
                           WHERE i.collection_id = v_collection_id)
     WHERE c.id = v_collection_id;
    RETURN NULL;
END $$;

CREATE TRIGGER trg_collection_item_sync
    AFTER INSERT OR UPDATE OR DELETE ON collection_item
    FOR EACH ROW EXECUTE FUNCTION fn_collection_item_sync();




CREATE OR REPLACE FUNCTION fn_product_protect_delete() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF coalesce(current_setting('ass_rkt.archiving', true), 'off') = 'on' THEN
        RETURN OLD;
    END IF;

    IF EXISTS (SELECT 1 FROM launch l WHERE l.launcher_id = OLD.id) THEN
        RAISE EXCEPTION 'Изделие "%" имеет пуски: удаление запрещено, требуется архивация',
            OLD.name USING ERRCODE = '23503';
    END IF;

    IF EXISTS (SELECT 1 FROM product_source ps WHERE ps.product_id = OLD.id) THEN
        RAISE EXCEPTION 'Изделие "%" имеет привязанные источники: удаление запрещено, требуется архивация',
            OLD.name USING ERRCODE = '23503';
    END IF;

    RETURN OLD;
END $$;

CREATE TRIGGER trg_product_protect_delete
    BEFORE DELETE ON product
    FOR EACH ROW EXECUTE FUNCTION fn_product_protect_delete();




CREATE OR REPLACE FUNCTION fn_product_audit() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    v_user_id integer := nullif(current_setting('ass_rkt.user_id', true), '')::integer;
    v_action  audit_action;
    v_diff    jsonb;
BEGIN
    IF TG_OP = 'DELETE' THEN
        v_action := 'DELETE';
        v_diff   := to_jsonb(OLD);
    ELSE
        IF TG_OP = 'INSERT' THEN
            v_action := 'INSERT';
        ELSIF NEW.is_published AND NOT OLD.is_published THEN
            v_action := 'PUBLISH';
        ELSIF NOT NEW.is_published AND OLD.is_published THEN
            v_action := 'UPDATE';
        ELSE
            v_action := 'UPDATE';
        END IF;
        v_diff := to_jsonb(NEW) - 'updated_at';
    END IF;

    INSERT INTO audit_log (table_name, record_id, action, user_id, diff)
    VALUES ('product',
            CASE WHEN TG_OP = 'DELETE' THEN OLD.id ELSE NEW.id END,
            v_action, v_user_id, v_diff);
    RETURN NULL;
END $$;

CREATE TRIGGER trg_product_audit
    AFTER INSERT OR UPDATE OR DELETE ON product
    FOR EACH ROW EXECUTE FUNCTION fn_product_audit();
