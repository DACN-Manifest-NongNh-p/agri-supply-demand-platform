-- =====================================================================================================================
-- Hồ sơ xác minh có tên và phiên bản (SUP-02, BUY-02, COO-02, COO-03).
-- =====================================================================================================================
-- Mỗi lần gửi thẩm định là một dòng, giữ nguyên bản chụp dữ liệu lúc gửi. Phiên bản x.y: x là số thứ tự hồ sơ tạo mới,
-- y là số lần chỉnh sửa của hồ sơ đó. Bảng supplier, buyer và production_area giữ dữ liệu đang có hiệu lực.

CREATE TABLE verification_profile (
	id                 uuid             NOT NULL DEFAULT gen_random_uuid(), -- Khóa chính
	owner_id           varchar(36)      NOT NULL,               -- Người dùng gửi hồ sơ
	owner_role         varchar(40)      NOT NULL,               -- Vai trò người gửi
	name               varchar(150)     NOT NULL,               -- Tên hồ sơ do người dùng đặt
	version_major      integer          NOT NULL,               -- Số thứ tự hồ sơ tạo mới (x)
	version_minor      integer          NOT NULL DEFAULT 0,     -- Số lần chỉnh sửa (y)
	version            varchar(20)      GENERATED ALWAYS AS (version_major::text || '.' || version_minor::text) STORED, -- Phiên bản x.y
	status             varchar(40)      NOT NULL DEFAULT 'PENDING_VERIFICATION', -- Tình trạng xét duyệt
	submitted_at       timestamptz      NOT NULL DEFAULT now(), -- Thời điểm nộp
	production_area_id uuid,                                    -- Vườn đi kèm hồ sơ
	data               jsonb            NOT NULL,               -- Bản chụp thông tin và danh sách giấy tờ lúc nộp
	decided_by         varchar(36),                             -- Điều phối viên xét duyệt
	decided_at         timestamptz,                             -- Thời điểm xét duyệt
	decision_note      text,                                    -- Mô tả yêu cầu bổ sung hoặc lý do từ chối

	-- Kiểm toán
	created_at         timestamptz      NOT NULL DEFAULT now(), -- Thời điểm tạo bản ghi
	created_by         varchar(36),                             -- Người tạo bản ghi (NULL: hệ thống)
	updated_at         timestamptz      NOT NULL DEFAULT now(), -- Thời điểm cập nhật gần nhất
	updated_by         varchar(36),                             -- Người cập nhật gần nhất (NULL: hệ thống)

	-- Khóa
	CONSTRAINT verification_profile_pk PRIMARY KEY (id),
	CONSTRAINT verification_profile_owner_id_version_major_version_minor_uq UNIQUE (owner_id, version_major, version_minor),

	-- Khóa ngoại
	CONSTRAINT verification_profile_owner_id_fk FOREIGN KEY (owner_id) REFERENCES app_user (id),
	CONSTRAINT verification_profile_production_area_id_fk FOREIGN KEY (production_area_id) REFERENCES production_area (id),
	CONSTRAINT verification_profile_decided_by_fk FOREIGN KEY (decided_by) REFERENCES coordinator (id),
	CONSTRAINT verification_profile_created_by_fk FOREIGN KEY (created_by) REFERENCES app_user (id),
	CONSTRAINT verification_profile_updated_by_fk FOREIGN KEY (updated_by) REFERENCES app_user (id),

	-- Ràng buộc giá trị
	CONSTRAINT verification_profile_owner_role_ck CHECK (owner_role IN ('SUPPLIER', 'BUYER')),
	CONSTRAINT verification_profile_version_major_ck CHECK (version_major >= 1),
	CONSTRAINT verification_profile_version_minor_ck CHECK (version_minor >= 0),
	CONSTRAINT verification_profile_status_ck CHECK (status IN ('PENDING_VERIFICATION', 'NEEDS_ADDITIONAL_INFORMATION', 'VERIFIED', 'REJECTED')),
	CONSTRAINT verification_profile_rule1_ck CHECK ((status = 'PENDING_VERIFICATION') = (decided_at IS NULL)),
	CONSTRAINT verification_profile_rule2_ck CHECK (status NOT IN ('NEEDS_ADDITIONAL_INFORMATION', 'REJECTED') OR decision_note IS NOT NULL),
	CONSTRAINT verification_profile_rule3_ck CHECK (owner_role = 'SUPPLIER' OR production_area_id IS NULL)
);

CREATE INDEX verification_profile_status_submitted_at_idx ON verification_profile (status, submitted_at);
CREATE INDEX verification_profile_production_area_id_idx ON verification_profile (production_area_id);
CREATE INDEX verification_profile_decided_by_idx ON verification_profile (decided_by);


