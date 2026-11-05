





CREATE EXTENSION IF NOT EXISTS pg_trgm;




CREATE TYPE product_status AS ENUM
    ('в разработке', 'эксплуатируется', 'снята с эксплуатации', 'отменена');

CREATE TYPE alias_type AS ENUM
    ('название', 'индекс разработчика', 'индекс заказчика',
     'английское название', 'сокращение');

CREATE TYPE org_type AS ENUM
    ('КБ', 'завод', 'НИИ', 'министерство', 'эксплуатант');

CREATE TYPE propellant_kind AS ENUM
    ('окислитель', 'горючее', 'монотопливо');

CREATE TYPE stage_type AS ENUM
    ('центральный блок', 'боковой блок', 'верхняя ступень');

CREATE TYPE relation_type AS ENUM
    ('создан на базе', 'модификация', 'входит в состав', 'выводит', 'устанавливается');

CREATE TYPE launch_result AS ENUM
    ('успешный', 'частично успешный', 'аварийный');

CREATE TYPE designer_role AS ENUM
    ('главный конструктор', 'ведущий конструктор', 'руководитель разработки');

CREATE TYPE audit_action AS ENUM ('INSERT', 'UPDATE', 'DELETE', 'PUBLISH');




CREATE TABLE country (
    id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code        char(3) NOT NULL UNIQUE CHECK (code ~ '^[A-Z]{3}$'),
    name        varchar(80) NOT NULL UNIQUE,
    is_current  boolean NOT NULL DEFAULT true
);

CREATE TABLE organization (
    id            integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name          varchar(200) NOT NULL,
    short_name    varchar(120) NOT NULL,
    org_type      org_type NOT NULL,
    country_id    integer NOT NULL
                  REFERENCES country (id) ON UPDATE CASCADE ON DELETE RESTRICT,
    city          varchar(120),
    founded_year  smallint CHECK (founded_year BETWEEN 1900 AND 2100),
    closed_year   smallint CHECK (closed_year BETWEEN 1900 AND 2100),
    is_active     boolean NOT NULL DEFAULT true,
    CONSTRAINT organization_name_uk UNIQUE (name, country_id),
    CONSTRAINT organization_years_chk
        CHECK (closed_year IS NULL OR founded_year IS NULL OR closed_year >= founded_year)
);

CREATE TABLE organization_name_history (
    id               integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    organization_id  integer NOT NULL
                     REFERENCES organization (id) ON UPDATE CASCADE ON DELETE CASCADE,
    name             varchar(200) NOT NULL,
    valid_from       smallint NOT NULL CHECK (valid_from BETWEEN 1900 AND 2100),
    valid_to         smallint CHECK (valid_to BETWEEN 1900 AND 2100),
    CONSTRAINT onh_period_chk CHECK (valid_to IS NULL OR valid_to >= valid_from),
    CONSTRAINT onh_uk UNIQUE (organization_id, name, valid_from)
);

CREATE TABLE person (
    id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    last_name    varchar(80) NOT NULL,
    first_name   varchar(80) NOT NULL,
    patronymic   varchar(80),
    birth_year   smallint CHECK (birth_year BETWEEN 1800 AND 2100),
    death_year   smallint CHECK (death_year BETWEEN 1800 AND 2100),
    country_id   integer REFERENCES country (id) ON UPDATE CASCADE ON DELETE SET NULL,
    biography    text,
    CONSTRAINT person_years_chk
        CHECK (death_year IS NULL OR birth_year IS NULL OR death_year >= birth_year)
);

CREATE TABLE equipment_class (
    id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code        varchar(16) NOT NULL UNIQUE,
    name        varchar(80) NOT NULL UNIQUE,
    parent_id   integer REFERENCES equipment_class (id) ON UPDATE CASCADE ON DELETE RESTRICT,
    sort_order  smallint NOT NULL DEFAULT 100,
    CONSTRAINT equipment_class_no_self CHECK (parent_id IS NULL OR parent_id <> id)
);

