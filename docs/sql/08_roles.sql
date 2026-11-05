






DROP ROLE IF EXISTS ass_rkt_admin;
DROP ROLE IF EXISTS ass_rkt_analyst;
DROP ROLE IF EXISTS ass_rkt_service;
DROP ROLE IF EXISTS ass_rkt_editor;
DROP ROLE IF EXISTS ass_rkt_reader;

CREATE ROLE ass_rkt_reader  NOLOGIN;
CREATE ROLE ass_rkt_editor  NOLOGIN;
CREATE ROLE ass_rkt_service NOLOGIN;
CREATE ROLE ass_rkt_analyst NOLOGIN;
CREATE ROLE ass_rkt_admin   NOLOGIN;

COMMENT ON ROLE ass_rkt_reader  IS 'Гость и пользователь: чтение каталога через представления';
COMMENT ON ROLE ass_rkt_editor  IS 'Редактор: ведение изделий, справочников и источников';
COMMENT ON ROLE ass_rkt_service IS 'Сервисная роль приложения: публикация и подборки';
COMMENT ON ROLE ass_rkt_analyst IS 'Аналитик: отчёты, качество карточек, рейтинги';
COMMENT ON ROLE ass_rkt_admin   IS 'Администратор: полный доступ и архивация';

REVOKE ALL ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL TABLES    IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;

GRANT USAGE ON SCHEMA public TO ass_rkt_reader, ass_rkt_editor,
                                ass_rkt_service, ass_rkt_analyst, ass_rkt_admin;


GRANT SELECT ON v_current_products, v_public_product_card,
                v_launch_stats, v_daily_activity
   TO ass_rkt_reader;


GRANT SELECT, INSERT, UPDATE, DELETE ON
      product, product_alias, launcher, launcher_propellant, spacecraft,
      upper_stage, engine, engine_propellant, stage, stage_engine,
      product_link, product_designer, launch, event, product_source,
      organization, organization_name_history, person, family,
      equipment_class, propellant, launch_site, source, source_type,
      event_type, country
   TO ass_rkt_editor;

GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO ass_rkt_editor;
GRANT EXECUTE ON FUNCTION fn_card_completeness(integer) TO ass_rkt_editor;


GRANT EXECUTE ON PROCEDURE sp_publish_product(integer, integer, boolean)
   TO ass_rkt_service;
GRANT EXECUTE ON PROCEDURE sp_create_collection(integer, varchar, boolean, integer)
   TO ass_rkt_service;
GRANT EXECUTE ON PROCEDURE sp_add_to_collection(integer, integer, integer, varchar, smallint)
   TO ass_rkt_service;
GRANT EXECUTE ON PROCEDURE sp_remove_from_collection(integer, integer, integer)
   TO ass_rkt_service;


GRANT SELECT ON v_daily_activity, v_editor_activity, v_card_quality,
                v_launch_stats, v_product_card
   TO ass_rkt_analyst;
GRANT EXECUTE ON FUNCTION fn_editor_contribution(date, date) TO ass_rkt_analyst;
GRANT EXECUTE ON FUNCTION fn_top_editors(date, date, integer) TO ass_rkt_analyst;
GRANT EXECUTE ON FUNCTION fn_card_completeness(integer)       TO ass_rkt_analyst;


GRANT ALL ON ALL TABLES    IN SCHEMA public TO ass_rkt_admin;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO ass_rkt_admin;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO ass_rkt_admin;
GRANT EXECUTE ON PROCEDURE sp_archive_product(integer, integer, varchar)
   TO ass_rkt_admin;
GRANT EXECUTE ON PROCEDURE sp_build_daily_stat(date, integer)
   TO ass_rkt_admin, ass_rkt_analyst;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
    REVOKE ALL ON TABLES FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ass_rkt_editor;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
    GRANT USAGE, SELECT ON SEQUENCES TO ass_rkt_editor;

DROP ROLE IF EXISTS rkt_reader_user;
DROP ROLE IF EXISTS rkt_service_user;
DROP ROLE IF EXISTS rkt_analyst_user;

CREATE ROLE rkt_reader_user  LOGIN PASSWORD 'reader_demo'  IN ROLE ass_rkt_reader;
CREATE ROLE rkt_service_user LOGIN PASSWORD 'service_demo' IN ROLE ass_rkt_service;
CREATE ROLE rkt_analyst_user LOGIN PASSWORD 'analyst_demo' IN ROLE ass_rkt_analyst;
