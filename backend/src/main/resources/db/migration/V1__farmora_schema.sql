-- =====================================================================================================================
-- Farmora: lược đồ cơ sở dữ liệu
-- =====================================================================================================================
-- Theo thiết kế vật lý của báo cáo (mục 5.3.5 và Phụ lục 5). Sinh bởi docs/report-diagrams/chapter5/gen_ch5_ddl.py từ
-- cùng mô hình thiết kế với báo cáo; sửa mô hình rồi sinh lại, không sửa tay file này.
--
-- Quy ước:
--   * Khóa chính id: uuid (gen_random_uuid()) cho bảng nghiệp vụ; bigserial cho danh mục và nhật ký; varchar(36) là mã
--     người dùng do Keycloak cấp cho app_user và các lớp con (supplier, buyer, coordinator).
--   * Lớp con dùng chung khóa với lớp cha: supplier.id, buyer.id, coordinator.id -> app_user.id;
--     buy_order.id, sell_order.id -> trade_order.id.
--   * Mọi bảng có created_at, created_by, updated_at, updated_by (người: khóa ngoại tới app_user, NULL là hệ thống).
--     Bảng lịch sử bất biến chỉ có created_at, created_by; trigger từ chối UPDATE và DELETE.
--   * Số lượng numeric(18,3), tiền numeric(18,2), diện tích numeric(12,4); đơn vị, giá và tiền tệ là khóa ngoại tới
--     measurement_unit. Giá trị liệt kê là varchar(40) + CHECK. Thời điểm là timestamptz (UTC).
--   * Không xóa vật lý bản ghi đã tham gia nghiệp vụ: bản ghi chuyển sang trạng thái hủy qua cột status.
--   * Tên ràng buộc: <bảng>_pk, <bảng>_<cột>_uq, <bảng>_<cột>_fk, <bảng>_<cột>_ck, <bảng>_ruleN_ck (nhiều cột).
-- =====================================================================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Bảng lịch sử: mỗi dòng đã ghi không được sửa hay xóa.
CREATE FUNCTION forbid_history_change() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
	RAISE EXCEPTION 'Table % is append-only', TG_TABLE_NAME;
END;
$$;

-- Mã nghiệp vụ do hệ thống sinh: <tiền tố>-<năm theo giờ Việt Nam>-<6 chữ số>, ví dụ LOT-2026-001024.
CREATE FUNCTION farmora_code(prefix text, sequence_name text) RETURNS text
LANGUAGE sql VOLATILE AS $$
	SELECT prefix || '-' || to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY') || '-'
		|| lpad(nextval(sequence_name::regclass)::text, 6, '0')
$$;

-- Tiếng Việt không dấu, chữ thường, bỏ tiền tố "tỉnh", "thành phố": so khớp tỉnh/thành dù gõ theo cách nào.
CREATE FUNCTION fold_vi(value text) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
	SELECT regexp_replace(regexp_replace(lower(translate(trim(value),
		'àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ',
		'aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyydaaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd')),
		'^(tinh|thanh pho|tp\.?)\s+', ''), '\s+', ' ', 'g')
$$;

-- =====================================================================================================================
-- 1. TÀI KHOẢN VÀ DANH MỤC
-- =====================================================================================================================

-- ---------------------------------------------------------------------------------------------------------------------
-- app_user: Tài khoản người dùng (đồng bộ từ Keycloak)
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE app_user (
	id                varchar(36)      NOT NULL,               -- Mã người dùng trên Keycloak
	username          varchar(100)     NOT NULL,               -- Tên đăng nhập
	email             varchar(254),                            -- Email đăng nhập
	phone             varchar(20),                             -- Số điện thoại
	first_name        varchar(100),                            -- Tên
	last_name         varchar(100),                            -- Họ
	is_email_verified boolean          NOT NULL DEFAULT FALSE, -- Email đã xác thực
	account_type      varchar(40),                             -- Loại tài khoản khi đăng ký
	roles             varchar(200)     NOT NULL DEFAULT '',    -- Các vai trò trong token
	is_enabled        boolean          NOT NULL DEFAULT TRUE,  -- Tài khoản đang hoạt động
	registered_at     timestamptz,                             -- Thời điểm đăng ký
	first_seen_at     timestamptz,                             -- Lần đăng nhập đầu tiên
	last_seen_at      timestamptz,                             -- Lần đăng nhập gần nhất
	synced_at         timestamptz,                             -- Thời điểm đồng bộ từ Keycloak

	-- Kiểm toán
	created_at        timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by        varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at        timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by        varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT app_user_pk PRIMARY KEY (id),

	-- Khóa ngoại
	CONSTRAINT app_user_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT app_user_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT app_user_account_type_ck CHECK (account_type IN ('SUPPLIER', 'BUYER'))
);

-- ---------------------------------------------------------------------------------------------------------------------
-- coordinator: Điều phối viên (lớp con của app_user)
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE coordinator (
	id         varchar(36)      NOT NULL,               -- ID Coordinator

	-- Kiểm toán
	created_at timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT coordinator_pk PRIMARY KEY (id),

	-- Khóa ngoại
	CONSTRAINT coordinator_id_fk FOREIGN KEY (id) REFERENCES app_user (id),
	CONSTRAINT coordinator_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT coordinator_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id)
);

-- ---------------------------------------------------------------------------------------------------------------------
-- crop_category: Nhóm ngành hàng nông sản
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE crop_category (
	id                   bigserial        NOT NULL,               -- Khóa chính
	code                 varchar(30)      NOT NULL,               -- Mã nhóm ngành hàng
	name                 varchar(150)     NOT NULL,               -- Tên nhóm ngành hàng
	description          text,                                    -- Mô tả nhóm ngành hàng
	default_storage_type varchar(40),                             -- Điều kiện bảo quản mặc định
	is_active            boolean          NOT NULL DEFAULT TRUE,  -- Đang sử dụng

	-- Kiểm toán
	created_at           timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by           varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at           timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by           varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT crop_category_pk PRIMARY KEY (id),
	CONSTRAINT crop_category_code_uq UNIQUE (code),
	CONSTRAINT crop_category_name_uq UNIQUE (name),

	-- Khóa ngoại
	CONSTRAINT crop_category_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT crop_category_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT crop_category_default_storage_type_ck CHECK (default_storage_type IN ('AMBIENT', 'COOL', 'COLD_CHAIN', 'DRY'))
);

-- ---------------------------------------------------------------------------------------------------------------------
-- product: Loại nông sản
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE product (
	id               bigserial        NOT NULL,               -- Khóa chính
	name             varchar(80)      NOT NULL,               -- Tên loại nông sản (tiếng Anh)
	name_vi          varchar(80),                             -- Tên loại nông sản (tiếng Việt)
	crop_category_id bigint           NOT NULL,               -- Nhóm ngành hàng
	default_unit_id  bigint,                                  -- Đơn vị khối lượng/số lượng mặc định
	scientific_name  varchar(150),                            -- Tên khoa học
	default_season   varchar(50),                             -- Mùa vụ phổ biến mặc định
	shelf_life_days  smallint,                                -- Thời gian bảo quản tiêu chuẩn (ngày)
	is_active        boolean          NOT NULL DEFAULT TRUE,  -- Đang sử dụng
	sort_order       integer          NOT NULL DEFAULT 0,     -- Thứ tự hiển thị

	-- Kiểm toán
	created_at       timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by       varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at       timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by       varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT product_pk PRIMARY KEY (id),
	CONSTRAINT product_name_uq UNIQUE (name),

	-- Khóa ngoại
	CONSTRAINT product_crop_category_id_fk FOREIGN KEY (crop_category_id) REFERENCES crop_category (id),
	CONSTRAINT product_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT product_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT product_shelf_life_days_ck CHECK (shelf_life_days > 0)
);

-- ---------------------------------------------------------------------------------------------------------------------
-- variety: Giống cây trồng của một loại nông sản
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE variety (
	id                  bigserial        NOT NULL,               -- Khóa chính
	product_id          bigint           NOT NULL,               -- Loại nông sản
	name                varchar(150)     NOT NULL,               -- Tên giống
	origin_region       varchar(150),                            -- Vùng xuất xứ / trồng phổ biến
	typical_growth_days smallint,                                -- Thời gian sinh trưởng điển hình (ngày)
	characteristics     text,                                    -- Đặc tính thương phẩm nổi bật
	is_active           boolean          NOT NULL DEFAULT TRUE,  -- Đang sử dụng

	-- Kiểm toán
	created_at          timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by          varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at          timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by          varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT variety_pk PRIMARY KEY (id),
	CONSTRAINT variety_product_id_name_uq UNIQUE (product_id, name),

	-- Khóa ngoại
	CONSTRAINT variety_product_id_fk FOREIGN KEY (product_id) REFERENCES product (id),
	CONSTRAINT variety_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT variety_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT variety_typical_growth_days_ck CHECK (typical_growth_days > 0)
);

-- ---------------------------------------------------------------------------------------------------------------------
-- quality_attribute: Chỉ tiêu chất lượng của một loại nông sản
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE quality_attribute (
	id                bigserial        NOT NULL,               -- Khóa chính
	product_id        bigint           NOT NULL,               -- Loại nông sản
	unit_id           bigint,                                  -- Đơn vị đo lường của chỉ tiêu
	name              varchar(100)     NOT NULL,               -- Tên thuộc tính
	value_type        varchar(40)      NOT NULL DEFAULT 'TEXT', -- Kiểu dữ liệu giá trị
	min_allowed_value numeric(12,3),                           -- Ngưỡng tối thiểu hợp lệ
	max_allowed_value numeric(12,3),                           -- Ngưỡng tối đa hợp lệ
	is_required       boolean          NOT NULL DEFAULT FALSE, -- Bắt buộc khai báo khi tạo lô
	evaluation_method varchar(255),                            -- Phương pháp kiểm tra / đo lường

	-- Kiểm toán
	created_at        timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by        varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at        timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by        varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT quality_attribute_pk PRIMARY KEY (id),
	CONSTRAINT quality_attribute_product_id_name_uq UNIQUE (product_id, name),

	-- Khóa ngoại
	CONSTRAINT quality_attribute_product_id_fk FOREIGN KEY (product_id) REFERENCES product (id),
	CONSTRAINT quality_attribute_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT quality_attribute_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT quality_attribute_value_type_ck CHECK (value_type IN ('NUMBER', 'RANGE', 'PERCENT', 'TEXT', 'BOOLEAN')),
	CONSTRAINT quality_attribute_rule1_ck CHECK (max_allowed_value IS NULL OR min_allowed_value IS NULL OR max_allowed_value >= min_allowed_value)
);

-- ---------------------------------------------------------------------------------------------------------------------
-- quality_standard: Tiêu chuẩn chất lượng và chứng nhận
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE quality_standard (
	id                      bigserial        NOT NULL,               -- Khóa chính
	code                    varchar(30)      NOT NULL,               -- Mã tiêu chuẩn
	name                    varchar(100)     NOT NULL,               -- Tên tiêu chuẩn
	issuing_authority       varchar(200),                            -- Cơ quan / tổ chức ban hành
	scope                   varchar(40)      NOT NULL DEFAULT 'BOTH', -- Phạm vi áp dụng
	is_certificate_required boolean          NOT NULL DEFAULT TRUE,  -- Bắt buộc đính kèm chứng chỉ khi khai báo
	validity_months         smallint,                                -- Thời hạn hiệu lực tham chiếu (tháng)
	is_active               boolean          NOT NULL DEFAULT TRUE,  -- Đang sử dụng

	-- Kiểm toán
	created_at              timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by              varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at              timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by              varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT quality_standard_pk PRIMARY KEY (id),
	CONSTRAINT quality_standard_code_uq UNIQUE (code),
	CONSTRAINT quality_standard_name_uq UNIQUE (name),

	-- Khóa ngoại
	CONSTRAINT quality_standard_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT quality_standard_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT quality_standard_scope_ck CHECK (scope IN ('PRODUCTION_AREA', 'SUPPLY_LOT', 'BOTH'))
);

-- ---------------------------------------------------------------------------------------------------------------------
-- quality_grade: Hạng chất lượng của một loại nông sản
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE quality_grade (
	id                       bigserial        NOT NULL,               -- Khóa chính
	product_id               bigint           NOT NULL,               -- Loại nông sản
	code                     varchar(30)      NOT NULL,               -- Mã hạng chất lượng
	name                     varchar(100)     NOT NULL,               -- Tên hiển thị phẩm cấp
	rank                     smallint         NOT NULL,               -- Thứ bậc chất lượng
	defect_tolerance_percent numeric(5,2),                            -- Tỷ lệ lỗi/dập cho phép tối đa (%)
	size_weight_spec         varchar(200),                            -- Quy cách kích cỡ / trọng lượng chuẩn
	criteria_summary         text,                                    -- Tóm tắt tiêu chuẩn ngoại quan & chất lượng
	is_active                boolean          NOT NULL DEFAULT TRUE,  -- Đang sử dụng

	-- Kiểm toán
	created_at               timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by               varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at               timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by               varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT quality_grade_pk PRIMARY KEY (id),
	CONSTRAINT quality_grade_product_id_code_uq UNIQUE (product_id, code),

	-- Khóa ngoại
	CONSTRAINT quality_grade_product_id_fk FOREIGN KEY (product_id) REFERENCES product (id),
	CONSTRAINT quality_grade_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT quality_grade_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT quality_grade_rank_ck CHECK (rank > 0),
	CONSTRAINT quality_grade_defect_tolerance_percent_ck CHECK (defect_tolerance_percent BETWEEN 0 AND 100)
);

-- ---------------------------------------------------------------------------------------------------------------------
-- measurement_unit: Đơn vị đo: khối lượng, giá, diện tích, tiền tệ, bao bì
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE measurement_unit (
	id                bigserial        NOT NULL,               -- Khóa chính
	code              varchar(30)      NOT NULL,               -- Mã đơn vị
	name              varchar(100)     NOT NULL,               -- Tên đơn vị
	symbol            varchar(20)      NOT NULL,               -- Ký hiệu hiển thị
	category          varchar(40)      NOT NULL,               -- Nhóm đơn vị đo lường
	conversion_factor numeric(18,6)    NOT NULL DEFAULT 1,     -- Hệ số quy đổi về đơn vị cơ sở của nhóm
	decimal_precision smallint         NOT NULL DEFAULT 2,     -- Số chữ số thập phân tối đa
	min_quantity_step numeric(18,3)    DEFAULT 1,              -- Bước nhảy giá trị tối thiểu
	is_base_unit      boolean          NOT NULL DEFAULT FALSE, -- Là đơn vị cơ sở của nhóm
	is_active         boolean          NOT NULL DEFAULT TRUE,  -- Đang sử dụng

	-- Kiểm toán
	created_at        timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by        varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at        timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by        varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT measurement_unit_pk PRIMARY KEY (id),
	CONSTRAINT measurement_unit_code_uq UNIQUE (code),

	-- Khóa ngoại
	CONSTRAINT measurement_unit_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT measurement_unit_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT measurement_unit_category_ck CHECK (category IN ('QUANTITY_WEIGHT', 'PRICE_UNIT', 'AREA_UNIT', 'CURRENCY', 'QUALITY_METRIC', 'PACKAGING_UNIT')),
	CONSTRAINT measurement_unit_conversion_factor_ck CHECK (conversion_factor > 0),
	CONSTRAINT measurement_unit_decimal_precision_ck CHECK (decimal_precision BETWEEN 0 AND 6),
	CONSTRAINT measurement_unit_min_quantity_step_ck CHECK (min_quantity_step > 0)
);

-- ---------------------------------------------------------------------------------------------------------------------
-- delivery_zone: Khu vực giao nhận chuẩn hóa
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE delivery_zone (
	id                        bigserial        NOT NULL,               -- Khóa chính
	code                      varchar(30)      NOT NULL,               -- Mã khu vực giao nhận
	name                      varchar(150)     NOT NULL,               -- Tên khu vực
	region_group              varchar(40)      NOT NULL,               -- Miền địa lý
	provinces                 text             NOT NULL,               -- Danh sách tỉnh/thành thuộc khu vực
	allowed_destination_zones text,                                    -- Các khu vực đích được phép ghép giao nhận
	transit_lead_time_hours   smallint,                                -- Thời gian vận chuyển tham chiếu (giờ)
	is_active                 boolean          NOT NULL DEFAULT TRUE,  -- Đang sử dụng

	-- Kiểm toán
	created_at                timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by                varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at                timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by                varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT delivery_zone_pk PRIMARY KEY (id),
	CONSTRAINT delivery_zone_code_uq UNIQUE (code),
	CONSTRAINT delivery_zone_name_uq UNIQUE (name),

	-- Khóa ngoại
	CONSTRAINT delivery_zone_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT delivery_zone_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT delivery_zone_region_group_ck CHECK (region_group IN ('NORTH', 'CENTRAL', 'HIGHLANDS', 'SOUTH')),
	CONSTRAINT delivery_zone_transit_lead_time_hours_ck CHECK (transit_lead_time_hours > 0)
);

-- ---------------------------------------------------------------------------------------------------------------------
-- product_standard: Tiêu chuẩn áp dụng cho loại nông sản (M:N)
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE product_standard (
	product_id          bigint           NOT NULL,               -- Loại nông sản
	quality_standard_id bigint           NOT NULL,               -- Tiêu chuẩn chất lượng

	-- Kiểm toán
	created_at          timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by          varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at          timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by          varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT product_standard_pk PRIMARY KEY (product_id, quality_standard_id),

	-- Khóa ngoại
	CONSTRAINT product_standard_product_id_fk FOREIGN KEY (product_id) REFERENCES product (id),
	CONSTRAINT product_standard_quality_standard_id_fk FOREIGN KEY (quality_standard_id) REFERENCES quality_standard (id),
	CONSTRAINT product_standard_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT product_standard_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id)
);

-- ---------------------------------------------------------------------------------------------------------------------
-- product_zone: Khu vực giao nhận của loại nông sản (M:N)
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE product_zone (
	product_id       bigint           NOT NULL,               -- Loại nông sản
	delivery_zone_id bigint           NOT NULL,               -- Khu vực giao nhận

	-- Kiểm toán
	created_at       timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by       varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at       timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by       varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT product_zone_pk PRIMARY KEY (product_id, delivery_zone_id),

	-- Khóa ngoại
	CONSTRAINT product_zone_product_id_fk FOREIGN KEY (product_id) REFERENCES product (id),
	CONSTRAINT product_zone_delivery_zone_id_fk FOREIGN KEY (delivery_zone_id) REFERENCES delivery_zone (id),
	CONSTRAINT product_zone_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT product_zone_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id)
);


-- =====================================================================================================================
-- 2. XÁC MINH CHỦ THỂ
-- =====================================================================================================================

-- ---------------------------------------------------------------------------------------------------------------------
-- supplier: Nhà cung cấp (lớp con của app_user)
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE supplier (
	id                      varchar(36)      NOT NULL,               -- ID Supplier
	type                    varchar(40),                             -- Loại hình nhà cung cấp
	legal_name              varchar(255),                            -- Tên cá nhân / tên pháp lý tổ chức
	address                 varchar(500),                            -- Địa chỉ liên hệ
	contact_name            varchar(150),                            -- Người liên hệ
	contact_phone           varchar(20),                             -- Số điện thoại liên hệ
	contact_email           varchar(254),                            -- Email liên hệ
	representative          varchar(150),                            -- Người đại diện
	tax_code                varchar(14),                             -- Mã số thuế
	business_reg_no         varchar(30),                             -- Mã số doanh nghiệp / số GCN đăng ký
	identity_doc_no         varchar(20),                             -- Số CCCD / giấy tờ định danh
	status                  varchar(40)      NOT NULL DEFAULT 'NOT_SUBMITTED', -- Trạng thái xác minh danh tính
	review_round            integer          NOT NULL DEFAULT 0,     -- Lượt thẩm định hiện tại
	submitted_at            timestamptz,                             -- Thời điểm gửi thẩm định
	assigned_coordinator_id varchar(36),                             -- Điều phối viên đang nhận hồ sơ
	assigned_at             timestamptz,                             -- Thời điểm điều phối viên nhận hồ sơ
	verified_at             timestamptz,                             -- Thời điểm được xác minh
	verification_note       text,                                    -- Ghi chú của điều phối viên

	-- Kiểm toán
	created_at              timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by              varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at              timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by              varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT supplier_pk PRIMARY KEY (id),

	-- Khóa ngoại
	CONSTRAINT supplier_id_fk FOREIGN KEY (id) REFERENCES app_user (id),
	CONSTRAINT supplier_assigned_coordinator_id_fk FOREIGN KEY (assigned_coordinator_id) REFERENCES coordinator (id),
	CONSTRAINT supplier_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT supplier_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT supplier_type_ck CHECK (type IN ('INDIVIDUAL_FARMER', 'HOUSEHOLD_BUSINESS', 'COOPERATIVE', 'ENTERPRISE')),
	CONSTRAINT supplier_status_ck CHECK (status IN ('NOT_SUBMITTED', 'PENDING_VERIFICATION', 'UNDER_REVIEW', 'NEEDS_ADDITIONAL_INFORMATION', 'VERIFIED', 'REJECTED')),
	CONSTRAINT supplier_review_round_ck CHECK (review_round >= 0),
	CONSTRAINT supplier_rule1_ck CHECK ((status = 'UNDER_REVIEW') = (assigned_coordinator_id IS NOT NULL)),
	CONSTRAINT supplier_rule2_ck CHECK (tax_code IS NULL OR tax_code ~ '^[0-9]{10}(-?[0-9]{3})?$'),
	CONSTRAINT supplier_rule3_ck CHECK (identity_doc_no IS NULL OR type <> 'INDIVIDUAL_FARMER' OR identity_doc_no ~ '^[0-9]{12}$')
);

-- ---------------------------------------------------------------------------------------------------------------------
-- production_area: Vùng sản xuất của Supplier
-- ---------------------------------------------------------------------------------------------------------------------
CREATE SEQUENCE production_area_code_seq;

CREATE TABLE production_area (
	id                      uuid             NOT NULL DEFAULT gen_random_uuid(), -- Khóa chính
	code                    varchar(30)      NOT NULL DEFAULT farmora_code('PA', 'production_area_code_seq'), -- Mã vùng nội bộ Farmora
	supplier_id             varchar(36)      NOT NULL,               -- Supplier sở hữu
	name                    varchar(255),                            -- Tên vùng sản xuất
	province                varchar(100),                            -- Tỉnh/thành phố
	ward                    varchar(100),                            -- Xã/phường
	detail_address          varchar(500),                            -- Địa chỉ chi tiết
	location_source         varchar(40),                             -- Cách nhập vị trí (gợi ý hoặc nhập tay)
	place_ref               varchar(255),                            -- Mã địa điểm của dịch vụ bản đồ
	latitude                numeric(9,6),                            -- Vĩ độ
	longitude               numeric(9,6),                            -- Kinh độ
	total_area_ha           numeric(12,4),                           -- Tổng diện tích (ha)
	ownership_type          varchar(40),                             -- Hình thức sở hữu / quản lý
	puc                     varchar(50),                             -- Mã số vùng trồng (PUC)
	is_puc_verified         boolean          NOT NULL DEFAULT FALSE, -- PUC đã được xác minh
	is_location_confirmed   boolean          NOT NULL DEFAULT FALSE, -- Vị trí đã được xác nhận
	status                  varchar(40)      NOT NULL DEFAULT 'NOT_SUBMITTED', -- Trạng thái xác minh vùng
	review_round            integer          NOT NULL DEFAULT 0,     -- Lượt thẩm định hiện tại
	submitted_at            timestamptz,                             -- Thời điểm gửi thẩm định
	assigned_coordinator_id varchar(36),                             -- Điều phối viên đang nhận hồ sơ
	assigned_at             timestamptz,                             -- Thời điểm điều phối viên nhận hồ sơ
	verified_at             timestamptz,                             -- Thời điểm được xác minh
	verification_note       text,                                    -- Ghi chú của điều phối viên
	is_inspection_requested boolean          NOT NULL DEFAULT FALSE, -- Đã yêu cầu kiểm tra thực địa
	inspection_requested_at timestamptz,                             -- Thời điểm yêu cầu kiểm tra
	inspection_result       text,                                    -- Kết quả kiểm tra thực địa
	inspection_recorded_at  timestamptz,                             -- Thời điểm ghi kết quả kiểm tra

	-- Kiểm toán
	created_at              timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by              varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at              timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by              varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT production_area_pk PRIMARY KEY (id),
	CONSTRAINT production_area_code_uq UNIQUE (code),

	-- Khóa ngoại
	CONSTRAINT production_area_supplier_id_fk FOREIGN KEY (supplier_id) REFERENCES supplier (id),
	CONSTRAINT production_area_assigned_coordinator_id_fk FOREIGN KEY (assigned_coordinator_id) REFERENCES coordinator (id),
	CONSTRAINT production_area_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT production_area_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT production_area_location_source_ck CHECK (location_source IN ('SUGGESTION', 'MANUAL')),
	CONSTRAINT production_area_total_area_ha_ck CHECK (total_area_ha > 0),
	CONSTRAINT production_area_ownership_type_ck CHECK (ownership_type IN ('OWNED', 'LEASED', 'CONTRACT_FARMING', 'COOPERATIVE_MANAGED', 'OTHER')),
	CONSTRAINT production_area_status_ck CHECK (status IN ('NOT_SUBMITTED', 'PENDING_VERIFICATION', 'UNDER_REVIEW', 'NEEDS_ADDITIONAL_INFORMATION', 'VERIFIED', 'REJECTED')),
	CONSTRAINT production_area_review_round_ck CHECK (review_round >= 0),
	CONSTRAINT production_area_rule1_ck CHECK ((status = 'UNDER_REVIEW') = (assigned_coordinator_id IS NOT NULL)),
	CONSTRAINT production_area_rule2_ck CHECK ((latitude IS NULL) = (longitude IS NULL)),
	CONSTRAINT production_area_rule3_ck CHECK (latitude IS NULL OR (latitude BETWEEN 8.0 AND 23.5 AND longitude BETWEEN 102.0 AND 110.0)),
	CONSTRAINT production_area_rule4_ck CHECK (location_source <> 'SUGGESTION' OR latitude IS NOT NULL),
	CONSTRAINT production_area_rule5_ck CHECK (NOT is_puc_verified OR puc IS NOT NULL),
	CONSTRAINT production_area_rule6_ck CHECK (inspection_result IS NULL OR is_inspection_requested)
);

