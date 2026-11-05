













BEGIN;


CREATE TABLE media_image (
    id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    file_path   varchar(500) NOT NULL UNIQUE,
    mime_type   varchar(40) NOT NULL
                CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
    alt         varchar(500) NOT NULL,
    caption     varchar(1000) NOT NULL,
    source      varchar(200) NOT NULL,
    source_url  varchar(500),
    author      varchar(300) NOT NULL,
    license     varchar(100) NOT NULL,
    license_url varchar(500),
    width       integer CHECK (width IS NULL OR width > 0),
    height      integer CHECK (height IS NULL OR height > 0),
    created_by  integer REFERENCES app_user (id) ON UPDATE CASCADE ON DELETE SET NULL,
    created_at  timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT media_image_alt_chk CHECK (length(btrim(alt)) > 0),
    CONSTRAINT media_image_caption_chk CHECK (length(btrim(caption)) > 0),
    CONSTRAINT media_image_author_chk CHECK (length(btrim(author)) > 0),
    CONSTRAINT media_image_license_chk CHECK (length(btrim(license)) > 0)
);


CREATE TABLE product_media (
    product_id  integer NOT NULL REFERENCES product (id) ON UPDATE CASCADE ON DELETE CASCADE,
    image_id    integer NOT NULL REFERENCES media_image (id) ON UPDATE CASCADE ON DELETE RESTRICT,
    role        varchar(10) NOT NULL DEFAULT 'gallery'
                CHECK (role IN ('cover', 'gallery')),
    position    smallint NOT NULL DEFAULT 1 CHECK (position > 0),
    PRIMARY KEY (product_id, image_id),
    CONSTRAINT product_media_position_uk UNIQUE (product_id, role, position)
);

CREATE UNIQUE INDEX product_media_one_cover_uk
    ON product_media (product_id) WHERE role = 'cover';


ALTER TABLE organization
    ADD COLUMN primary_image_id integer
    REFERENCES media_image (id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE person
    ADD COLUMN primary_image_id integer
    REFERENCES media_image (id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE equipment_class
    ADD COLUMN primary_image_id integer
    REFERENCES media_image (id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE event
    ADD COLUMN primary_image_id integer
    REFERENCES media_image (id) ON UPDATE CASCADE ON DELETE SET NULL;











COMMIT;
