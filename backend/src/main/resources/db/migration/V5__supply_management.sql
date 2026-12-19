-- Farmora application database, part 5: supply management (M05 production plans, M06 supply lots).
-- docs/srd/02. srd_supply_management.md (SRD-02). Where SRD-02 differs from the BRD or the data specification,
-- SRD-02 applies: a plan is ACTIVE, CLOSED or CANCELLED (SRD02-D01), a lot carries one quality grade (D14),
-- quality standards belong to the lot (D13) and the lot status follows its quantity counters (D09).

-- ── M05 Production plans ───────────────────────────────────────────────────

CREATE SEQUENCE production_plan_code_seq;

CREATE TABLE production_plan (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    -- Internal plan code, unique (BR-B1-03): PP-{YYYY}-{6 digits}.
    plan_code VARCHAR(20) NOT NULL UNIQUE
        DEFAULT ('PP-' || to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY') || '-'
                 || lpad(nextval('production_plan_code_seq')::text, 6, '0')),
    supplier_id VARCHAR(36) NOT NULL REFERENCES supplier (user_id),
    production_area_id UUID NOT NULL REFERENCES production_area (id),
    -- No key to production_area_crop: an area's crop rows are replaced on every edit. The crop type must be
    -- one the area declares when the plan is saved (SRD02-D04).
    product_id BIGINT NOT NULL REFERENCES product (id),
    variety_id BIGINT NOT NULL REFERENCES variety (id),
    production_year SMALLINT NOT NULL,
    season VARCHAR(20) NOT NULL CHECK (season IN ('DONG_XUAN', 'HE_THU', 'THU_DONG', 'MUA_KHO', 'MUA_MUA', 'QUANH_NAM')),
    production_start DATE NOT NULL,
    production_end DATE NOT NULL,
    sowing_date DATE NOT NULL,
    growth_days INTEGER CHECK (growth_days > 0),
    harvest_start DATE NOT NULL,
    harvest_end DATE NOT NULL,
    cultivation_area_ha NUMERIC(12, 4) NOT NULL CHECK (cultivation_area_ha > 0),
    cultivation_method VARCHAR(20) NOT NULL CHECK (cultivation_method IN ('CONVENTIONAL', 'VIETGAP', 'GLOBALGAP', 'ORGANIC')),
    production_type VARCHAR(20) NOT NULL CHECK (production_type IN ('OUTDOOR', 'GREENHOUSE', 'OTHER')),
    expected_quantity NUMERIC(14, 3) NOT NULL CHECK (expected_quantity > 0),
    quantity_unit_id BIGINT NOT NULL REFERENCES measurement_unit (id),
    technical_info TEXT,
    notes TEXT,
    yield_factors TEXT,
    plan_status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (plan_status IN ('ACTIVE', 'CLOSED', 'CANCELLED')),
    closed_at TIMESTAMPTZ,
    cancelled_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (production_end > production_start),
    -- B1-VAL07: start <= sowing <= harvest start <= harvest end <= end.
    CHECK (production_start <= sowing_date AND sowing_date <= harvest_start
           AND harvest_start <= harvest_end AND harvest_end <= production_end),
    CHECK ((plan_status = 'CLOSED') = (closed_at IS NOT NULL)),
    CHECK ((plan_status = 'CANCELLED') = (cancelled_at IS NOT NULL))
);

CREATE INDEX production_plan_supplier_idx ON production_plan (supplier_id, created_at DESC);
CREATE INDEX production_plan_area_idx ON production_plan (production_area_id, plan_status);