-- ---------------------------------------------------------------------------------------------------------------------
-- production_area_crop: Cây trồng trong vùng sản xuất
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE production_area_crop (
	id                  uuid             NOT NULL DEFAULT gen_random_uuid(), -- Khóa chính
	production_area_id  uuid             NOT NULL,               -- Vùng sản xuất
	no                  smallint         NOT NULL,               -- Số thứ tự cây trồng trong vùng
	variety_id          bigint           NOT NULL,               -- Giống cây trồng
	cultivation_area_ha numeric(12,4)    NOT NULL,               -- Diện tích canh tác (ha)
	cultivation_method  varchar(40)      NOT NULL,               -- Phương thức canh tác
	season              varchar(40),                             -- Mùa vụ
	planting_date       date,                                    -- Ngày gieo trồng
	harvest_date        date,                                    -- Ngày thu hoạch
	expected_yield_kg   numeric(18,3),                           -- Sản lượng dự kiến (kg)

	-- Kiểm toán
	created_at          timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by          varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at          timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by          varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT production_area_crop_pk PRIMARY KEY (id),
	CONSTRAINT production_area_crop_production_area_id_no_uq UNIQUE (production_area_id, no),

	-- Khóa ngoại
	CONSTRAINT production_area_crop_production_area_id_fk FOREIGN KEY (production_area_id) REFERENCES production_area (id),
	CONSTRAINT production_area_crop_variety_id_fk FOREIGN KEY (variety_id) REFERENCES variety (id),
	CONSTRAINT production_area_crop_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT production_area_crop_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT production_area_crop_no_ck CHECK (no > 0),
	CONSTRAINT production_area_crop_cultivation_area_ha_ck CHECK (cultivation_area_ha > 0),
	CONSTRAINT production_area_crop_cultivation_method_ck CHECK (cultivation_method IN ('CONVENTIONAL', 'VIETGAP', 'GLOBALGAP', 'ORGANIC')),
	CONSTRAINT production_area_crop_season_ck CHECK (season IN ('DONG_XUAN', 'HE_THU', 'THU_DONG', 'MUA_KHO', 'MUA_MUA', 'QUANH_NAM')),
	CONSTRAINT production_area_crop_expected_yield_kg_ck CHECK (expected_yield_kg > 0),
	CONSTRAINT production_area_crop_rule1_ck CHECK (harvest_date >= planting_date)
);

-- ---------------------------------------------------------------------------------------------------------------------
-- verification_document: Tài liệu xác minh của Supplier và vùng sản xuất
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE verification_document (
	id                 uuid             NOT NULL DEFAULT gen_random_uuid(), -- Khóa chính
	supplier_id        varchar(36),                                 -- Supplier liên kết
	production_area_id uuid,                                        -- Vùng sản xuất liên kết
	type               varchar(30)      NOT NULL,                   -- Loại tài liệu
	file_name          varchar(255),                                -- Tên tệp
	file_url           varchar(1000),                               -- Đường dẫn tệp
	content_type       varchar(100),                                -- Kiểu nội dung của tệp
	size_bytes         bigint,                                      -- Dung lượng tệp (byte)
	uploaded_at        timestamptz      NOT NULL DEFAULT now(),     -- Thời điểm tải lên
	removed_at         timestamptz,                                 -- Thời điểm gỡ tài liệu
	status             varchar(40)      NOT NULL DEFAULT 'PENDING', -- Trạng thái thẩm định tài liệu
	reviewed_by        varchar(36),                                 -- Điều phối viên thẩm định
	reviewed_at        timestamptz,                                 -- Thời điểm thẩm định
	review_note        text,                                        -- Ghi chú thẩm định
	details            jsonb,                                       -- Nội dung khai báo của tài liệu

	-- Kiểm toán
	created_at         timestamptz      NOT NULL DEFAULT now(),     -- Thời điểm tạo bản ghi
	created_by         varchar(36),                                 -- Người tạo bản ghi (NULL: hệ thống)
	updated_at         timestamptz      NOT NULL DEFAULT now(),     -- Thời điểm cập nhật gần nhất
	updated_by         varchar(36),                                 -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT verification_document_pk PRIMARY KEY (id),

	-- Khóa ngoại
	CONSTRAINT verification_document_supplier_id_fk FOREIGN KEY (supplier_id) REFERENCES supplier (id),
	CONSTRAINT verification_document_production_area_id_fk FOREIGN KEY (production_area_id) REFERENCES production_area (id),
	CONSTRAINT verification_document_reviewed_by_fk FOREIGN KEY (reviewed_by) REFERENCES coordinator (id),
	CONSTRAINT verification_document_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT verification_document_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT verification_document_size_bytes_ck CHECK (size_bytes > 0),
	CONSTRAINT verification_document_status_ck CHECK (status IN ('PENDING', 'ACCEPTED', 'NEEDS_REPLACEMENT', 'REJECTED')),
	CONSTRAINT verification_document_rule1_ck CHECK ((supplier_id IS NULL) <> (production_area_id IS NULL)),
	CONSTRAINT verification_document_rule2_ck CHECK (supplier_id IS NULL OR type IN ('IDENTITY_CARD', 'HOUSEHOLD_BUSINESS_CERT', 'COOPERATIVE_CERT', 'BUSINESS_REGISTRATION_CERT', 'TAX_DOCUMENT', 'OTHER')),
	CONSTRAINT verification_document_rule3_ck CHECK (production_area_id IS NULL OR type IN ('LAND_USE_PROOF', 'FIELD_PHOTO', 'CULTIVATION_PROOF', 'PRODUCTION_STANDARD_CERT', 'PUC_CERTIFICATE', 'FIELD_INSPECTION_REPORT', 'OTHER')),
	CONSTRAINT verification_document_rule4_ck CHECK ((status = 'PENDING') = (reviewed_by IS NULL)),
	CONSTRAINT verification_document_rule5_ck CHECK (status NOT IN ('NEEDS_REPLACEMENT', 'REJECTED') OR review_note IS NOT NULL),
	CONSTRAINT verification_document_rule6_ck CHECK (file_url IS NOT NULL OR details IS NOT NULL)
);

-- ---------------------------------------------------------------------------------------------------------------------
-- verification_record: Quyết định thẩm định Supplier hoặc vùng sản xuất (bất biến: chỉ thêm dòng)
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE verification_record (
	id                       uuid             NOT NULL DEFAULT gen_random_uuid(), -- Khóa chính
	supplier_id              varchar(36),                             -- Supplier được xác minh
	production_area_id       uuid,                                    -- Vùng được xác minh
	review_round             integer          NOT NULL,               -- Lượt thẩm định hiện tại
	decided_by               varchar(36)      NOT NULL,               -- Coordinator ra quyết định
	decision                 varchar(40)      NOT NULL,               -- Quyết định
	reason_or_request        text,                                    -- Lý do từ chối / nội dung yêu cầu bổ sung
	requested_document_types varchar(400),                            -- Loại tài liệu yêu cầu bổ sung
	decided_at               timestamptz      NOT NULL DEFAULT now(), -- Thời điểm quyết định
	is_field_inspected       boolean          NOT NULL DEFAULT FALSE, -- Có kiểm tra thực tế
	inspection_result        text,                                    -- Kết quả kiểm tra thực tế
	is_puc_checked           boolean          NOT NULL DEFAULT FALSE, -- Đã kiểm tra mã số vùng trồng
	is_location_confirmed    boolean          NOT NULL DEFAULT FALSE, -- Vị trí đã được xác nhận

	-- Kiểm toán
	created_at               timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by               varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)

	-- Khóa
	CONSTRAINT verification_record_pk PRIMARY KEY (id),

	-- Khóa ngoại
	CONSTRAINT verification_record_supplier_id_fk FOREIGN KEY (supplier_id) REFERENCES supplier (id),
	CONSTRAINT verification_record_production_area_id_fk FOREIGN KEY (production_area_id) REFERENCES production_area (id),
	CONSTRAINT verification_record_decided_by_fk FOREIGN KEY (decided_by) REFERENCES coordinator (id),
	CONSTRAINT verification_record_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT verification_record_review_round_ck CHECK (review_round > 0),
	CONSTRAINT verification_record_decision_ck CHECK (decision IN ('VERIFIED', 'NEEDS_ADDITIONAL_INFORMATION', 'REJECTED')),
	CONSTRAINT verification_record_rule1_ck CHECK ((supplier_id IS NULL) <> (production_area_id IS NULL)),
	CONSTRAINT verification_record_rule2_ck CHECK (decision = 'VERIFIED' OR reason_or_request IS NOT NULL),
	CONSTRAINT verification_record_rule3_ck CHECK (NOT is_field_inspected OR inspection_result IS NOT NULL),
	CONSTRAINT verification_record_rule4_ck CHECK (supplier_id IS NULL OR (NOT is_field_inspected AND NOT is_puc_checked AND NOT is_location_confirmed))
);

CREATE TRIGGER verification_record_append_only BEFORE UPDATE OR DELETE ON verification_record
	FOR EACH ROW EXECUTE FUNCTION forbid_history_change();

-- ---------------------------------------------------------------------------------------------------------------------
-- verification_record_document: Tài liệu được xem trong một quyết định thẩm định
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE verification_record_document (
	verification_record_id   uuid             NOT NULL,               -- Bản ghi thẩm định
	verification_document_id uuid             NOT NULL,               -- Tài liệu xác minh

	-- Kiểm toán
	created_at               timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by               varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at               timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by               varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT verification_record_document_pk PRIMARY KEY (verification_record_id, verification_document_id),

	-- Khóa ngoại
	CONSTRAINT verification_record_document_verification_record_id_fk FOREIGN KEY (verification_record_id) REFERENCES verification_record (id),
	CONSTRAINT verification_record_document_verification_document_id_fk FOREIGN KEY (verification_document_id) REFERENCES verification_document (id),
	CONSTRAINT verification_record_document_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT verification_record_document_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id)
);

-- ---------------------------------------------------------------------------------------------------------------------
-- buyer: Đơn vị thu mua (lớp con của app_user)
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE buyer (
	id                        varchar(36)      NOT NULL,              -- ID Buyer
	business_name             varchar(255),                           -- Tên doanh nghiệp / tổ chức
	business_type             varchar(40),                            -- Loại hình
	business_reg_no           varchar(30),                            -- Mã số đăng ký doanh nghiệp
	tax_code                  varchar(14),                            -- Mã số thuế
	industry                  varchar(150),                           -- Ngành nghề
	business_description      text,                                   -- Mô tả hoạt động
	website                   varchar(255),                           -- Website
	business_email            varchar(254),                           -- Email doanh nghiệp
	business_phone            varchar(20),                            -- Điện thoại doanh nghiệp
	country                   char(2)          NOT NULL DEFAULT 'VN', -- Quốc gia
	province                  varchar(100),                           -- Tỉnh/thành phố
	ward                      varchar(100),                           -- Phường/xã
	street_address            varchar(500),                           -- Địa chỉ chi tiết
	address_place_ref         varchar(255),                           -- Mã địa điểm trụ sở trên dịch vụ bản đồ
	rep_name                  varchar(150),                           -- Họ tên người đại diện
	rep_position              varchar(100),                           -- Chức vụ
	rep_email                 varchar(254),                           -- Email người đại diện
	rep_phone                 varchar(20),                            -- Điện thoại người đại diện
	rep_type                  varchar(40),                            -- Loại đại diện
	authorization_expiry_date date,                                   -- Ngày hết hạn uỷ quyền
	expected_purchase_volume  varchar(100),                           -- Sản lượng thu mua dự kiến
	procurement_frequency     varchar(40),                            -- Tần suất thu mua
	status                    varchar(40)      NOT NULL DEFAULT 'NOT_SUBMITTED', -- Trạng thái xác minh
	review_round              integer          NOT NULL DEFAULT 0,    -- Lượt thẩm định hiện tại
	submitted_at              timestamptz,                            -- Thời điểm gửi thẩm định
	assigned_coordinator_id   varchar(36),                            -- Điều phối viên đang nhận hồ sơ
	assigned_at               timestamptz,                            -- Thời điểm điều phối viên nhận hồ sơ
	verified_at               timestamptz,                            -- Thời điểm được xác minh
	verification_note         text,                                   -- Ghi chú của điều phối viên

	-- Kiểm toán
	created_at                timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by                varchar(36),                            -- Người tạo bản ghi (NULL: hệ thống)
	updated_at                timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by                varchar(36),                            -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT buyer_pk PRIMARY KEY (id),

	-- Khóa ngoại
	CONSTRAINT buyer_id_fk FOREIGN KEY (id) REFERENCES app_user (id),
	CONSTRAINT buyer_assigned_coordinator_id_fk FOREIGN KEY (assigned_coordinator_id) REFERENCES coordinator (id),
	CONSTRAINT buyer_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT buyer_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT buyer_business_type_ck CHECK (business_type IN ('PROCESSING_COMPANY', 'DISTRIBUTOR', 'WHOLESALER', 'RETAILER', 'FOOD_SERVICE', 'EXPORTER', 'COOPERATIVE', 'HOUSEHOLD_BUSINESS', 'OTHER')),
	CONSTRAINT buyer_rep_type_ck CHECK (rep_type IN ('LEGAL_REPRESENTATIVE', 'AUTHORIZED_REPRESENTATIVE')),
	CONSTRAINT buyer_procurement_frequency_ck CHECK (procurement_frequency IN ('DAILY', 'WEEKLY', 'MONTHLY', 'SEASONAL', 'AD_HOC')),
	CONSTRAINT buyer_status_ck CHECK (status IN ('NOT_SUBMITTED', 'PENDING_VERIFICATION', 'UNDER_REVIEW', 'NEEDS_ADDITIONAL_INFORMATION', 'VERIFIED', 'REJECTED')),
	CONSTRAINT buyer_review_round_ck CHECK (review_round >= 0),
	CONSTRAINT buyer_rule1_ck CHECK ((status = 'UNDER_REVIEW') = (assigned_coordinator_id IS NOT NULL)),
	CONSTRAINT buyer_rule2_ck CHECK (tax_code IS NULL OR tax_code ~ '^[0-9]{10}(-?[0-9]{3})?$')
);

-- ---------------------------------------------------------------------------------------------------------------------
-- buyer_procurement_category: Loại nông sản Buyer thường thu mua
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE buyer_procurement_category (
	buyer_id   varchar(36)      NOT NULL,               -- Đơn vị thu mua
	product_id bigint           NOT NULL,               -- Loại nông sản thường thu mua

	-- Kiểm toán
	created_at timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT buyer_procurement_category_pk PRIMARY KEY (buyer_id, product_id),

	-- Khóa ngoại
	CONSTRAINT buyer_procurement_category_buyer_id_fk FOREIGN KEY (buyer_id) REFERENCES buyer (id),
	CONSTRAINT buyer_procurement_category_product_id_fk FOREIGN KEY (product_id) REFERENCES product (id),
	CONSTRAINT buyer_procurement_category_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT buyer_procurement_category_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id)
);

-- ---------------------------------------------------------------------------------------------------------------------
-- buyer_preferred_region: Khu vực Buyer tìm nguồn cung
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE buyer_preferred_region (
	buyer_id   varchar(36)      NOT NULL,               -- Đơn vị thu mua
	province   varchar(100)     NOT NULL,               -- Khu vực tìm nguồn cung

	-- Kiểm toán
	created_at timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT buyer_preferred_region_pk PRIMARY KEY (buyer_id, province),

	-- Khóa ngoại
	CONSTRAINT buyer_preferred_region_buyer_id_fk FOREIGN KEY (buyer_id) REFERENCES buyer (id),
	CONSTRAINT buyer_preferred_region_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT buyer_preferred_region_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id)
);

-- ---------------------------------------------------------------------------------------------------------------------
-- buyer_verification_document: Tài liệu xác minh của Buyer
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE buyer_verification_document (
	id           uuid             NOT NULL DEFAULT gen_random_uuid(), -- Khóa chính
	buyer_id     varchar(36)      NOT NULL,                   -- Đơn vị thu mua
	type         varchar(40)      NOT NULL,                   -- Loại tài liệu
	file_name    varchar(255),                                -- Tên tệp
	file_url     varchar(1000),                               -- Đường dẫn tệp
	content_type varchar(100),                                -- Kiểu nội dung của tệp
	size_bytes   bigint,                                      -- Dung lượng tệp (byte)
	description  text,                                        -- Mô tả
	uploaded_at  timestamptz      NOT NULL DEFAULT now(),     -- Thời điểm tải lên
	removed_at   timestamptz,                                 -- Thời điểm gỡ tài liệu
	status       varchar(40)      NOT NULL DEFAULT 'PENDING', -- Kết quả kiểm tra tài liệu
	reviewed_by  varchar(36),                                 -- Coordinator kiểm tra
	reviewed_at  timestamptz,                                 -- Thời điểm kiểm tra
	review_note  text,                                        -- Ghi chú kiểm tra
	details      jsonb,                                       -- Nội dung khai báo của tài liệu

	-- Kiểm toán
	created_at   timestamptz      NOT NULL DEFAULT now(),     -- Thời điểm tạo bản ghi
	created_by   varchar(36),                                 -- Người tạo bản ghi (NULL: hệ thống)
	updated_at   timestamptz      NOT NULL DEFAULT now(),     -- Thời điểm cập nhật gần nhất
	updated_by   varchar(36),                                 -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT buyer_verification_document_pk PRIMARY KEY (id),

	-- Khóa ngoại
	CONSTRAINT buyer_verification_document_buyer_id_fk FOREIGN KEY (buyer_id) REFERENCES buyer (id),
	CONSTRAINT buyer_verification_document_reviewed_by_fk FOREIGN KEY (reviewed_by) REFERENCES coordinator (id),
	CONSTRAINT buyer_verification_document_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT buyer_verification_document_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT buyer_verification_document_type_ck CHECK (type IN ('BUSINESS_REGISTRATION', 'TAX_DOCUMENT', 'REPRESENTATIVE_DOCUMENT', 'AUTHORIZATION_DOCUMENT', 'OTHER')),
	CONSTRAINT buyer_verification_document_size_bytes_ck CHECK (size_bytes > 0),
	CONSTRAINT buyer_verification_document_status_ck CHECK (status IN ('PENDING', 'ACCEPTED', 'NEEDS_REPLACEMENT', 'REJECTED')),
	CONSTRAINT buyer_verification_document_rule1_ck CHECK ((status = 'PENDING') = (reviewed_by IS NULL)),
	CONSTRAINT buyer_verification_document_rule2_ck CHECK (status NOT IN ('NEEDS_REPLACEMENT', 'REJECTED') OR review_note IS NOT NULL),
	CONSTRAINT buyer_verification_document_rule3_ck CHECK (file_url IS NOT NULL OR details IS NOT NULL)
);

-- ---------------------------------------------------------------------------------------------------------------------
-- buyer_verification_record: Quyết định thẩm định Buyer theo giai đoạn (bất biến: chỉ thêm dòng)
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE buyer_verification_record (
	id                       uuid             NOT NULL DEFAULT gen_random_uuid(), -- Khóa chính
	buyer_id                 varchar(36)      NOT NULL,               -- Đơn vị thu mua
	review_round             integer          NOT NULL,               -- Lượt thẩm định hiện tại
	reviewed_by              varchar(36)      NOT NULL,               -- Coordinator xử lý
	review_stage             varchar(40)      NOT NULL,               -- Giai đoạn xác minh
	result                   varchar(40)      NOT NULL,               -- Kết quả
	review_note              text,                                    -- Lý do / nội dung yêu cầu bổ sung
	requested_document_types varchar(400),                            -- Loại tài liệu yêu cầu bổ sung
	reviewed_at              timestamptz      NOT NULL DEFAULT now(), -- Thời điểm

	-- Kiểm toán
	created_at               timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by               varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)

	-- Khóa
	CONSTRAINT buyer_verification_record_pk PRIMARY KEY (id),

	-- Khóa ngoại
	CONSTRAINT buyer_verification_record_buyer_id_fk FOREIGN KEY (buyer_id) REFERENCES buyer (id),
	CONSTRAINT buyer_verification_record_reviewed_by_fk FOREIGN KEY (reviewed_by) REFERENCES coordinator (id),
	CONSTRAINT buyer_verification_record_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT buyer_verification_record_review_round_ck CHECK (review_round > 0),
	CONSTRAINT buyer_verification_record_review_stage_ck CHECK (review_stage IN ('BUSINESS', 'REPRESENTATIVE')),
	CONSTRAINT buyer_verification_record_result_ck CHECK (result IN ('PASSED', 'NEEDS_ADDITIONAL_INFORMATION', 'REJECTED')),
	CONSTRAINT buyer_verification_record_rule1_ck CHECK (result = 'PASSED' OR review_note IS NOT NULL)
);

CREATE TRIGGER buyer_verification_record_append_only BEFORE UPDATE OR DELETE ON buyer_verification_record
	FOR EACH ROW EXECUTE FUNCTION forbid_history_change();

-- ---------------------------------------------------------------------------------------------------------------------
-- buyer_verification_record_document: Tài liệu được xem trong một quyết định thẩm định Buyer
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE buyer_verification_record_document (
	buyer_verification_record_id   uuid             NOT NULL,               -- Bản ghi thẩm định
	buyer_verification_document_id uuid             NOT NULL,               -- Tài liệu xác minh

	-- Kiểm toán
	created_at                     timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by                     varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at                     timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by                     varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT buyer_verification_record_document_pk PRIMARY KEY (buyer_verification_record_id, buyer_verification_document_id),

	-- Khóa ngoại
	CONSTRAINT buye_veri_reco_docu_buye_veri_reco_id_fk FOREIGN KEY (buyer_verification_record_id) REFERENCES buyer_verification_record (id),
	CONSTRAINT buye_veri_reco_docu_buye_veri_docu_id_fk FOREIGN KEY (buyer_verification_document_id) REFERENCES buyer_verification_document (id),
	CONSTRAINT buyer_verification_record_document_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT buyer_verification_record_document_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id)
);

-- ---------------------------------------------------------------------------------------------------------------------
-- verification_event: Nhật ký các bước của quá trình xác minh (bất biến: chỉ thêm dòng)
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE verification_event (
	id             bigserial        NOT NULL,               -- Khóa chính
	subject_type   varchar(40)      NOT NULL,               -- Loại hồ sơ
	subject_id     varchar(36)      NOT NULL,               -- Mã hồ sơ
	review_round   integer          NOT NULL DEFAULT 0,     -- Lượt thẩm định hiện tại
	type           varchar(40)      NOT NULL,               -- Loại sự kiện
	performed_by   varchar(36),                             -- Người thực hiện
	performer_role varchar(40)      NOT NULL,               -- Vai trò người thực hiện
	detail         text,                                    -- Chi tiết sự kiện

	-- Kiểm toán
	created_at     timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by     varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)

	-- Khóa
	CONSTRAINT verification_event_pk PRIMARY KEY (id),

	-- Khóa ngoại
	CONSTRAINT verification_event_performed_by_fk FOREIGN KEY (performed_by) REFERENCES app_user (id),
	CONSTRAINT verification_event_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT verification_event_subject_type_ck CHECK (subject_type IN ('SUPPLIER_IDENTITY', 'PRODUCTION_AREA', 'BUYER')),
	CONSTRAINT verification_event_performer_role_ck CHECK (performer_role IN ('SUPPLIER', 'BUYER', 'COORDINATOR', 'SYSTEM'))
);

CREATE TRIGGER verification_event_append_only BEFORE UPDATE OR DELETE ON verification_event
	FOR EACH ROW EXECUTE FUNCTION forbid_history_change();


-- =====================================================================================================================
-- 3. NGUỒN CUNG
-- =====================================================================================================================