-- Tạo hồ sơ cho các tài khoản và vườn đã gửi thẩm định trước khi có bảng này. Chạy lại không tạo dòng trùng; dữ liệu
-- mẫu (db/seed) gọi lại hàm này vì được nạp sau các migration.
CREATE FUNCTION backfill_verification_profile() RETURNS void
LANGUAGE sql AS $$
	-- Hồ sơ đầu tiên của nhà cung cấp, kèm vườn đầu tiên khi vườn có cùng kết quả hoặc chưa gửi.
	INSERT INTO verification_profile (owner_id, owner_role, name, version_major, version_minor, status, submitted_at,
		production_area_id, data, decided_by, decided_at, decision_note, created_at, created_by)
	SELECT s.id, 'SUPPLIER', CASE WHEN a.id IS NULL THEN 'Khởi tạo hồ sơ' ELSE 'Khởi tạo hồ sơ và vườn đầu' END,
		1, GREATEST(s.review_round - 1, 0), st.status, COALESCE(s.submitted_at, s.created_at), a.id,
		jsonb_build_object(
			'supplier', jsonb_build_object('supplierType', s.type, 'legalName', s.legal_name, 'address', s.address,
				'contactName', s.contact_name, 'contactPhone', s.contact_phone, 'contactEmail', s.contact_email,
				'representative', s.representative, 'taxCode', s.tax_code, 'businessRegNo', s.business_reg_no,
				'identityDocNo', s.identity_doc_no),
			'area', CASE WHEN a.id IS NOT NULL THEN jsonb_build_object('areaName', a.name, 'province', a.province,
				'ward', a.ward, 'detailAddress', a.detail_address, 'locationSource', a.location_source, 'placeRef', a.place_ref,
				'latitude', a.latitude, 'longitude', a.longitude, 'totalAreaHa', a.total_area_ha,
				'ownershipType', a.ownership_type, 'puc', a.puc) END,
			'documentIds', COALESCE((SELECT jsonb_agg(d.id ORDER BY d.uploaded_at) FROM verification_document d
				WHERE (d.supplier_id = s.id OR d.production_area_id = a.id) AND d.removed_at IS NULL), '[]')),
		r.decided_by,
		CASE WHEN st.status <> 'PENDING_VERIFICATION' THEN COALESCE(r.decided_at, s.verified_at, s.updated_at) END,
		CASE WHEN st.status IN ('NEEDS_ADDITIONAL_INFORMATION', 'REJECTED') THEN COALESCE(s.verification_note, r.reason_or_request, 'Không có ghi chú') END,
		COALESCE(s.submitted_at, s.created_at), s.id
	FROM supplier s
	CROSS JOIN LATERAL (SELECT CASE s.status WHEN 'UNDER_REVIEW' THEN 'PENDING_VERIFICATION' ELSE s.status END AS status) st
	LEFT JOIN LATERAL (SELECT * FROM production_area pa WHERE pa.supplier_id = s.id ORDER BY pa.created_at, pa.id LIMIT 1) a
		ON a.status = 'NOT_SUBMITTED' OR CASE a.status WHEN 'UNDER_REVIEW' THEN 'PENDING_VERIFICATION' ELSE a.status END = st.status
	LEFT JOIN LATERAL (SELECT * FROM verification_record vr WHERE vr.supplier_id = s.id AND vr.decision = st.status
		ORDER BY vr.decided_at DESC LIMIT 1) r ON TRUE
	WHERE s.status <> 'NOT_SUBMITTED' AND NOT EXISTS (SELECT 1 FROM verification_profile p WHERE p.owner_id = s.id);

	-- Mỗi vườn gửi riêng về sau là một hồ sơ mới.
	INSERT INTO verification_profile (owner_id, owner_role, name, version_major, version_minor, status, submitted_at,
		production_area_id, data, decided_by, decided_at, decision_note, created_at, created_by)
	SELECT s.id, 'SUPPLIER', LEFT('Bổ sung ' || COALESCE(a.name, a.code), 150),
		(SELECT COALESCE(MAX(p.version_major), 0) FROM verification_profile p WHERE p.owner_id = s.id)
			+ ROW_NUMBER() OVER (PARTITION BY s.id ORDER BY a.created_at, a.id),
		GREATEST(a.review_round - 1, 0), st.status, COALESCE(a.submitted_at, a.created_at), a.id,
		jsonb_build_object(
			'supplier', jsonb_build_object('supplierType', s.type, 'legalName', s.legal_name, 'address', s.address,
				'contactName', s.contact_name, 'contactPhone', s.contact_phone, 'contactEmail', s.contact_email,
				'representative', s.representative, 'taxCode', s.tax_code, 'businessRegNo', s.business_reg_no,
				'identityDocNo', s.identity_doc_no),
			'area', jsonb_build_object('areaName', a.name, 'province', a.province, 'ward', a.ward,
				'detailAddress', a.detail_address, 'locationSource', a.location_source, 'placeRef', a.place_ref,
				'latitude', a.latitude, 'longitude', a.longitude, 'totalAreaHa', a.total_area_ha,
				'ownershipType', a.ownership_type, 'puc', a.puc),
			'documentIds', COALESCE((SELECT jsonb_agg(d.id ORDER BY d.uploaded_at) FROM verification_document d
				WHERE (d.supplier_id = s.id OR d.production_area_id = a.id) AND d.removed_at IS NULL), '[]')),
		r.decided_by,
		CASE WHEN st.status <> 'PENDING_VERIFICATION' THEN COALESCE(r.decided_at, a.verified_at, a.updated_at) END,
		CASE WHEN st.status IN ('NEEDS_ADDITIONAL_INFORMATION', 'REJECTED') THEN COALESCE(a.verification_note, r.reason_or_request, 'Không có ghi chú') END,
		COALESCE(a.submitted_at, a.created_at), s.id
	FROM production_area a
	JOIN supplier s ON s.id = a.supplier_id
	CROSS JOIN LATERAL (SELECT CASE a.status WHEN 'UNDER_REVIEW' THEN 'PENDING_VERIFICATION' ELSE a.status END AS status) st
	LEFT JOIN LATERAL (SELECT * FROM verification_record vr WHERE vr.production_area_id = a.id AND vr.decision = st.status
		ORDER BY vr.decided_at DESC LIMIT 1) r ON TRUE
	WHERE a.status <> 'NOT_SUBMITTED' AND NOT EXISTS (SELECT 1 FROM verification_profile p WHERE p.production_area_id = a.id);

	-- Hồ sơ đầu tiên của đơn vị thu mua.
	INSERT INTO verification_profile (owner_id, owner_role, name, version_major, version_minor, status, submitted_at, data,
		decided_by, decided_at, decision_note, created_at, created_by)
	SELECT b.id, 'BUYER', 'Khởi tạo hồ sơ', 1, GREATEST(b.review_round - 1, 0), st.status, COALESCE(b.submitted_at, b.created_at),
		jsonb_build_object(
			'buyer', jsonb_build_object('businessName', b.business_name, 'businessType', b.business_type,
				'businessRegNo', b.business_reg_no, 'taxCode', b.tax_code, 'businessEmail', b.business_email,
				'businessPhone', b.business_phone, 'country', b.country, 'province', b.province, 'ward', b.ward,
				'streetAddress', b.street_address, 'addressPlaceRef', b.address_place_ref, 'repName', b.rep_name,
				'repPosition', b.rep_position, 'repEmail', b.rep_email, 'repPhone', b.rep_phone, 'repType', b.rep_type),
			'documentIds', COALESCE((SELECT jsonb_agg(d.id ORDER BY d.uploaded_at) FROM buyer_verification_document d
				WHERE d.buyer_id = b.id AND d.removed_at IS NULL), '[]')),
		r.reviewed_by,
		CASE WHEN st.status <> 'PENDING_VERIFICATION' THEN COALESCE(r.reviewed_at, b.verified_at, b.updated_at) END,
		CASE WHEN st.status IN ('NEEDS_ADDITIONAL_INFORMATION', 'REJECTED') THEN COALESCE(b.verification_note, r.review_note, 'Không có ghi chú') END,
		COALESCE(b.submitted_at, b.created_at), b.id
	FROM buyer b
	CROSS JOIN LATERAL (SELECT CASE b.status WHEN 'UNDER_REVIEW' THEN 'PENDING_VERIFICATION' ELSE b.status END AS status) st
	LEFT JOIN LATERAL (SELECT * FROM buyer_verification_record br WHERE br.buyer_id = b.id
		AND br.result = CASE st.status WHEN 'VERIFIED' THEN 'PASSED' ELSE st.status END
		ORDER BY br.reviewed_at DESC LIMIT 1) r ON st.status <> 'PENDING_VERIFICATION'
	WHERE b.status <> 'NOT_SUBMITTED' AND NOT EXISTS (SELECT 1 FROM verification_profile p WHERE p.owner_id = b.id);
$$;

SELECT backfill_verification_profile();