-- Every edit of a plan (SRD02-FR-11): field → { "from": …, "to": … }. Append only.
CREATE TABLE production_plan_change (
    id BIGSERIAL PRIMARY KEY,
    production_plan_id UUID NOT NULL REFERENCES production_plan (id),
    changes JSONB NOT NULL,
    changed_by VARCHAR(36) NOT NULL,
    changed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX production_plan_change_plan_idx ON production_plan_change (production_plan_id, changed_at);

-- ── M06 Supply lots ────────────────────────────────────────────────────────

CREATE SEQUENCE supply_lot_code_seq;

CREATE TABLE supply_lot (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    -- Internal lot code, unique (FR-B2-05): LOT-{YYYY}-{6 digits}.
    lot_code VARCHAR(20) NOT NULL UNIQUE
        DEFAULT ('LOT-' || to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY') || '-'
                 || lpad(nextval('supply_lot_code_seq')::text, 6, '0')),
    production_plan_id UUID NOT NULL REFERENCES production_plan (id),
    -- Copied from the plan when the lot is created and never changed (SRD02-FR-18): kept here for search.
    supplier_id VARCHAR(36) NOT NULL REFERENCES supplier (user_id),
    production_area_id UUID NOT NULL REFERENCES production_area (id),
    product_id BIGINT NOT NULL REFERENCES product (id),
    variety_id BIGINT NOT NULL REFERENCES variety (id),
    lot_name VARCHAR(255),
    description TEXT,
    additional_info TEXT,
    additional_supply TEXT,
    harvest_date DATE,
    expected_harvest_date DATE,
    available_from DATE,
    available_until DATE,
    -- Quantity counters (SRD02-FR-46): available + reserved + in_transaction = total.
    total_quantity NUMERIC(14, 3) NOT NULL CHECK (total_quantity > 0),
    available_quantity NUMERIC(14, 3) NOT NULL CHECK (available_quantity >= 0),
    reserved_quantity NUMERIC(14, 3) NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0),
    in_transaction_quantity NUMERIC(14, 3) NOT NULL DEFAULT 0 CHECK (in_transaction_quantity >= 0),
    quantity_unit_id BIGINT NOT NULL REFERENCES measurement_unit (id),
    minimum_order_quantity NUMERIC(14, 3) CHECK (minimum_order_quantity > 0),
    -- Quality (SRD02-F04). One grade per lot (D14).
    grade_id BIGINT REFERENCES quality_grade (id),
    packaging_type VARCHAR(20) CHECK (packaging_type IN ('CARTON', 'CRATE', 'BAG', 'BASKET', 'BULK', 'OTHER')),
    packaging_spec VARCHAR(255),
    storage_condition VARCHAR(255),
    storage_temperature VARCHAR(50),
    -- Cleared whenever quality or evidence changes; the supplier confirms again (SRD02-FR-29).
    accuracy_confirmed_at TIMESTAMPTZ,
    accuracy_confirmed_by VARCHAR(36),
    -- Reason given when the plan's lots exceed its expected quantity (SRD02-D12).
    over_plan_reason TEXT,
    lot_status VARCHAR(20) NOT NULL DEFAULT 'DRAFT'
        CHECK (lot_status IN ('DRAFT', 'PUBLISHED', 'PARTIALLY_RESERVED', 'FULLY_RESERVED', 'IN_TRANSACTION',
                              'COMPLETED', 'CANCELLED', 'EXPIRED')),
    -- Set once every transaction of the lot is done (reported by acceptance and settlement, SRD-05).
    transactions_completed BOOLEAN NOT NULL DEFAULT FALSE,
    current_version INTEGER NOT NULL DEFAULT 0 CHECK (current_version >= 0),
    published_at TIMESTAMPTZ,
    cancelled_at TIMESTAMPTZ,
    cancel_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (available_quantity + reserved_quantity + in_transaction_quantity = total_quantity),
    CHECK (available_from IS NULL OR available_until IS NULL OR available_from <= available_until),
    CHECK ((accuracy_confirmed_at IS NULL) = (accuracy_confirmed_by IS NULL)),
    CHECK ((lot_status = 'DRAFT') = (published_at IS NULL) OR lot_status = 'CANCELLED'),
    CHECK ((lot_status = 'CANCELLED') = (cancelled_at IS NOT NULL)),
    CHECK ((lot_status = 'DRAFT') = (current_version = 0) OR lot_status = 'CANCELLED')
);