-- ---------------------------------------------------------------------------------------------------------------------
-- production_plan: Kế hoạch sản xuất
-- ---------------------------------------------------------------------------------------------------------------------
CREATE SEQUENCE production_plan_code_seq;

CREATE TABLE production_plan (
	id                  uuid             NOT NULL DEFAULT gen_random_uuid(), -- Khóa chính
	code                varchar(30)      NOT NULL DEFAULT farmora_code('PP', 'production_plan_code_seq'), -- Mã kế hoạch
	supplier_id         varchar(36)      NOT NULL,                  -- Supplier lập kế hoạch
	production_area_id  uuid             NOT NULL,                  -- Vùng sản xuất
	product_id          bigint           NOT NULL,                  -- Loại nông sản
	variety_id          bigint           NOT NULL,                  -- Giống cây trồng
	year                smallint         NOT NULL,                  -- Năm sản xuất
	season              varchar(40)      NOT NULL,                  -- Mùa vụ
	period_from         date             NOT NULL,                  -- Ngày bắt đầu sản xuất dự kiến
	period_to           date             NOT NULL,                  -- Ngày kết thúc sản xuất dự kiến
	sowing_date         date             NOT NULL,                  -- Ngày gieo trồng / xuống giống
	growth_days         integer,                                    -- Thời gian sinh trưởng (ngày)
	harvest_from        date             NOT NULL,                  -- Bắt đầu thu hoạch dự kiến
	harvest_to          date             NOT NULL,                  -- Kết thúc thu hoạch dự kiến
	cultivation_area_ha numeric(12,4)    NOT NULL,                  -- Diện tích canh tác (ha)
	cultivation_method  varchar(40)      NOT NULL,                  -- Phương thức canh tác
	type                varchar(40)      NOT NULL,                  -- Hình thức sản xuất
	expected_quantity   numeric(18,3)    NOT NULL,                  -- Sản lượng dự kiến
	quantity_unit_id    bigint           NOT NULL,                  -- Đơn vị tính số lượng
	technical_info      text,                                       -- Thông tin kỹ thuật sản xuất
	note                text,                                       -- Ghi chú điều kiện sản xuất
	yield_factors       text,                                       -- Yếu tố có thể ảnh hưởng sản lượng
	status              varchar(40)      NOT NULL DEFAULT 'ACTIVE', -- Trạng thái kế hoạch
	closed_at           timestamptz,                                -- Thời điểm đóng kế hoạch
	cancelled_at        timestamptz,                                -- Thời điểm hủy

	-- Kiểm toán
	created_at          timestamptz      NOT NULL DEFAULT now(),    -- Thời điểm tạo bản ghi
	created_by          varchar(36),                                -- Người tạo bản ghi (NULL: hệ thống)
	updated_at          timestamptz      NOT NULL DEFAULT now(),    -- Thời điểm cập nhật gần nhất
	updated_by          varchar(36),                                -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT production_plan_pk PRIMARY KEY (id),
	CONSTRAINT production_plan_code_uq UNIQUE (code),

	-- Khóa ngoại
	CONSTRAINT production_plan_supplier_id_fk FOREIGN KEY (supplier_id) REFERENCES supplier (id),
	CONSTRAINT production_plan_production_area_id_fk FOREIGN KEY (production_area_id) REFERENCES production_area (id),
	CONSTRAINT production_plan_product_id_fk FOREIGN KEY (product_id) REFERENCES product (id),
	CONSTRAINT production_plan_variety_id_fk FOREIGN KEY (variety_id) REFERENCES variety (id),
	CONSTRAINT production_plan_quantity_unit_id_fk FOREIGN KEY (quantity_unit_id) REFERENCES measurement_unit (id),
	CONSTRAINT production_plan_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT production_plan_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT production_plan_season_ck CHECK (season IN ('DONG_XUAN', 'HE_THU', 'THU_DONG', 'MUA_KHO', 'MUA_MUA', 'QUANH_NAM')),
	CONSTRAINT production_plan_growth_days_ck CHECK (growth_days > 0),
	CONSTRAINT production_plan_cultivation_area_ha_ck CHECK (cultivation_area_ha > 0),
	CONSTRAINT production_plan_cultivation_method_ck CHECK (cultivation_method IN ('CONVENTIONAL', 'VIETGAP', 'GLOBALGAP', 'ORGANIC')),
	CONSTRAINT production_plan_type_ck CHECK (type IN ('OUTDOOR', 'GREENHOUSE', 'OTHER')),
	CONSTRAINT production_plan_expected_quantity_ck CHECK (expected_quantity > 0),
	CONSTRAINT production_plan_status_ck CHECK (status IN ('ACTIVE', 'CLOSED', 'CANCELLED')),
	CONSTRAINT production_plan_rule1_ck CHECK (period_to > period_from),
	CONSTRAINT production_plan_rule2_ck CHECK (period_from <= sowing_date AND sowing_date <= harvest_from AND harvest_from <= harvest_to AND harvest_to <= period_to),
	CONSTRAINT production_plan_rule3_ck CHECK ((status = 'CLOSED') = (closed_at IS NOT NULL)),
	CONSTRAINT production_plan_rule4_ck CHECK ((status = 'CANCELLED') = (cancelled_at IS NOT NULL))
);

-- ---------------------------------------------------------------------------------------------------------------------
-- production_plan_change: Nhật ký thay đổi kế hoạch sản xuất (bất biến: chỉ thêm dòng)
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE production_plan_change (
	id                 bigserial        NOT NULL,               -- Khóa chính
	production_plan_id uuid             NOT NULL,               -- Kế hoạch sản xuất
	changes            jsonb            NOT NULL,               -- Các trường thay đổi (giá trị cũ, mới)
	changed_by         varchar(36)      NOT NULL,               -- Người thay đổi
	changed_at         timestamptz      NOT NULL DEFAULT now(), -- Thời điểm thay đổi

	-- Kiểm toán
	created_at         timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by         varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)

	-- Khóa
	CONSTRAINT production_plan_change_pk PRIMARY KEY (id),

	-- Khóa ngoại
	CONSTRAINT production_plan_change_production_plan_id_fk FOREIGN KEY (production_plan_id) REFERENCES production_plan (id),
	CONSTRAINT production_plan_change_changed_by_fk FOREIGN KEY (changed_by) REFERENCES app_user (id),
	CONSTRAINT production_plan_change_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id)
);

CREATE TRIGGER production_plan_change_append_only BEFORE UPDATE OR DELETE ON production_plan_change
	FOR EACH ROW EXECUTE FUNCTION forbid_history_change();

-- ---------------------------------------------------------------------------------------------------------------------
-- supply_lot: Lô nguồn cung
-- ---------------------------------------------------------------------------------------------------------------------
CREATE SEQUENCE supply_lot_code_seq;

CREATE TABLE supply_lot (
	id                        uuid             NOT NULL DEFAULT gen_random_uuid(), -- Khóa chính
	code                      varchar(30)      NOT NULL DEFAULT farmora_code('LOT', 'supply_lot_code_seq'), -- Mã lô nội bộ
	production_plan_id        uuid             NOT NULL,               -- Kế hoạch sản xuất
	supplier_id               varchar(36)      NOT NULL,               -- Supplier
	production_area_id        uuid             NOT NULL,               -- Vùng sản xuất nguồn
	product_id                bigint           NOT NULL,               -- Loại nông sản
	variety_id                bigint           NOT NULL,               -- Giống
	name                      varchar(255),                            -- Tên lô do Supplier đặt
	description               text,                                    -- Mô tả sản phẩm
	additional_info           text,                                    -- Thông tin bổ sung
	additional_supply         text,                                    -- Khả năng cung ứng bổ sung
	harvest_date              date,                                    -- Ngày thu hoạch thực tế
	expected_harvest_date     date,                                    -- Ngày thu hoạch dự kiến
	available_from            date,                                    -- Ngày sẵn sàng giao dịch
	available_to              date,                                    -- Thời hạn cung ứng
	total_quantity            numeric(18,3)    NOT NULL,               -- Tổng số lượng khai báo
	available_quantity        numeric(18,3)    NOT NULL,               -- Số lượng khả dụng
	reserved_quantity         numeric(18,3)    NOT NULL DEFAULT 0,     -- Số lượng đang giữ chỗ
	in_transaction_quantity   numeric(18,3)    NOT NULL DEFAULT 0,     -- Số lượng đang giao dịch
	quantity_unit_id          bigint           NOT NULL,               -- Đơn vị tính số lượng
	minimum_order_quantity    numeric(18,3),                           -- Số lượng đặt tối thiểu (MOQ)
	quality_grade_id          bigint,                                  -- Hạng chất lượng
	packaging_type            varchar(40),                             -- Hình thức đóng gói
	packaging_spec            varchar(255),                            -- Quy cách đóng gói
	storage_condition         varchar(255),                            -- Điều kiện bảo quản
	storage_temperature       varchar(50),                             -- Nhiệt độ bảo quản
	accuracy_confirmed_at     timestamptz,                             -- Thời điểm cam kết tính chính xác
	accuracy_confirmed_by     varchar(36),                             -- Người xác nhận thông tin chính xác
	over_plan_reason          text,                                    -- Lý do vượt sản lượng kế hoạch
	status                    varchar(40)      NOT NULL DEFAULT 'DRAFT', -- Trạng thái lô
	is_transactions_completed boolean          NOT NULL DEFAULT FALSE, -- Mọi giao dịch của lô đã hoàn tất
	current_version           integer          NOT NULL DEFAULT 0,     -- Số phiên bản đã công bố hiện tại
	published_at              timestamptz,                             -- Thời điểm công bố
	cancelled_at              timestamptz,                             -- Thời điểm hủy
	cancel_reason             text,                                    -- Lý do hủy

	-- Kiểm toán
	created_at                timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by                varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at                timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by                varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT supply_lot_pk PRIMARY KEY (id),
	CONSTRAINT supply_lot_code_uq UNIQUE (code),

	-- Khóa ngoại
	CONSTRAINT supply_lot_production_plan_id_fk FOREIGN KEY (production_plan_id) REFERENCES production_plan (id),
	CONSTRAINT supply_lot_supplier_id_fk FOREIGN KEY (supplier_id) REFERENCES supplier (id),
	CONSTRAINT supply_lot_production_area_id_fk FOREIGN KEY (production_area_id) REFERENCES production_area (id),
	CONSTRAINT supply_lot_product_id_fk FOREIGN KEY (product_id) REFERENCES product (id),
	CONSTRAINT supply_lot_variety_id_fk FOREIGN KEY (variety_id) REFERENCES variety (id),
	CONSTRAINT supply_lot_quantity_unit_id_fk FOREIGN KEY (quantity_unit_id) REFERENCES measurement_unit (id),
	CONSTRAINT supply_lot_quality_grade_id_fk FOREIGN KEY (quality_grade_id) REFERENCES quality_grade (id),
	CONSTRAINT supply_lot_accuracy_confirmed_by_fk FOREIGN KEY (accuracy_confirmed_by) REFERENCES app_user (id),
	CONSTRAINT supply_lot_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT supply_lot_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT supply_lot_total_quantity_ck CHECK (total_quantity > 0),
	CONSTRAINT supply_lot_available_quantity_ck CHECK (available_quantity >= 0),
	CONSTRAINT supply_lot_reserved_quantity_ck CHECK (reserved_quantity >= 0),
	CONSTRAINT supply_lot_in_transaction_quantity_ck CHECK (in_transaction_quantity >= 0),
	CONSTRAINT supply_lot_minimum_order_quantity_ck CHECK (minimum_order_quantity > 0),
	CONSTRAINT supply_lot_packaging_type_ck CHECK (packaging_type IN ('CARTON', 'CRATE', 'BAG', 'BASKET', 'BULK', 'OTHER')),
	CONSTRAINT supply_lot_status_ck CHECK (status IN ('DRAFT', 'PUBLISHED', 'PARTIALLY_RESERVED', 'FULLY_RESERVED', 'IN_TRANSACTION', 'COMPLETED', 'CANCELLED', 'EXPIRED')),
	CONSTRAINT supply_lot_current_version_ck CHECK (current_version >= 0),
	CONSTRAINT supply_lot_rule1_ck CHECK (available_quantity + reserved_quantity + in_transaction_quantity = total_quantity),
	CONSTRAINT supply_lot_rule2_ck CHECK (available_from IS NULL OR available_to IS NULL OR available_from <= available_to),
	CONSTRAINT supply_lot_rule3_ck CHECK ((accuracy_confirmed_at IS NULL) = (accuracy_confirmed_by IS NULL)),
	CONSTRAINT supply_lot_rule4_ck CHECK ((status = 'DRAFT') = (published_at IS NULL) OR status = 'CANCELLED'),
	CONSTRAINT supply_lot_rule5_ck CHECK ((status = 'CANCELLED') = (cancelled_at IS NOT NULL)),
	CONSTRAINT supply_lot_rule6_ck CHECK ((status = 'DRAFT') = (current_version = 0) OR status = 'CANCELLED')
);

-- ---------------------------------------------------------------------------------------------------------------------
-- supply_lot_quality: Giá trị chỉ tiêu chất lượng của lô
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE supply_lot_quality (
	id                   uuid             NOT NULL DEFAULT gen_random_uuid(), -- Khóa chính
	supply_lot_id        uuid             NOT NULL,                           -- Lô
	quality_attribute_id bigint           NOT NULL,                           -- Thuộc tính chất lượng
	value                varchar(255)     NOT NULL,                           -- Giá trị khai báo
	declaration_type     varchar(40)      NOT NULL DEFAULT 'SELF_DECLARED',   -- Mức độ xác thực

	-- Kiểm toán
	created_at           timestamptz      NOT NULL DEFAULT now(),             -- Thời điểm tạo bản ghi
	created_by           varchar(36),                                         -- Người tạo bản ghi (NULL: hệ thống)
	updated_at           timestamptz      NOT NULL DEFAULT now(),             -- Thời điểm cập nhật gần nhất
	updated_by           varchar(36),                                         -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT supply_lot_quality_pk PRIMARY KEY (id),
	CONSTRAINT supply_lot_quality_supply_lot_id_quality_attribute_id_uq UNIQUE (supply_lot_id, quality_attribute_id),

	-- Khóa ngoại
	CONSTRAINT supply_lot_quality_supply_lot_id_fk FOREIGN KEY (supply_lot_id) REFERENCES supply_lot (id),
	CONSTRAINT supply_lot_quality_quality_attribute_id_fk FOREIGN KEY (quality_attribute_id) REFERENCES quality_attribute (id),
	CONSTRAINT supply_lot_quality_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT supply_lot_quality_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT supply_lot_quality_declaration_type_ck CHECK (declaration_type IN ('SELF_DECLARED', 'DOCUMENT_VERIFIED'))
);

-- ---------------------------------------------------------------------------------------------------------------------
-- supply_lot_standard: Tiêu chuẩn lô đáp ứng
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE supply_lot_standard (
	id                      uuid             NOT NULL DEFAULT gen_random_uuid(), -- Khóa chính
	supply_lot_id           uuid             NOT NULL,                           -- Lô hàng
	quality_standard_id     bigint,                                              -- Tiêu chuẩn chất lượng
	other_name              varchar(150),                                        -- Tên tiêu chuẩn ngoài danh mục
	certificate_evidence_id uuid,                                                -- Bằng chứng chứng nhận

	-- Kiểm toán
	created_at              timestamptz      NOT NULL DEFAULT now(),             -- Thời điểm tạo bản ghi
	created_by              varchar(36),                                         -- Người tạo bản ghi (NULL: hệ thống)
	updated_at              timestamptz      NOT NULL DEFAULT now(),             -- Thời điểm cập nhật gần nhất
	updated_by              varchar(36),                                         -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT supply_lot_standard_pk PRIMARY KEY (id),

	-- Khóa ngoại
	CONSTRAINT supply_lot_standard_supply_lot_id_fk FOREIGN KEY (supply_lot_id) REFERENCES supply_lot (id),
	CONSTRAINT supply_lot_standard_quality_standard_id_fk FOREIGN KEY (quality_standard_id) REFERENCES quality_standard (id),
	CONSTRAINT supply_lot_standard_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT supply_lot_standard_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT supply_lot_standard_rule1_ck CHECK ((quality_standard_id IS NULL) <> (other_name IS NULL))
);

-- ---------------------------------------------------------------------------------------------------------------------
-- supply_lot_evidence: Bằng chứng của lô (ảnh, kết quả kiểm nghiệm, chứng chỉ)
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE supply_lot_evidence (
	id            uuid             NOT NULL DEFAULT gen_random_uuid(), -- Khóa chính
	supply_lot_id uuid             NOT NULL,               -- Lô
	type          varchar(40)      NOT NULL,               -- Loại bằng chứng
	file_name     varchar(255)     NOT NULL,               -- Tên tệp
	file_url      varchar(1000)    NOT NULL,               -- Đường dẫn tệp
	content_type  varchar(100)     NOT NULL,               -- Kiểu nội dung của tệp
	size_bytes    bigint           NOT NULL,               -- Dung lượng tệp (byte)
	description   varchar(500),                            -- Mô tả
	uploaded_by   varchar(36)      NOT NULL,               -- Người tải lên
	uploaded_at   timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tải lên
	first_version integer,                                 -- Phiên bản đầu tiên chứa bằng chứng

	-- Kiểm toán
	created_at    timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by    varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at    timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by    varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT supply_lot_evidence_pk PRIMARY KEY (id),

	-- Khóa ngoại
	CONSTRAINT supply_lot_evidence_supply_lot_id_fk FOREIGN KEY (supply_lot_id) REFERENCES supply_lot (id),
	CONSTRAINT supply_lot_evidence_uploaded_by_fk FOREIGN KEY (uploaded_by) REFERENCES app_user (id),
	CONSTRAINT supply_lot_evidence_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT supply_lot_evidence_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT supply_lot_evidence_type_ck CHECK (type IN ('PRODUCT_IMAGE', 'HARVEST_MEDIA', 'TEST_RESULT', 'STANDARD_CERTIFICATE', 'OTHER')),
	CONSTRAINT supply_lot_evidence_size_bytes_ck CHECK (size_bytes > 0),
	CONSTRAINT supply_lot_evidence_first_version_ck CHECK (first_version > 0)
);

-- ---------------------------------------------------------------------------------------------------------------------
-- supply_lot_terms: Điều kiện chào bán và giao hàng của lô
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE supply_lot_terms (
	id                         uuid             NOT NULL DEFAULT gen_random_uuid(), -- Khóa chính
	supply_lot_id              uuid             NOT NULL,               -- Lô
	asking_price               numeric(18,2),                           -- Giá chào bán dự kiến
	currency_unit_id           bigint,                                  -- Tiền tệ
	price_unit_id              bigint,                                  -- Đơn vị tính giá
	price_note                 text,                                    -- Ghi chú cách tính giá
	delivery_province          varchar(100),                            -- Tỉnh/thành phố giao hàng
	delivery_ward              varchar(100),                            -- Phường/xã giao hàng
	delivery_address           varchar(500),                            -- Địa chỉ giao hàng
	delivery_location_source   varchar(40),                             -- Cách nhập địa điểm giao hàng
	delivery_place_ref         varchar(255),                            -- Mã địa điểm giao hàng trên dịch vụ bản đồ
	delivery_latitude          numeric(9,6),                            -- Vĩ độ điểm giao hàng
	delivery_longitude         numeric(9,6),                            -- Kinh độ điểm giao hàng
	delivery_zone_id           bigint,                                  -- Khu vực giao nhận
	delivery_method            varchar(40),                             -- Phương thức giao hàng
	transport_conditions       text,                                    -- Điều kiện / hỗ trợ vận chuyển, yêu cầu phương tiện
	transit_storage_conditions text,                                    -- Điều kiện bảo quản khi vận chuyển
	is_partial_supply_allowed  boolean          NOT NULL DEFAULT TRUE,  -- Cho phép cung ứng một phần
	offer_expiry_date          date,                                    -- Hiệu lực thông tin chào bán
	description                text,                                    -- Điều kiện riêng khác

	-- Kiểm toán
	created_at                 timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by                 varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at                 timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by                 varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT supply_lot_terms_pk PRIMARY KEY (id),
	CONSTRAINT supply_lot_terms_supply_lot_id_uq UNIQUE (supply_lot_id),

	-- Khóa ngoại
	CONSTRAINT supply_lot_terms_supply_lot_id_fk FOREIGN KEY (supply_lot_id) REFERENCES supply_lot (id),
	CONSTRAINT supply_lot_terms_currency_unit_id_fk FOREIGN KEY (currency_unit_id) REFERENCES measurement_unit (id),
	CONSTRAINT supply_lot_terms_price_unit_id_fk FOREIGN KEY (price_unit_id) REFERENCES measurement_unit (id),
	CONSTRAINT supply_lot_terms_delivery_zone_id_fk FOREIGN KEY (delivery_zone_id) REFERENCES delivery_zone (id),
	CONSTRAINT supply_lot_terms_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT supply_lot_terms_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT supply_lot_terms_asking_price_ck CHECK (asking_price > 0),
	CONSTRAINT supply_lot_terms_delivery_location_source_ck CHECK (delivery_location_source IN ('SUGGESTION', 'MANUAL')),
	CONSTRAINT supply_lot_terms_delivery_method_ck CHECK (delivery_method IN ('SUPPLIER_DELIVERY', 'BUYER_PICKUP', 'THIRD_PARTY_LOGISTICS')),
	CONSTRAINT supply_lot_terms_rule1_ck CHECK (asking_price IS NULL OR (currency_unit_id IS NOT NULL AND price_unit_id IS NOT NULL)),
	CONSTRAINT supply_lot_terms_rule2_ck CHECK ((delivery_latitude IS NULL) = (delivery_longitude IS NULL))
);

-- ---------------------------------------------------------------------------------------------------------------------
-- supply_lot_version: Phiên bản đã công bố của lô (bất biến: chỉ thêm dòng)
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE supply_lot_version (
	id            uuid             NOT NULL DEFAULT gen_random_uuid(), -- Khóa chính
	supply_lot_id uuid             NOT NULL,                           -- Lô
	version_no    integer          NOT NULL,                           -- Số phiên bản
	snapshot      jsonb            NOT NULL,                           -- Ảnh chụp dữ liệu lô khi công bố
	change_reason text,                                                -- Lý do cập nhật

	-- Kiểm toán
	created_at    timestamptz      NOT NULL DEFAULT now(),             -- Thời điểm tạo bản ghi
	created_by    varchar(36),                                         -- Người tạo bản ghi (NULL: hệ thống)

	-- Khóa
	CONSTRAINT supply_lot_version_pk PRIMARY KEY (id),
	CONSTRAINT supply_lot_version_supply_lot_id_version_no_uq UNIQUE (supply_lot_id, version_no),

	-- Khóa ngoại
	CONSTRAINT supply_lot_version_supply_lot_id_fk FOREIGN KEY (supply_lot_id) REFERENCES supply_lot (id),
	CONSTRAINT supply_lot_version_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT supply_lot_version_version_no_ck CHECK (version_no > 0),
	CONSTRAINT supply_lot_version_rule1_ck CHECK (version_no = 1 OR change_reason IS NOT NULL)
);

CREATE TRIGGER supply_lot_version_append_only BEFORE UPDATE OR DELETE ON supply_lot_version
	FOR EACH ROW EXECUTE FUNCTION forbid_history_change();

-- ---------------------------------------------------------------------------------------------------------------------
-- supply_lot_quantity_event: Nhật ký biến động số lượng của lô (bất biến: chỉ thêm dòng)
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE supply_lot_quantity_event (
	id                   bigserial        NOT NULL, -- Khóa chính
	supply_lot_id        uuid             NOT NULL, -- Lô hàng
	operation            varchar(40)      NOT NULL, -- Thao tác trên số lượng
	quantity             numeric(18,3)    NOT NULL, -- Số lượng thay đổi
	source_type          varchar(30),               -- Loại nguồn phát sinh
	source_ref           varchar(100),              -- Mã nguồn phát sinh
	available_after      numeric(18,3)    NOT NULL, -- Số lượng khả dụng sau thao tác
	reserved_after       numeric(18,3)    NOT NULL, -- Số lượng giữ chỗ sau thao tác
	in_transaction_after numeric(18,3)    NOT NULL, -- Số lượng đang giao dịch sau thao tác
	status_after         varchar(20)      NOT NULL, -- Trạng thái lô sau thao tác
	performed_by         varchar(36)      NOT NULL, -- Người thực hiện

	-- Kiểm toán
	created_at           timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by           varchar(36),               -- Người tạo bản ghi (NULL: hệ thống)

	-- Khóa
	CONSTRAINT supply_lot_quantity_event_pk PRIMARY KEY (id),

	-- Khóa ngoại
	CONSTRAINT supply_lot_quantity_event_supply_lot_id_fk FOREIGN KEY (supply_lot_id) REFERENCES supply_lot (id),
	CONSTRAINT supply_lot_quantity_event_performed_by_fk FOREIGN KEY (performed_by) REFERENCES app_user (id),
	CONSTRAINT supply_lot_quantity_event_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT supply_lot_quantity_event_operation_ck CHECK (operation IN ('PUBLISH', 'TOTAL_CHANGED', 'RESERVE', 'RELEASE', 'COMMIT', 'CANCEL_TRANSACTION', 'COMPLETE')),
	CONSTRAINT supply_lot_quantity_event_available_after_ck CHECK (available_after >= 0),
	CONSTRAINT supply_lot_quantity_event_reserved_after_ck CHECK (reserved_after >= 0),
	CONSTRAINT supply_lot_quantity_event_in_transaction_after_ck CHECK (in_transaction_after >= 0)
);