CREATE TABLE family (
    id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name        varchar(120) NOT NULL,
    class_id    integer NOT NULL
                REFERENCES equipment_class (id) ON UPDATE CASCADE ON DELETE RESTRICT,
    country_id  integer NOT NULL
                REFERENCES country (id) ON UPDATE CASCADE ON DELETE RESTRICT,
    description text,
    CONSTRAINT family_uk UNIQUE (name, class_id)
);

CREATE TABLE propellant (
    id       integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name     varchar(60) NOT NULL UNIQUE,
    kind     propellant_kind NOT NULL,
    formula  varchar(40)
);

CREATE TABLE launch_site (
    id                 integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name               varchar(120) NOT NULL UNIQUE,
    country_id         integer NOT NULL
                       REFERENCES country (id) ON UPDATE CASCADE ON DELETE RESTRICT,
    location           varchar(160) NOT NULL,
    first_launch_year  smallint CHECK (first_launch_year BETWEEN 1900 AND 2100)
);

CREATE TABLE event_type (
    id    integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code  varchar(24) NOT NULL UNIQUE,
    name  varchar(80) NOT NULL UNIQUE
);

CREATE TABLE source_type (
    id    integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code  varchar(24) NOT NULL UNIQUE,
    name  varchar(80) NOT NULL UNIQUE
);

CREATE TABLE source (
    id              integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    source_type_id  integer NOT NULL
                    REFERENCES source_type (id) ON UPDATE CASCADE ON DELETE RESTRICT,
    title           varchar(300) NOT NULL,
    authors         varchar(300),
    publisher       varchar(200),
    year            smallint CHECK (year BETWEEN 1800 AND 2100),
    url             varchar(500),
    isbn            varchar(20),
    accessed_on     date,
    added_by        integer,
    added_at        timestamptz NOT NULL DEFAULT now(),
    note            text,
    CONSTRAINT source_identifier_chk
        CHECK (url IS NOT NULL OR isbn IS NOT NULL OR publisher IS NOT NULL)
);

CREATE TABLE role (
    id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code         varchar(24) NOT NULL UNIQUE,
    name         varchar(60) NOT NULL UNIQUE,
    description  varchar(300)
);