CREATE INDEX supply_lot_plan_idx ON supply_lot (production_plan_id);
CREATE INDEX supply_lot_supplier_idx ON supply_lot (supplier_id, created_at DESC);
CREATE INDEX supply_lot_area_idx ON supply_lot (production_area_id);
CREATE INDEX supply_lot_offer_idx ON supply_lot (product_id, available_until)
    WHERE lot_status IN ('PUBLISHED', 'PARTIALLY_RESERVED');
CREATE INDEX supply_lot_expiry_idx ON supply_lot (available_until)
    WHERE lot_status IN ('PUBLISHED', 'PARTIALLY_RESERVED', 'FULLY_RESERVED', 'IN_TRANSACTION');

-- Declared value of one quality attribute (SRD02-FR-23). Always self-declared in this release (D13).
CREATE TABLE supply_lot_quality (
    supply_lot_id UUID NOT NULL REFERENCES supply_lot (id) ON DELETE CASCADE,
    quality_attribute_id BIGINT NOT NULL REFERENCES quality_attribute (id),
    attribute_value VARCHAR(255) NOT NULL,
    declaration_type VARCHAR(20) NOT NULL DEFAULT 'SELF_DECLARED' CHECK (declaration_type IN ('SELF_DECLARED', 'DOCUMENT_VERIFIED')),
    PRIMARY KEY (supply_lot_id, quality_attribute_id)
);

-- Evidence files of a lot (SRD02-FR-28). first_version: the first published version that shows the file;
-- from then on the file cannot be removed (SRD02-NFR-05).
CREATE TABLE supply_lot_evidence (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    supply_lot_id UUID NOT NULL REFERENCES supply_lot (id) ON DELETE CASCADE,
    evidence_type VARCHAR(30) NOT NULL
        CHECK (evidence_type IN ('PRODUCT_IMAGE', 'HARVEST_MEDIA', 'TEST_RESULT', 'STANDARD_CERTIFICATE', 'OTHER')),
    file_name VARCHAR(255) NOT NULL,
    file_url VARCHAR(500) NOT NULL,
    content_type VARCHAR(100) NOT NULL,
    size_bytes BIGINT NOT NULL CHECK (size_bytes > 0),
    description VARCHAR(500),
    uploaded_by VARCHAR(36) NOT NULL,
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    first_version INTEGER CHECK (first_version > 0)
);

CREATE INDEX supply_lot_evidence_lot_idx ON supply_lot_evidence (supply_lot_id, uploaded_at);

-- Quality standards the lot meets, each backed by a certificate (SRD02-D13, FR-26).
CREATE TABLE supply_lot_standard (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    supply_lot_id UUID NOT NULL REFERENCES supply_lot (id) ON DELETE CASCADE,
    standard_id BIGINT REFERENCES quality_standard (id),
    other_name VARCHAR(150),
    certificate_evidence_id UUID REFERENCES supply_lot_evidence (id),
    CHECK ((standard_id IS NULL) <> (other_name IS NULL))
);

CREATE UNIQUE INDEX supply_lot_standard_catalog_uq ON supply_lot_standard (supply_lot_id, standard_id) WHERE standard_id IS NOT NULL;
CREATE UNIQUE INDEX supply_lot_standard_other_uq ON supply_lot_standard (supply_lot_id, lower(other_name)) WHERE other_name IS NOT NULL;

-- Supply terms, one set per lot (SRD02-F05).
CREATE TABLE supply_lot_terms (
    supply_lot_id UUID PRIMARY KEY REFERENCES supply_lot (id) ON DELETE CASCADE,
    asking_price NUMERIC(14, 2) CHECK (asking_price > 0),
    currency_unit_id BIGINT REFERENCES measurement_unit (id),
    price_unit_id BIGINT REFERENCES measurement_unit (id),
    price_note TEXT,
    -- Handover place; filled from the production area, changed through address suggestions (D15).
    delivery_province VARCHAR(100),
    delivery_ward VARCHAR(100),
    delivery_address VARCHAR(500),
    delivery_location_source VARCHAR(12) CHECK (delivery_location_source IN ('SUGGESTION', 'MANUAL')),
    delivery_place_ref VARCHAR(255),
    delivery_latitude NUMERIC(9, 6),
    delivery_longitude NUMERIC(9, 6),
    delivery_zone_id BIGINT REFERENCES delivery_zone (id),
    delivery_method VARCHAR(30) CHECK (delivery_method IN ('SUPPLIER_DELIVERY', 'BUYER_PICKUP', 'THIRD_PARTY_LOGISTICS')),
    transport_conditions TEXT,
    transit_storage_conditions TEXT,
    partial_supply_allowed BOOLEAN NOT NULL DEFAULT TRUE,
    offer_valid_until DATE,
    terms_description TEXT,
    CHECK (asking_price IS NULL OR (currency_unit_id IS NOT NULL AND price_unit_id IS NOT NULL)),
    CHECK ((delivery_latitude IS NULL) = (delivery_longitude IS NULL))
);