CREATE TRIGGER supply_lot_quantity_event_append_only BEFORE UPDATE OR DELETE ON supply_lot_quantity_event
	FOR EACH ROW EXECUTE FUNCTION forbid_history_change();


-- =====================================================================================================================
-- 4. THU MUA
-- =====================================================================================================================

-- ---------------------------------------------------------------------------------------------------------------------
-- demand: Nhu cầu thu mua của Buyer
-- ---------------------------------------------------------------------------------------------------------------------
CREATE SEQUENCE demand_code_seq;

CREATE TABLE demand (
	id                      uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID nhu cầu
	code                    varchar(30)      NOT NULL,               -- Mã nhu cầu
	buyer_id                varchar(36)      NOT NULL,               -- Buyer
	title                   varchar(255),                            -- Tiêu đề
	description             text,                                    -- Mô tả nhu cầu
	delivery_from           date             NOT NULL,               -- Giao hàng từ ngày
	delivery_to             date             NOT NULL,               -- Giao hàng đến ngày
	delivery_location       varchar(500)     NOT NULL,               -- Địa điểm nhận hàng
	budget                  numeric(18,2),                           -- Ngân sách dự kiến
	currency_unit_id        bigint,                                  -- Tiền tệ
	commercial_terms        text,                                    -- Điều kiện thương mại
	additional_requirements text,                                    -- Yêu cầu bổ sung (tài liệu, chứng nhận)
	supplier_scope          varchar(40)      DEFAULT 'ALL_VERIFIED', -- Phạm vi Supplier
	submission_due_at       timestamptz,                             -- Hạn tiếp nhận hồ sơ
	status                  varchar(40)      DEFAULT 'DRAFT',        -- Trạng thái
	published_at            timestamptz,                             -- Thời điểm công bố
	closed_at               timestamptz,                             -- Thời điểm đóng tiếp nhận
	close_reason            text,                                    -- Lý do đóng sớm
	cancel_reason           text,                                    -- Lý do huỷ

	-- Kiểm toán
	created_at              timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by              varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at              timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by              varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT demand_pk PRIMARY KEY (id),
	CONSTRAINT demand_code_uq UNIQUE (code),

	-- Khóa ngoại
	CONSTRAINT demand_buyer_id_fk FOREIGN KEY (buyer_id) REFERENCES buyer (id),
	CONSTRAINT demand_currency_unit_id_fk FOREIGN KEY (currency_unit_id) REFERENCES measurement_unit (id),
	CONSTRAINT demand_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT demand_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT demand_budget_ck CHECK (budget > 0),
	CONSTRAINT demand_supplier_scope_ck CHECK (supplier_scope IN ('ALL_VERIFIED', 'RESTRICTED')),
	CONSTRAINT demand_status_ck CHECK (status IN ('DRAFT', 'PUBLISHED', 'CLOSED', 'NO_PROPOSAL', 'UNDER_EVALUATION', 'AWARDED', 'CANCELLED'))
);

-- ---------------------------------------------------------------------------------------------------------------------
-- demand_item: Dòng sản phẩm của nhu cầu
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE demand_item (
	id                   uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID dòng sản phẩm
	demand_id            uuid             NOT NULL,               -- Nhu cầu
	no                   smallint         NOT NULL,               -- Số thứ tự
	product_id           bigint           NOT NULL,               -- Loại nông sản
	variety_id           bigint,                                  -- Giống
	product_description  text             NOT NULL,               -- Mô tả sản phẩm
	required_quantity    numeric(18,3)    NOT NULL,               -- Số lượng cần mua
	quantity_unit_id     bigint           NOT NULL,               -- Đơn vị tính
	quality_requirements text,                                    -- Yêu cầu chất lượng (tiêu chuẩn, kích thước, độ chín, quy cách)

	-- Kiểm toán
	created_at           timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by           varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at           timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by           varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT demand_item_pk PRIMARY KEY (id),
	CONSTRAINT demand_item_demand_id_no_uq UNIQUE (demand_id, no),

	-- Khóa ngoại
	CONSTRAINT demand_item_demand_id_fk FOREIGN KEY (demand_id) REFERENCES demand (id),
	CONSTRAINT demand_item_product_id_fk FOREIGN KEY (product_id) REFERENCES product (id),
	CONSTRAINT demand_item_variety_id_fk FOREIGN KEY (variety_id) REFERENCES variety (id),
	CONSTRAINT demand_item_quantity_unit_id_fk FOREIGN KEY (quantity_unit_id) REFERENCES measurement_unit (id),
	CONSTRAINT demand_item_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT demand_item_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT demand_item_required_quantity_ck CHECK (required_quantity > 0)
);

-- ---------------------------------------------------------------------------------------------------------------------
-- demand_evaluation_criteria: Tiêu chí đánh giá hồ sơ của nhu cầu
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE demand_evaluation_criteria (
	id          uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID tiêu chí
	demand_id   uuid             NOT NULL,                           -- Nhu cầu
	type        varchar(40)      NOT NULL,                           -- Loại tiêu chí
	weight      numeric(5,2)     NOT NULL,                           -- Trọng số (%)
	description text,                                                -- Mô tả tiêu chí

	-- Kiểm toán
	created_at  timestamptz      NOT NULL DEFAULT now(),             -- Thời điểm tạo bản ghi
	created_by  varchar(36),                                         -- Người tạo bản ghi (NULL: hệ thống)
	updated_at  timestamptz      NOT NULL DEFAULT now(),             -- Thời điểm cập nhật gần nhất
	updated_by  varchar(36),                                         -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT demand_evaluation_criteria_pk PRIMARY KEY (id),
	CONSTRAINT demand_evaluation_criteria_demand_id_type_uq UNIQUE (demand_id, type),

	-- Khóa ngoại
	CONSTRAINT demand_evaluation_criteria_demand_id_fk FOREIGN KEY (demand_id) REFERENCES demand (id),
	CONSTRAINT demand_evaluation_criteria_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT demand_evaluation_criteria_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT demand_evaluation_criteria_type_ck CHECK (type IN ('PRICE', 'QUALITY', 'CAPACITY', 'DELIVERY_TIME', 'OTHER'))
);

-- ---------------------------------------------------------------------------------------------------------------------
-- supplier_proposal: Hồ sơ chào hàng của Supplier
-- ---------------------------------------------------------------------------------------------------------------------
CREATE SEQUENCE supplier_proposal_code_seq;

CREATE TABLE supplier_proposal (
	id                  uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID hồ sơ
	code                varchar(30)      NOT NULL,               -- Mã hồ sơ
	demand_id           uuid             NOT NULL,               -- Nhu cầu
	supplier_id         varchar(36)      NOT NULL,               -- Supplier
	supply_lot_id       uuid             NOT NULL,               -- Supply Lot đề xuất
	offered_quantity    numeric(18,3)    NOT NULL,               -- Số lượng cam kết
	quantity_unit_id    bigint           NOT NULL,               -- Đơn vị
	unit_price          numeric(18,2)    NOT NULL,               -- Giá chào
	price_unit_id       bigint           NOT NULL,               -- Đơn vị giá
	currency_unit_id    bigint           NOT NULL,               -- Tiền tệ
	quality_description text,                                    -- Thông tin chất lượng / tiêu chuẩn đáp ứng
	delivery_date       date             NOT NULL,               -- Ngày giao hàng đề xuất
	delivery_location   varchar(500)     NOT NULL,               -- Địa điểm giao
	delivery_method     varchar(40)      NOT NULL,               -- Phương thức giao
	additional_terms    text,                                    -- Điều kiện bổ sung
	status              varchar(40)      DEFAULT 'SUBMITTED',    -- Trạng thái
	submitted_at        timestamptz,                             -- Thời điểm gửi
	withdrawn_at        timestamptz,                             -- Thời điểm rút
	invalid_reason      text,                                    -- Lý do không hợp lệ

	-- Kiểm toán
	created_at          timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by          varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at          timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by          varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT supplier_proposal_pk PRIMARY KEY (id),
	CONSTRAINT supplier_proposal_code_uq UNIQUE (code),

	-- Khóa ngoại
	CONSTRAINT supplier_proposal_demand_id_fk FOREIGN KEY (demand_id) REFERENCES demand (id),
	CONSTRAINT supplier_proposal_supplier_id_fk FOREIGN KEY (supplier_id) REFERENCES supplier (id),
	CONSTRAINT supplier_proposal_supply_lot_id_fk FOREIGN KEY (supply_lot_id) REFERENCES supply_lot (id),
	CONSTRAINT supplier_proposal_quantity_unit_id_fk FOREIGN KEY (quantity_unit_id) REFERENCES measurement_unit (id),
	CONSTRAINT supplier_proposal_price_unit_id_fk FOREIGN KEY (price_unit_id) REFERENCES measurement_unit (id),
	CONSTRAINT supplier_proposal_currency_unit_id_fk FOREIGN KEY (currency_unit_id) REFERENCES measurement_unit (id),
	CONSTRAINT supplier_proposal_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT supplier_proposal_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT supplier_proposal_offered_quantity_ck CHECK (offered_quantity > 0),
	CONSTRAINT supplier_proposal_unit_price_ck CHECK (unit_price > 0),
	CONSTRAINT supplier_proposal_delivery_method_ck CHECK (delivery_method IN ('SUPPLIER_DELIVERY', 'BUYER_PICKUP', 'THIRD_PARTY_LOGISTICS')),
	CONSTRAINT supplier_proposal_status_ck CHECK (status IN ('SUBMITTED', 'UNDER_REVIEW', 'SELECTED', 'NOT_SELECTED', 'WITHDRAWN', 'INVALID'))
);

-- ---------------------------------------------------------------------------------------------------------------------
-- proposal_evidence: Bằng chứng kèm hồ sơ chào hàng
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE proposal_evidence (
	id                   uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID bằng chứng
	supplier_proposal_id uuid             NOT NULL,               -- Hồ sơ
	type                 varchar(40)      NOT NULL,               -- Loại bằng chứng
	file_name            varchar(255)     NOT NULL,               -- Tên tệp
	file_url             varchar(1000)    NOT NULL,               -- Đường dẫn
	description          text,                                    -- Mô tả
	uploaded_at          timestamptz,                             -- Thời điểm tải

	-- Kiểm toán
	created_at           timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by           varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at           timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by           varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT proposal_evidence_pk PRIMARY KEY (id),

	-- Khóa ngoại
	CONSTRAINT proposal_evidence_supplier_proposal_id_fk FOREIGN KEY (supplier_proposal_id) REFERENCES supplier_proposal (id),
	CONSTRAINT proposal_evidence_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT proposal_evidence_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT proposal_evidence_type_ck CHECK (type IN ('PRODUCT_IMAGE', 'HARVEST_MEDIA', 'TEST_RESULT', 'STANDARD_CERTIFICATE', 'OTHER'))
);

-- ---------------------------------------------------------------------------------------------------------------------
-- proposal_evaluation: Kết quả đánh giá hồ sơ
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE proposal_evaluation (
	id                   uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID đánh giá
	supplier_proposal_id uuid             NOT NULL,                           -- Hồ sơ
	total_score          numeric(6,2),                                        -- Tổng điểm có trọng số
	rank                 smallint,                                            -- Thứ hạng
	evaluated_at         timestamptz,                                         -- Thời điểm đánh giá

	-- Kiểm toán
	created_at           timestamptz      NOT NULL DEFAULT now(),             -- Thời điểm tạo bản ghi
	created_by           varchar(36),                                         -- Người tạo bản ghi (NULL: hệ thống)
	updated_at           timestamptz      NOT NULL DEFAULT now(),             -- Thời điểm cập nhật gần nhất
	updated_by           varchar(36),                                         -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT proposal_evaluation_pk PRIMARY KEY (id),
	CONSTRAINT proposal_evaluation_supplier_proposal_id_uq UNIQUE (supplier_proposal_id),

	-- Khóa ngoại
	CONSTRAINT proposal_evaluation_supplier_proposal_id_fk FOREIGN KEY (supplier_proposal_id) REFERENCES supplier_proposal (id),
	CONSTRAINT proposal_evaluation_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT proposal_evaluation_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id)
);

-- ---------------------------------------------------------------------------------------------------------------------
-- proposal_criteria_score: Điểm của hồ sơ theo từng tiêu chí
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE proposal_criteria_score (
	proposal_evaluation_id uuid             NOT NULL,               -- Bản đánh giá
	criteria_type          varchar(40)      NOT NULL,               -- Tiêu chí đánh giá
	score                  numeric(6,2)     NOT NULL,               -- Điểm theo tiêu chí (0–100)

	-- Kiểm toán
	created_at             timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by             varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at             timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by             varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT proposal_criteria_score_pk PRIMARY KEY (proposal_evaluation_id, criteria_type),

	-- Khóa ngoại
	CONSTRAINT proposal_criteria_score_proposal_evaluation_id_fk FOREIGN KEY (proposal_evaluation_id) REFERENCES proposal_evaluation (id),
	CONSTRAINT proposal_criteria_score_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT proposal_criteria_score_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id)
);

-- ---------------------------------------------------------------------------------------------------------------------
-- proposal_negotiation: Lượt thương thảo trên hồ sơ
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE proposal_negotiation (
	id                   uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID lượt
	supplier_proposal_id uuid             NOT NULL,               -- Hồ sơ
	round_no             smallint         NOT NULL,               -- Số lượt
	initiator_role       varchar(40),                             -- Bên gửi đề nghị
	proposed_unit_price  numeric(18,2),                           -- Giá đề nghị
	proposed_quantity    numeric(18,3),                           -- Số lượng đề nghị
	proposed_terms       text,                                    -- Điều kiện đề nghị (thời gian, địa điểm, bổ sung)
	note                 text,                                    -- Ghi chú
	status               varchar(40)      DEFAULT 'PENDING',      -- Trạng thái lượt
	responded_at         timestamptz,                             -- Thời điểm phản hồi

	-- Kiểm toán
	created_at           timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by           varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at           timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by           varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT proposal_negotiation_pk PRIMARY KEY (id),
	CONSTRAINT proposal_negotiation_supplier_proposal_id_round_no_uq UNIQUE (supplier_proposal_id, round_no),

	-- Khóa ngoại
	CONSTRAINT proposal_negotiation_supplier_proposal_id_fk FOREIGN KEY (supplier_proposal_id) REFERENCES supplier_proposal (id),
	CONSTRAINT proposal_negotiation_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT proposal_negotiation_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT proposal_negotiation_initiator_role_ck CHECK (initiator_role IN ('BUYER', 'SUPPLIER')),
	CONSTRAINT proposal_negotiation_proposed_unit_price_ck CHECK (proposed_unit_price > 0),
	CONSTRAINT proposal_negotiation_proposed_quantity_ck CHECK (proposed_quantity > 0),
	CONSTRAINT proposal_negotiation_status_ck CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED', 'COUNTERED', 'WITHDRAWN'))
);

-- ---------------------------------------------------------------------------------------------------------------------
-- award: Quyết định trao thầu của nhu cầu
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE award (
	id                      uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID Award
	demand_id               uuid             NOT NULL,                           -- Nhu cầu
	confirmed_at            timestamptz,                                         -- Thời điểm Buyer xác nhận
	total_selected_quantity numeric(18,3),                                       -- Tổng số lượng đã chọn
	status                  varchar(40)      DEFAULT 'PENDING_CONFIRMATION',     -- Trạng thái Award

	-- Kiểm toán
	created_at              timestamptz      NOT NULL DEFAULT now(),             -- Thời điểm tạo bản ghi
	created_by              varchar(36),                                         -- Người tạo bản ghi (NULL: hệ thống)
	updated_at              timestamptz      NOT NULL DEFAULT now(),             -- Thời điểm cập nhật gần nhất
	updated_by              varchar(36),                                         -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT award_pk PRIMARY KEY (id),
	CONSTRAINT award_demand_id_uq UNIQUE (demand_id),

	-- Khóa ngoại
	CONSTRAINT award_demand_id_fk FOREIGN KEY (demand_id) REFERENCES demand (id),
	CONSTRAINT award_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT award_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT award_total_selected_quantity_ck CHECK (total_selected_quantity >= 0)
);

-- ---------------------------------------------------------------------------------------------------------------------
-- award_allocation: Phần phân bổ cho từng hồ sơ được chọn
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE award_allocation (
	id                    uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID phân bổ
	award_id              uuid             NOT NULL,                           -- Award
	supplier_proposal_id  uuid             NOT NULL,                           -- Hồ sơ được chọn
	agreed_quantity       numeric(18,3),                                       -- Số lượng chốt
	quantity_unit_id      bigint,                                              -- Đơn vị
	agreed_unit_price     numeric(18,2),                                       -- Giá chốt
	price_unit_id         bigint,                                              -- Đơn vị giá
	currency_unit_id      bigint,                                              -- Tiền tệ
	agreed_terms          text,                                                -- Điều kiện đã thống nhất
	is_negotiated         boolean          DEFAULT FALSE,                      -- Có qua thương thảo
	status                varchar(40)      DEFAULT 'PENDING_SUPPLIER_CONFIRMATION', -- Trạng thái
	supplier_responded_at timestamptz,                                         -- Thời điểm Supplier phản hồi
	decline_reason        text,                                                -- Lý do từ chối
	confirmation_due_at   timestamptz,                                         -- Hạn Supplier xác nhận

	-- Kiểm toán
	created_at            timestamptz      NOT NULL DEFAULT now(),             -- Thời điểm tạo bản ghi
	created_by            varchar(36),                                         -- Người tạo bản ghi (NULL: hệ thống)
	updated_at            timestamptz      NOT NULL DEFAULT now(),             -- Thời điểm cập nhật gần nhất
	updated_by            varchar(36),                                         -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT award_allocation_pk PRIMARY KEY (id),
	CONSTRAINT award_allocation_supplier_proposal_id_uq UNIQUE (supplier_proposal_id),

	-- Khóa ngoại
	CONSTRAINT award_allocation_award_id_fk FOREIGN KEY (award_id) REFERENCES award (id),
	CONSTRAINT award_allocation_supplier_proposal_id_fk FOREIGN KEY (supplier_proposal_id) REFERENCES supplier_proposal (id),
	CONSTRAINT award_allocation_quantity_unit_id_fk FOREIGN KEY (quantity_unit_id) REFERENCES measurement_unit (id),
	CONSTRAINT award_allocation_price_unit_id_fk FOREIGN KEY (price_unit_id) REFERENCES measurement_unit (id),
	CONSTRAINT award_allocation_currency_unit_id_fk FOREIGN KEY (currency_unit_id) REFERENCES measurement_unit (id),
	CONSTRAINT award_allocation_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT award_allocation_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT award_allocation_agreed_quantity_ck CHECK (agreed_quantity > 0),
	CONSTRAINT award_allocation_agreed_unit_price_ck CHECK (agreed_unit_price > 0),
	CONSTRAINT award_allocation_status_ck CHECK (status IN ('PENDING_SUPPLIER_CONFIRMATION', 'CONFIRMED', 'DECLINED'))
);


-- =====================================================================================================================
-- 5. ĐẤU GIÁ
-- =====================================================================================================================

-- ---------------------------------------------------------------------------------------------------------------------
-- auction: Phiên đấu giá do Supplier tổ chức
-- ---------------------------------------------------------------------------------------------------------------------
CREATE SEQUENCE auction_code_seq;

CREATE TABLE auction (
	id                    uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID phiên đấu giá
	code                  varchar(30)      NOT NULL,               -- Mã phiên đấu giá
	supply_lot_id         uuid             NOT NULL,               -- Supply Lot đưa ra đấu giá
	supplier_id           varchar(36)      NOT NULL,               -- Supplier sở hữu
	name                  varchar(255)     NOT NULL,               -- Tên phiên đấu giá
	description           text,                                    -- Mô tả
	starting_price        numeric(18,2)    NOT NULL,               -- Giá khởi điểm
	currency_unit_id      bigint           NOT NULL,               -- Tiền tệ
	price_unit_id         bigint           NOT NULL,               -- Đơn vị tính giá
	quantity              numeric(18,3)    NOT NULL,               -- Số lượng đấu giá
	minimum_bid_quantity  numeric(18,3)    NOT NULL,               -- Số lượng Bid tối thiểu
	start_at              timestamptz      NOT NULL,               -- Thời gian bắt đầu
	end_at                timestamptz      NOT NULL,               -- Thời gian kết thúc dự kiến
	ended_at              timestamptz,                             -- Thời điểm kết thúc thực tế
	end_reason            varchar(40),                             -- Nguyên nhân kết thúc
	ended_by              varchar(36),                             -- Người kết thúc sớm
	delivery_location     varchar(500)     NOT NULL,               -- Địa điểm giao hàng
	delivery_terms        text,                                    -- Điều kiện giao hàng
	additional_conditions text,                                    -- Điều kiện bổ sung
	status                varchar(40)      DEFAULT 'DRAFT',        -- Trạng thái phiên
	cancel_reason         text,                                    -- Lý do huỷ
	published_at          timestamptz,                             -- Thời điểm công bố

	-- Kiểm toán
	created_at            timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by            varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at            timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by            varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT auction_pk PRIMARY KEY (id),
	CONSTRAINT auction_code_uq UNIQUE (code),

	-- Khóa ngoại
	CONSTRAINT auction_supply_lot_id_fk FOREIGN KEY (supply_lot_id) REFERENCES supply_lot (id),
	CONSTRAINT auction_supplier_id_fk FOREIGN KEY (supplier_id) REFERENCES supplier (id),
	CONSTRAINT auction_currency_unit_id_fk FOREIGN KEY (currency_unit_id) REFERENCES measurement_unit (id),
	CONSTRAINT auction_price_unit_id_fk FOREIGN KEY (price_unit_id) REFERENCES measurement_unit (id),
	CONSTRAINT auction_ended_by_fk FOREIGN KEY (ended_by) REFERENCES app_user (id),
	CONSTRAINT auction_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT auction_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT auction_starting_price_ck CHECK (starting_price > 0),
	CONSTRAINT auction_quantity_ck CHECK (quantity > 0),
	CONSTRAINT auction_minimum_bid_quantity_ck CHECK (minimum_bid_quantity > 0),
	CONSTRAINT auction_end_reason_ck CHECK (end_reason IN ('SCHEDULED_END', 'SUPPLIER_EARLY_END')),
	CONSTRAINT auction_status_ck CHECK (status IN ('DRAFT', 'SCHEDULED', 'ACTIVE', 'ENDED', 'PENDING_CONFIRMATION', 'COMPLETED', 'CANCELLED', 'NO_WINNER'))
);

-- ---------------------------------------------------------------------------------------------------------------------
-- bid: Giá đặt của Buyer
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE bid (
	id                    uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID Bid
	auction_id            uuid             NOT NULL,               -- Phiên đấu giá
	buyer_id              varchar(36)      NOT NULL,               -- Buyer gửi Bid
	price                 numeric(18,2)    NOT NULL,               -- Giá đề xuất
	quantity              numeric(18,3)    NOT NULL,               -- Số lượng muốn mua
	delivery_preference   text,                                    -- Mong muốn giao hàng
	additional_conditions text,                                    -- Điều kiện bổ sung / ghi chú
	status                varchar(40)      DEFAULT 'SUBMITTED',    -- Trạng thái Bid
	submitted_at          timestamptz,                             -- Thời điểm gửi lần đầu

	-- Kiểm toán
	created_at            timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by            varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at            timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by            varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT bid_pk PRIMARY KEY (id),

	-- Khóa ngoại
	CONSTRAINT bid_auction_id_fk FOREIGN KEY (auction_id) REFERENCES auction (id),
	CONSTRAINT bid_buyer_id_fk FOREIGN KEY (buyer_id) REFERENCES buyer (id),
	CONSTRAINT bid_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT bid_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT bid_price_ck CHECK (price > 0),
	CONSTRAINT bid_quantity_ck CHECK (quantity > 0),
	CONSTRAINT bid_status_ck CHECK (status IN ('SUBMITTED', 'WITHDRAWN', 'ACCEPTED', 'REJECTED', 'CONFIRMED', 'DECLINED', 'EXPIRED'))
);