CREATE TABLE app_user (
    id             integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    login          varchar(64) NOT NULL UNIQUE
                   CHECK (login ~ '^[a-z0-9_]{3,64}$'),
    email          varchar(160) NOT NULL UNIQUE
                   CHECK (position('@' IN email) > 1),
    password_hash  varchar(255) NOT NULL,
    display_name   varchar(160) NOT NULL,
    role_id        integer NOT NULL
                   REFERENCES role (id) ON UPDATE CASCADE ON DELETE RESTRICT,
    is_active      boolean NOT NULL DEFAULT true,
    created_at     timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE source
    ADD CONSTRAINT source_added_by_fk
    FOREIGN KEY (added_by)
    REFERENCES app_user (id) ON UPDATE CASCADE ON DELETE SET NULL;




CREATE TABLE product (
    id                  integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name                varchar(200) NOT NULL,
    class_id            integer NOT NULL
                        REFERENCES equipment_class (id) ON UPDATE CASCADE ON DELETE RESTRICT,
    family_id           integer
                        REFERENCES family (id) ON UPDATE CASCADE ON DELETE SET NULL,
    country_id          integer NOT NULL
                        REFERENCES country (id) ON UPDATE CASCADE ON DELETE RESTRICT,
    status              product_status NOT NULL DEFAULT 'в разработке',
    developer_org_id    integer
                        REFERENCES organization (id) ON UPDATE CASCADE ON DELETE RESTRICT,
    manufacturer_org_id integer
                        REFERENCES organization (id) ON UPDATE CASCADE ON DELETE RESTRICT,
    design_start_year   smallint CHECK (design_start_year BETWEEN 1900 AND 2100),
    first_launch_year   smallint CHECK (first_launch_year BETWEEN 1900 AND 2100),
    service_start_year  smallint CHECK (service_start_year BETWEEN 1900 AND 2100),
    service_end_year    smallint CHECK (service_end_year BETWEEN 1900 AND 2100),
    description         text,
    is_published        boolean NOT NULL DEFAULT false,
    created_by          integer
                        REFERENCES app_user (id) ON UPDATE CASCADE ON DELETE SET NULL,
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT product_name_uk UNIQUE (name, class_id, country_id),
    CONSTRAINT product_years_chk CHECK (
        (first_launch_year IS NULL OR design_start_year IS NULL
             OR first_launch_year >= design_start_year)
        AND (service_end_year IS NULL OR service_start_year IS NULL
             OR service_end_year >= service_start_year)
        AND (service_end_year IS NULL OR first_launch_year IS NULL
             OR service_end_year >= first_launch_year)
    )
);

CREATE TABLE product_alias (
    id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    product_id  integer NOT NULL
                REFERENCES product (id) ON UPDATE CASCADE ON DELETE CASCADE,
    alias       varchar(200) NOT NULL CHECK (length(btrim(alias)) >= 2),
    alias_type  alias_type NOT NULL,
    CONSTRAINT product_alias_uk UNIQUE (product_id, alias)
);

CREATE TABLE launcher (
    product_id      integer PRIMARY KEY
                    REFERENCES product (id) ON UPDATE CASCADE ON DELETE CASCADE,
    launch_mass_t   numeric(10, 2) CHECK (launch_mass_t > 0),
    length_m        numeric(6, 2) CHECK (length_m > 0),
    diameter_m      numeric(6, 2) CHECK (diameter_m > 0),
    stages_count    smallint NOT NULL DEFAULT 1 CHECK (stages_count BETWEEN 0 AND 6),
    payload_leo_t   numeric(8, 3) CHECK (payload_leo_t >= 0),
    payload_geo_t   numeric(8, 3) CHECK (payload_geo_t >= 0),
    payload_sso_t   numeric(8, 3) CHECK (payload_sso_t >= 0)
);

CREATE TABLE launcher_propellant (
    product_id     integer NOT NULL
                   REFERENCES launcher (product_id) ON UPDATE CASCADE ON DELETE CASCADE,
    propellant_id  integer NOT NULL
                   REFERENCES propellant (id) ON UPDATE CASCADE ON DELETE RESTRICT,
    role           propellant_kind NOT NULL,
    PRIMARY KEY (product_id, propellant_id, role)
);

CREATE TABLE spacecraft (
    product_id     integer PRIMARY KEY
                   REFERENCES product (id) ON UPDATE CASCADE ON DELETE CASCADE,
    purpose        varchar(120) NOT NULL,
    orbit_type     varchar(80),
    mass_dry_kg    numeric(10, 1) CHECK (mass_dry_kg > 0),
    mass_max_kg    numeric(10, 1) CHECK (mass_max_kg > 0),
    crew_capacity  smallint CHECK (crew_capacity BETWEEN 0 AND 12),
    power_w        numeric(10, 1) CHECK (power_w > 0),
    lifetime_years numeric(5, 1) CHECK (lifetime_years > 0),
    CONSTRAINT spacecraft_mass_chk
        CHECK (mass_max_kg IS NULL OR mass_dry_kg IS NULL OR mass_max_kg >= mass_dry_kg)
);

CREATE TABLE upper_stage (
    product_id          integer PRIMARY KEY
                        REFERENCES product (id) ON UPDATE CASCADE ON DELETE CASCADE,
    propellant_mass_kg  numeric(10, 1) CHECK (propellant_mass_kg > 0),
    thrust_kn           numeric(8, 1) CHECK (thrust_kn > 0),
    restarts            smallint CHECK (restarts BETWEEN 0 AND 20),
    engine_product_id   integer
);

CREATE TABLE engine (
    product_id           integer PRIMARY KEY
                         REFERENCES product (id) ON UPDATE CASCADE ON DELETE CASCADE,
    thrust_vacuum_kn     numeric(8, 2) CHECK (thrust_vacuum_kn > 0),
    thrust_sea_kn        numeric(8, 2) CHECK (thrust_sea_kn >= 0),
    isp_vacuum_s         numeric(6, 1) CHECK (isp_vacuum_s > 0),
    isp_sea_s            numeric(6, 1) CHECK (isp_sea_s >= 0),
    chamber_pressure_mpa numeric(5, 2) CHECK (chamber_pressure_mpa > 0),
    engine_mass_kg       numeric(8, 1) CHECK (engine_mass_kg > 0)
);

ALTER TABLE upper_stage
    ADD CONSTRAINT upper_stage_engine_fk
    FOREIGN KEY (engine_product_id)
    REFERENCES engine (product_id) ON UPDATE CASCADE ON DELETE SET NULL;

CREATE TABLE engine_propellant (
    engine_id      integer NOT NULL
                   REFERENCES engine (product_id) ON UPDATE CASCADE ON DELETE CASCADE,
    propellant_id  integer NOT NULL
                   REFERENCES propellant (id) ON UPDATE CASCADE ON DELETE RESTRICT,
    role           propellant_kind NOT NULL,
    PRIMARY KEY (engine_id, propellant_id, role)
);

CREATE TABLE stage (
    id                 integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    product_id         integer NOT NULL
                       REFERENCES launcher (product_id) ON UPDATE CASCADE ON DELETE CASCADE,
    stage_no           smallint NOT NULL CHECK (stage_no BETWEEN 1 AND 6),
    stage_type         stage_type NOT NULL,
    name               varchar(120),
    dry_mass_kg        numeric(10, 1) CHECK (dry_mass_kg > 0),
    propellant_mass_kg numeric(10, 1) CHECK (propellant_mass_kg > 0),
    CONSTRAINT stage_uk UNIQUE (product_id, stage_no)
);

CREATE TABLE stage_engine (
    stage_id      integer NOT NULL
                  REFERENCES stage (id) ON UPDATE CASCADE ON DELETE CASCADE,
    engine_id     integer NOT NULL
                  REFERENCES engine (product_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    engine_count  smallint NOT NULL DEFAULT 1 CHECK (engine_count BETWEEN 1 AND 44),
    PRIMARY KEY (stage_id, engine_id)
);

CREATE TABLE product_link (
    product_id         integer NOT NULL
                       REFERENCES product (id) ON UPDATE CASCADE ON DELETE CASCADE,
    related_product_id integer NOT NULL
                       REFERENCES product (id) ON UPDATE CASCADE ON DELETE CASCADE,
    relation_type      relation_type NOT NULL,
    note               varchar(300),
    PRIMARY KEY (product_id, related_product_id, relation_type),
    CONSTRAINT product_link_no_self CHECK (product_id <> related_product_id)
);

CREATE TABLE product_designer (
    product_id     integer NOT NULL
                   REFERENCES product (id) ON UPDATE CASCADE ON DELETE CASCADE,
    person_id      integer NOT NULL
                   REFERENCES person (id) ON UPDATE CASCADE ON DELETE CASCADE,
    designer_role  designer_role NOT NULL DEFAULT 'главный конструктор',
    PRIMARY KEY (product_id, person_id, designer_role)
);




CREATE TABLE launch (
    id                  integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    launch_date         date NOT NULL CHECK (launch_date >= DATE '1957-10-04'),
    launcher_id         integer NOT NULL
                        REFERENCES launcher (product_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    payload_id          integer
                        REFERENCES product (id) ON UPDATE CASCADE ON DELETE SET NULL,
    payload_designation varchar(200),
    site_id             integer NOT NULL
                        REFERENCES launch_site (id) ON UPDATE CASCADE ON DELETE RESTRICT,
    result              launch_result NOT NULL DEFAULT 'успешный',
    orbit               varchar(120),
    is_manned           boolean NOT NULL DEFAULT false,
    note                varchar(400),
    CONSTRAINT launch_payload_chk
        CHECK (payload_id IS NOT NULL OR payload_designation IS NOT NULL)
);

CREATE TABLE event (
    id             integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_date     date NOT NULL,
    event_type_id  integer NOT NULL
                   REFERENCES event_type (id) ON UPDATE CASCADE ON DELETE RESTRICT,
    title          varchar(200) NOT NULL,
    description    text,
    product_id     integer
                   REFERENCES product (id) ON UPDATE CASCADE ON DELETE SET NULL,
    site_id        integer
                   REFERENCES launch_site (id) ON UPDATE CASCADE ON DELETE SET NULL,
    source_id      integer
                   REFERENCES source (id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT event_title_uk UNIQUE (event_date, title)
);

CREATE TABLE product_source (
    product_id     integer NOT NULL
                   REFERENCES product (id) ON UPDATE CASCADE ON DELETE CASCADE,
    source_id      integer NOT NULL
                   REFERENCES source (id) ON UPDATE CASCADE ON DELETE RESTRICT,
    page_ref       varchar(60),
    verified_on    date NOT NULL DEFAULT current_date,
    next_check_on  date,
    PRIMARY KEY (product_id, source_id),
    CONSTRAINT product_source_check_chk
        CHECK (next_check_on IS NULL OR next_check_on >= verified_on)
);

CREATE TABLE collection (
    id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id      integer NOT NULL
                 REFERENCES app_user (id) ON UPDATE CASCADE ON DELETE CASCADE,
    title        varchar(160) NOT NULL,
    description  text,
    is_public    boolean NOT NULL DEFAULT false,
    items_count  smallint NOT NULL DEFAULT 0
                 CHECK (items_count BETWEEN 0 AND 50),
    created_at   timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT collection_uk UNIQUE (user_id, title)
);

CREATE TABLE collection_item (
    collection_id  integer NOT NULL
                   REFERENCES collection (id) ON UPDATE CASCADE ON DELETE CASCADE,
    product_id     integer NOT NULL
                   REFERENCES product (id) ON UPDATE CASCADE ON DELETE CASCADE,
    position       smallint NOT NULL DEFAULT 1 CHECK (position > 0),
    note           varchar(300),
    PRIMARY KEY (collection_id, product_id)
);

CREATE TABLE favorite (
    user_id     integer NOT NULL
                REFERENCES app_user (id) ON UPDATE CASCADE ON DELETE CASCADE,
    product_id  integer NOT NULL
                REFERENCES product (id) ON UPDATE CASCADE ON DELETE CASCADE,
    added_at    timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, product_id)
);




CREATE TABLE audit_log (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    table_name  varchar(64) NOT NULL,
    record_id   integer NOT NULL,
    action      audit_action NOT NULL,
    user_id     integer REFERENCES app_user (id) ON UPDATE CASCADE ON DELETE SET NULL,
    changed_at  timestamptz NOT NULL DEFAULT now(),
    diff        jsonb
);

CREATE TABLE daily_stat (
    id            integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    stat_date     date NOT NULL UNIQUE,
    new_products  integer NOT NULL DEFAULT 0 CHECK (new_products >= 0),
    edits         integer NOT NULL DEFAULT 0 CHECK (edits >= 0),
    publications  integer NOT NULL DEFAULT 0 CHECK (publications >= 0),
    new_sources   integer NOT NULL DEFAULT 0 CHECK (new_sources >= 0),
    new_users     integer NOT NULL DEFAULT 0 CHECK (new_users >= 0),
    created_at    timestamptz NOT NULL DEFAULT now(),
    file_path     varchar(300)
);

CREATE TABLE archive_product (
    id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    product_id   integer NOT NULL UNIQUE,
    name         varchar(200) NOT NULL,
    class_id     integer NOT NULL,
    archived_at  timestamptz NOT NULL DEFAULT now(),
    archived_by  integer REFERENCES app_user (id) ON UPDATE CASCADE ON DELETE SET NULL,
    reason       varchar(300),
    snapshot     jsonb NOT NULL
);