CREATE INDEX supply_lot_terms_zone_idx ON supply_lot_terms (delivery_zone_id);

-- One version per publication or change of a published lot (SRD02-FR-40). Never changed.
CREATE TABLE supply_lot_version (
    supply_lot_id UUID NOT NULL REFERENCES supply_lot (id),
    version_number INTEGER NOT NULL CHECK (version_number > 0),
    snapshot JSONB NOT NULL,
    change_reason TEXT,
    created_by VARCHAR(36) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (supply_lot_id, version_number),
    CHECK (version_number = 1 OR change_reason IS NOT NULL)
);

-- Every change of a lot's quantity counters (SRD02-FR-51). Never changed.
CREATE TABLE supply_lot_quantity_event (
    id BIGSERIAL PRIMARY KEY,
    supply_lot_id UUID NOT NULL REFERENCES supply_lot (id),
    operation VARCHAR(30) NOT NULL
        CHECK (operation IN ('PUBLISH', 'TOTAL_CHANGED', 'RESERVE', 'RELEASE', 'COMMIT', 'CANCEL_TRANSACTION', 'COMPLETE')),
    quantity NUMERIC(14, 3) NOT NULL,
    source_type VARCHAR(30),
    source_ref VARCHAR(100),
    available_after NUMERIC(14, 3) NOT NULL,
    reserved_after NUMERIC(14, 3) NOT NULL,
    in_transaction_after NUMERIC(14, 3) NOT NULL,
    status_after VARCHAR(20) NOT NULL,
    actor VARCHAR(36) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX supply_lot_quantity_event_lot_idx ON supply_lot_quantity_event (supply_lot_id, id);

-- History tables are append only (SRD02-NFR-05).
CREATE FUNCTION forbid_history_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION '% rows cannot be changed or deleted', TG_TABLE_NAME;
END;
$$;

CREATE TRIGGER supply_lot_version_append_only BEFORE UPDATE OR DELETE ON supply_lot_version
    FOR EACH ROW EXECUTE FUNCTION forbid_history_change();
CREATE TRIGGER supply_lot_quantity_event_append_only BEFORE UPDATE OR DELETE ON supply_lot_quantity_event
    FOR EACH ROW EXECUTE FUNCTION forbid_history_change();
CREATE TRIGGER production_plan_change_append_only BEFORE UPDATE OR DELETE ON production_plan_change
    FOR EACH ROW EXECUTE FUNCTION forbid_history_change();

-- Vietnamese text without accents or case, for comparing provinces however they were typed (SRD02-D15).
-- Same rule as SupplyCatalogRepository.fold.
CREATE FUNCTION fold_vi(value TEXT) RETURNS TEXT LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
    SELECT regexp_replace(regexp_replace(lower(translate(trim(value),
        'àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ',
        'aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyydaaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd')), '^(tinh|thanh pho|tp\.?)\s+', ''), '\s+', ' ', 'g')
$$;

-- ── Notifications (SRD02-FR-50; shared by later modules) ───────────────────

CREATE TABLE notification (
    id BIGSERIAL PRIMARY KEY,
    recipient_id VARCHAR(36) NOT NULL,
    title VARCHAR(200) NOT NULL,
    body TEXT,
    link VARCHAR(300),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    read_at TIMESTAMPTZ
);

CREATE INDEX notification_recipient_idx ON notification (recipient_id, created_at DESC);