-- ---------------------------------------------------------------------------------------------------------------------
-- bid_history: Lịch sử sửa giá đặt (bất biến: chỉ thêm dòng)
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE bid_history (
	id           bigserial        NOT NULL,               -- ID dòng lịch sử
	bid_id       uuid             NOT NULL,               -- Bid
	no           smallint         NOT NULL,               -- Số lần sửa
	old_price    numeric(18,2),                           -- Giá trước khi sửa
	old_quantity numeric(18,3),                           -- Số lượng trước khi sửa
	changed_at   timestamptz,                             -- Thời điểm sửa

	-- Kiểm toán
	created_at   timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by   varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)

	-- Khóa
	CONSTRAINT bid_history_pk PRIMARY KEY (id),
	CONSTRAINT bid_history_bid_id_no_uq UNIQUE (bid_id, no),

	-- Khóa ngoại
	CONSTRAINT bid_history_bid_id_fk FOREIGN KEY (bid_id) REFERENCES bid (id),
	CONSTRAINT bid_history_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id)
);

CREATE TRIGGER bid_history_append_only BEFORE UPDATE OR DELETE ON bid_history
	FOR EACH ROW EXECUTE FUNCTION forbid_history_change();

-- ---------------------------------------------------------------------------------------------------------------------
-- auction_allocation: Phân bổ kết quả đấu giá
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE auction_allocation (
	id                  uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID phân bổ
	bid_id              uuid             NOT NULL,                       -- Bid được chọn
	auction_id          uuid             NOT NULL,                       -- Phiên đấu giá
	buyer_id            varchar(36)      NOT NULL,                       -- Buyer nhận phân bổ
	allocated_quantity  numeric(18,3)    NOT NULL,                       -- Số lượng được phân bổ
	accepted_price      numeric(18,2),                                   -- Giá được chấp nhận
	status              varchar(40)      DEFAULT 'PENDING_CONFIRMATION', -- Trạng thái phân bổ
	confirmation_due_at timestamptz,                                     -- Hạn Buyer xác nhận
	confirmed_at        timestamptz,                                     -- Thời điểm Buyer xác nhận

	-- Kiểm toán
	created_at          timestamptz      NOT NULL DEFAULT now(),         -- Thời điểm tạo bản ghi
	created_by          varchar(36),                                     -- Người tạo bản ghi (NULL: hệ thống)
	updated_at          timestamptz      NOT NULL DEFAULT now(),         -- Thời điểm cập nhật gần nhất
	updated_by          varchar(36),                                     -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT auction_allocation_pk PRIMARY KEY (id),

	-- Khóa ngoại
	CONSTRAINT auction_allocation_bid_id_fk FOREIGN KEY (bid_id) REFERENCES bid (id),
	CONSTRAINT auction_allocation_auction_id_fk FOREIGN KEY (auction_id) REFERENCES auction (id),
	CONSTRAINT auction_allocation_buyer_id_fk FOREIGN KEY (buyer_id) REFERENCES buyer (id),
	CONSTRAINT auction_allocation_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT auction_allocation_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT auction_allocation_allocated_quantity_ck CHECK (allocated_quantity > 0),
	CONSTRAINT auction_allocation_accepted_price_ck CHECK (accepted_price > 0),
	CONSTRAINT auction_allocation_status_ck CHECK (status IN ('PENDING_CONFIRMATION', 'CONFIRMED', 'DECLINED', 'EXPIRED', 'RELEASED'))
);


-- =====================================================================================================================
-- 6. KHỚP LỆNH
-- =====================================================================================================================

-- ---------------------------------------------------------------------------------------------------------------------
-- trade_order: Lệnh giao dịch (lớp cha của lệnh mua và lệnh bán)
-- ---------------------------------------------------------------------------------------------------------------------
CREATE SEQUENCE trade_order_code_seq;

CREATE TABLE trade_order (
	id                    uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID lệnh
	code                  varchar(30)      NOT NULL,               -- Mã lệnh
	type                  varchar(40)      NOT NULL,               -- Loại lệnh
	quantity              numeric(18,3)    NOT NULL,               -- Tổng số lượng đặt
	remaining_quantity    numeric(18,3),                           -- Số lượng còn chờ khớp
	quantity_unit_id      bigint           NOT NULL,               -- Đơn vị số lượng
	limit_price           numeric(18,2)    NOT NULL,               -- Giá giới hạn
	currency_unit_id      bigint           NOT NULL,               -- Tiền tệ
	price_unit_id         bigint           NOT NULL,               -- Đơn vị tính giá
	delivery_location     varchar(500)     NOT NULL,               -- Địa điểm nhận / xuất hàng
	delivery_zone_id      bigint           NOT NULL,               -- Khu vực giao nhận chuẩn hoá
	delivery_from         date             NOT NULL,               -- Bắt đầu khung giao nhận / cung ứng
	delivery_to           date             NOT NULL,               -- Kết thúc khung giao nhận / cung ứng
	delivery_conditions   text,                                    -- Điều kiện giao nhận
	additional_conditions text,                                    -- Điều kiện bổ sung
	time_in_force         varchar(40)      NOT NULL DEFAULT 'DAY', -- Loại hiệu lực lệnh
	expires_at            timestamptz,                             -- Thời điểm hết hạn
	priority_at           timestamptz,                             -- Thời điểm xếp hạng ưu tiên
	status                varchar(40)      DEFAULT 'OPEN',         -- Trạng thái lệnh
	submitted_at          timestamptz,                             -- Thời điểm gửi lệnh ban đầu

	-- Kiểm toán
	created_at            timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by            varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at            timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by            varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT trade_order_pk PRIMARY KEY (id),
	CONSTRAINT trade_order_code_uq UNIQUE (code),

	-- Khóa ngoại
	CONSTRAINT trade_order_quantity_unit_id_fk FOREIGN KEY (quantity_unit_id) REFERENCES measurement_unit (id),
	CONSTRAINT trade_order_currency_unit_id_fk FOREIGN KEY (currency_unit_id) REFERENCES measurement_unit (id),
	CONSTRAINT trade_order_price_unit_id_fk FOREIGN KEY (price_unit_id) REFERENCES measurement_unit (id),
	CONSTRAINT trade_order_delivery_zone_id_fk FOREIGN KEY (delivery_zone_id) REFERENCES delivery_zone (id),
	CONSTRAINT trade_order_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT trade_order_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT trade_order_type_ck CHECK (type IN ('BUY', 'SELL')),
	CONSTRAINT trade_order_quantity_ck CHECK (quantity > 0),
	CONSTRAINT trade_order_remaining_quantity_ck CHECK (remaining_quantity >= 0),
	CONSTRAINT trade_order_limit_price_ck CHECK (limit_price > 0),
	CONSTRAINT trade_order_time_in_force_ck CHECK (time_in_force IN ('DAY', 'GTC')),
	CONSTRAINT trade_order_status_ck CHECK (status IN ('OPEN', 'PARTIALLY_FILLED', 'FILLED', 'CANCELLED', 'EXPIRED'))
);

-- ---------------------------------------------------------------------------------------------------------------------
-- buy_order: Lệnh mua
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE buy_order (
	id                   uuid             NOT NULL,               -- ID lệnh mua
	buyer_id             varchar(36)      NOT NULL,               -- Buyer đặt lệnh
	product_id           bigint           NOT NULL,               -- Loại nông sản
	variety_id           bigint,                                  -- Giống nông sản
	required_grade_id    bigint           NOT NULL,               -- Hạng chất lượng yêu cầu tối thiểu
	quality_requirements text,                                    -- Yêu cầu chất lượng chi tiết

	-- Kiểm toán
	created_at           timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by           varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at           timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by           varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT buy_order_pk PRIMARY KEY (id),

	-- Khóa ngoại
	CONSTRAINT buy_order_id_fk FOREIGN KEY (id) REFERENCES trade_order (id),
	CONSTRAINT buy_order_buyer_id_fk FOREIGN KEY (buyer_id) REFERENCES buyer (id),
	CONSTRAINT buy_order_product_id_fk FOREIGN KEY (product_id) REFERENCES product (id),
	CONSTRAINT buy_order_variety_id_fk FOREIGN KEY (variety_id) REFERENCES variety (id),
	CONSTRAINT buy_order_required_grade_id_fk FOREIGN KEY (required_grade_id) REFERENCES quality_grade (id),
	CONSTRAINT buy_order_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT buy_order_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id)
);

-- ---------------------------------------------------------------------------------------------------------------------
-- buy_order_certification: Chứng nhận lệnh mua yêu cầu
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE buy_order_certification (
	buy_order_id        uuid             NOT NULL,               -- Lệnh mua
	quality_standard_id bigint           NOT NULL,               -- Tiêu chuẩn chứng nhận yêu cầu

	-- Kiểm toán
	created_at          timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by          varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at          timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by          varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT buy_order_certification_pk PRIMARY KEY (buy_order_id, quality_standard_id),

	-- Khóa ngoại
	CONSTRAINT buy_order_certification_buy_order_id_fk FOREIGN KEY (buy_order_id) REFERENCES buy_order (id),
	CONSTRAINT buy_order_certification_quality_standard_id_fk FOREIGN KEY (quality_standard_id) REFERENCES quality_standard (id),
	CONSTRAINT buy_order_certification_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT buy_order_certification_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id)
);

-- ---------------------------------------------------------------------------------------------------------------------
-- sell_order: Lệnh bán
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE sell_order (
	id                  uuid             NOT NULL,               -- ID lệnh bán
	supply_lot_id       uuid             NOT NULL,               -- Supply Lot nguồn
	supplier_id         varchar(36)      NOT NULL,               -- Supplier đặt lệnh
	quality_grade_id    bigint           NOT NULL,               -- Hạng chất lượng chuẩn hoá của lô
	quality_information text,                                    -- Thông tin chất lượng tóm tắt

	-- Kiểm toán
	created_at          timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by          varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at          timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by          varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT sell_order_pk PRIMARY KEY (id),

	-- Khóa ngoại
	CONSTRAINT sell_order_id_fk FOREIGN KEY (id) REFERENCES trade_order (id),
	CONSTRAINT sell_order_supply_lot_id_fk FOREIGN KEY (supply_lot_id) REFERENCES supply_lot (id),
	CONSTRAINT sell_order_supplier_id_fk FOREIGN KEY (supplier_id) REFERENCES supplier (id),
	CONSTRAINT sell_order_quality_grade_id_fk FOREIGN KEY (quality_grade_id) REFERENCES quality_grade (id),
	CONSTRAINT sell_order_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT sell_order_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id)
);

-- ---------------------------------------------------------------------------------------------------------------------
-- order_history: Lịch sử thay đổi của lệnh (bất biến: chỉ thêm dòng)
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE order_history (
	id             bigserial        NOT NULL,               -- ID lịch sử
	trade_order_id uuid             NOT NULL,               -- Lệnh
	no             integer          NOT NULL,               -- Số thứ tự sự kiện của lệnh
	action_type    varchar(40)      NOT NULL,               -- Loại thao tác / sự kiện
	old_values     jsonb,                                   -- Giá trị trước thay đổi
	new_values     jsonb            NOT NULL,               -- Giá trị sau thay đổi
	changed_by     varchar(36),                             -- Người thực hiện
	changed_at     timestamptz,                             -- Thời điểm thay đổi

	-- Kiểm toán
	created_at     timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by     varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)

	-- Khóa
	CONSTRAINT order_history_pk PRIMARY KEY (id),
	CONSTRAINT order_history_trade_order_id_no_uq UNIQUE (trade_order_id, no),

	-- Khóa ngoại
	CONSTRAINT order_history_trade_order_id_fk FOREIGN KEY (trade_order_id) REFERENCES trade_order (id),
	CONSTRAINT order_history_changed_by_fk FOREIGN KEY (changed_by) REFERENCES app_user (id),
	CONSTRAINT order_history_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT order_history_action_type_ck CHECK (action_type IN ('CREATED', 'UPDATED', 'CANCELLED', 'PARTIALLY_FILLED', 'FILLED', 'EXPIRED'))
);

CREATE TRIGGER order_history_append_only BEFORE UPDATE OR DELETE ON order_history
	FOR EACH ROW EXECUTE FUNCTION forbid_history_change();

-- ---------------------------------------------------------------------------------------------------------------------
-- order_execution: Phần thực hiện của lệnh trong một kết quả khớp (bất biến: chỉ thêm dòng)
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE order_execution (
	id                uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID thực hiện
	trade_order_id    uuid             NOT NULL,                           -- Lệnh được thực hiện
	match_result_id   uuid             NOT NULL,                           -- Kết quả khớp
	executed_quantity numeric(18,3),                                       -- Số lượng thực hiện
	price             numeric(18,2),                                       -- Giá thực hiện
	status            varchar(40),                                         -- Trạng thái thực hiện
	executed_at       timestamptz,                                         -- Thời điểm thực hiện

	-- Kiểm toán
	created_at        timestamptz      NOT NULL DEFAULT now(),             -- Thời điểm tạo bản ghi
	created_by        varchar(36),                                         -- Người tạo bản ghi (NULL: hệ thống)

	-- Khóa
	CONSTRAINT order_execution_pk PRIMARY KEY (id),
	CONSTRAINT order_execution_trade_order_id_match_result_id_uq UNIQUE (trade_order_id, match_result_id),

	-- Khóa ngoại
	CONSTRAINT order_execution_trade_order_id_fk FOREIGN KEY (trade_order_id) REFERENCES trade_order (id),
	CONSTRAINT order_execution_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT order_execution_executed_quantity_ck CHECK (executed_quantity > 0),
	CONSTRAINT order_execution_price_ck CHECK (price > 0)
);

CREATE TRIGGER order_execution_append_only BEFORE UPDATE OR DELETE ON order_execution
	FOR EACH ROW EXECUTE FUNCTION forbid_history_change();

-- ---------------------------------------------------------------------------------------------------------------------
-- matching_session: Phiên khớp lệnh
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE matching_session (
	id                     uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID phiên
	code                   varchar(30)      NOT NULL,               -- Mã phiên
	trade_date             date             NOT NULL,               -- Ngày giao dịch
	type                   varchar(40)      NOT NULL,               -- Khung phiên trong ngày
	cutoff_at              timestamptz      NOT NULL,               -- Thời điểm đóng sổ lệnh
	scheduled_at           timestamptz      NOT NULL,               -- Thời điểm dự kiến khớp
	started_at             timestamptz,                             -- Thời điểm bắt đầu xử lý
	completed_at           timestamptz,                             -- Thời điểm hoàn tất
	status                 varchar(40)      DEFAULT 'SCHEDULED',    -- Trạng thái phiên
	failure_reason         text,                                    -- Lý do lỗi
	total_buy_orders       integer,                                 -- Tổng số lệnh mua trong snapshot
	total_sell_orders      integer,                                 -- Tổng số lệnh bán trong snapshot
	total_matched_quantity numeric(18,3),                           -- Tổng khối lượng khớp của phiên

	-- Kiểm toán
	created_at             timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by             varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at             timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by             varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT matching_session_pk PRIMARY KEY (id),
	CONSTRAINT matching_session_code_uq UNIQUE (code),
	CONSTRAINT matching_session_trade_date_type_uq UNIQUE (trade_date, type),

	-- Khóa ngoại
	CONSTRAINT matching_session_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT matching_session_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT matching_session_type_ck CHECK (type IN ('MORNING', 'MIDDAY', 'AFTERNOON')),
	CONSTRAINT matching_session_status_ck CHECK (status IN ('SCHEDULED', 'COLLECTING', 'CLOSED', 'PROCESSING', 'COMPLETED', 'FAILED')),
	CONSTRAINT matching_session_total_matched_quantity_ck CHECK (total_matched_quantity >= 0)
);

-- ---------------------------------------------------------------------------------------------------------------------
-- matching_session_order: Ảnh chụp lệnh tham gia phiên khớp (bất biến: chỉ thêm dòng)
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE matching_session_order (
	matching_session_id    uuid             NOT NULL,               -- Phiên khớp lệnh
	trade_order_id         uuid             NOT NULL,               -- Lệnh tham gia
	snapshot_quantity      numeric(18,3),                           -- Số lượng còn lại tại cut-off
	snapshot_price         numeric(18,2),                           -- Giá giới hạn tại cut-off
	snapshot_priority_time timestamptz,                             -- Thời điểm ưu tiên tại cut-off

	-- Kiểm toán
	created_at             timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by             varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)

	-- Khóa
	CONSTRAINT matching_session_order_pk PRIMARY KEY (matching_session_id, trade_order_id),

	-- Khóa ngoại
	CONSTRAINT matching_session_order_matching_session_id_fk FOREIGN KEY (matching_session_id) REFERENCES matching_session (id),
	CONSTRAINT matching_session_order_trade_order_id_fk FOREIGN KEY (trade_order_id) REFERENCES trade_order (id),
	CONSTRAINT matching_session_order_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT matching_session_order_snapshot_quantity_ck CHECK (snapshot_quantity > 0),
	CONSTRAINT matching_session_order_snapshot_price_ck CHECK (snapshot_price > 0)
);

CREATE TRIGGER matching_session_order_append_only BEFORE UPDATE OR DELETE ON matching_session_order
	FOR EACH ROW EXECUTE FUNCTION forbid_history_change();

-- ---------------------------------------------------------------------------------------------------------------------
-- match_result: Kết quả khớp giữa một lệnh mua và một lệnh bán (bất biến: chỉ thêm dòng)
-- ---------------------------------------------------------------------------------------------------------------------
CREATE SEQUENCE match_result_code_seq;

CREATE TABLE match_result (
	id                  uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID kết quả khớp
	code                varchar(30)      NOT NULL,                       -- Mã kết quả khớp
	matching_session_id uuid             NOT NULL,                       -- Phiên khớp
	buy_order_id        uuid             NOT NULL,                       -- Lệnh mua
	sell_order_id       uuid             NOT NULL,                       -- Lệnh bán
	matched_quantity    numeric(18,3),                                   -- Số lượng khớp
	clearing_price      numeric(18,2),                                   -- Giá khớp chung
	currency_unit_id    bigint,                                          -- Tiền tệ
	price_unit_id       bigint,                                          -- Đơn vị tính giá
	total_amount        numeric(18,2),                                   -- Tổng giá trị
	buyer_status        varchar(40)      DEFAULT 'PENDING',              -- Trạng thái xác nhận của Buyer
	supplier_status     varchar(40)      DEFAULT 'PENDING',              -- Trạng thái xác nhận của Supplier
	status              varchar(40)      DEFAULT 'PENDING_CONFIRMATION', -- Trạng thái kết quả khớp
	confirmation_due_at timestamptz,                                     -- Hạn xác nhận
	matched_at          timestamptz,                                     -- Thời điểm khớp
	confirmed_at        timestamptz,                                     -- Thời điểm hoàn tất xác nhận
	cancel_reason       text,                                            -- Lý do từ chối / huỷ

	-- Kiểm toán
	created_at          timestamptz      NOT NULL DEFAULT now(),         -- Thời điểm tạo bản ghi
	created_by          varchar(36),                                     -- Người tạo bản ghi (NULL: hệ thống)

	-- Khóa
	CONSTRAINT match_result_pk PRIMARY KEY (id),
	CONSTRAINT match_result_code_uq UNIQUE (code),

	-- Khóa ngoại
	CONSTRAINT match_result_matching_session_id_fk FOREIGN KEY (matching_session_id) REFERENCES matching_session (id),
	CONSTRAINT match_result_buy_order_id_fk FOREIGN KEY (buy_order_id) REFERENCES buy_order (id),
	CONSTRAINT match_result_sell_order_id_fk FOREIGN KEY (sell_order_id) REFERENCES sell_order (id),
	CONSTRAINT match_result_currency_unit_id_fk FOREIGN KEY (currency_unit_id) REFERENCES measurement_unit (id),
	CONSTRAINT match_result_price_unit_id_fk FOREIGN KEY (price_unit_id) REFERENCES measurement_unit (id),
	CONSTRAINT match_result_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT match_result_matched_quantity_ck CHECK (matched_quantity > 0),
	CONSTRAINT match_result_clearing_price_ck CHECK (clearing_price > 0),
	CONSTRAINT match_result_total_amount_ck CHECK (total_amount >= 0)
);

CREATE TRIGGER match_result_append_only BEFORE UPDATE OR DELETE ON match_result
	FOR EACH ROW EXECUTE FUNCTION forbid_history_change();


-- =====================================================================================================================
-- 7. GIAO DỊCH VÀ HỢP ĐỒNG
-- =====================================================================================================================

-- ---------------------------------------------------------------------------------------------------------------------
-- trade_transaction: Giao dịch hình thành từ một trong ba cơ chế
-- ---------------------------------------------------------------------------------------------------------------------
CREATE SEQUENCE trade_transaction_code_seq;

CREATE TABLE trade_transaction (
	id                    uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID giao dịch
	code                  varchar(30)      NOT NULL,               -- Mã giao dịch
	source_mechanism      varchar(40),                             -- Cơ chế giao dịch nguồn
	award_allocation_id   uuid,                                    -- Nguồn B3.1
	auction_allocation_id uuid,                                    -- Nguồn B3.2
	match_result_id       uuid,                                    -- Nguồn B3.3
	buyer_id              varchar(36)      NOT NULL,               -- Buyer
	supplier_id           varchar(36)      NOT NULL,               -- Supplier
	supply_lot_id         uuid             NOT NULL,               -- Supply Lot
	quantity              numeric(18,3),                           -- Số lượng giao dịch
	quantity_unit_id      bigint,                                  -- Đơn vị số lượng
	agreed_price          numeric(18,2),                           -- Đơn giá giao dịch
	price_unit_id         bigint,                                  -- Đơn vị tính giá
	currency_unit_id      bigint,                                  -- Tiền tệ
	total_amount          numeric(18,2),                           -- Tổng giá trị giao dịch
	quality_terms         text,                                    -- Điều kiện chất lượng
	delivery_terms        text             NOT NULL,               -- Điều kiện giao hàng (thời gian, địa điểm, phương thức)
	additional_terms      text,                                    -- Điều kiện bổ sung
	buyer_confirmed_at    timestamptz,                             -- Thời điểm Buyer xác nhận kết quả nguồn
	supplier_confirmed_at timestamptz,                             -- Thời điểm Supplier xác nhận kết quả nguồn
	status                varchar(40)      DEFAULT 'CONFIRMED',    -- Trạng thái giao dịch
	confirmed_at          timestamptz,                             -- Thời điểm hình thành giao dịch

	-- Kiểm toán
	created_at            timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by            varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at            timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by            varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT trade_transaction_pk PRIMARY KEY (id),
	CONSTRAINT trade_transaction_code_uq UNIQUE (code),
	CONSTRAINT trade_transaction_award_allocation_id_uq UNIQUE (award_allocation_id),
	CONSTRAINT trade_transaction_auction_allocation_id_uq UNIQUE (auction_allocation_id),
	CONSTRAINT trade_transaction_match_result_id_uq UNIQUE (match_result_id),

	-- Khóa ngoại
	CONSTRAINT trade_transaction_award_allocation_id_fk FOREIGN KEY (award_allocation_id) REFERENCES award_allocation (id),
	CONSTRAINT trade_transaction_auction_allocation_id_fk FOREIGN KEY (auction_allocation_id) REFERENCES auction_allocation (id),
	CONSTRAINT trade_transaction_match_result_id_fk FOREIGN KEY (match_result_id) REFERENCES match_result (id),
	CONSTRAINT trade_transaction_buyer_id_fk FOREIGN KEY (buyer_id) REFERENCES buyer (id),
	CONSTRAINT trade_transaction_supplier_id_fk FOREIGN KEY (supplier_id) REFERENCES supplier (id),
	CONSTRAINT trade_transaction_supply_lot_id_fk FOREIGN KEY (supply_lot_id) REFERENCES supply_lot (id),
	CONSTRAINT trade_transaction_quantity_unit_id_fk FOREIGN KEY (quantity_unit_id) REFERENCES measurement_unit (id),
	CONSTRAINT trade_transaction_price_unit_id_fk FOREIGN KEY (price_unit_id) REFERENCES measurement_unit (id),
	CONSTRAINT trade_transaction_currency_unit_id_fk FOREIGN KEY (currency_unit_id) REFERENCES measurement_unit (id),
	CONSTRAINT trade_transaction_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT trade_transaction_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT trade_transaction_source_mechanism_ck CHECK (source_mechanism IN ('BUYER_LED_PROCUREMENT', 'SUPPLIER_LED_AUCTION', 'ORDER_MATCHING')),
	CONSTRAINT trade_transaction_quantity_ck CHECK (quantity > 0),
	CONSTRAINT trade_transaction_agreed_price_ck CHECK (agreed_price > 0),
	CONSTRAINT trade_transaction_total_amount_ck CHECK (total_amount >= 0),
	CONSTRAINT trade_transaction_status_ck CHECK (status IN ('CONFIRMED'))
);

-- ---------------------------------------------------------------------------------------------------------------------
-- term_sheet: Bảng điều khoản giao dịch
-- ---------------------------------------------------------------------------------------------------------------------
CREATE SEQUENCE term_sheet_code_seq;

CREATE TABLE term_sheet (
	id                   uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID Term Sheet
	code                 varchar(30)      NOT NULL,                         -- Mã Term Sheet
	trade_transaction_id uuid             NOT NULL,                         -- Giao dịch nguồn
	current_version      integer,                                           -- Số phiên bản hiện tại
	transaction_snapshot jsonb,                                             -- Snapshot dữ liệu giao dịch cốt lõi
	additional_terms     jsonb,                                             -- Điều khoản thương mại & vận hành bổ sung
	status               varchar(40)      DEFAULT 'PENDING_SUPPLIER_INPUT', -- Trạng thái Term Sheet
	generated_at         timestamptz,                                       -- Thời điểm tạo tự động
	submitted_at         timestamptz,                                       -- Thời điểm gửi Buyer gần nhất
	confirmed_at         timestamptz,                                       -- Thời điểm Buyer xác nhận

	-- Kiểm toán
	created_at           timestamptz      NOT NULL DEFAULT now(),           -- Thời điểm tạo bản ghi
	created_by           varchar(36),                                       -- Người tạo bản ghi (NULL: hệ thống)
	updated_at           timestamptz      NOT NULL DEFAULT now(),           -- Thời điểm cập nhật gần nhất
	updated_by           varchar(36),                                       -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT term_sheet_pk PRIMARY KEY (id),
	CONSTRAINT term_sheet_code_uq UNIQUE (code),
	CONSTRAINT term_sheet_trade_transaction_id_uq UNIQUE (trade_transaction_id),

	-- Khóa ngoại
	CONSTRAINT term_sheet_trade_transaction_id_fk FOREIGN KEY (trade_transaction_id) REFERENCES trade_transaction (id),
	CONSTRAINT term_sheet_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT term_sheet_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT term_sheet_status_ck CHECK (status IN ('PENDING_SUPPLIER_INPUT', 'PENDING_BUYER_REVIEW', 'REVISION_REQUESTED', 'CONFIRMED', 'CANCELLED'))
);

-- ---------------------------------------------------------------------------------------------------------------------
-- term_sheet_version: Phiên bản bảng điều khoản (bất biến: chỉ thêm dòng)
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE term_sheet_version (
	id                   uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID phiên bản
	term_sheet_id        uuid             NOT NULL,                           -- Term Sheet
	version_no           integer          NOT NULL,                           -- Số thứ tự phiên bản
	transaction_snapshot jsonb,                                               -- Snapshot dữ liệu giao dịch tại phiên bản
	additional_terms     jsonb,                                               -- Điều khoản bổ sung của phiên bản
	change_reason        text,                                                -- Lý do / nội dung thay đổi
	status               varchar(40)      DEFAULT 'SUBMITTED',                -- Trạng thái phiên bản
	submitted_by         varchar(36),                                         -- Supplier gửi phiên bản

	-- Kiểm toán
	created_at           timestamptz      NOT NULL DEFAULT now(),             -- Thời điểm tạo bản ghi
	created_by           varchar(36),                                         -- Người tạo bản ghi (NULL: hệ thống)

	-- Khóa
	CONSTRAINT term_sheet_version_pk PRIMARY KEY (id),
	CONSTRAINT term_sheet_version_term_sheet_id_version_no_uq UNIQUE (term_sheet_id, version_no),

	-- Khóa ngoại
	CONSTRAINT term_sheet_version_term_sheet_id_fk FOREIGN KEY (term_sheet_id) REFERENCES term_sheet (id),
	CONSTRAINT term_sheet_version_submitted_by_fk FOREIGN KEY (submitted_by) REFERENCES supplier (id),
	CONSTRAINT term_sheet_version_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT term_sheet_version_status_ck CHECK (status IN ('SUBMITTED', 'SUPERSEDED', 'CONFIRMED'))
);

CREATE TRIGGER term_sheet_version_append_only BEFORE UPDATE OR DELETE ON term_sheet_version
	FOR EACH ROW EXECUTE FUNCTION forbid_history_change();

-- ---------------------------------------------------------------------------------------------------------------------
-- term_sheet_review: Lượt Buyer đánh giá bảng điều khoản (bất biến: chỉ thêm dòng)
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE term_sheet_review (
	id                    uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID lượt đánh giá
	term_sheet_version_id uuid             NOT NULL,                           -- Phiên bản được đánh giá
	term_sheet_id         uuid             NOT NULL,                           -- Term Sheet
	reviewed_by           varchar(36),                                         -- Buyer đánh giá
	result                varchar(40)      NOT NULL,                           -- Kết quả đánh giá
	comment               text,                                                -- Nội dung nhận xét / yêu cầu chỉnh sửa
	reviewed_at           timestamptz,                                         -- Thời điểm đánh giá

	-- Kiểm toán
	created_at            timestamptz      NOT NULL DEFAULT now(),             -- Thời điểm tạo bản ghi
	created_by            varchar(36),                                         -- Người tạo bản ghi (NULL: hệ thống)

	-- Khóa
	CONSTRAINT term_sheet_review_pk PRIMARY KEY (id),

	-- Khóa ngoại
	CONSTRAINT term_sheet_review_term_sheet_version_id_fk FOREIGN KEY (term_sheet_version_id) REFERENCES term_sheet_version (id),
	CONSTRAINT term_sheet_review_term_sheet_id_fk FOREIGN KEY (term_sheet_id) REFERENCES term_sheet (id),
	CONSTRAINT term_sheet_review_reviewed_by_fk FOREIGN KEY (reviewed_by) REFERENCES buyer (id),
	CONSTRAINT term_sheet_review_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT term_sheet_review_result_ck CHECK (result IN ('CONFIRMED', 'REVISION_REQUESTED'))
);

CREATE TRIGGER term_sheet_review_append_only BEFORE UPDATE OR DELETE ON term_sheet_review
	FOR EACH ROW EXECUTE FUNCTION forbid_history_change();

-- ---------------------------------------------------------------------------------------------------------------------
-- contract: Hợp đồng
-- ---------------------------------------------------------------------------------------------------------------------
CREATE SEQUENCE contract_code_seq;

CREATE TABLE contract (
	id                    uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID hợp đồng
	code                  varchar(30)      NOT NULL,                           -- Mã hợp đồng
	term_sheet_version_id uuid             NOT NULL,                           -- Phiên bản Term Sheet căn cứ
	term_sheet_id         uuid             NOT NULL,                           -- Term Sheet nguồn
	trade_transaction_id  uuid             NOT NULL,                           -- Giao dịch liên quan
	type                  varchar(50)      NOT NULL DEFAULT 'SPOT_SUPPLY_CONTRACT', -- Loại hợp đồng
	file_url              varchar(1000)    NOT NULL,                           -- Đường dẫn tệp hợp đồng kết xuất
	effective_date        date             NOT NULL,                           -- Ngày bắt đầu hiệu lực
	expiry_date           date             NOT NULL,                           -- Ngày hết hạn hiệu lực
	status                varchar(40)      DEFAULT 'PENDING_REVIEW',           -- Trạng thái hợp đồng
	activated_at          timestamptz,                                         -- Thời điểm hợp đồng có hiệu lực

	-- Kiểm toán
	created_at            timestamptz      NOT NULL DEFAULT now(),             -- Thời điểm tạo bản ghi
	created_by            varchar(36),                                         -- Người tạo bản ghi (NULL: hệ thống)
	updated_at            timestamptz      NOT NULL DEFAULT now(),             -- Thời điểm cập nhật gần nhất
	updated_by            varchar(36),                                         -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT contract_pk PRIMARY KEY (id),
	CONSTRAINT contract_code_uq UNIQUE (code),
	CONSTRAINT contract_term_sheet_version_id_uq UNIQUE (term_sheet_version_id),
	CONSTRAINT contract_term_sheet_id_uq UNIQUE (term_sheet_id),
	CONSTRAINT contract_trade_transaction_id_uq UNIQUE (trade_transaction_id),

	-- Khóa ngoại
	CONSTRAINT contract_term_sheet_version_id_fk FOREIGN KEY (term_sheet_version_id) REFERENCES term_sheet_version (id),
	CONSTRAINT contract_term_sheet_id_fk FOREIGN KEY (term_sheet_id) REFERENCES term_sheet (id),
	CONSTRAINT contract_trade_transaction_id_fk FOREIGN KEY (trade_transaction_id) REFERENCES trade_transaction (id),
	CONSTRAINT contract_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT contract_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT contract_status_ck CHECK (status IN ('PENDING_REVIEW', 'PENDING_SIGNING', 'PARTIALLY_SIGNED', 'ACTIVE', 'EXPIRED', 'TERMINATED', 'CANCELLED'))
);

-- ---------------------------------------------------------------------------------------------------------------------
-- contract_signing: Xác nhận ký hợp đồng của từng bên
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE contract_signing (
	id                  uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID bản ghi xác nhận ký kết
	contract_id         uuid             NOT NULL,                        -- Hợp đồng
	party_role          varchar(40)      NOT NULL,                        -- Vai trò bên xác nhận
	signed_by           varchar(36),                                      -- Người thực hiện xác nhận
	method              varchar(40)      DEFAULT 'PLATFORM_CONFIRMATION', -- Phương thức xác nhận
	signed_document_url varchar(1000),                                    -- Đường dẫn tài liệu đính kèm
	status              varchar(40)      DEFAULT 'PENDING',               -- Trạng thái xác nhận ký kết
	signed_at           timestamptz,                                      -- Thời điểm bấm xác nhận
	confirmed_at        timestamptz,                                      -- Thời điểm hoàn tất xác nhận

	-- Kiểm toán
	created_at          timestamptz      NOT NULL DEFAULT now(),          -- Thời điểm tạo bản ghi
	created_by          varchar(36),                                      -- Người tạo bản ghi (NULL: hệ thống)
	updated_at          timestamptz      NOT NULL DEFAULT now(),          -- Thời điểm cập nhật gần nhất
	updated_by          varchar(36),                                      -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT contract_signing_pk PRIMARY KEY (id),
	CONSTRAINT contract_signing_contract_id_party_role_uq UNIQUE (contract_id, party_role),

	-- Khóa ngoại
	CONSTRAINT contract_signing_contract_id_fk FOREIGN KEY (contract_id) REFERENCES contract (id),
	CONSTRAINT contract_signing_signed_by_fk FOREIGN KEY (signed_by) REFERENCES app_user (id),
	CONSTRAINT contract_signing_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT contract_signing_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT contract_signing_party_role_ck CHECK (party_role IN ('BUYER', 'SUPPLIER')),
	CONSTRAINT contract_signing_method_ck CHECK (method IN ('PLATFORM_CONFIRMATION')),
	CONSTRAINT contract_signing_status_ck CHECK (status IN ('PENDING', 'SIGNED', 'REJECTED'))
);

-- ---------------------------------------------------------------------------------------------------------------------
-- contract_amendment: Phụ lục sửa đổi hợp đồng
-- ---------------------------------------------------------------------------------------------------------------------
CREATE SEQUENCE contract_amendment_code_seq;

CREATE TABLE contract_amendment (
	id           uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID phụ lục
	code         varchar(30)      NOT NULL,                   -- Mã phụ lục
	contract_id  uuid             NOT NULL,                   -- Hợp đồng chính
	description  text             NOT NULL,                   -- Nội dung & lý do sửa đổi
	document_url varchar(1000),                               -- Đường dẫn tài liệu phụ lục
	status       varchar(40)      DEFAULT 'PENDING_APPROVAL', -- Trạng thái phụ lục
	approved_at  timestamptz,                                 -- Thời điểm hai bên xác nhận phụ lục

	-- Kiểm toán
	created_at   timestamptz      NOT NULL DEFAULT now(),     -- Thời điểm tạo bản ghi
	created_by   varchar(36),                                 -- Người tạo bản ghi (NULL: hệ thống)
	updated_at   timestamptz      NOT NULL DEFAULT now(),     -- Thời điểm cập nhật gần nhất
	updated_by   varchar(36),                                 -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT contract_amendment_pk PRIMARY KEY (id),
	CONSTRAINT contract_amendment_code_uq UNIQUE (code),

	-- Khóa ngoại
	CONSTRAINT contract_amendment_contract_id_fk FOREIGN KEY (contract_id) REFERENCES contract (id),
	CONSTRAINT contract_amendment_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT contract_amendment_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT contract_amendment_status_ck CHECK (status IN ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'CANCELLED'))
);


-- =====================================================================================================================
-- 8. VẬN CHUYỂN
-- =====================================================================================================================

-- ---------------------------------------------------------------------------------------------------------------------
-- transportation_plan: Kế hoạch vận chuyển
-- ---------------------------------------------------------------------------------------------------------------------
CREATE SEQUENCE transportation_plan_code_seq;

CREATE TABLE transportation_plan (
	id                     uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID kế hoạch vận chuyển
	code                   varchar(30)      NOT NULL,               -- Mã kế hoạch vận chuyển
	trade_transaction_id   uuid             NOT NULL,               -- Giao dịch liên quan
	supply_lot_id          uuid             NOT NULL,               -- Lô hàng vận chuyển
	responsible_party      varchar(40)      NOT NULL,               -- Bên chịu trách nhiệm tổ chức vận chuyển
	cost_responsible_party varchar(40)      NOT NULL,               -- Bên chịu chi phí vận chuyển
	planned_quantity       numeric(18,3)    NOT NULL,               -- Số lượng dự kiến vận chuyển
	quantity_unit_id       bigint,                                  -- Đơn vị số lượng
	transport_method       varchar(40)      NOT NULL,               -- Phương thức vận tải
	pickup_location        varchar(500)     NOT NULL,               -- Địa điểm lấy hàng
	delivery_location      varchar(500)     NOT NULL,               -- Địa điểm giao hàng
	planned_pickup_at      timestamptz      NOT NULL,               -- Thời gian dự kiến lấy hàng
	planned_delivery_at    timestamptz      NOT NULL,               -- Thời gian dự kiến giao hàng
	vehicle_requirements   text,                                    -- Yêu cầu về phương tiện, tải trọng, bảo quản
	packaging_requirements text,                                    -- Yêu cầu đóng gói và bảo quản
	note                   text,                                    -- Ghi chú bổ sung
	revision_comment       text,                                    -- Lý do / nội dung yêu cầu điều chỉnh
	status                 varchar(40)      DEFAULT 'DRAFT',        -- Trạng thái kế hoạch
	confirmed_by           varchar(36),                             -- Người xác nhận kế hoạch
	confirmed_at           timestamptz,                             -- Thời điểm xác nhận

	-- Kiểm toán
	created_at             timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by             varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at             timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by             varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT transportation_plan_pk PRIMARY KEY (id),
	CONSTRAINT transportation_plan_code_uq UNIQUE (code),

	-- Khóa ngoại
	CONSTRAINT transportation_plan_trade_transaction_id_fk FOREIGN KEY (trade_transaction_id) REFERENCES trade_transaction (id),
	CONSTRAINT transportation_plan_supply_lot_id_fk FOREIGN KEY (supply_lot_id) REFERENCES supply_lot (id),
	CONSTRAINT transportation_plan_quantity_unit_id_fk FOREIGN KEY (quantity_unit_id) REFERENCES measurement_unit (id),
	CONSTRAINT transportation_plan_confirmed_by_fk FOREIGN KEY (confirmed_by) REFERENCES app_user (id),
	CONSTRAINT transportation_plan_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT transportation_plan_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT transportation_plan_responsible_party_ck CHECK (responsible_party IN ('SUPPLIER', 'BUYER', 'THIRD_PARTY')),
	CONSTRAINT transportation_plan_cost_responsible_party_ck CHECK (cost_responsible_party IN ('SUPPLIER', 'BUYER', 'SHARED')),
	CONSTRAINT transportation_plan_planned_quantity_ck CHECK (planned_quantity > 0),
	CONSTRAINT transportation_plan_transport_method_ck CHECK (transport_method IN ('ROAD', 'WATERWAY', 'RAIL', 'AIR', 'MULTIMODAL', 'OTHER')),
	CONSTRAINT transportation_plan_status_ck CHECK (status IN ('DRAFT', 'PENDING_CONFIRMATION', 'REVISION_REQUESTED', 'CONFIRMED', 'CANCELLED'))
);

-- ---------------------------------------------------------------------------------------------------------------------
-- logistics_partner: Danh bạ đơn vị vận tải
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE logistics_partner (
	id                 uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID đơn vị vận tải
	code               varchar(30)      NOT NULL,               -- Mã đơn vị vận tải
	business_name      varchar(255)     NOT NULL,               -- Tên doanh nghiệp / đơn vị vận tải
	business_reg_no    varchar(30),                             -- Mã số đăng ký doanh nghiệp
	business_address   varchar(500),                            -- Địa chỉ doanh nghiệp
	description        text,                                    -- Mô tả tổng quan dịch vụ
	contact_name       varchar(150),                            -- Tên người liên hệ
	contact_phone      varchar(20),                             -- Số điện thoại liên hệ
	contact_email      varchar(254),                            -- Email liên hệ
	website            varchar(255),                            -- Website chính thức
	information_source text,                                    -- Nguồn thu thập thông tin
	last_verified_at   timestamptz,                             -- Thời điểm kiểm tra thông tin gần nhất
	status             varchar(40)      DEFAULT 'DRAFT',        -- Trạng thái hiển thị trên danh bạ

	-- Kiểm toán
	created_at         timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by         varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at         timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by         varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT logistics_partner_pk PRIMARY KEY (id),
	CONSTRAINT logistics_partner_code_uq UNIQUE (code),

	-- Khóa ngoại
	CONSTRAINT logistics_partner_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT logistics_partner_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT logistics_partner_status_ck CHECK (status IN ('DRAFT', 'PUBLISHED', 'INACTIVE', 'ARCHIVED'))
);

-- ---------------------------------------------------------------------------------------------------------------------
-- logistics_service_capability: Năng lực dịch vụ của đơn vị vận tải
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE logistics_service_capability (
	id                        uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID năng lực dịch vụ
	logistics_partner_id      uuid             NOT NULL,                           -- Đơn vị vận tải
	transport_method          varchar(40)      NOT NULL,                           -- Phương thức vận tải
	vehicle_capacity_range    varchar(100),                                        -- Khoảng tải trọng / sức chứa
	is_temperature_controlled boolean          NOT NULL DEFAULT FALSE,             -- Hỗ trợ kiểm soát nhiệt độ (xe lạnh)
	description               text,                                                -- Mô tả chi tiết khả năng phục vụ

	-- Kiểm toán
	created_at                timestamptz      NOT NULL DEFAULT now(),             -- Thời điểm tạo bản ghi
	created_by                varchar(36),                                         -- Người tạo bản ghi (NULL: hệ thống)
	updated_at                timestamptz      NOT NULL DEFAULT now(),             -- Thời điểm cập nhật gần nhất
	updated_by                varchar(36),                                         -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT logistics_service_capability_pk PRIMARY KEY (id),
	CONSTRAINT logi_serv_capa_logi_part_id_tran_meth_uq UNIQUE (logistics_partner_id, transport_method),

	-- Khóa ngoại
	CONSTRAINT logistics_service_capability_logistics_partner_id_fk FOREIGN KEY (logistics_partner_id) REFERENCES logistics_partner (id),
	CONSTRAINT logistics_service_capability_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT logistics_service_capability_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT logistics_service_capability_transport_method_ck CHECK (transport_method IN ('ROAD', 'WATERWAY', 'RAIL', 'AIR', 'MULTIMODAL', 'OTHER'))
);

-- ---------------------------------------------------------------------------------------------------------------------
-- capability_vehicle_type: Loại phương tiện của năng lực dịch vụ
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE capability_vehicle_type (
	logistics_service_capability_id uuid             NOT NULL,               -- Năng lực vận tải
	vehicle_type                    varchar(30)      NOT NULL,               -- Loại phương tiện

	-- Kiểm toán
	created_at                      timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by                      varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at                      timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by                      varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT capability_vehicle_type_pk PRIMARY KEY (logistics_service_capability_id, vehicle_type),

	-- Khóa ngoại
	CONSTRAINT capability_vehicle_type_logistics_service_capability_id_fk FOREIGN KEY (logistics_service_capability_id) REFERENCES logistics_service_capability (id),
	CONSTRAINT capability_vehicle_type_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT capability_vehicle_type_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id)
);

-- ---------------------------------------------------------------------------------------------------------------------
-- capability_cargo_category: Nhóm hàng phục vụ của năng lực dịch vụ
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE capability_cargo_category (
	logistics_service_capability_id uuid             NOT NULL,               -- Năng lực vận tải
	cargo_category                  varchar(30)      NOT NULL,               -- Nhóm hàng hóa phục vụ

	-- Kiểm toán
	created_at                      timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by                      varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at                      timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by                      varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT capability_cargo_category_pk PRIMARY KEY (logistics_service_capability_id, cargo_category),

	-- Khóa ngoại
	CONSTRAINT capability_cargo_category_logistics_service_capability_id_fk FOREIGN KEY (logistics_service_capability_id) REFERENCES logistics_service_capability (id),
	CONSTRAINT capability_cargo_category_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT capability_cargo_category_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id)
);

-- ---------------------------------------------------------------------------------------------------------------------
-- capability_service_region: Tỉnh/thành phục vụ của năng lực dịch vụ
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE capability_service_region (
	logistics_service_capability_id uuid             NOT NULL,               -- Năng lực vận tải
	province                        varchar(30)      NOT NULL,               -- Tỉnh/thành phố phục vụ

	-- Kiểm toán
	created_at                      timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by                      varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at                      timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by                      varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT capability_service_region_pk PRIMARY KEY (logistics_service_capability_id, province),

	-- Khóa ngoại
	CONSTRAINT capability_service_region_logistics_service_capability_id_fk FOREIGN KEY (logistics_service_capability_id) REFERENCES logistics_service_capability (id),
	CONSTRAINT capability_service_region_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT capability_service_region_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id)
);

-- ---------------------------------------------------------------------------------------------------------------------
-- shipment_tracking: Theo dõi chuyến hàng
-- ---------------------------------------------------------------------------------------------------------------------
CREATE SEQUENCE shipment_tracking_code_seq;

CREATE TABLE shipment_tracking (
	id                        uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID phiên theo dõi
	code                      varchar(30)      NOT NULL,               -- Mã tham chiếu chuyến hàng
	transportation_plan_id    uuid             NOT NULL,               -- Kế hoạch vận chuyển
	trade_transaction_id      uuid             NOT NULL,               -- Giao dịch liên quan
	pickup_location           varchar(500)     NOT NULL,               -- Địa điểm xuất phát thực tế
	arrival_location          varchar(500),                            -- Địa điểm đến thực tế
	transport_provider_name   varchar(255),                            -- Tên đơn vị vận tải thực hiện
	vehicle_information       varchar(255),                            -- Thông tin phương tiện / biển số / tài xế
	departed_at               timestamptz      NOT NULL,               -- Thời gian khởi hành thực tế
	estimated_arrival_at      timestamptz,                             -- Thời gian đến dự kiến hiện tại (ETA)
	arrived_at                timestamptz,                             -- Thời gian đến thực tế
	reported_arrived_quantity numeric(18,3),                           -- Số lượng thông báo đã chở đến nơi
	departure_note            text,                                    -- Ghi chú ban đầu lúc khởi hành
	completion_note           text,                                    -- Ghi chú khi hoàn tất vận chuyển
	status                    varchar(40)      DEFAULT 'IN_TRANSIT',   -- Trạng thái hiện tại của chuyến hàng

	-- Kiểm toán
	created_at                timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by                varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at                timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by                varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT shipment_tracking_pk PRIMARY KEY (id),
	CONSTRAINT shipment_tracking_code_uq UNIQUE (code),
	CONSTRAINT shipment_tracking_transportation_plan_id_uq UNIQUE (transportation_plan_id),

	-- Khóa ngoại
	CONSTRAINT shipment_tracking_transportation_plan_id_fk FOREIGN KEY (transportation_plan_id) REFERENCES transportation_plan (id),
	CONSTRAINT shipment_tracking_trade_transaction_id_fk FOREIGN KEY (trade_transaction_id) REFERENCES trade_transaction (id),
	CONSTRAINT shipment_tracking_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT shipment_tracking_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT shipment_tracking_reported_arrived_quantity_ck CHECK (reported_arrived_quantity > 0)
);

-- ---------------------------------------------------------------------------------------------------------------------
-- transportation_event: Sự kiện tiến độ chuyến hàng (bất biến: chỉ thêm dòng)
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE transportation_event (
	id                   bigserial        NOT NULL,               -- ID sự kiện
	shipment_tracking_id uuid             NOT NULL,               -- Phiên theo dõi chuyến hàng
	type                 varchar(40)      NOT NULL,               -- Loại sự kiện tiến độ
	description          text             NOT NULL,               -- Nội dung mô tả sự kiện
	occurred_at          timestamptz      NOT NULL,               -- Thời điểm sự kiện xảy ra
	location_description varchar(500),                            -- Địa điểm liên quan
	reported_by          varchar(36),                             -- Người cập nhật sự kiện

	-- Kiểm toán
	created_at           timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by           varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)

	-- Khóa
	CONSTRAINT transportation_event_pk PRIMARY KEY (id),

	-- Khóa ngoại
	CONSTRAINT transportation_event_shipment_tracking_id_fk FOREIGN KEY (shipment_tracking_id) REFERENCES shipment_tracking (id),
	CONSTRAINT transportation_event_reported_by_fk FOREIGN KEY (reported_by) REFERENCES app_user (id),
	CONSTRAINT transportation_event_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT transportation_event_type_ck CHECK (type IN ('DEPARTED', 'IN_TRANSIT', 'STOPPED', 'DELAYED', 'ETA_UPDATED', 'ARRIVED', 'NOTE'))
);

CREATE TRIGGER transportation_event_append_only BEFORE UPDATE OR DELETE ON transportation_event
	FOR EACH ROW EXECUTE FUNCTION forbid_history_change();

-- ---------------------------------------------------------------------------------------------------------------------
-- transportation_incident: Sự cố vận chuyển
-- ---------------------------------------------------------------------------------------------------------------------
CREATE SEQUENCE transportation_incident_code_seq;

CREATE TABLE transportation_incident (
	id                   uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID sự cố
	code                 varchar(30)      NOT NULL,               -- Mã sự cố
	shipment_tracking_id uuid             NOT NULL,               -- Chuyến hàng bị ảnh hưởng
	type                 varchar(40)      NOT NULL,               -- Loại sự cố
	description          text             NOT NULL,               -- Mô tả chi tiết sự cố
	impact_level         varchar(40)      NOT NULL,               -- Mức độ ảnh hưởng
	status               varchar(40)      DEFAULT 'OPEN',         -- Trạng thái xử lý sự cố
	reported_by          varchar(36),                             -- Người ghi nhận sự cố
	reported_at          timestamptz,                             -- Thời điểm ghi nhận sự cố
	assignee_id          varchar(36),                             -- Người phụ trách phối hợp xử lý
	resolved_at          timestamptz,                             -- Thời điểm giải quyết sự cố
	resolution_note      text,                                    -- Phương án và kết quả xử lý

	-- Kiểm toán
	created_at           timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by           varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at           timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by           varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT transportation_incident_pk PRIMARY KEY (id),
	CONSTRAINT transportation_incident_code_uq UNIQUE (code),

	-- Khóa ngoại
	CONSTRAINT transportation_incident_shipment_tracking_id_fk FOREIGN KEY (shipment_tracking_id) REFERENCES shipment_tracking (id),
	CONSTRAINT transportation_incident_reported_by_fk FOREIGN KEY (reported_by) REFERENCES app_user (id),
	CONSTRAINT transportation_incident_assignee_id_fk FOREIGN KEY (assignee_id) REFERENCES app_user (id),
	CONSTRAINT transportation_incident_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT transportation_incident_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT transportation_incident_type_ck CHECK (type IN ('DELIVERY_DELAY', 'VEHICLE_BREAKDOWN', 'CARGO_DAMAGE', 'TEMPERATURE_ISSUE', 'ROUTE_DISRUPTION', 'OTHER')),
	CONSTRAINT transportation_incident_impact_level_ck CHECK (impact_level IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
	CONSTRAINT transportation_incident_status_ck CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'CANCELLED'))
);

-- ---------------------------------------------------------------------------------------------------------------------
-- incident_evidence: Bằng chứng sự cố
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE incident_evidence (
	id                         uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID bằng chứng
	transportation_incident_id uuid             NOT NULL,               -- Sự cố liên quan
	file_name                  varchar(255)     NOT NULL,               -- Tên tệp tài liệu
	file_url                   varchar(1000)    NOT NULL,               -- Đường dẫn lưu trữ tệp
	file_type                  varchar(40)      NOT NULL,               -- Loại tài liệu
	description                text,                                    -- Mô tả tài liệu bằng chứng
	uploaded_by                varchar(36),                             -- Người tải lên
	uploaded_at                timestamptz,                             -- Thời điểm tải lên

	-- Kiểm toán
	created_at                 timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by                 varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at                 timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by                 varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT incident_evidence_pk PRIMARY KEY (id),

	-- Khóa ngoại
	CONSTRAINT incident_evidence_transportation_incident_id_fk FOREIGN KEY (transportation_incident_id) REFERENCES transportation_incident (id),
	CONSTRAINT incident_evidence_uploaded_by_fk FOREIGN KEY (uploaded_by) REFERENCES app_user (id),
	CONSTRAINT incident_evidence_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT incident_evidence_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT incident_evidence_file_type_ck CHECK (file_type IN ('IMAGE', 'VIDEO', 'DOCUMENT', 'OTHER'))
);


-- =====================================================================================================================
-- 9. GIAO NHẬN VÀ NGHIỆM THU
-- =====================================================================================================================

-- ---------------------------------------------------------------------------------------------------------------------
-- acceptance_criteria: Tiêu chí nghiệm thu của giao dịch
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE acceptance_criteria (
	id                   uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID tiêu chí kiểm tra
	trade_transaction_id uuid             NOT NULL,               -- Giao dịch liên quan
	category             varchar(40)      NOT NULL,               -- Nhóm tiêu chí
	name                 varchar(200)     NOT NULL,               -- Tên tiêu chí kiểm tra
	description          text,                                    -- Mô tả chi tiết tiêu chí
	expected_value       varchar(300)     NOT NULL,               -- Giá trị / yêu cầu đã thống nhất
	unit_id              bigint,                                  -- Đơn vị tính của chỉ tiêu
	is_mandatory         boolean          NOT NULL DEFAULT TRUE,  -- Tiêu chí bắt buộc
	observed_value       varchar(300),                            -- Giá trị / tình trạng thực tế khi kiểm tra
	is_passed            boolean,                                 -- Kết quả đánh giá tiêu chí

	-- Kiểm toán
	created_at           timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by           varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at           timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by           varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT acceptance_criteria_pk PRIMARY KEY (id),

	-- Khóa ngoại
	CONSTRAINT acceptance_criteria_trade_transaction_id_fk FOREIGN KEY (trade_transaction_id) REFERENCES trade_transaction (id),
	CONSTRAINT acceptance_criteria_unit_id_fk FOREIGN KEY (unit_id) REFERENCES measurement_unit (id),
	CONSTRAINT acceptance_criteria_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT acceptance_criteria_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT acceptance_criteria_category_ck CHECK (category IN ('PRODUCT_IDENTITY', 'QUANTITY', 'PACKAGING', 'APPEARANCE', 'QUALITY', 'STORAGE_CONDITION', 'OTHER'))
);

-- ---------------------------------------------------------------------------------------------------------------------
-- delivery_record: Lần giao nhận hàng
-- ---------------------------------------------------------------------------------------------------------------------
CREATE SEQUENCE delivery_record_code_seq;

CREATE TABLE delivery_record (
	id                   uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID lần giao nhận
	code                 varchar(30)      NOT NULL,                           -- Mã lần giao nhận
	shipment_tracking_id uuid             NOT NULL,                           -- Chuyến hàng được tiếp nhận
	trade_transaction_id uuid             NOT NULL,                           -- Giao dịch liên quan
	arrived_at           timestamptz      NOT NULL,                           -- Thời gian phương tiện đến thực tế
	delivered_at         timestamptz      NOT NULL,                           -- Thời gian Buyer thực tế tiếp nhận (`Received Time`)
	receiving_location   varchar(500)     NOT NULL,                           -- Địa điểm tiếp nhận thực tế
	received_by          varchar(36),                                         -- Tài khoản Buyer ghi nhận tiếp nhận
	receiver_name        varchar(200)     NOT NULL,                           -- Họ tên người đại diện Buyer nhận hàng
	delivered_quantity   numeric(18,3)    NOT NULL,                           -- Số lượng thực tế được bàn giao (`Received Quantity`)
	quantity_unit_id     bigint           NOT NULL,                           -- Đơn vị tính
	status               varchar(40)      DEFAULT 'RECEIVED_PENDING_INSPECTION', -- Trạng thái giao nhận
	note                 text,                                                -- Ghi chú tiếp nhận
	confirmed_at         timestamptz,                                         -- Thời điểm xác nhận kết quả giao nhận cuối cùng

	-- Kiểm toán
	created_at           timestamptz      NOT NULL DEFAULT now(),             -- Thời điểm tạo bản ghi
	created_by           varchar(36),                                         -- Người tạo bản ghi (NULL: hệ thống)
	updated_at           timestamptz      NOT NULL DEFAULT now(),             -- Thời điểm cập nhật gần nhất
	updated_by           varchar(36),                                         -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT delivery_record_pk PRIMARY KEY (id),
	CONSTRAINT delivery_record_code_uq UNIQUE (code),
	CONSTRAINT delivery_record_shipment_tracking_id_uq UNIQUE (shipment_tracking_id),

	-- Khóa ngoại
	CONSTRAINT delivery_record_shipment_tracking_id_fk FOREIGN KEY (shipment_tracking_id) REFERENCES shipment_tracking (id),
	CONSTRAINT delivery_record_trade_transaction_id_fk FOREIGN KEY (trade_transaction_id) REFERENCES trade_transaction (id),
	CONSTRAINT delivery_record_received_by_fk FOREIGN KEY (received_by) REFERENCES app_user (id),
	CONSTRAINT delivery_record_quantity_unit_id_fk FOREIGN KEY (quantity_unit_id) REFERENCES measurement_unit (id),
	CONSTRAINT delivery_record_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT delivery_record_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT delivery_record_delivered_quantity_ck CHECK (delivered_quantity > 0),
	CONSTRAINT delivery_record_status_ck CHECK (status IN ('RECEIVED_PENDING_INSPECTION', 'INSPECTED', 'DISCREPANCY_PROCESSING', 'CONFIRMED', 'CONFIRMED_WITH_DISPUTE'))
);

-- ---------------------------------------------------------------------------------------------------------------------
-- acceptance_record: Bản ghi nghiệm thu
-- ---------------------------------------------------------------------------------------------------------------------
CREATE SEQUENCE acceptance_record_code_seq;

CREATE TABLE acceptance_record (
	id                 uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID bản ghi nghiệm thu
	code               varchar(30)      NOT NULL,               -- Mã bản ghi nghiệm thu
	delivery_record_id uuid             NOT NULL,               -- Lần giao nhận liên quan
	inspected_by       varchar(36),                             -- Tài khoản Buyer ghi nhận nghiệm thu
	inspector_name     varchar(200)     NOT NULL,               -- Người / đơn vị thực hiện kiểm tra
	inspected_at       timestamptz      NOT NULL,               -- Thời điểm hoàn tất kiểm tra
	result             varchar(40)      NOT NULL,               -- Kết quả nghiệm thu
	accepted_quantity  numeric(18,3)    NOT NULL,               -- Số lượng được chấp nhận
	rejected_quantity  numeric(18,3)    NOT NULL,               -- Số lượng không được chấp nhận
	quantity_unit_id   bigint           NOT NULL,               -- Đơn vị tính
	rejection_reason   text,                                    -- Lý do từ chối / không đạt yêu cầu
	inspection_note    text,                                    -- Ghi chú chi tiết kết quả kiểm tra

	-- Kiểm toán
	created_at         timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by         varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at         timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by         varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT acceptance_record_pk PRIMARY KEY (id),
	CONSTRAINT acceptance_record_code_uq UNIQUE (code),
	CONSTRAINT acceptance_record_delivery_record_id_uq UNIQUE (delivery_record_id),

	-- Khóa ngoại
	CONSTRAINT acceptance_record_delivery_record_id_fk FOREIGN KEY (delivery_record_id) REFERENCES delivery_record (id),
	CONSTRAINT acceptance_record_inspected_by_fk FOREIGN KEY (inspected_by) REFERENCES app_user (id),
	CONSTRAINT acceptance_record_quantity_unit_id_fk FOREIGN KEY (quantity_unit_id) REFERENCES measurement_unit (id),
	CONSTRAINT acceptance_record_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT acceptance_record_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT acceptance_record_result_ck CHECK (result IN ('FULLY_ACCEPTED', 'PARTIALLY_ACCEPTED', 'REJECTED')),
	CONSTRAINT acceptance_record_accepted_quantity_ck CHECK (accepted_quantity >= 0),
	CONSTRAINT acceptance_record_rejected_quantity_ck CHECK (rejected_quantity >= 0)
);

-- ---------------------------------------------------------------------------------------------------------------------
-- delivery_discrepancy: Sai lệch khi nghiệm thu
-- ---------------------------------------------------------------------------------------------------------------------
CREATE SEQUENCE delivery_discrepancy_code_seq;

CREATE TABLE delivery_discrepancy (
	id                       uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID sai lệch
	code                     varchar(30)      NOT NULL,               -- Mã sai lệch
	acceptance_record_id     uuid             NOT NULL,               -- Bản ghi nghiệm thu liên quan
	type                     varchar(40)      NOT NULL,               -- Loại sai lệch
	description              text             NOT NULL,               -- Mô tả chi tiết sai lệch
	affected_quantity        numeric(18,3),                           -- Số lượng hàng hóa bị ảnh hưởng
	quantity_unit_id         bigint,                                  -- Đơn vị tính
	impact_level             varchar(40)      NOT NULL,               -- Mức độ ảnh hưởng
	proposed_resolution_type varchar(40),                             -- Phương án xử lý đề xuất
	supplier_response        text,                                    -- Nội dung phản hồi của Supplier
	agreed_resolution_type   varchar(40),                             -- Phương án xử lý đã thống nhất
	resolution_note          text,                                    -- Chi tiết nội dung xử lý / ghi chú tranh chấp
	status                   varchar(40)      DEFAULT 'OPEN',         -- Trạng thái xử lý sai lệch
	reported_by              varchar(36),                             -- Người ghi nhận sai lệch
	reported_at              timestamptz,                             -- Thời điểm ghi nhận sai lệch
	resolved_at              timestamptz,                             -- Thời điểm thống nhất giải quyết

	-- Kiểm toán
	created_at               timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by               varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at               timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by               varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT delivery_discrepancy_pk PRIMARY KEY (id),
	CONSTRAINT delivery_discrepancy_code_uq UNIQUE (code),

	-- Khóa ngoại
	CONSTRAINT delivery_discrepancy_acceptance_record_id_fk FOREIGN KEY (acceptance_record_id) REFERENCES acceptance_record (id),
	CONSTRAINT delivery_discrepancy_quantity_unit_id_fk FOREIGN KEY (quantity_unit_id) REFERENCES measurement_unit (id),
	CONSTRAINT delivery_discrepancy_reported_by_fk FOREIGN KEY (reported_by) REFERENCES app_user (id),
	CONSTRAINT delivery_discrepancy_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT delivery_discrepancy_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT delivery_discrepancy_type_ck CHECK (type IN ('QUANTITY_DISCREPANCY', 'PRODUCT_DISCREPANCY', 'QUALITY_DEFECT', 'PACKAGING_DEFECT', 'DELIVERY_CONDITION_ISSUE', 'OTHER')),
	CONSTRAINT delivery_discrepancy_affected_quantity_ck CHECK (affected_quantity > 0),
	CONSTRAINT delivery_discrepancy_impact_level_ck CHECK (impact_level IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
	CONSTRAINT delivery_discrepancy_status_ck CHECK (status IN ('OPEN', 'UNDER_REVIEW', 'NEGOTIATING', 'RESOLVED', 'CLOSED', 'DISPUTED'))
);

-- ---------------------------------------------------------------------------------------------------------------------
-- delivery_evidence: Bằng chứng giao nhận và nghiệm thu
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE delivery_evidence (
	id                      uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID bằng chứng
	delivery_record_id      uuid,                                    -- Lần giao nhận liên quan
	acceptance_record_id    uuid,                                    -- Bản ghi nghiệm thu liên quan
	delivery_discrepancy_id uuid,                                    -- Sai lệch liên quan
	category                varchar(40)      NOT NULL,               -- Phân loại bằng chứng
	file_name               varchar(255)     NOT NULL,               -- Tên tệp tài liệu
	file_url                varchar(1000)    NOT NULL,               -- Đường dẫn lưu trữ tệp
	file_type               varchar(40)      NOT NULL,               -- Định dạng tệp
	description             varchar(500),                            -- Mô tả tài liệu bằng chứng
	uploaded_by             varchar(36),                             -- Người tải lên
	uploaded_at             timestamptz,                             -- Thời điểm tải lên

	-- Kiểm toán
	created_at              timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by              varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at              timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by              varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT delivery_evidence_pk PRIMARY KEY (id),

	-- Khóa ngoại
	CONSTRAINT delivery_evidence_delivery_record_id_fk FOREIGN KEY (delivery_record_id) REFERENCES delivery_record (id),
	CONSTRAINT delivery_evidence_acceptance_record_id_fk FOREIGN KEY (acceptance_record_id) REFERENCES acceptance_record (id),
	CONSTRAINT delivery_evidence_delivery_discrepancy_id_fk FOREIGN KEY (delivery_discrepancy_id) REFERENCES delivery_discrepancy (id),
	CONSTRAINT delivery_evidence_uploaded_by_fk FOREIGN KEY (uploaded_by) REFERENCES app_user (id),
	CONSTRAINT delivery_evidence_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT delivery_evidence_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT delivery_evidence_category_ck CHECK (category IN ('RECEIVING_PHOTO', 'DEFECT_PHOTO', 'HANDOVER_MINUTE', 'WEIGHT_SLIP', 'INDEPENDENT_INSPECTION_REPORT', 'OTHER_DOCUMENT')),
	CONSTRAINT delivery_evidence_file_type_ck CHECK (file_type IN ('IMAGE', 'PDF', 'DOCUMENT', 'VIDEO'))
);


-- =====================================================================================================================
-- 10. ĐỐI SOÁT VÀ THANH TOÁN
-- =====================================================================================================================

-- ---------------------------------------------------------------------------------------------------------------------
-- settlement: Bản đối soát giá trị giao dịch
-- ---------------------------------------------------------------------------------------------------------------------
CREATE SEQUENCE settlement_code_seq;

CREATE TABLE settlement (
	id                      uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID bản đối soát
	code                    varchar(30)      NOT NULL,               -- Mã bản đối soát
	trade_transaction_id    uuid             NOT NULL,               -- Giao dịch liên quan
	total_accepted_quantity numeric(18,3),                           -- Tổng số lượng hàng hóa được chấp nhận
	unit_price              numeric(18,2),                           -- Đơn giá đã thống nhất
	gross_amount            numeric(18,2),                           -- Giá trị hàng hóa trước điều chỉnh
	additional_charges      numeric(18,2)    DEFAULT 0,              -- Tổng các khoản chi phí bổ sung
	total_deductions        numeric(18,2)    DEFAULT 0,              -- Tổng các khoản giảm trừ
	amount                  numeric(18,2),                           -- Giá trị đối soát cuối cùng
	currency_unit_id        bigint,                                  -- Đơn vị tiền tệ
	status                  varchar(40)      DEFAULT 'DRAFT',        -- Trạng thái đối soát
	revision_note           text,                                    -- Nội dung yêu cầu chỉnh sửa đối soát
	buyer_confirmed_at      timestamptz,                             -- Thời điểm Buyer xác nhận đối soát
	supplier_confirmed_at   timestamptz,                             -- Thời điểm Supplier xác nhận đối soát

	-- Kiểm toán
	created_at              timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by              varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at              timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by              varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT settlement_pk PRIMARY KEY (id),
	CONSTRAINT settlement_code_uq UNIQUE (code),
	CONSTRAINT settlement_trade_transaction_id_uq UNIQUE (trade_transaction_id),

	-- Khóa ngoại
	CONSTRAINT settlement_trade_transaction_id_fk FOREIGN KEY (trade_transaction_id) REFERENCES trade_transaction (id),
	CONSTRAINT settlement_currency_unit_id_fk FOREIGN KEY (currency_unit_id) REFERENCES measurement_unit (id),
	CONSTRAINT settlement_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT settlement_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT settlement_total_accepted_quantity_ck CHECK (total_accepted_quantity >= 0),
	CONSTRAINT settlement_unit_price_ck CHECK (unit_price > 0),
	CONSTRAINT settlement_gross_amount_ck CHECK (gross_amount >= 0),
	CONSTRAINT settlement_additional_charges_ck CHECK (additional_charges >= 0),
	CONSTRAINT settlement_total_deductions_ck CHECK (total_deductions >= 0),
	CONSTRAINT settlement_amount_ck CHECK (amount >= 0),
	CONSTRAINT settlement_status_ck CHECK (status IN ('DRAFT', 'PENDING_CONFIRMATION', 'REVISION_REQUESTED', 'CONFIRMED', 'DISPUTED', 'CANCELLED'))
);

-- ---------------------------------------------------------------------------------------------------------------------
-- settlement_adjustment: Khoản điều chỉnh của bản đối soát
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE settlement_adjustment (
	id                      uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID khoản điều chỉnh
	settlement_id           uuid             NOT NULL,               -- Bản đối soát liên quan
	delivery_discrepancy_id uuid,                                    -- Sai lệch nghiệm thu liên quan (nếu có)
	type                    varchar(40)      NOT NULL,               -- Loại điều chỉnh
	direction               varchar(40)      NOT NULL,               -- Hướng điều chỉnh
	amount                  numeric(18,2)    NOT NULL,               -- Giá trị điều chỉnh
	description             varchar(500)     NOT NULL,               -- Nội dung điều chỉnh
	reason                  text             NOT NULL,               -- Lý do & căn cứ thỏa thuận
	is_buyer_agreed         boolean          NOT NULL,               -- Buyer đã đồng ý
	is_supplier_agreed      boolean          NOT NULL,               -- Supplier đã đồng ý

	-- Kiểm toán
	created_at              timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by              varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at              timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by              varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT settlement_adjustment_pk PRIMARY KEY (id),

	-- Khóa ngoại
	CONSTRAINT settlement_adjustment_settlement_id_fk FOREIGN KEY (settlement_id) REFERENCES settlement (id),
	CONSTRAINT settlement_adjustment_delivery_discrepancy_id_fk FOREIGN KEY (delivery_discrepancy_id) REFERENCES delivery_discrepancy (id),
	CONSTRAINT settlement_adjustment_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT settlement_adjustment_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT settlement_adjustment_type_ck CHECK (type IN ('TRANSPORTATION_COST', 'ADDITIONAL_CHARGE', 'QUALITY_ADJUSTMENT', 'QUANTITY_ADJUSTMENT', 'DISCOUNT', 'OTHER_ADJUSTMENT')),
	CONSTRAINT settlement_adjustment_direction_ck CHECK (direction IN ('ADDITION', 'DEDUCTION')),
	CONSTRAINT settlement_adjustment_amount_ck CHECK (amount > 0)
);

-- ---------------------------------------------------------------------------------------------------------------------
-- payment_obligation: Nghĩa vụ thanh toán theo đợt
-- ---------------------------------------------------------------------------------------------------------------------
CREATE SEQUENCE payment_obligation_code_seq;

CREATE TABLE payment_obligation (
	id                 uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID nghĩa vụ thanh toán
	code               varchar(30)      NOT NULL,               -- Mã nghĩa vụ thanh toán
	settlement_id      uuid             NOT NULL,               -- Bản đối soát liên quan
	installment_no     smallint         NOT NULL,               -- Số thứ tự đợt thanh toán
	payer_id           varchar(36),                             -- Bên có nghĩa vụ thanh toán
	payee_id           varchar(36),                             -- Bên nhận thanh toán
	amount             numeric(18,2)    NOT NULL,               -- Số tiền phải thanh toán
	currency_unit_id   bigint,                                  -- Đơn vị tiền tệ
	method             varchar(40)      NOT NULL,               -- Phương thức thanh toán
	due_date           date             NOT NULL,               -- Thời hạn thanh toán
	terms              text,                                    -- Điều khoản thanh toán của đợt
	paid_amount        numeric(18,2)    DEFAULT 0,              -- Số tiền đã thanh toán (đã xác nhận)
	outstanding_amount numeric(18,2),                           -- Số tiền còn phải thanh toán
	status             varchar(40)      DEFAULT 'PENDING',      -- Trạng thái nghĩa vụ thanh toán

	-- Kiểm toán
	created_at         timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by         varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at         timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by         varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT payment_obligation_pk PRIMARY KEY (id),
	CONSTRAINT payment_obligation_code_uq UNIQUE (code),

	-- Khóa ngoại
	CONSTRAINT payment_obligation_settlement_id_fk FOREIGN KEY (settlement_id) REFERENCES settlement (id),
	CONSTRAINT payment_obligation_payer_id_fk FOREIGN KEY (payer_id) REFERENCES buyer (id),
	CONSTRAINT payment_obligation_payee_id_fk FOREIGN KEY (payee_id) REFERENCES supplier (id),
	CONSTRAINT payment_obligation_currency_unit_id_fk FOREIGN KEY (currency_unit_id) REFERENCES measurement_unit (id),
	CONSTRAINT payment_obligation_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT payment_obligation_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT payment_obligation_amount_ck CHECK (amount > 0),
	CONSTRAINT payment_obligation_method_ck CHECK (method IN ('BANK_TRANSFER', 'CASH', 'OTHER')),
	CONSTRAINT payment_obligation_paid_amount_ck CHECK (paid_amount >= 0),
	CONSTRAINT payment_obligation_outstanding_amount_ck CHECK (outstanding_amount >= 0),
	CONSTRAINT payment_obligation_status_ck CHECK (status IN ('PENDING', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'DISPUTED', 'CANCELLED'))
);

-- ---------------------------------------------------------------------------------------------------------------------
-- payment_record: Lần thanh toán Buyer khai báo
-- ---------------------------------------------------------------------------------------------------------------------
CREATE SEQUENCE payment_record_code_seq;

CREATE TABLE payment_record (
	id                    uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID bản ghi thanh toán
	code                  varchar(30)      NOT NULL,                       -- Mã bản ghi thanh toán
	payment_obligation_id uuid             NOT NULL,                       -- Nghĩa vụ thanh toán liên quan
	amount                numeric(18,2)    NOT NULL,                       -- Số tiền thanh toán trong lần này
	paid_at               timestamptz      NOT NULL,                       -- Thời điểm thực hiện thanh toán
	method                varchar(40)      NOT NULL,                       -- Phương thức thanh toán thực tế
	reference_no          varchar(100),                                    -- Mã tham chiếu giao dịch ngân hàng
	note                  text,                                            -- Ghi chú thanh toán / phản hồi đối chiếu
	reported_by           varchar(36),                                     -- Người khai báo thanh toán
	confirmed_by          varchar(36),                                     -- Người xác nhận đã nhận tiền
	confirmed_at          timestamptz,                                     -- Thời điểm Supplier xác nhận nhận tiền
	status                varchar(40)      DEFAULT 'PENDING_VERIFICATION', -- Trạng thái xác nhận thanh toán

	-- Kiểm toán
	created_at            timestamptz      NOT NULL DEFAULT now(),         -- Thời điểm tạo bản ghi
	created_by            varchar(36),                                     -- Người tạo bản ghi (NULL: hệ thống)
	updated_at            timestamptz      NOT NULL DEFAULT now(),         -- Thời điểm cập nhật gần nhất
	updated_by            varchar(36),                                     -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT payment_record_pk PRIMARY KEY (id),
	CONSTRAINT payment_record_code_uq UNIQUE (code),

	-- Khóa ngoại
	CONSTRAINT payment_record_payment_obligation_id_fk FOREIGN KEY (payment_obligation_id) REFERENCES payment_obligation (id),
	CONSTRAINT payment_record_reported_by_fk FOREIGN KEY (reported_by) REFERENCES app_user (id),
	CONSTRAINT payment_record_confirmed_by_fk FOREIGN KEY (confirmed_by) REFERENCES app_user (id),
	CONSTRAINT payment_record_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT payment_record_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT payment_record_amount_ck CHECK (amount > 0),
	CONSTRAINT payment_record_method_ck CHECK (method IN ('BANK_TRANSFER', 'CASH', 'OTHER')),
	CONSTRAINT payment_record_status_ck CHECK (status IN ('PENDING_VERIFICATION', 'CONFIRMED', 'REJECTED', 'DISPUTED'))
);

-- ---------------------------------------------------------------------------------------------------------------------
-- payment_evidence: Chứng từ thanh toán
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE payment_evidence (
	id                uuid             NOT NULL DEFAULT gen_random_uuid(), -- ID bằng chứng thanh toán
	payment_record_id uuid             NOT NULL,               -- Bản ghi thanh toán liên quan
	file_name         varchar(255)     NOT NULL,               -- Tên tệp chứng từ
	file_url          varchar(1000)    NOT NULL,               -- Đường dẫn lưu trữ tệp
	file_type         varchar(40)      NOT NULL,               -- Định dạng tệp
	description       varchar(500),                            -- Mô tả chứng từ
	uploaded_by       varchar(36),                             -- Người tải lên
	uploaded_at       timestamptz,                             -- Thời điểm tải lên

	-- Kiểm toán
	created_at        timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by        varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at        timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by        varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT payment_evidence_pk PRIMARY KEY (id),

	-- Khóa ngoại
	CONSTRAINT payment_evidence_payment_record_id_fk FOREIGN KEY (payment_record_id) REFERENCES payment_record (id),
	CONSTRAINT payment_evidence_uploaded_by_fk FOREIGN KEY (uploaded_by) REFERENCES app_user (id),
	CONSTRAINT payment_evidence_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT payment_evidence_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT payment_evidence_file_type_ck CHECK (file_type IN ('IMAGE', 'PDF', 'DOCUMENT', 'OTHER'))
);


-- =====================================================================================================================
-- 11. BẢNG HỆ THỐNG (không thuộc thiết kế nghiệp vụ của báo cáo)
-- =====================================================================================================================

-- Cấu hình trang và vận hành do Admin chỉnh; báo cáo không đưa vào thiết kế nghiệp vụ. Giữ nguyên định nghĩa hiện dùng
-- của backend: platform_setting và site_content chỉ lưu giá trị khác mặc định trong code.

-- -----------------------------------------------------------------------------------------------------------------
-- site_content: Nội dung trang công khai khác mặc định
-- -----------------------------------------------------------------------------------------------------------------
CREATE TABLE site_content (
	content_key   varchar(100) NOT NULL,                -- Khóa nội dung, ví dụ landing.hero.title
	content_value text         NOT NULL,                -- Nội dung thay thế mặc định
	updated_at    timestamptz  NOT NULL DEFAULT now(),  -- Thời điểm cập nhật gần nhất
	updated_by    varchar(100),                         -- Tên đăng nhập Admin cập nhật

	CONSTRAINT site_content_pk PRIMARY KEY (content_key)
);

-- -----------------------------------------------------------------------------------------------------------------
-- announcement: Thông báo của Admin theo đối tượng và khung thời gian
-- -----------------------------------------------------------------------------------------------------------------
CREATE TABLE announcement (
	id         bigserial    NOT NULL,                   -- Khóa chính
	message    varchar(280) NOT NULL,                   -- Nội dung thông báo
	tone       varchar(20)  NOT NULL,                   -- Mức độ: INFO, WARNING, URGENT
	audiences  varchar(200) NOT NULL,                   -- Đối tượng, phân tách bằng dấu phẩy: PUBLIC, SUPPLIER, BUYER, COORDINATOR
	starts_at  timestamptz,                             -- Bắt đầu hiển thị
	ends_at    timestamptz,                             -- Kết thúc hiển thị
	active     boolean      NOT NULL DEFAULT TRUE,      -- Đang bật
	created_at timestamptz  NOT NULL DEFAULT now(),     -- Thời điểm tạo
	updated_at timestamptz  NOT NULL DEFAULT now(),     -- Thời điểm cập nhật gần nhất
	updated_by varchar(100),                            -- Tên đăng nhập Admin cập nhật

	CONSTRAINT announcement_pk PRIMARY KEY (id),
	CONSTRAINT announcement_tone_ck CHECK (tone IN ('INFO', 'WARNING', 'URGENT')),
	CONSTRAINT announcement_window_ck CHECK (starts_at IS NULL OR ends_at IS NULL OR starts_at < ends_at)
);

-- -----------------------------------------------------------------------------------------------------------------
-- platform_setting: Quy tắc vận hành khác mặc định
-- -----------------------------------------------------------------------------------------------------------------
CREATE TABLE platform_setting (
	setting_key   varchar(60)   NOT NULL,               -- Tên quy tắc, ví dụ confirmationHours
	setting_value numeric(12,2) NOT NULL,               -- Giá trị thay mặc định
	updated_at    timestamptz   NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by    varchar(100),                         -- Tên đăng nhập Admin cập nhật

	CONSTRAINT platform_setting_pk PRIMARY KEY (setting_key)
);

-- -----------------------------------------------------------------------------------------------------------------
-- notification: Thông báo gửi tới từng người dùng
-- -----------------------------------------------------------------------------------------------------------------
CREATE TABLE notification (
	id           bigserial    NOT NULL,                 -- Khóa chính
	recipient_id varchar(36)  NOT NULL,                 -- Người nhận
	title        varchar(200) NOT NULL,                 -- Tiêu đề
	body         text,                                  -- Nội dung
	link         varchar(300),                          -- Đường dẫn trong ứng dụng
	created_at   timestamptz  NOT NULL DEFAULT now(),   -- Thời điểm tạo
	read_at      timestamptz,                           -- Thời điểm đã đọc

	CONSTRAINT notification_pk PRIMARY KEY (id),
	CONSTRAINT notification_recipient_id_fk FOREIGN KEY (recipient_id) REFERENCES app_user (id)
);

CREATE INDEX notification_recipient_idx ON notification (recipient_id, created_at DESC);


-- =====================================================================================================================
-- 12. KHÓA NGOẠI TỚI BẢNG KHAI BÁO SAU
-- =====================================================================================================================

-- Các bảng được khai báo theo thứ tự nhóm nghiệp vụ; khóa ngoại tới một bảng khai báo sau được thêm ở đây.
ALTER TABLE product ADD CONSTRAINT product_default_unit_id_fk FOREIGN KEY (default_unit_id) REFERENCES measurement_unit (id);
ALTER TABLE quality_attribute ADD CONSTRAINT quality_attribute_unit_id_fk FOREIGN KEY (unit_id) REFERENCES measurement_unit (id);
ALTER TABLE supply_lot_standard ADD CONSTRAINT supply_lot_standard_certificate_evidence_id_fk FOREIGN KEY (certificate_evidence_id) REFERENCES supply_lot_evidence (id);
ALTER TABLE order_execution ADD CONSTRAINT order_execution_match_result_id_fk FOREIGN KEY (match_result_id) REFERENCES match_result (id);


-- =====================================================================================================================
-- 13. CHỈ MỤC
-- =====================================================================================================================

-- Mỗi khóa ngoại có một chỉ mục (trừ khi nó đã đứng đầu khóa chính hoặc một ràng buộc duy nhất).
CREATE INDEX product_crop_category_id_idx ON product (crop_category_id);
CREATE INDEX product_default_unit_id_idx ON product (default_unit_id);
CREATE INDEX quality_attribute_unit_id_idx ON quality_attribute (unit_id);
CREATE INDEX product_standard_quality_standard_id_idx ON product_standard (quality_standard_id);
CREATE INDEX product_zone_delivery_zone_id_idx ON product_zone (delivery_zone_id);
CREATE INDEX supplier_assigned_coordinator_id_idx ON supplier (assigned_coordinator_id);
CREATE INDEX production_area_supplier_id_idx ON production_area (supplier_id);
CREATE INDEX production_area_assigned_coordinator_id_idx ON production_area (assigned_coordinator_id);
CREATE INDEX production_area_crop_variety_id_idx ON production_area_crop (variety_id);
CREATE INDEX verification_document_supplier_id_idx ON verification_document (supplier_id);
CREATE INDEX verification_document_production_area_id_idx ON verification_document (production_area_id);
CREATE INDEX verification_document_reviewed_by_idx ON verification_document (reviewed_by);
CREATE INDEX verification_record_supplier_id_idx ON verification_record (supplier_id);
CREATE INDEX verification_record_production_area_id_idx ON verification_record (production_area_id);
CREATE INDEX verification_record_decided_by_idx ON verification_record (decided_by);
CREATE INDEX verification_record_document_verification_document_id_idx ON verification_record_document (verification_document_id);
CREATE INDEX buyer_assigned_coordinator_id_idx ON buyer (assigned_coordinator_id);
CREATE INDEX buyer_procurement_category_product_id_idx ON buyer_procurement_category (product_id);
CREATE INDEX buyer_verification_document_buyer_id_idx ON buyer_verification_document (buyer_id);
CREATE INDEX buyer_verification_document_reviewed_by_idx ON buyer_verification_document (reviewed_by);
CREATE INDEX buyer_verification_record_buyer_id_idx ON buyer_verification_record (buyer_id);
CREATE INDEX buyer_verification_record_reviewed_by_idx ON buyer_verification_record (reviewed_by);
CREATE INDEX buye_veri_reco_docu_buye_veri_docu_id_idx ON buyer_verification_record_document (buyer_verification_document_id);
CREATE INDEX verification_event_performed_by_idx ON verification_event (performed_by);
CREATE INDEX production_plan_supplier_id_idx ON production_plan (supplier_id);
CREATE INDEX production_plan_production_area_id_idx ON production_plan (production_area_id);
CREATE INDEX production_plan_product_id_idx ON production_plan (product_id);
CREATE INDEX production_plan_variety_id_idx ON production_plan (variety_id);
CREATE INDEX production_plan_quantity_unit_id_idx ON production_plan (quantity_unit_id);
CREATE INDEX production_plan_change_production_plan_id_idx ON production_plan_change (production_plan_id);
CREATE INDEX production_plan_change_changed_by_idx ON production_plan_change (changed_by);
CREATE INDEX supply_lot_production_plan_id_idx ON supply_lot (production_plan_id);
CREATE INDEX supply_lot_supplier_id_idx ON supply_lot (supplier_id);
CREATE INDEX supply_lot_production_area_id_idx ON supply_lot (production_area_id);
CREATE INDEX supply_lot_product_id_idx ON supply_lot (product_id);
CREATE INDEX supply_lot_variety_id_idx ON supply_lot (variety_id);
CREATE INDEX supply_lot_quantity_unit_id_idx ON supply_lot (quantity_unit_id);
CREATE INDEX supply_lot_quality_grade_id_idx ON supply_lot (quality_grade_id);
CREATE INDEX supply_lot_accuracy_confirmed_by_idx ON supply_lot (accuracy_confirmed_by);
CREATE INDEX supply_lot_quality_quality_attribute_id_idx ON supply_lot_quality (quality_attribute_id);
CREATE INDEX supply_lot_standard_supply_lot_id_idx ON supply_lot_standard (supply_lot_id);
CREATE INDEX supply_lot_standard_quality_standard_id_idx ON supply_lot_standard (quality_standard_id);
CREATE INDEX supply_lot_standard_certificate_evidence_id_idx ON supply_lot_standard (certificate_evidence_id);
CREATE INDEX supply_lot_evidence_supply_lot_id_idx ON supply_lot_evidence (supply_lot_id);
CREATE INDEX supply_lot_evidence_uploaded_by_idx ON supply_lot_evidence (uploaded_by);
CREATE INDEX supply_lot_terms_currency_unit_id_idx ON supply_lot_terms (currency_unit_id);
CREATE INDEX supply_lot_terms_price_unit_id_idx ON supply_lot_terms (price_unit_id);
CREATE INDEX supply_lot_terms_delivery_zone_id_idx ON supply_lot_terms (delivery_zone_id);
CREATE INDEX supply_lot_quantity_event_supply_lot_id_idx ON supply_lot_quantity_event (supply_lot_id);
CREATE INDEX supply_lot_quantity_event_performed_by_idx ON supply_lot_quantity_event (performed_by);
CREATE INDEX demand_buyer_id_idx ON demand (buyer_id);
CREATE INDEX demand_currency_unit_id_idx ON demand (currency_unit_id);
CREATE INDEX demand_item_product_id_idx ON demand_item (product_id);
CREATE INDEX demand_item_variety_id_idx ON demand_item (variety_id);
CREATE INDEX demand_item_quantity_unit_id_idx ON demand_item (quantity_unit_id);
CREATE INDEX supplier_proposal_demand_id_idx ON supplier_proposal (demand_id);
CREATE INDEX supplier_proposal_supplier_id_idx ON supplier_proposal (supplier_id);
CREATE INDEX supplier_proposal_supply_lot_id_idx ON supplier_proposal (supply_lot_id);
CREATE INDEX supplier_proposal_quantity_unit_id_idx ON supplier_proposal (quantity_unit_id);
CREATE INDEX supplier_proposal_price_unit_id_idx ON supplier_proposal (price_unit_id);
CREATE INDEX supplier_proposal_currency_unit_id_idx ON supplier_proposal (currency_unit_id);
CREATE INDEX proposal_evidence_supplier_proposal_id_idx ON proposal_evidence (supplier_proposal_id);
CREATE INDEX award_allocation_award_id_idx ON award_allocation (award_id);
CREATE INDEX award_allocation_quantity_unit_id_idx ON award_allocation (quantity_unit_id);
CREATE INDEX award_allocation_price_unit_id_idx ON award_allocation (price_unit_id);
CREATE INDEX award_allocation_currency_unit_id_idx ON award_allocation (currency_unit_id);
CREATE INDEX auction_supply_lot_id_idx ON auction (supply_lot_id);
CREATE INDEX auction_supplier_id_idx ON auction (supplier_id);
CREATE INDEX auction_currency_unit_id_idx ON auction (currency_unit_id);
CREATE INDEX auction_price_unit_id_idx ON auction (price_unit_id);
CREATE INDEX auction_ended_by_idx ON auction (ended_by);
CREATE INDEX bid_auction_id_idx ON bid (auction_id);
CREATE INDEX bid_buyer_id_idx ON bid (buyer_id);
CREATE INDEX auction_allocation_bid_id_idx ON auction_allocation (bid_id);
CREATE INDEX auction_allocation_auction_id_idx ON auction_allocation (auction_id);
CREATE INDEX auction_allocation_buyer_id_idx ON auction_allocation (buyer_id);
CREATE INDEX trade_order_quantity_unit_id_idx ON trade_order (quantity_unit_id);
CREATE INDEX trade_order_currency_unit_id_idx ON trade_order (currency_unit_id);
CREATE INDEX trade_order_price_unit_id_idx ON trade_order (price_unit_id);
CREATE INDEX trade_order_delivery_zone_id_idx ON trade_order (delivery_zone_id);
CREATE INDEX buy_order_buyer_id_idx ON buy_order (buyer_id);
CREATE INDEX buy_order_product_id_idx ON buy_order (product_id);
CREATE INDEX buy_order_variety_id_idx ON buy_order (variety_id);
CREATE INDEX buy_order_required_grade_id_idx ON buy_order (required_grade_id);
CREATE INDEX buy_order_certification_quality_standard_id_idx ON buy_order_certification (quality_standard_id);
CREATE INDEX sell_order_supply_lot_id_idx ON sell_order (supply_lot_id);
CREATE INDEX sell_order_supplier_id_idx ON sell_order (supplier_id);
CREATE INDEX sell_order_quality_grade_id_idx ON sell_order (quality_grade_id);
CREATE INDEX order_history_changed_by_idx ON order_history (changed_by);
CREATE INDEX order_execution_match_result_id_idx ON order_execution (match_result_id);
CREATE INDEX matching_session_order_trade_order_id_idx ON matching_session_order (trade_order_id);
CREATE INDEX match_result_matching_session_id_idx ON match_result (matching_session_id);
CREATE INDEX match_result_buy_order_id_idx ON match_result (buy_order_id);
CREATE INDEX match_result_sell_order_id_idx ON match_result (sell_order_id);
CREATE INDEX match_result_currency_unit_id_idx ON match_result (currency_unit_id);
CREATE INDEX match_result_price_unit_id_idx ON match_result (price_unit_id);
CREATE INDEX trade_transaction_buyer_id_idx ON trade_transaction (buyer_id);
CREATE INDEX trade_transaction_supplier_id_idx ON trade_transaction (supplier_id);
CREATE INDEX trade_transaction_supply_lot_id_idx ON trade_transaction (supply_lot_id);
CREATE INDEX trade_transaction_quantity_unit_id_idx ON trade_transaction (quantity_unit_id);
CREATE INDEX trade_transaction_price_unit_id_idx ON trade_transaction (price_unit_id);
CREATE INDEX trade_transaction_currency_unit_id_idx ON trade_transaction (currency_unit_id);
CREATE INDEX term_sheet_version_submitted_by_idx ON term_sheet_version (submitted_by);
CREATE INDEX term_sheet_review_term_sheet_version_id_idx ON term_sheet_review (term_sheet_version_id);
CREATE INDEX term_sheet_review_term_sheet_id_idx ON term_sheet_review (term_sheet_id);
CREATE INDEX term_sheet_review_reviewed_by_idx ON term_sheet_review (reviewed_by);
CREATE INDEX contract_signing_signed_by_idx ON contract_signing (signed_by);
CREATE INDEX contract_amendment_contract_id_idx ON contract_amendment (contract_id);
CREATE INDEX transportation_plan_trade_transaction_id_idx ON transportation_plan (trade_transaction_id);
CREATE INDEX transportation_plan_supply_lot_id_idx ON transportation_plan (supply_lot_id);
CREATE INDEX transportation_plan_quantity_unit_id_idx ON transportation_plan (quantity_unit_id);
CREATE INDEX transportation_plan_confirmed_by_idx ON transportation_plan (confirmed_by);
CREATE INDEX shipment_tracking_trade_transaction_id_idx ON shipment_tracking (trade_transaction_id);
CREATE INDEX transportation_event_shipment_tracking_id_idx ON transportation_event (shipment_tracking_id);
CREATE INDEX transportation_event_reported_by_idx ON transportation_event (reported_by);
CREATE INDEX transportation_incident_shipment_tracking_id_idx ON transportation_incident (shipment_tracking_id);
CREATE INDEX transportation_incident_reported_by_idx ON transportation_incident (reported_by);
CREATE INDEX transportation_incident_assignee_id_idx ON transportation_incident (assignee_id);
CREATE INDEX incident_evidence_transportation_incident_id_idx ON incident_evidence (transportation_incident_id);
CREATE INDEX incident_evidence_uploaded_by_idx ON incident_evidence (uploaded_by);
CREATE INDEX acceptance_criteria_trade_transaction_id_idx ON acceptance_criteria (trade_transaction_id);
CREATE INDEX acceptance_criteria_unit_id_idx ON acceptance_criteria (unit_id);
CREATE INDEX delivery_record_trade_transaction_id_idx ON delivery_record (trade_transaction_id);
CREATE INDEX delivery_record_received_by_idx ON delivery_record (received_by);
CREATE INDEX delivery_record_quantity_unit_id_idx ON delivery_record (quantity_unit_id);
CREATE INDEX acceptance_record_inspected_by_idx ON acceptance_record (inspected_by);
CREATE INDEX acceptance_record_quantity_unit_id_idx ON acceptance_record (quantity_unit_id);
CREATE INDEX delivery_discrepancy_acceptance_record_id_idx ON delivery_discrepancy (acceptance_record_id);
CREATE INDEX delivery_discrepancy_quantity_unit_id_idx ON delivery_discrepancy (quantity_unit_id);
CREATE INDEX delivery_discrepancy_reported_by_idx ON delivery_discrepancy (reported_by);
CREATE INDEX delivery_evidence_delivery_record_id_idx ON delivery_evidence (delivery_record_id);
CREATE INDEX delivery_evidence_acceptance_record_id_idx ON delivery_evidence (acceptance_record_id);
CREATE INDEX delivery_evidence_delivery_discrepancy_id_idx ON delivery_evidence (delivery_discrepancy_id);
CREATE INDEX delivery_evidence_uploaded_by_idx ON delivery_evidence (uploaded_by);
CREATE INDEX settlement_currency_unit_id_idx ON settlement (currency_unit_id);
CREATE INDEX settlement_adjustment_settlement_id_idx ON settlement_adjustment (settlement_id);
CREATE INDEX settlement_adjustment_delivery_discrepancy_id_idx ON settlement_adjustment (delivery_discrepancy_id);
CREATE INDEX payment_obligation_settlement_id_idx ON payment_obligation (settlement_id);
CREATE INDEX payment_obligation_payer_id_idx ON payment_obligation (payer_id);
CREATE INDEX payment_obligation_payee_id_idx ON payment_obligation (payee_id);
CREATE INDEX payment_obligation_currency_unit_id_idx ON payment_obligation (currency_unit_id);
CREATE INDEX payment_record_payment_obligation_id_idx ON payment_record (payment_obligation_id);
CREATE INDEX payment_record_reported_by_idx ON payment_record (reported_by);
CREATE INDEX payment_record_confirmed_by_idx ON payment_record (confirmed_by);
CREATE INDEX payment_evidence_payment_record_id_idx ON payment_evidence (payment_record_id);
CREATE INDEX payment_evidence_uploaded_by_idx ON payment_evidence (uploaded_by);

-- Chỉ mục truy vấn và ràng buộc duy nhất có điều kiện.
CREATE UNIQUE INDEX measurement_unit_one_base_uq ON measurement_unit (category) WHERE is_base_unit;
CREATE UNIQUE INDEX supply_lot_standard_catalog_uq ON supply_lot_standard (supply_lot_id, quality_standard_id) WHERE quality_standard_id IS NOT NULL;
CREATE UNIQUE INDEX supply_lot_standard_other_uq ON supply_lot_standard (supply_lot_id, lower(other_name)) WHERE other_name IS NOT NULL;
CREATE INDEX supplier_status_idx ON supplier (status, submitted_at);
CREATE INDEX buyer_status_idx ON buyer (status, submitted_at);
CREATE INDEX production_area_status_idx ON production_area (status, submitted_at);
CREATE INDEX verification_event_subject_idx ON verification_event (subject_type, subject_id, created_at);
CREATE INDEX supply_lot_offer_idx ON supply_lot (product_id, available_to) WHERE status IN ('PUBLISHED', 'PARTIALLY_RESERVED');
CREATE INDEX trade_order_book_idx ON trade_order (status, priority_at);
CREATE INDEX matching_session_schedule_idx ON matching_session (status, scheduled_at);
CREATE INDEX app_user_last_seen_idx ON app_user (last_seen_at DESC);
