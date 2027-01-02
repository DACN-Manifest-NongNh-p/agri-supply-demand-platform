/**
 * @seed    farmora
 * @desc    Dữ liệu mẫu của toàn hệ thống: danh mục, tài khoản, hồ sơ xác minh, vùng trồng, lô hàng, thu mua, đấu giá,
 *          khớp lệnh, đơn hàng, hợp đồng, giao nhận, quyết toán và nội dung website.
 * @rule    Mỗi dòng có khóa cố định và chèn với ON CONFLICT DO NOTHING: nạp lại không tạo dòng trùng và không ghi đè
 *          dữ liệu đã sửa trong ứng dụng.
 * @rule    Thời điểm tính lùi hoặc tiến từ ngày nạp, để phiên đấu giá và yêu cầu mua đang mở luôn còn hạn.
 * @rule    Nền tảng chỉ ghi nhận thanh toán, không giữ tiền; mỗi tài khoản chỉ có một vai trò.
 * @file    Ảnh và giấy tờ mẫu nằm trong kho tệp ở tiền tố seed/ (nạp từ docker/minio/seed).
 * @account Tài khoản trình diễn: tien.ncc, tien.mua, tien.dieuphoi, tien.admin (@farmora.local).
 */


-- =====================================================================================================================
-- @section  0. Hàm và bảng tạm dùng riêng cho lần nạp này
-- =====================================================================================================================

/** @function uid    Khóa uuid cố định: kind là loại bản ghi, n là số thứ tự. */
CREATE OR REPLACE FUNCTION pg_temp.uid(kind int, n int) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$
	SELECT (lpad(to_hex(kind), 8, '0') || '-0000-4000-9000-' || lpad(n::text, 12, '0'))::uuid
$$;

/** @function usr    Mã tài khoản, trùng với mã người dùng trong Keycloak: S người bán, B người mua, C điều phối, A quản trị. */
CREATE OR REPLACE FUNCTION pg_temp.usr(role text, n int) RETURNS varchar LANGUAGE sql IMMUTABLE AS $$
	SELECT 'f0a7a' || CASE role WHEN 'S' THEN '001' WHEN 'B' THEN '002' WHEN 'C' THEN '003' ELSE '004' END
		|| '-0000-4000-8000-' || lpad(n::text, 12, '0')
$$;

/** @function day    Ngày cách hôm nay (giờ Việt Nam) một số ngày; số âm là quá khứ. */
CREATE OR REPLACE FUNCTION pg_temp.day(days int) RETURNS date LANGUAGE sql STABLE AS $$
	SELECT (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date + days
$$;

/** @function at     Thời điểm vào giờ cho trước của một ngày cách hôm nay. */
CREATE OR REPLACE FUNCTION pg_temp.at(days int, hour int DEFAULT 9) RETURNS timestamptz LANGUAGE sql STABLE AS $$
	SELECT (pg_temp.day(days) + make_time(hour, 0, 0)) AT TIME ZONE 'Asia/Ho_Chi_Minh'
$$;

/** @function code   Mã nghiệp vụ dạng PREFIX-năm-số. */
CREATE OR REPLACE FUNCTION pg_temp.code(prefix text, moment timestamptz, n int) RETURNS varchar LANGUAGE sql STABLE AS $$
	SELECT prefix || '-' || to_char(moment AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY') || '-' || lpad(n::text, 6, '0')
$$;


-- =====================================================================================================================
-- @section  1. Danh mục: ngành hàng, đơn vị đo, tiêu chuẩn, khu vực giao nhận, nông sản, giống, hạng, chỉ tiêu
-- =====================================================================================================================

/** @table crop_category  Ngành hàng nông sản, kèm cách bảo quản mặc định. (12 dòng) */
INSERT INTO crop_category (id, code, name, description, default_storage_type, is_active) VALUES
	(1, 'TRAI_CAY', 'Trái cây', 'Trái cây nhiệt đới và cận nhiệt đới ăn tươi, bán theo quả hoặc theo kg', 'COOL', TRUE),
	(2, 'RAU_AN_LA', 'Rau ăn lá', 'Rau ăn lá, rau thơm; dập nhanh, cần làm lạnh sau thu hoạch', 'COLD_CHAIN', TRUE),
	(3, 'RAU_AN_QUA', 'Rau ăn quả', 'Rau dùng quả: cà chua, dưa leo, bí, mướp, ớt', 'COOL', TRUE),
	(4, 'CU', 'Củ và rau củ', 'Củ ăn và rau củ bảo quản được ở nhiệt độ thường', 'AMBIENT', TRUE),
	(5, 'GIA_VI_TUOI', 'Gia vị tươi', 'Hành, tỏi, gừng, sả, nghệ tươi', 'AMBIENT', TRUE),
	(6, 'NAM', 'Nấm ăn', 'Nấm tươi trồng trên rơm, mùn cưa; cần chuỗi lạnh', 'COLD_CHAIN', TRUE),
	(7, 'LUA_GAO', 'Lúa gạo', 'Lúa tươi, lúa khô và gạo các giống', 'DRY', TRUE),
	(8, 'DAU_HAT', 'Ngô và đậu hạt', 'Ngô hạt, đậu xanh, đậu nành, đậu phộng', 'DRY', TRUE),
	(9, 'CA_PHE_CA_CAO', 'Cà phê và ca cao', 'Cà phê nhân, cà phê quả tươi, hạt ca cao lên men', 'DRY', TRUE),
	(10, 'GIA_VI_KHO', 'Hồ tiêu và gia vị khô', 'Hồ tiêu, quế, hồi phơi khô', 'DRY', TRUE),
	(11, 'HAT_DIEU', 'Hạt điều', 'Điều thô (hạt điều còn vỏ) thu mua cho nhà máy chế biến', 'DRY', TRUE),
	(12, 'CHE', 'Chè', 'Chè búp tươi và chè khô', 'DRY', TRUE)
ON CONFLICT DO NOTHING;
SELECT setval(pg_get_serial_sequence('crop_category', 'id'), (SELECT max(id) FROM crop_category));

/** @table measurement_unit  Đơn vị đo và hệ số quy đổi về đơn vị gốc của từng nhóm. (27 dòng) */
INSERT INTO measurement_unit (id, code, name, symbol, category, conversion_factor, decimal_precision, min_quantity_step, is_base_unit, is_active) VALUES
	(1, 'KG', 'Ki-lô-gam', 'kg', 'QUANTITY_WEIGHT', 1, 3, 0.5, TRUE, TRUE),
	(2, 'TON', 'Tấn', 'tấn', 'QUANTITY_WEIGHT', 1000, 3, 0.1, FALSE, TRUE),
	(3, 'TA', 'Tạ', 'tạ', 'QUANTITY_WEIGHT', 100, 2, 1, FALSE, TRUE),
	(4, 'YEN', 'Yến', 'yến', 'QUANTITY_WEIGHT', 10, 2, 1, FALSE, TRUE),
	(5, 'GRAM', 'Gam', 'g', 'QUANTITY_WEIGHT', 0.001, 0, 100, FALSE, TRUE),
	(6, 'VND', 'Việt Nam đồng', '₫', 'CURRENCY', 1, 0, 1000, TRUE, TRUE),
	(7, 'USD', 'Đô la Mỹ', 'US$', 'CURRENCY', 26350, 2, 0.01, FALSE, TRUE),
	(8, 'EUR', 'Euro', '€', 'CURRENCY', 30720, 2, 0.01, FALSE, TRUE),
	(9, 'PER_KG', 'Trên ki-lô-gam', '/kg', 'PRICE_UNIT', 1, 2, 1, TRUE, TRUE),
	(10, 'PER_TON', 'Trên tấn', '/tấn', 'PRICE_UNIT', 0.001, 2, 1, FALSE, TRUE),
	(11, 'PER_TA', 'Trên tạ', '/tạ', 'PRICE_UNIT', 0.01, 2, 1, FALSE, TRUE),
	(12, 'HA', 'Héc-ta', 'ha', 'AREA_UNIT', 1, 4, 0.01, TRUE, TRUE),
	(13, 'M2', 'Mét vuông', 'm²', 'AREA_UNIT', 0.0001, 0, 1, FALSE, TRUE),
	(14, 'SAO_BB', 'Sào Bắc Bộ (360 m²)', 'sào', 'AREA_UNIT', 0.036, 2, 0.5, FALSE, TRUE),
	(15, 'CONG_NB', 'Công Nam Bộ (1.000 m²)', 'công', 'AREA_UNIT', 0.1, 2, 0.5, FALSE, TRUE),
	(16, 'PERCENT', 'Phần trăm', '%', 'QUALITY_METRIC', 1, 2, 0.1, TRUE, TRUE),
	(17, 'BRIX', 'Độ Brix', '°Bx', 'QUALITY_METRIC', 1, 1, 0.1, FALSE, TRUE),
	(18, 'GRAM_PER_FRUIT', 'Gam trên quả', 'g/quả', 'QUALITY_METRIC', 1, 0, 10, FALSE, TRUE),
	(19, 'FRUIT_PER_KG', 'Quả trên ki-lô-gam', 'quả/kg', 'QUALITY_METRIC', 1, 0, 1, FALSE, TRUE),
	(20, 'MM', 'Mi-li-mét', 'mm', 'QUALITY_METRIC', 1, 1, 0.5, FALSE, TRUE),
	(21, 'CELSIUS', 'Độ C', '°C', 'QUALITY_METRIC', 1, 1, 0.5, FALSE, TRUE),
	(22, 'SCREEN_SIZE', 'Cỡ sàng (1/64 inch)', 'sàng', 'QUALITY_METRIC', 1, 0, 1, FALSE, TRUE),
	(23, 'GRAM_PER_LITER', 'Gam trên lít (dung trọng)', 'g/l', 'QUALITY_METRIC', 1, 0, 5, FALSE, TRUE),
	(24, 'THUNG', 'Thùng carton', 'thùng', 'PACKAGING_UNIT', 1, 0, 1, TRUE, TRUE),
	(25, 'SOT', 'Sọt nhựa', 'sọt', 'PACKAGING_UNIT', 1, 0, 1, FALSE, TRUE),
	(26, 'BAO', 'Bao (PP hoặc đay)', 'bao', 'PACKAGING_UNIT', 1, 0, 1, FALSE, TRUE),
	(27, 'PALLET', 'Pallet', 'pallet', 'PACKAGING_UNIT', 1, 0, 1, FALSE, TRUE)
ON CONFLICT DO NOTHING;
SELECT setval(pg_get_serial_sequence('measurement_unit', 'id'), (SELECT max(id) FROM measurement_unit));

/** @table quality_standard  Tiêu chuẩn chất lượng và thời hạn của chứng nhận. (14 dòng) */
INSERT INTO quality_standard (id, code, name, issuing_authority, scope, is_certificate_required, validity_months, is_active) VALUES
	(1, 'VIETGAP', 'VietGAP (TCVN 11892-1:2017)', 'Bộ Nông nghiệp và Môi trường', 'BOTH', TRUE, 36, TRUE),
	(2, 'GLOBALGAP', 'GLOBALG.A.P. IFA', 'FoodPLUS GmbH', 'BOTH', TRUE, 12, TRUE),
	(3, 'ORGANIC_VN', 'Hữu cơ TCVN 11041', 'Bộ Khoa học và Công nghệ', 'BOTH', TRUE, 24, TRUE),
	(4, 'USDA_NOP', 'USDA Organic (NOP)', 'Bộ Nông nghiệp Hoa Kỳ', 'BOTH', TRUE, 12, TRUE),
	(5, 'EU_ORGANIC', 'EU Organic (Quy định (EU) 2018/848)', 'Ủy ban châu Âu', 'BOTH', TRUE, 12, TRUE),
	(6, 'JAS_ORGANIC', 'JAS Organic', 'Bộ Nông Lâm Ngư nghiệp Nhật Bản', 'BOTH', TRUE, 12, TRUE),
	(7, 'RAINFOREST', 'Rainforest Alliance', 'Rainforest Alliance', 'PRODUCTION_AREA', TRUE, 36, TRUE),
	(8, 'FAIRTRADE', 'Fairtrade', 'Fairtrade International', 'PRODUCTION_AREA', TRUE, 36, TRUE),
	(9, 'C4', '4C (Common Code for the Coffee Community)', '4C Services GmbH', 'PRODUCTION_AREA', TRUE, 36, TRUE),
	(10, 'PGS', 'Hữu cơ PGS (hệ thống đảm bảo cùng tham gia)', 'Hiệp hội Nông nghiệp hữu cơ Việt Nam', 'BOTH', TRUE, 24, TRUE),
	(11, 'HACCP', 'HACCP (TCVN 5603:2023)', 'Tổ chức chứng nhận được công nhận', 'SUPPLY_LOT', TRUE, 36, TRUE),
	(12, 'ISO22000', 'ISO 22000:2018', 'Tổ chức chứng nhận được công nhận', 'SUPPLY_LOT', TRUE, 36, TRUE),
	(13, 'BRCGS', 'BRCGS Food Safety', 'BRCGS', 'SUPPLY_LOT', TRUE, 12, TRUE),
	(14, 'OCOP', 'OCOP (Chương trình Mỗi xã một sản phẩm)', 'UBND cấp tỉnh', 'SUPPLY_LOT', TRUE, 36, TRUE)
ON CONFLICT DO NOTHING;
SELECT setval(pg_get_serial_sequence('quality_standard', 'id'), (SELECT max(id) FROM quality_standard));

/** @table delivery_zone  Khu vực giao nhận: tỉnh thuộc khu, khu đích được phép và số giờ vận chuyển. (10 dòng) */
INSERT INTO delivery_zone (id, code, name, region_group, provinces, allowed_destination_zones, transit_lead_time_hours, is_active) VALUES
	(1, 'DBSH', 'Đồng bằng sông Hồng', 'NORTH', 'Hà Nội, Hải Phòng, Hưng Yên, Bắc Ninh, Ninh Bình', 'DBSH,DONG_BAC,TAY_BAC,BAC_TRUNG_BO', 12, TRUE),
	(2, 'DONG_BAC', 'Trung du và miền núi Đông Bắc', 'NORTH', 'Quảng Ninh, Lạng Sơn, Cao Bằng, Thái Nguyên, Tuyên Quang, Phú Thọ', 'DONG_BAC,DBSH', 16, TRUE),
	(3, 'TAY_BAC', 'Tây Bắc', 'NORTH', 'Lào Cai, Sơn La, Lai Châu, Điện Biên', 'TAY_BAC,DBSH', 20, TRUE),
	(4, 'BAC_TRUNG_BO', 'Bắc Trung Bộ', 'CENTRAL', 'Thanh Hóa, Nghệ An, Hà Tĩnh, Quảng Trị, Huế', 'BAC_TRUNG_BO,DBSH,NAM_TRUNG_BO', 18, TRUE),
	(5, 'NAM_TRUNG_BO', 'Duyên hải Nam Trung Bộ', 'CENTRAL', 'Đà Nẵng, Quảng Ngãi, Khánh Hòa', 'NAM_TRUNG_BO,BAC_TRUNG_BO,TAY_NGUYEN,DNB', 16, TRUE),
	(6, 'TAY_NGUYEN', 'Tây Nguyên', 'HIGHLANDS', 'Gia Lai, Đắk Lắk, Lâm Đồng', 'TAY_NGUYEN,NAM_TRUNG_BO,DNB', 12, TRUE),
	(7, 'DNB', 'Đông Nam Bộ', 'SOUTH', 'TP. Hồ Chí Minh, Đồng Nai, Tây Ninh', 'DNB,DBSCL,TAY_NGUYEN,NAM_TRUNG_BO', 8, TRUE),
	(8, 'DBSCL', 'Đồng bằng sông Cửu Long', 'SOUTH', 'Cần Thơ, Vĩnh Long, Đồng Tháp, An Giang, Cà Mau', 'DBSCL,DNB', 10, TRUE),
	(9, 'NOI_THANH_HN', 'Nội thành Hà Nội (giao trong ngày)', 'NORTH', 'Hà Nội', 'NOI_THANH_HN,DBSH', 4, TRUE),
	(10, 'NOI_THANH_HCM', 'Nội thành TP. Hồ Chí Minh (giao trong ngày)', 'SOUTH', 'TP. Hồ Chí Minh', 'NOI_THANH_HCM,DNB', 4, TRUE)
ON CONFLICT DO NOTHING;
SELECT setval(pg_get_serial_sequence('delivery_zone', 'id'), (SELECT max(id) FROM delivery_zone));

/** @table product  Loại nông sản trong danh mục. (94 dòng) */
INSERT INTO product (id, name, name_vi, crop_category_id, default_unit_id, scientific_name, default_season, shelf_life_days, is_active, sort_order) VALUES
	(1, 'Dragon fruit', 'Thanh long', 1, 1, 'Hylocereus undatus', 'QUANH_NAM', 25, TRUE, 10),
	(2, 'Mango', 'Xoài', 1, 1, 'Mangifera indica', 'DONG_XUAN', 14, TRUE, 20),
	(3, 'Durian', 'Sầu riêng', 1, 1, 'Durio zibethinus', 'MUA_MUA', 7, TRUE, 30),
	(4, 'Pomelo', 'Bưởi', 1, 1, 'Citrus maxima', 'QUANH_NAM', 45, TRUE, 40),
	(5, 'Avocado', 'Bơ', 1, 1, 'Persea americana', 'MUA_MUA', 10, TRUE, 50),
	(6, 'Lychee', 'Vải thiều', 1, 1, 'Litchi chinensis', 'HE_THU', 5, TRUE, 60),
	(7, 'Longan', 'Nhãn', 1, 1, 'Dimocarpus longan', 'HE_THU', 7, TRUE, 70),
	(8, 'Rambutan', 'Chôm chôm', 1, 1, 'Nephelium lappaceum', 'HE_THU', 7, TRUE, 80),
	(9, 'Mangosteen', 'Măng cụt', 1, 1, 'Garcinia mangostana', 'HE_THU', 20, TRUE, 90),
	(10, 'Banana', 'Chuối', 1, 1, 'Musa acuminata', 'QUANH_NAM', 12, TRUE, 100),
	(11, 'Pineapple', 'Dứa', 1, 1, 'Ananas comosus', 'DONG_XUAN', 14, TRUE, 110),
	(12, 'Orange', 'Cam', 1, 1, 'Citrus sinensis', 'THU_DONG', 30, TRUE, 120),
	(13, 'King mandarin', 'Cam sành', 1, 1, 'Citrus nobilis', 'THU_DONG', 30, TRUE, 130),
	(14, 'Tangerine', 'Quýt', 1, 1, 'Citrus reticulata', 'THU_DONG', 21, TRUE, 140),
	(15, 'Seedless lime', 'Chanh không hạt', 1, 1, 'Citrus latifolia', 'QUANH_NAM', 21, TRUE, 150),
	(16, 'Passion fruit', 'Chanh dây', 1, 1, 'Passiflora edulis', 'QUANH_NAM', 14, TRUE, 160),
	(17, 'Jackfruit', 'Mít', 1, 1, 'Artocarpus heterophyllus', 'QUANH_NAM', 7, TRUE, 170),
	(18, 'Guava', 'Ổi', 1, 1, 'Psidium guajava', 'QUANH_NAM', 10, TRUE, 180),
	(19, 'Papaya', 'Đu đủ', 1, 1, 'Carica papaya', 'QUANH_NAM', 7, TRUE, 190),
	(20, 'Watermelon', 'Dưa hấu', 1, 1, 'Citrullus lanatus', 'DONG_XUAN', 21, TRUE, 200),
	(21, 'Cantaloupe melon', 'Dưa lưới', 1, 1, 'Cucumis melo', 'QUANH_NAM', 14, TRUE, 210),
	(22, 'Sugar apple', 'Mãng cầu ta', 1, 1, 'Annona squamosa', 'HE_THU', 5, TRUE, 220),
	(23, 'Soursop', 'Mãng cầu xiêm', 1, 1, 'Annona muricata', 'QUANH_NAM', 5, TRUE, 230),
	(24, 'Star apple', 'Vú sữa', 1, 1, 'Chrysophyllum cainito', 'DONG_XUAN', 10, TRUE, 240),
	(25, 'Young coconut', 'Dừa xiêm', 1, 1, 'Cocos nucifera', 'QUANH_NAM', 30, TRUE, 250),
	(26, 'Plum', 'Mận hậu', 1, 1, 'Prunus salicina', 'HE_THU', 10, TRUE, 260),
	(27, 'Persimmon', 'Hồng', 1, 1, 'Diospyros kaki', 'THU_DONG', 14, TRUE, 270),
	(28, 'Grape', 'Nho', 1, 1, 'Vitis vinifera', 'QUANH_NAM', 14, TRUE, 280),
	(29, 'Strawberry', 'Dâu tây', 1, 1, 'Fragaria × ananassa', 'DONG_XUAN', 5, TRUE, 290),
	(30, 'Sapodilla', 'Hồng xiêm', 1, 1, 'Manilkara zapota', 'QUANH_NAM', 10, TRUE, 300),
	(31, 'Tomato', 'Cà chua', 3, 1, 'Solanum lycopersicum', 'QUANH_NAM', 14, TRUE, 310),
	(32, 'Cucumber', 'Dưa leo', 3, 1, 'Cucumis sativus', 'QUANH_NAM', 10, TRUE, 320),
	(33, 'Chili', 'Ớt', 3, 1, 'Capsicum frutescens', 'QUANH_NAM', 14, TRUE, 330),
	(34, 'Bell pepper', 'Ớt chuông', 3, 1, 'Capsicum annuum', 'QUANH_NAM', 14, TRUE, 340),
	(35, 'Pumpkin', 'Bí đỏ', 3, 1, 'Cucurbita moschata', 'QUANH_NAM', 60, TRUE, 350),
	(36, 'Wax gourd', 'Bí xanh', 3, 1, 'Benincasa hispida', 'QUANH_NAM', 30, TRUE, 360),
	(37, 'Bitter melon', 'Khổ qua', 3, 1, 'Momordica charantia', 'QUANH_NAM', 7, TRUE, 370),
	(38, 'Okra', 'Đậu bắp', 3, 1, 'Abelmoschus esculentus', 'QUANH_NAM', 5, TRUE, 380),
	(39, 'Green bean', 'Đậu cô ve', 3, 1, 'Phaseolus vulgaris', 'QUANH_NAM', 7, TRUE, 390),
	(40, 'Sweet corn', 'Ngô ngọt', 3, 1, 'Zea mays var. saccharata', 'QUANH_NAM', 5, TRUE, 400),
	(41, 'Cabbage', 'Bắp cải', 2, 1, 'Brassica oleracea var. capitata', 'QUANH_NAM', 30, TRUE, 410),
	(42, 'Cauliflower', 'Súp lơ trắng', 2, 1, 'Brassica oleracea var. botrytis', 'QUANH_NAM', 14, TRUE, 420),
	(43, 'Broccoli', 'Súp lơ xanh', 2, 1, 'Brassica oleracea var. italica', 'QUANH_NAM', 10, TRUE, 430),
	(44, 'Lettuce', 'Xà lách', 2, 1, 'Lactuca sativa', 'QUANH_NAM', 7, TRUE, 440),
	(45, 'Water spinach', 'Rau muống', 2, 1, 'Ipomoea aquatica', 'QUANH_NAM', 3, TRUE, 450),
	(46, 'Bok choy', 'Cải thìa', 2, 1, 'Brassica rapa subsp. chinensis', 'QUANH_NAM', 5, TRUE, 460),
	(47, 'Choy sum', 'Cải ngọt', 2, 1, 'Brassica rapa var. parachinensis', 'QUANH_NAM', 4, TRUE, 470),
	(48, 'Mustard green', 'Cải bẹ xanh', 2, 1, 'Brassica juncea', 'QUANH_NAM', 5, TRUE, 480),
	(49, 'Malabar spinach', 'Mồng tơi', 2, 1, 'Basella alba', 'HE_THU', 3, TRUE, 490),
	(50, 'Mixed herbs', 'Rau thơm các loại', 2, 1, NULL, 'QUANH_NAM', 4, TRUE, 500),
	(51, 'Potato', 'Khoai tây', 4, 1, 'Solanum tuberosum', 'THU_DONG', 90, TRUE, 510),
	(52, 'Sweet potato', 'Khoai lang', 4, 1, 'Ipomoea batatas', 'QUANH_NAM', 60, TRUE, 520),
	(53, 'Taro', 'Khoai môn', 4, 1, 'Colocasia esculenta', 'QUANH_NAM', 45, TRUE, 530),
	(54, 'Cassava', 'Sắn (khoai mì)', 4, 1, 'Manihot esculenta', 'MUA_KHO', 3, TRUE, 540),
	(55, 'Carrot', 'Cà rốt', 4, 1, 'Daucus carota subsp. sativus', 'QUANH_NAM', 45, TRUE, 550),
	(56, 'White radish', 'Củ cải trắng', 4, 1, 'Raphanus sativus', 'THU_DONG', 21, TRUE, 560),
	(57, 'Onion', 'Hành tây', 4, 1, 'Allium cepa', 'THU_DONG', 90, TRUE, 570),
	(58, 'Jicama', 'Củ đậu', 4, 1, 'Pachyrhizus erosus', 'DONG_XUAN', 30, TRUE, 580),
	(59, 'Beetroot', 'Củ dền', 4, 1, 'Beta vulgaris', 'QUANH_NAM', 45, TRUE, 590),
	(60, 'Kohlrabi', 'Su hào', 4, 1, 'Brassica oleracea var. gongylodes', 'THU_DONG', 21, TRUE, 600),
	(61, 'Shallot', 'Hành tím', 5, 1, 'Allium cepa var. aggregatum', 'DONG_XUAN', 120, TRUE, 610),
	(62, 'Garlic', 'Tỏi', 5, 1, 'Allium sativum', 'DONG_XUAN', 180, TRUE, 620),
	(63, 'Ginger', 'Gừng', 5, 1, 'Zingiber officinale', 'THU_DONG', 60, TRUE, 630),
	(64, 'Turmeric', 'Nghệ', 5, 1, 'Curcuma longa', 'THU_DONG', 60, TRUE, 640),
	(65, 'Lemongrass', 'Sả', 5, 1, 'Cymbopogon citratus', 'QUANH_NAM', 21, TRUE, 650),
	(66, 'Spring onion', 'Hành lá', 5, 1, 'Allium fistulosum', 'QUANH_NAM', 5, TRUE, 660),
	(67, 'Straw mushroom', 'Nấm rơm', 6, 1, 'Volvariella volvacea', 'QUANH_NAM', 2, TRUE, 670),
	(68, 'Oyster mushroom', 'Nấm bào ngư', 6, 1, 'Pleurotus ostreatus', 'QUANH_NAM', 5, TRUE, 680),
	(69, 'King oyster mushroom', 'Nấm đùi gà', 6, 1, 'Pleurotus eryngii', 'QUANH_NAM', 10, TRUE, 690),
	(70, 'Shiitake', 'Nấm hương', 6, 1, 'Lentinula edodes', 'THU_DONG', 10, TRUE, 700),
	(71, 'Enoki', 'Nấm kim châm', 6, 1, 'Flammulina velutipes', 'QUANH_NAM', 10, TRUE, 710),
	(72, 'Paddy rice', 'Lúa tươi', 7, 1, 'Oryza sativa', 'DONG_XUAN', 3, TRUE, 720),
	(73, 'Milled rice', 'Gạo trắng', 7, 1, 'Oryza sativa', 'QUANH_NAM', 365, TRUE, 730),
	(74, 'Fragrant rice', 'Gạo thơm', 7, 1, 'Oryza sativa', 'QUANH_NAM', 365, TRUE, 740),
	(75, 'Glutinous rice', 'Gạo nếp', 7, 1, 'Oryza sativa var. glutinosa', 'QUANH_NAM', 365, TRUE, 750),
	(76, 'Brown rice', 'Gạo lứt', 7, 1, 'Oryza sativa', 'QUANH_NAM', 270, TRUE, 760),
	(77, 'Field corn', 'Ngô hạt', 8, 1, 'Zea mays', 'HE_THU', 180, TRUE, 770),
	(78, 'Mung bean', 'Đậu xanh', 8, 1, 'Vigna radiata', 'HE_THU', 365, TRUE, 780),
	(79, 'Soybean', 'Đậu nành', 8, 1, 'Glycine max', 'HE_THU', 365, TRUE, 790),
	(80, 'Peanut', 'Đậu phộng', 8, 1, 'Arachis hypogaea', 'DONG_XUAN', 180, TRUE, 800),
	(81, 'Black bean', 'Đậu đen', 8, 1, 'Vigna unguiculata', 'HE_THU', 365, TRUE, 810),
	(82, 'Robusta green coffee', 'Cà phê nhân Robusta', 9, 1, 'Coffea canephora', 'MUA_KHO', 365, TRUE, 820),
	(83, 'Arabica green coffee', 'Cà phê nhân Arabica', 9, 1, 'Coffea arabica', 'MUA_KHO', 365, TRUE, 830),
	(84, 'Coffee cherry', 'Cà phê quả tươi', 9, 1, 'Coffea canephora', 'MUA_KHO', 2, TRUE, 840),
	(85, 'Fermented cocoa beans', 'Hạt ca cao lên men', 9, 1, 'Theobroma cacao', 'QUANH_NAM', 365, TRUE, 850),
	(86, 'Black pepper', 'Hồ tiêu đen', 10, 1, 'Piper nigrum', 'MUA_KHO', 540, TRUE, 860),
	(87, 'White pepper', 'Hồ tiêu sọ', 10, 1, 'Piper nigrum', 'MUA_KHO', 540, TRUE, 870),
	(88, 'Cassia bark', 'Quế', 10, 1, 'Cinnamomum cassia', 'THU_DONG', 720, TRUE, 880),
	(89, 'Star anise', 'Hoa hồi', 10, 1, 'Illicium verum', 'THU_DONG', 720, TRUE, 890),
	(90, 'Raw cashew nut', 'Điều thô', 11, 1, 'Anacardium occidentale', 'MUA_KHO', 365, TRUE, 900),
	(91, 'Macadamia in shell', 'Mắc ca nguyên vỏ', 11, 1, 'Macadamia integrifolia', 'MUA_MUA', 365, TRUE, 910),
	(92, 'Fresh tea shoots', 'Chè búp tươi', 12, 1, 'Camellia sinensis', 'HE_THU', 1, TRUE, 920),
	(93, 'Dried green tea', 'Chè xanh khô', 12, 1, 'Camellia sinensis', 'QUANH_NAM', 540, TRUE, 930),
	(94, 'Shan tuyet tea', 'Chè Shan tuyết', 12, 1, 'Camellia sinensis var. assamica', 'DONG_XUAN', 540, TRUE, 940)
ON CONFLICT DO NOTHING;
SELECT setval(pg_get_serial_sequence('product', 'id'), (SELECT max(id) FROM product));

/** @table variety  Giống của từng loại nông sản. (148 dòng) */
INSERT INTO variety (id, product_id, name, origin_region, typical_growth_days, characteristics, is_active) VALUES
	(1, 1, 'Ruột trắng Bình Thuận', 'Lâm Đồng (Bình Thuận cũ)', 150, 'Vỏ đỏ tươi, tai xanh, ruột trắng, vị ngọt thanh; chủ lực xuất khẩu', TRUE),
	(2, 1, 'Ruột đỏ LĐ5', 'Tây Ninh (Long An cũ)', 150, 'Ruột đỏ tím, Brix 17–20, quả 350–600 g', TRUE),
	(3, 1, 'Ruột đỏ Chợ Gạo', 'Đồng Tháp (Tiền Giang cũ)', 150, 'Ruột đỏ, vỏ mỏng, ít chua, hợp thị trường nội địa', TRUE),
	(4, 2, 'Cát Hòa Lộc', 'Đồng Tháp (Tiền Giang cũ)', 110, 'Thịt vàng, thơm, ngọt đậm; quả 400–600 g', TRUE),
	(5, 2, 'Cát Chu', 'Đồng Tháp', 105, 'Vỏ mỏng, chua ngọt, chịu vận chuyển', TRUE),
	(6, 2, 'Keo', 'An Giang', 120, 'Vỏ xanh dày, giòn, chủ yếu xuất khẩu và chế biến', TRUE),
	(7, 2, 'Đài Loan (xoài Ba màu)', 'Khánh Hòa', 120, 'Quả to 0,8–1,2 kg, ăn sống hoặc chín', TRUE),
	(8, 2, 'Tròn Yên Châu', 'Sơn La', 100, 'Quả nhỏ, thơm đặc trưng, chín sớm tháng 5', TRUE),
	(9, 3, 'Ri6', 'Vĩnh Long (Bến Tre cũ)', 120, 'Cơm vàng, hạt lép, béo; trái 2,5–4 kg', TRUE),
	(10, 3, 'Monthong', 'Đắk Lắk', 130, 'Cơm dày, ít mùi, hợp xuất khẩu Trung Quốc', TRUE),
	(11, 3, 'Musang King', 'Lâm Đồng (Đắk Nông cũ)', 120, 'Cơm vàng đậm, vị đắng nhẹ, giá cao', TRUE),
	(12, 3, 'Chuồng Bò', 'Đồng Nai', 115, 'Giống bản địa, cơm vàng nhạt, thơm', TRUE),
	(13, 4, 'Da xanh', 'Vĩnh Long (Bến Tre cũ)', 210, 'Vỏ xanh, múi hồng, ráo nước, 1,2–2 kg', TRUE),
	(14, 4, 'Năm Roi', 'Vĩnh Long', 210, 'Múi trắng, vị ngọt thanh, ít hạt', TRUE),
	(15, 4, 'Diễn', 'Hà Nội', 240, 'Quả tròn, vỏ vàng khi chín, ngọt mát; vụ Tết', TRUE),
	(16, 4, 'Thanh trà', 'Huế', 240, 'Quả nhỏ, múi giòn, vị ngọt hơi the', TRUE),
	(17, 5, 'Booth 7', 'Đắk Lắk', 210, 'Vỏ xanh, cơm vàng, chín vụ muộn tháng 8–10', TRUE),
	(18, 5, '034', 'Lâm Đồng', 200, 'Quả dài, cơm dẻo, năng suất cao', TRUE),
	(19, 5, 'Hass', 'Lâm Đồng', 240, 'Vỏ sần chuyển tím đen khi chín, hợp xuất khẩu', TRUE),
	(20, 6, 'Thiều Lục Ngạn', 'Bắc Ninh (Bắc Giang cũ)', 100, 'Cùi dày, hạt nhỏ, ngọt đậm', TRUE),
	(21, 6, 'Thiều Thanh Hà', 'Hải Phòng (Hải Dương cũ)', 100, 'Vỏ đỏ, cùi trắng trong, thơm', TRUE),
	(22, 7, 'Hương Chi', 'Hưng Yên', 120, 'Cùi dày, ráo, ngọt sắc', TRUE),
	(23, 7, 'Ido', 'Đồng Tháp', 120, 'Cho trái nghịch vụ, cùi giòn, xuất khẩu', TRUE),
	(24, 7, 'Xuồng cơm vàng', 'Vĩnh Long (Bến Tre cũ)', 120, 'Trái to, cơm vàng, ngọt', TRUE),
	(25, 8, 'Java', 'Đồng Nai', 110, 'Vỏ đỏ, tróc, cơm giòn', TRUE),
	(26, 8, 'Thái (chôm chôm nhãn)', 'Vĩnh Long (Bến Tre cũ)', 110, 'Trái nhỏ, cơm ráo, ngọt', TRUE),
	(27, 9, 'Măng cụt Lái Thiêu', 'TP. Hồ Chí Minh (Bình Dương cũ)', 130, 'Trái vừa, vỏ tím, cơm trắng', TRUE),
	(28, 9, 'Măng cụt Cái Mơn', 'Vĩnh Long (Bến Tre cũ)', 130, 'Trái to, ít mủ, chua ngọt', TRUE),
	(29, 10, 'Cavendish (chuối già Nam Mỹ)', 'Đồng Nai', 300, 'Nải đều, xuất khẩu Nhật Bản, Hàn Quốc', TRUE),
	(30, 10, 'Chuối tiêu hồng', 'Hưng Yên', 300, 'Thơm, ngọt, vỏ mỏng', TRUE),
	(31, 10, 'Chuối Laba', 'Lâm Đồng', 330, 'Giống đặc sản Đức Trọng, thịt dẻo', TRUE),
	(32, 11, 'Queen (dứa Đồng Giao)', 'Ninh Bình', 450, 'Quả nhỏ, mắt sâu, thơm, hợp chế biến', TRUE),
	(33, 11, 'Khóm Cầu Đúc', 'Cần Thơ (Hậu Giang cũ)', 420, 'Ngọt, ít xơ, quả 0,8–1 kg', TRUE),
	(34, 11, 'MD2', 'Nghệ An', 420, 'Ruột vàng, ngọt cao, xuất khẩu tươi', TRUE),
	(35, 12, 'Cam Vinh (Xã Đoài)', 'Nghệ An', 270, 'Vỏ mỏng, nhiều nước, thơm', TRUE),
	(36, 12, 'Cam bù Hương Sơn', 'Hà Tĩnh', 300, 'Quả vàng khi chín, ngọt đậm; vụ Tết', TRUE),
	(37, 12, 'Cam xoàn', 'Đồng Tháp', 240, 'Vỏ xanh vàng, ngọt thanh', TRUE),
	(38, 13, 'Cam sành Hàm Yên', 'Tuyên Quang (Hà Giang cũ)', 300, 'Vỏ sần, múi vàng cam, chua ngọt', TRUE),
	(39, 13, 'Cam sành Tam Bình', 'Vĩnh Long', 270, 'Trái to, nhiều nước', TRUE),
	(40, 14, 'Quýt đường', 'Đồng Tháp', 240, 'Vỏ mỏng, ngọt, ít hạt', TRUE),
	(41, 14, 'Quýt hồng Lai Vung', 'Đồng Tháp', 270, 'Vỏ hồng, bán vụ Tết', TRUE),
	(42, 15, 'Chanh không hạt (Persian)', 'Tây Ninh (Long An cũ)', 150, 'Quả xanh bóng, không hạt, xuất khẩu', TRUE),
	(43, 16, 'Đài Nông 1 (chanh dây tím)', 'Gia Lai', 150, 'Vỏ tím, nhiều dịch, hợp chế biến nước ép', TRUE),
	(44, 16, 'Chanh dây vàng', 'Đắk Lắk', 160, 'Vỏ vàng, vị ngọt, ăn tươi', TRUE),
	(45, 17, 'Mít Thái siêu sớm', 'Đồng Tháp (Tiền Giang cũ)', 540, 'Múi vàng, giòn, ra trái sau 18 tháng', TRUE),
	(46, 18, 'Ổi Nữ Hoàng', 'Đồng Nai', 120, 'Ruột trắng, giòn, ít hạt', TRUE),
	(47, 18, 'Ổi ruột đỏ', 'Đồng Tháp', 120, 'Ruột hồng đỏ, thơm', TRUE),
	(48, 19, 'Ruột đỏ Đài Loan', 'Đồng Nai', 240, 'Ruột đỏ, ngọt, chịu vận chuyển', TRUE),
	(49, 20, 'Hắc Mỹ Nhân', 'Quảng Ngãi', 70, 'Vỏ sọc đen, ruột đỏ, 3–4 kg', TRUE),
	(50, 21, 'Taki', 'TP. Hồ Chí Minh (Bà Rịa - Vũng Tàu cũ)', 75, 'Lưới đều, ruột cam, Brix 14–16', TRUE),
	(51, 21, 'Kim Hoàng Hậu', 'Đồng Nai', 70, 'Vỏ vàng, giòn ngọt', TRUE),
	(52, 22, 'Mãng cầu ta Bà Đen', 'Tây Ninh', 120, 'Trái 250–400 g, ngọt đậm', TRUE),
	(53, 23, 'Mãng cầu xiêm Bến Tre', 'Vĩnh Long (Bến Tre cũ)', 150, 'Trái to, chua ngọt, làm nước ép', TRUE),
	(54, 24, 'Lò Rèn Vĩnh Kim', 'Đồng Tháp (Tiền Giang cũ)', 180, 'Vỏ xanh bóng, sữa ngọt, xuất khẩu Mỹ', TRUE),
	(55, 25, 'Dừa xiêm xanh', 'Vĩnh Long (Bến Tre cũ)', 210, 'Nước ngọt, trái 1,2–1,5 kg', TRUE),
	(56, 25, 'Dừa xiêm lùn', 'Vĩnh Long (Trà Vinh cũ)', 200, 'Trái nhỏ, nước thơm, xuất khẩu', TRUE),
	(57, 26, 'Mận hậu Mộc Châu', 'Sơn La', 110, 'Quả giòn, chua ngọt, chín tháng 5–6', TRUE),
	(58, 27, 'Hồng giòn Đà Lạt', 'Lâm Đồng', 180, 'Quả giòn, ngọt, vỏ vàng cam', TRUE),
	(59, 28, 'Nho đỏ Cardinal', 'Khánh Hòa (Ninh Thuận cũ)', 110, 'Chùm vừa, vị chua ngọt', TRUE),
	(60, 28, 'Nho xanh NH01-48', 'Khánh Hòa (Ninh Thuận cũ)', 120, 'Quả xanh, ngọt đậm', TRUE),
	(61, 29, 'Dâu Mỹ Đá', 'Lâm Đồng', 90, 'Quả to, đỏ, giòn', TRUE),
	(62, 30, 'Hồng xiêm Xuân Đỉnh', 'Hà Nội', 180, 'Quả nhỏ, ngọt lịm', TRUE),
	(63, 31, 'Cà chua Beef', 'Lâm Đồng', 90, 'Quả to 200–300 g, thịt dày, trồng nhà kính', TRUE),
	(64, 31, 'Cà chua bi đỏ', 'Lâm Đồng', 85, 'Quả nhỏ 15–20 g, ngọt', TRUE),
	(65, 31, 'Savior', 'Hải Phòng', 95, 'Quả tròn, chịu nhiệt, trồng ngoài đồng', TRUE),
	(66, 32, 'Dưa leo baby', 'Lâm Đồng', 45, 'Quả nhỏ, giòn, trồng nhà màng', TRUE),
	(67, 32, 'Dưa leo F1 Mummy', 'Đồng Nai', 40, 'Năng suất cao, quả dài 18–20 cm', TRUE),
	(68, 33, 'Ớt chỉ thiên', 'Quảng Ngãi', 100, 'Cay nồng, quả nhỏ, xuất khẩu', TRUE),
	(69, 33, 'Ớt sừng vàng', 'Đồng Tháp', 100, 'Quả dài, đỏ tươi, ít cay', TRUE),
	(70, 34, 'Ớt chuông Đà Lạt đỏ', 'Lâm Đồng', 120, 'Quả 200–250 g, dày thịt, nhà kính', TRUE),
	(71, 35, 'Bí đỏ hồ lô', 'Đắk Lắk', 90, 'Ruột vàng, bùi, quả 1–2 kg', TRUE),
	(72, 36, 'Bí xanh chân vịt', 'Hưng Yên', 85, 'Quả dài, ruột đặc', TRUE),
	(73, 37, 'Khổ qua rừng lai', 'Đồng Nai', 60, 'Quả nhỏ, đắng nhẹ', TRUE),
	(74, 38, 'Đậu bắp xanh F1', 'Đồng Tháp', 50, 'Quả xanh, mềm, xuất khẩu Nhật Bản', TRUE),
	(75, 39, 'Đậu cô ve leo', 'Lâm Đồng', 60, 'Quả thẳng, ít xơ', TRUE),
	(76, 40, 'Ngô ngọt Sugar 75', 'Đồng Nai', 75, 'Hạt vàng, ngọt, bắp 300–400 g', TRUE),
	(77, 41, 'Bắp cải trái tim', 'Lâm Đồng', 85, 'Bắp nhọn, lá giòn, 1–1,5 kg', TRUE),
	(78, 41, 'Bắp cải tròn Green Nova', 'Lâm Đồng', 90, 'Bắp chắc, 1,5–2,5 kg', TRUE),
	(79, 41, 'Bắp cải KK Cross', 'Hải Phòng', 100, 'Trồng vụ đông, bắp tròn dẹt', TRUE),
	(80, 42, 'Súp lơ trắng Snow Crown', 'Lâm Đồng', 80, 'Hoa trắng chắc, 0,8–1,2 kg', TRUE),
	(81, 43, 'Súp lơ xanh Green Magic', 'Lâm Đồng', 75, 'Hoa xanh đậm, nụ nhỏ', TRUE),
	(82, 44, 'Xà lách Romaine', 'Lâm Đồng', 45, 'Lá dài, giòn, trồng thủy canh', TRUE),
	(83, 44, 'Xà lách cuộn Iceberg', 'Lâm Đồng', 60, 'Bắp chặt 500–700 g', TRUE),
	(84, 45, 'Rau muống hạt', 'Hà Nội', 25, 'Cọng xanh, giòn', TRUE),
	(85, 46, 'Cải thìa Đài Loan', 'Hà Nội', 30, 'Bẹ trắng, lá xanh đậm', TRUE),
	(86, 47, 'Cải ngọt Tosakan', 'Hà Nội', 30, 'Thân mập, lá xanh', TRUE),
	(87, 48, 'Cải bẹ xanh mỡ', 'Hưng Yên', 40, 'Lá to, cay nhẹ', TRUE),
	(88, 49, 'Mồng tơi lá to', 'Hà Nội', 30, 'Lá dày, nhớt', TRUE),
	(89, 50, 'Rau thơm Trà Quế', 'Đà Nẵng (Quảng Nam cũ)', 30, 'Húng, quế, tía tô; thơm đặc trưng', TRUE),
	(90, 51, 'Atlantic', 'Lâm Đồng', 95, 'Củ tròn, ruột trắng, dùng chế biến chip', TRUE),
	(91, 51, 'Khoai tây Marabel', 'Hưng Yên (Thái Bình cũ)', 90, 'Vỏ vàng, ruột vàng, ăn tươi', TRUE),
	(92, 52, 'Khoai lang tím Nhật', 'Vĩnh Long', 110, 'Vỏ tím, ruột vàng, xuất khẩu Trung Quốc', TRUE),
	(93, 52, 'Khoai lang mật', 'Lâm Đồng', 120, 'Ruột vàng cam, ngọt khi nướng', TRUE),
	(94, 53, 'Khoai môn sáp', 'Lạng Sơn', 240, 'Củ to, bở, dẻo', TRUE),
	(95, 54, 'KM94', 'Tây Ninh', 300, 'Hàm lượng tinh bột 26–28%, cho nhà máy tinh bột', TRUE),
	(96, 55, 'Cà rốt New Kuroda', 'Lâm Đồng', 100, 'Củ dài 18–20 cm, cam đậm', TRUE),
	(97, 55, 'Cà rốt Hải Dương', 'Hải Phòng (Hải Dương cũ)', 100, 'Trồng vụ đông, củ thẳng', TRUE),
	(98, 56, 'Củ cải trắng Nhật', 'Lâm Đồng', 60, 'Củ dài, trắng mịn', TRUE),
	(99, 57, 'Hành tây vàng Đà Lạt', 'Lâm Đồng', 120, 'Củ tròn 150–250 g', TRUE),
	(100, 58, 'Củ đậu Bắc Giang', 'Bắc Ninh (Bắc Giang cũ)', 120, 'Củ to, nhiều nước, giòn ngọt', TRUE)
ON CONFLICT DO NOTHING;
INSERT INTO variety (id, product_id, name, origin_region, typical_growth_days, characteristics, is_active) VALUES
	(101, 59, 'Củ dền đỏ', 'Lâm Đồng', 70, 'Củ tròn, đỏ tím', TRUE),
	(102, 60, 'Su hào xanh', 'Hưng Yên', 60, 'Củ tròn, giòn', TRUE),
	(103, 61, 'Hành tím Vĩnh Châu', 'Cần Thơ (Sóc Trăng cũ)', 75, 'Củ chắc, tím đỏ, thơm; chỉ dẫn địa lý', TRUE),
	(104, 61, 'Hành tím Lý Sơn', 'Quảng Ngãi', 75, 'Củ nhỏ, cay, thơm', TRUE),
	(105, 62, 'Tỏi Lý Sơn', 'Quảng Ngãi', 120, 'Củ nhỏ, tép trắng, thơm hăng', TRUE),
	(106, 62, 'Tỏi Phan Rang', 'Khánh Hòa (Ninh Thuận cũ)', 110, 'Tép to, vỏ tím nhạt', TRUE),
	(107, 63, 'Gừng sẻ', 'Lâm Đồng', 270, 'Củ nhỏ, cay nồng, nhiều tinh dầu', TRUE),
	(108, 64, 'Nghệ đỏ', 'Hưng Yên', 270, 'Ruột đỏ cam, hàm lượng curcumin cao', TRUE),
	(109, 65, 'Sả chanh', 'Tây Ninh', 120, 'Thơm mùi chanh, nhiều tinh dầu', TRUE),
	(110, 66, 'Hành lá Đài Loan', 'Hà Nội', 40, 'Lá xanh đậm, thân trắng dài', TRUE),
	(111, 67, 'Nấm rơm trắng', 'Đồng Tháp', 12, 'Trồng trên rơm rạ, thu sau 10–12 ngày', TRUE),
	(112, 68, 'Nấm bào ngư xám', 'Đồng Nai', 30, 'Mũ xám, giòn', TRUE),
	(113, 69, 'Nấm đùi gà', 'Lâm Đồng', 45, 'Thân to trắng, giòn dai', TRUE),
	(114, 70, 'Nấm hương mùa đông', 'Lào Cai', 90, 'Mũ nâu, dày, thơm', TRUE),
	(115, 71, 'Nấm kim châm trắng', 'Lâm Đồng', 50, 'Trồng trong phòng lạnh, thân dài', TRUE),
	(116, 72, 'Đài thơm 8', 'An Giang', 95, 'Lúa thơm, năng suất 7–8 tấn/ha', TRUE),
	(117, 72, 'OM 18', 'Đồng Tháp', 100, 'Hạt dài, gạo trong, xuất khẩu', TRUE),
	(118, 73, 'OM 5451', 'Cần Thơ', 95, 'Gạo trắng hạt dài, cơm mềm', TRUE),
	(119, 74, 'ST25', 'Cần Thơ (Sóc Trăng cũ)', 105, 'Gạo thơm lá dứa, hạt dài, cơm dẻo', TRUE),
	(120, 74, 'Jasmine 85', 'An Giang', 100, 'Gạo thơm, hạt dài trong', TRUE),
	(121, 74, 'Nàng Hoa 9', 'Đồng Tháp', 100, 'Thơm nhẹ, cơm mềm', TRUE),
	(122, 75, 'Nếp cái hoa vàng', 'Hưng Yên', 150, 'Hạt tròn, dẻo thơm; làm xôi, bánh chưng', TRUE),
	(123, 75, 'Nếp IR4625', 'An Giang', 100, 'Nếp hạt dài, dẻo', TRUE),
	(124, 76, 'Gạo lứt huyết rồng', 'Tây Ninh (Long An cũ)', 150, 'Vỏ đỏ nâu, giàu chất xơ', TRUE),
	(125, 77, 'Ngô lai NK7328', 'Sơn La', 110, 'Hạt vàng, cho thức ăn chăn nuôi', TRUE),
	(126, 78, 'Đậu xanh ĐX208', 'Đồng Tháp', 70, 'Hạt xanh mốc, to đều', TRUE),
	(127, 79, 'Đậu nành ĐT26', 'Hà Nội', 95, 'Hạt vàng, protein cao', TRUE),
	(128, 80, 'Đậu phộng L14', 'Nghệ An', 100, 'Củ 2 hạt, vỏ lụa hồng', TRUE),
	(129, 81, 'Đậu đen xanh lòng', 'Thanh Hóa', 80, 'Ruột xanh, nấu chè', TRUE),
	(130, 82, 'TR4', 'Đắk Lắk', 300, 'Hạt to, sàng 18 chiếm 70%', TRUE),
	(131, 82, 'TRS1', 'Gia Lai', 300, 'Chín muộn, kháng gỉ sắt', TRUE),
	(132, 82, 'Robusta vối địa phương', 'Lâm Đồng', 300, 'Cây già 15–20 năm, hạt vừa', TRUE),
	(133, 83, 'Catimor', 'Sơn La', 270, 'Trồng độ cao 800–1.200 m', TRUE),
	(134, 83, 'Typica Cầu Đất', 'Lâm Đồng', 270, 'Hương hoa quả, vị chua thanh', TRUE),
	(135, 84, 'Robusta quả chín', 'Đắk Lắk', 300, 'Hái chín ≥ 90%, cho sơ chế ướt', TRUE),
	(136, 85, 'TD5', 'Đồng Nai', 150, 'Hạt lên men 6 ngày, phơi khô ẩm 7%', TRUE),
	(137, 86, 'Vĩnh Linh', 'Gia Lai', 300, 'Hạt to, dung trọng 550–580 g/l', TRUE),
	(138, 86, 'Tiêu Phú Quốc', 'An Giang (Kiên Giang cũ)', 300, 'Thơm cay, chỉ dẫn địa lý', TRUE),
	(139, 86, 'Tiêu Lộc Ninh', 'Đồng Nai (Bình Phước cũ)', 300, 'Hạt chắc, cay nồng', TRUE),
	(140, 87, 'Tiêu sọ Chư Sê', 'Gia Lai', 300, 'Bóc vỏ, trắng ngà', TRUE),
	(141, 88, 'Quế Văn Yên', 'Lào Cai (Yên Bái cũ)', 3650, 'Vỏ dày, tinh dầu 3–4%', TRUE),
	(142, 89, 'Hồi Lạng Sơn', 'Lạng Sơn', 3650, 'Cánh đều 8 cánh, thơm', TRUE),
	(143, 90, 'Điều PN1', 'Đồng Nai (Bình Phước cũ)', 150, 'Hạt to, tỷ lệ nhân 30–32%', TRUE),
	(144, 90, 'Điều ghép AB0508', 'Gia Lai', 150, 'Năng suất cao, hạt đều', TRUE),
	(145, 91, 'Mắc ca OC', 'Lâm Đồng', 210, 'Hạt tròn, vỏ dày, tỷ lệ nhân 30%', TRUE),
	(146, 92, 'Trung du', 'Thái Nguyên', 45, 'Búp nhỏ, vị chát đậm', TRUE),
	(147, 93, 'Chè Tân Cương', 'Thái Nguyên', 45, 'Cánh nhỏ xoăn, nước xanh, hậu ngọt', TRUE),
	(148, 94, 'Shan tuyết cổ thụ', 'Tuyên Quang (Hà Giang cũ)', 60, 'Búp phủ lông trắng, hái từ cây cổ thụ', TRUE)
ON CONFLICT DO NOTHING;
SELECT setval(pg_get_serial_sequence('variety', 'id'), (SELECT max(id) FROM variety));

/** @table quality_grade  Hạng chất lượng theo từng loại nông sản. (142 dòng) */
INSERT INTO quality_grade (id, product_id, code, name, rank, defect_tolerance_percent, size_weight_spec, criteria_summary, is_active) VALUES
	(1, 1, 'XK', 'Xuất khẩu', 1, 2, 'Quả ≥ 450 g, tai xanh tươi, không nám', 'Xuất khẩu: Quả ≥ 450 g, tai xanh tươi, không nám; lỗi/dập tối đa 2%.', TRUE),
	(2, 1, 'L1', 'Loại 1', 2, 5, 'Quả 350–450 g', 'Loại 1: Quả 350–450 g; lỗi/dập tối đa 5%.', TRUE),
	(3, 1, 'L2', 'Loại 2', 3, 10, 'Quả 250–350 g, cho phép trầy nhẹ', 'Loại 2: Quả 250–350 g, cho phép trầy nhẹ; lỗi/dập tối đa 10%.', TRUE),
	(4, 2, 'XK', 'Xuất khẩu', 1, 3, 'Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu', 'Xuất khẩu: Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu; lỗi/dập tối đa 3%.', TRUE),
	(5, 2, 'L1', 'Loại 1', 2, 6, 'Kích cỡ đều, vỏ sáng, dập ≤ 5%', 'Loại 1: Kích cỡ đều, vỏ sáng, dập ≤ 5%; lỗi/dập tối đa 6%.', TRUE),
	(6, 2, 'L2', 'Loại 2', 3, 12, 'Cho phép lệch cỡ, trầy vỏ nhẹ', 'Loại 2: Cho phép lệch cỡ, trầy vỏ nhẹ; lỗi/dập tối đa 12%.', TRUE),
	(7, 3, 'A', 'Loại A', 1, 3, 'Trái 2,5–5 kg, ≥ 4 hộc đều', 'Loại A: Trái 2,5–5 kg, ≥ 4 hộc đều; lỗi/dập tối đa 3%.', TRUE),
	(8, 3, 'B', 'Loại B', 2, 8, 'Trái 1,8–2,5 kg hoặc 3 hộc', 'Loại B: Trái 1,8–2,5 kg hoặc 3 hộc; lỗi/dập tối đa 8%.', TRUE),
	(9, 3, 'C', 'Loại C', 3, 15, 'Trái dưới 1,8 kg, hộc lép', 'Loại C: Trái dưới 1,8 kg, hộc lép; lỗi/dập tối đa 15%.', TRUE),
	(10, 4, 'XK', 'Xuất khẩu', 1, 3, 'Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu', 'Xuất khẩu: Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu; lỗi/dập tối đa 3%.', TRUE),
	(11, 4, 'L1', 'Loại 1', 2, 6, 'Kích cỡ đều, vỏ sáng, dập ≤ 5%', 'Loại 1: Kích cỡ đều, vỏ sáng, dập ≤ 5%; lỗi/dập tối đa 6%.', TRUE),
	(12, 4, 'L2', 'Loại 2', 3, 12, 'Cho phép lệch cỡ, trầy vỏ nhẹ', 'Loại 2: Cho phép lệch cỡ, trầy vỏ nhẹ; lỗi/dập tối đa 12%.', TRUE),
	(13, 5, 'XK', 'Xuất khẩu', 1, 3, 'Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu', 'Xuất khẩu: Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu; lỗi/dập tối đa 3%.', TRUE),
	(14, 5, 'L1', 'Loại 1', 2, 6, 'Kích cỡ đều, vỏ sáng, dập ≤ 5%', 'Loại 1: Kích cỡ đều, vỏ sáng, dập ≤ 5%; lỗi/dập tối đa 6%.', TRUE),
	(15, 5, 'L2', 'Loại 2', 3, 12, 'Cho phép lệch cỡ, trầy vỏ nhẹ', 'Loại 2: Cho phép lệch cỡ, trầy vỏ nhẹ; lỗi/dập tối đa 12%.', TRUE),
	(16, 6, 'XK', 'Xuất khẩu', 1, 3, 'Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu', 'Xuất khẩu: Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu; lỗi/dập tối đa 3%.', TRUE),
	(17, 6, 'L1', 'Loại 1', 2, 6, 'Kích cỡ đều, vỏ sáng, dập ≤ 5%', 'Loại 1: Kích cỡ đều, vỏ sáng, dập ≤ 5%; lỗi/dập tối đa 6%.', TRUE),
	(18, 6, 'L2', 'Loại 2', 3, 12, 'Cho phép lệch cỡ, trầy vỏ nhẹ', 'Loại 2: Cho phép lệch cỡ, trầy vỏ nhẹ; lỗi/dập tối đa 12%.', TRUE),
	(19, 7, 'XK', 'Xuất khẩu', 1, 3, 'Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu', 'Xuất khẩu: Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu; lỗi/dập tối đa 3%.', TRUE),
	(20, 7, 'L1', 'Loại 1', 2, 6, 'Kích cỡ đều, vỏ sáng, dập ≤ 5%', 'Loại 1: Kích cỡ đều, vỏ sáng, dập ≤ 5%; lỗi/dập tối đa 6%.', TRUE),
	(21, 7, 'L2', 'Loại 2', 3, 12, 'Cho phép lệch cỡ, trầy vỏ nhẹ', 'Loại 2: Cho phép lệch cỡ, trầy vỏ nhẹ; lỗi/dập tối đa 12%.', TRUE),
	(22, 8, 'XK', 'Xuất khẩu', 1, 3, 'Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu', 'Xuất khẩu: Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu; lỗi/dập tối đa 3%.', TRUE),
	(23, 8, 'L1', 'Loại 1', 2, 6, 'Kích cỡ đều, vỏ sáng, dập ≤ 5%', 'Loại 1: Kích cỡ đều, vỏ sáng, dập ≤ 5%; lỗi/dập tối đa 6%.', TRUE),
	(24, 8, 'L2', 'Loại 2', 3, 12, 'Cho phép lệch cỡ, trầy vỏ nhẹ', 'Loại 2: Cho phép lệch cỡ, trầy vỏ nhẹ; lỗi/dập tối đa 12%.', TRUE),
	(25, 9, 'XK', 'Xuất khẩu', 1, 3, 'Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu', 'Xuất khẩu: Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu; lỗi/dập tối đa 3%.', TRUE),
	(26, 9, 'L1', 'Loại 1', 2, 6, 'Kích cỡ đều, vỏ sáng, dập ≤ 5%', 'Loại 1: Kích cỡ đều, vỏ sáng, dập ≤ 5%; lỗi/dập tối đa 6%.', TRUE),
	(27, 9, 'L2', 'Loại 2', 3, 12, 'Cho phép lệch cỡ, trầy vỏ nhẹ', 'Loại 2: Cho phép lệch cỡ, trầy vỏ nhẹ; lỗi/dập tối đa 12%.', TRUE),
	(28, 10, 'XK', 'Xuất khẩu', 1, 3, 'Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu', 'Xuất khẩu: Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu; lỗi/dập tối đa 3%.', TRUE),
	(29, 10, 'L1', 'Loại 1', 2, 6, 'Kích cỡ đều, vỏ sáng, dập ≤ 5%', 'Loại 1: Kích cỡ đều, vỏ sáng, dập ≤ 5%; lỗi/dập tối đa 6%.', TRUE),
	(30, 10, 'L2', 'Loại 2', 3, 12, 'Cho phép lệch cỡ, trầy vỏ nhẹ', 'Loại 2: Cho phép lệch cỡ, trầy vỏ nhẹ; lỗi/dập tối đa 12%.', TRUE),
	(31, 11, 'XK', 'Xuất khẩu', 1, 3, 'Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu', 'Xuất khẩu: Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu; lỗi/dập tối đa 3%.', TRUE),
	(32, 11, 'L1', 'Loại 1', 2, 6, 'Kích cỡ đều, vỏ sáng, dập ≤ 5%', 'Loại 1: Kích cỡ đều, vỏ sáng, dập ≤ 5%; lỗi/dập tối đa 6%.', TRUE),
	(33, 11, 'L2', 'Loại 2', 3, 12, 'Cho phép lệch cỡ, trầy vỏ nhẹ', 'Loại 2: Cho phép lệch cỡ, trầy vỏ nhẹ; lỗi/dập tối đa 12%.', TRUE),
	(34, 12, 'XK', 'Xuất khẩu', 1, 3, 'Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu', 'Xuất khẩu: Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu; lỗi/dập tối đa 3%.', TRUE),
	(35, 12, 'L1', 'Loại 1', 2, 6, 'Kích cỡ đều, vỏ sáng, dập ≤ 5%', 'Loại 1: Kích cỡ đều, vỏ sáng, dập ≤ 5%; lỗi/dập tối đa 6%.', TRUE),
	(36, 12, 'L2', 'Loại 2', 3, 12, 'Cho phép lệch cỡ, trầy vỏ nhẹ', 'Loại 2: Cho phép lệch cỡ, trầy vỏ nhẹ; lỗi/dập tối đa 12%.', TRUE),
	(37, 13, 'XK', 'Xuất khẩu', 1, 3, 'Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu', 'Xuất khẩu: Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu; lỗi/dập tối đa 3%.', TRUE),
	(38, 13, 'L1', 'Loại 1', 2, 6, 'Kích cỡ đều, vỏ sáng, dập ≤ 5%', 'Loại 1: Kích cỡ đều, vỏ sáng, dập ≤ 5%; lỗi/dập tối đa 6%.', TRUE),
	(39, 13, 'L2', 'Loại 2', 3, 12, 'Cho phép lệch cỡ, trầy vỏ nhẹ', 'Loại 2: Cho phép lệch cỡ, trầy vỏ nhẹ; lỗi/dập tối đa 12%.', TRUE),
	(40, 16, 'XK', 'Xuất khẩu', 1, 3, 'Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu', 'Xuất khẩu: Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu; lỗi/dập tối đa 3%.', TRUE),
	(41, 16, 'L1', 'Loại 1', 2, 6, 'Kích cỡ đều, vỏ sáng, dập ≤ 5%', 'Loại 1: Kích cỡ đều, vỏ sáng, dập ≤ 5%; lỗi/dập tối đa 6%.', TRUE),
	(42, 16, 'L2', 'Loại 2', 3, 12, 'Cho phép lệch cỡ, trầy vỏ nhẹ', 'Loại 2: Cho phép lệch cỡ, trầy vỏ nhẹ; lỗi/dập tối đa 12%.', TRUE),
	(43, 25, 'XK', 'Xuất khẩu', 1, 3, 'Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu', 'Xuất khẩu: Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu; lỗi/dập tối đa 3%.', TRUE),
	(44, 25, 'L1', 'Loại 1', 2, 6, 'Kích cỡ đều, vỏ sáng, dập ≤ 5%', 'Loại 1: Kích cỡ đều, vỏ sáng, dập ≤ 5%; lỗi/dập tối đa 6%.', TRUE),
	(45, 25, 'L2', 'Loại 2', 3, 12, 'Cho phép lệch cỡ, trầy vỏ nhẹ', 'Loại 2: Cho phép lệch cỡ, trầy vỏ nhẹ; lỗi/dập tối đa 12%.', TRUE),
	(46, 21, 'XK', 'Xuất khẩu', 1, 3, 'Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu', 'Xuất khẩu: Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu; lỗi/dập tối đa 3%.', TRUE),
	(47, 21, 'L1', 'Loại 1', 2, 6, 'Kích cỡ đều, vỏ sáng, dập ≤ 5%', 'Loại 1: Kích cỡ đều, vỏ sáng, dập ≤ 5%; lỗi/dập tối đa 6%.', TRUE),
	(48, 21, 'L2', 'Loại 2', 3, 12, 'Cho phép lệch cỡ, trầy vỏ nhẹ', 'Loại 2: Cho phép lệch cỡ, trầy vỏ nhẹ; lỗi/dập tối đa 12%.', TRUE),
	(49, 15, 'XK', 'Xuất khẩu', 1, 3, 'Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu', 'Xuất khẩu: Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu; lỗi/dập tối đa 3%.', TRUE),
	(50, 15, 'L1', 'Loại 1', 2, 6, 'Kích cỡ đều, vỏ sáng, dập ≤ 5%', 'Loại 1: Kích cỡ đều, vỏ sáng, dập ≤ 5%; lỗi/dập tối đa 6%.', TRUE),
	(51, 15, 'L2', 'Loại 2', 3, 12, 'Cho phép lệch cỡ, trầy vỏ nhẹ', 'Loại 2: Cho phép lệch cỡ, trầy vỏ nhẹ; lỗi/dập tối đa 12%.', TRUE),
	(52, 17, 'XK', 'Xuất khẩu', 1, 3, 'Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu', 'Xuất khẩu: Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu; lỗi/dập tối đa 3%.', TRUE),
	(53, 17, 'L1', 'Loại 1', 2, 6, 'Kích cỡ đều, vỏ sáng, dập ≤ 5%', 'Loại 1: Kích cỡ đều, vỏ sáng, dập ≤ 5%; lỗi/dập tối đa 6%.', TRUE),
	(54, 17, 'L2', 'Loại 2', 3, 12, 'Cho phép lệch cỡ, trầy vỏ nhẹ', 'Loại 2: Cho phép lệch cỡ, trầy vỏ nhẹ; lỗi/dập tối đa 12%.', TRUE),
	(55, 31, 'L1', 'Loại 1', 1, 5, 'Đều cỡ, không sâu bệnh', 'Loại 1: Đều cỡ, không sâu bệnh; lỗi/dập tối đa 5%.', TRUE),
	(56, 31, 'L2', 'Loại 2', 2, 10, 'Cỡ nhỏ hoặc lệch cỡ', 'Loại 2: Cỡ nhỏ hoặc lệch cỡ; lỗi/dập tối đa 10%.', TRUE),
	(57, 31, 'CB', 'Chế biến', 3, 20, 'Cho nhà máy chế biến, chấp nhận dị dạng', 'Chế biến: Cho nhà máy chế biến, chấp nhận dị dạng; lỗi/dập tối đa 20%.', TRUE),
	(58, 32, 'L1', 'Loại 1', 1, 5, 'Đều cỡ, không sâu bệnh', 'Loại 1: Đều cỡ, không sâu bệnh; lỗi/dập tối đa 5%.', TRUE),
	(59, 32, 'L2', 'Loại 2', 2, 10, 'Cỡ nhỏ hoặc lệch cỡ', 'Loại 2: Cỡ nhỏ hoặc lệch cỡ; lỗi/dập tối đa 10%.', TRUE),
	(60, 32, 'CB', 'Chế biến', 3, 20, 'Cho nhà máy chế biến, chấp nhận dị dạng', 'Chế biến: Cho nhà máy chế biến, chấp nhận dị dạng; lỗi/dập tối đa 20%.', TRUE),
	(61, 33, 'L1', 'Loại 1', 1, 5, 'Đều cỡ, không sâu bệnh', 'Loại 1: Đều cỡ, không sâu bệnh; lỗi/dập tối đa 5%.', TRUE),
	(62, 33, 'L2', 'Loại 2', 2, 10, 'Cỡ nhỏ hoặc lệch cỡ', 'Loại 2: Cỡ nhỏ hoặc lệch cỡ; lỗi/dập tối đa 10%.', TRUE),
	(63, 33, 'CB', 'Chế biến', 3, 20, 'Cho nhà máy chế biến, chấp nhận dị dạng', 'Chế biến: Cho nhà máy chế biến, chấp nhận dị dạng; lỗi/dập tối đa 20%.', TRUE),
	(64, 41, 'L1', 'Loại 1', 1, 3, 'Tươi, đều, không úng dập', 'Loại 1: Tươi, đều, không úng dập; lỗi/dập tối đa 3%.', TRUE),
	(65, 41, 'L2', 'Loại 2', 2, 8, 'Lẫn lá già, cỡ không đều', 'Loại 2: Lẫn lá già, cỡ không đều; lỗi/dập tối đa 8%.', TRUE),
	(66, 44, 'L1', 'Loại 1', 1, 3, 'Tươi, đều, không úng dập', 'Loại 1: Tươi, đều, không úng dập; lỗi/dập tối đa 3%.', TRUE),
	(67, 44, 'L2', 'Loại 2', 2, 8, 'Lẫn lá già, cỡ không đều', 'Loại 2: Lẫn lá già, cỡ không đều; lỗi/dập tối đa 8%.', TRUE),
	(68, 51, 'L1', 'Loại 1', 1, 5, 'Đều cỡ, không sâu bệnh', 'Loại 1: Đều cỡ, không sâu bệnh; lỗi/dập tối đa 5%.', TRUE),
	(69, 51, 'L2', 'Loại 2', 2, 10, 'Cỡ nhỏ hoặc lệch cỡ', 'Loại 2: Cỡ nhỏ hoặc lệch cỡ; lỗi/dập tối đa 10%.', TRUE),
	(70, 51, 'CB', 'Chế biến', 3, 20, 'Cho nhà máy chế biến, chấp nhận dị dạng', 'Chế biến: Cho nhà máy chế biến, chấp nhận dị dạng; lỗi/dập tối đa 20%.', TRUE),
	(71, 52, 'L1', 'Loại 1', 1, 5, 'Đều cỡ, không sâu bệnh', 'Loại 1: Đều cỡ, không sâu bệnh; lỗi/dập tối đa 5%.', TRUE),
	(72, 52, 'L2', 'Loại 2', 2, 10, 'Cỡ nhỏ hoặc lệch cỡ', 'Loại 2: Cỡ nhỏ hoặc lệch cỡ; lỗi/dập tối đa 10%.', TRUE),
	(73, 52, 'CB', 'Chế biến', 3, 20, 'Cho nhà máy chế biến, chấp nhận dị dạng', 'Chế biến: Cho nhà máy chế biến, chấp nhận dị dạng; lỗi/dập tối đa 20%.', TRUE),
	(74, 55, 'L1', 'Loại 1', 1, 5, 'Đều cỡ, không sâu bệnh', 'Loại 1: Đều cỡ, không sâu bệnh; lỗi/dập tối đa 5%.', TRUE),
	(75, 55, 'L2', 'Loại 2', 2, 10, 'Cỡ nhỏ hoặc lệch cỡ', 'Loại 2: Cỡ nhỏ hoặc lệch cỡ; lỗi/dập tối đa 10%.', TRUE),
	(76, 55, 'CB', 'Chế biến', 3, 20, 'Cho nhà máy chế biến, chấp nhận dị dạng', 'Chế biến: Cho nhà máy chế biến, chấp nhận dị dạng; lỗi/dập tối đa 20%.', TRUE),
	(77, 57, 'L1', 'Loại 1', 1, 5, 'Đều cỡ, không sâu bệnh', 'Loại 1: Đều cỡ, không sâu bệnh; lỗi/dập tối đa 5%.', TRUE),
	(78, 57, 'L2', 'Loại 2', 2, 10, 'Cỡ nhỏ hoặc lệch cỡ', 'Loại 2: Cỡ nhỏ hoặc lệch cỡ; lỗi/dập tối đa 10%.', TRUE),
	(79, 57, 'CB', 'Chế biến', 3, 20, 'Cho nhà máy chế biến, chấp nhận dị dạng', 'Chế biến: Cho nhà máy chế biến, chấp nhận dị dạng; lỗi/dập tối đa 20%.', TRUE),
	(80, 61, 'L1', 'Loại 1', 1, 5, 'Đều cỡ, không sâu bệnh', 'Loại 1: Đều cỡ, không sâu bệnh; lỗi/dập tối đa 5%.', TRUE),
	(81, 61, 'L2', 'Loại 2', 2, 10, 'Cỡ nhỏ hoặc lệch cỡ', 'Loại 2: Cỡ nhỏ hoặc lệch cỡ; lỗi/dập tối đa 10%.', TRUE),
	(82, 61, 'CB', 'Chế biến', 3, 20, 'Cho nhà máy chế biến, chấp nhận dị dạng', 'Chế biến: Cho nhà máy chế biến, chấp nhận dị dạng; lỗi/dập tối đa 20%.', TRUE),
	(83, 62, 'L1', 'Loại 1', 1, 5, 'Đều cỡ, không sâu bệnh', 'Loại 1: Đều cỡ, không sâu bệnh; lỗi/dập tối đa 5%.', TRUE),
	(84, 62, 'L2', 'Loại 2', 2, 10, 'Cỡ nhỏ hoặc lệch cỡ', 'Loại 2: Cỡ nhỏ hoặc lệch cỡ; lỗi/dập tối đa 10%.', TRUE),
	(85, 62, 'CB', 'Chế biến', 3, 20, 'Cho nhà máy chế biến, chấp nhận dị dạng', 'Chế biến: Cho nhà máy chế biến, chấp nhận dị dạng; lỗi/dập tối đa 20%.', TRUE),
	(86, 63, 'L1', 'Loại 1', 1, 5, 'Đều cỡ, không sâu bệnh', 'Loại 1: Đều cỡ, không sâu bệnh; lỗi/dập tối đa 5%.', TRUE),
	(87, 63, 'L2', 'Loại 2', 2, 10, 'Cỡ nhỏ hoặc lệch cỡ', 'Loại 2: Cỡ nhỏ hoặc lệch cỡ; lỗi/dập tối đa 10%.', TRUE),
	(88, 63, 'CB', 'Chế biến', 3, 20, 'Cho nhà máy chế biến, chấp nhận dị dạng', 'Chế biến: Cho nhà máy chế biến, chấp nhận dị dạng; lỗi/dập tối đa 20%.', TRUE),
	(89, 67, 'L1', 'Loại 1', 1, 3, 'Tươi, đều, không úng dập', 'Loại 1: Tươi, đều, không úng dập; lỗi/dập tối đa 3%.', TRUE),
	(90, 67, 'L2', 'Loại 2', 2, 8, 'Lẫn lá già, cỡ không đều', 'Loại 2: Lẫn lá già, cỡ không đều; lỗi/dập tối đa 8%.', TRUE),
	(91, 69, 'L1', 'Loại 1', 1, 3, 'Tươi, đều, không úng dập', 'Loại 1: Tươi, đều, không úng dập; lỗi/dập tối đa 3%.', TRUE),
	(92, 69, 'L2', 'Loại 2', 2, 8, 'Lẫn lá già, cỡ không đều', 'Loại 2: Lẫn lá già, cỡ không đều; lỗi/dập tối đa 8%.', TRUE),
	(93, 74, '5', 'Gạo 5% tấm', 1, 1, 'Tấm ≤ 5%, hạt dài ≥ 7 mm', 'Gạo 5% tấm: Tấm ≤ 5%, hạt dài ≥ 7 mm; lỗi/dập tối đa 1%.', TRUE),
	(94, 74, '10', 'Gạo 10% tấm', 2, 2, 'Tấm ≤ 10%', 'Gạo 10% tấm: Tấm ≤ 10%; lỗi/dập tối đa 2%.', TRUE),
	(95, 74, '25', 'Gạo 25% tấm', 3, 4, 'Tấm ≤ 25%', 'Gạo 25% tấm: Tấm ≤ 25%; lỗi/dập tối đa 4%.', TRUE),
	(96, 75, '5', 'Nếp 5% tấm', 1, 1, 'Tấm ≤ 5%', 'Nếp 5% tấm: Tấm ≤ 5%; lỗi/dập tối đa 1%.', TRUE),
	(97, 75, '10', 'Nếp 10% tấm', 2, 3, 'Tấm ≤ 10%', 'Nếp 10% tấm: Tấm ≤ 10%; lỗi/dập tối đa 3%.', TRUE),
	(98, 72, 'KHO', 'Lúa khô', 1, 2, 'Ẩm ≤ 14%, lẫn tạp ≤ 1%', 'Lúa khô: Ẩm ≤ 14%, lẫn tạp ≤ 1%; lỗi/dập tối đa 2%.', TRUE),
	(99, 72, 'TUOI', 'Lúa tươi', 2, 5, 'Ẩm 22–28%, thu tại ruộng', 'Lúa tươi: Ẩm 22–28%, thu tại ruộng; lỗi/dập tối đa 5%.', TRUE),
	(100, 82, 'S18', 'Sàng 18 (R1)', 1, 2, 'Hạt trên sàng 18 ≥ 90%, ẩm ≤ 12,5%', 'Sàng 18 (R1): Hạt trên sàng 18 ≥ 90%, ẩm ≤ 12,5%; lỗi/dập tối đa 2%.', TRUE)
ON CONFLICT DO NOTHING;
INSERT INTO quality_grade (id, product_id, code, name, rank, defect_tolerance_percent, size_weight_spec, criteria_summary, is_active) VALUES
	(101, 82, 'S16', 'Sàng 16 (R1)', 2, 3, 'Hạt trên sàng 16 ≥ 90%', 'Sàng 16 (R1): Hạt trên sàng 16 ≥ 90%; lỗi/dập tối đa 3%.', TRUE),
	(102, 82, 'S13', 'Sàng 13 (R2)', 3, 5, 'Hạt trên sàng 13 ≥ 90%, đen vỡ ≤ 5%', 'Sàng 13 (R2): Hạt trên sàng 13 ≥ 90%, đen vỡ ≤ 5%; lỗi/dập tối đa 5%.', TRUE),
	(103, 83, 'SC', 'Specialty', 1, 1, 'Cupping ≥ 80 điểm, sàng 16+', 'Specialty: Cupping ≥ 80 điểm, sàng 16+; lỗi/dập tối đa 1%.', TRUE),
	(104, 83, 'G1', 'Grade 1', 2, 3, 'Sàng 16+, lỗi ≤ 5%', 'Grade 1: Sàng 16+, lỗi ≤ 5%; lỗi/dập tối đa 3%.', TRUE),
	(105, 83, 'G2', 'Grade 2', 3, 6, 'Sàng 14+', 'Grade 2: Sàng 14+; lỗi/dập tối đa 6%.', TRUE),
	(106, 86, '550', 'Tiêu 550 g/l', 1, 1, 'Dung trọng ≥ 550 g/l, ẩm ≤ 13%', 'Tiêu 550 g/l: Dung trọng ≥ 550 g/l, ẩm ≤ 13%; lỗi/dập tối đa 1%.', TRUE),
	(107, 86, '500', 'Tiêu 500 g/l', 2, 2, 'Dung trọng ≥ 500 g/l', 'Tiêu 500 g/l: Dung trọng ≥ 500 g/l; lỗi/dập tối đa 2%.', TRUE),
	(108, 86, 'FAQ', 'Tiêu FAQ', 3, 5, 'Dung trọng ≥ 480 g/l, tạp chất ≤ 1%', 'Tiêu FAQ: Dung trọng ≥ 480 g/l, tạp chất ≤ 1%; lỗi/dập tối đa 5%.', TRUE),
	(109, 90, 'KOR50', 'KOR ≥ 50 lbs', 1, 3, 'Tỷ lệ thu hồi nhân ≥ 50 lbs/80 kg, ≤ 180 hạt/kg', 'KOR ≥ 50 lbs: Tỷ lệ thu hồi nhân ≥ 50 lbs/80 kg, ≤ 180 hạt/kg; lỗi/dập tối đa 3%.', TRUE),
	(110, 90, 'KOR47', 'KOR 47–50 lbs', 2, 5, '180–200 hạt/kg', 'KOR 47–50 lbs: 180–200 hạt/kg; lỗi/dập tối đa 5%.', TRUE),
	(111, 90, 'KOR44', 'KOR 44–47 lbs', 3, 8, '≤ 220 hạt/kg', 'KOR 44–47 lbs: ≤ 220 hạt/kg; lỗi/dập tối đa 8%.', TRUE),
	(112, 93, 'DB', 'Đặc biệt (1 tôm 1 lá)', 1, 1, 'Búp 1 tôm 1 lá, cánh nhỏ đều', 'Đặc biệt (1 tôm 1 lá): Búp 1 tôm 1 lá, cánh nhỏ đều; lỗi/dập tối đa 1%.', TRUE),
	(113, 93, 'L1', 'Loại 1 (1 tôm 2 lá)', 2, 3, 'Búp 1 tôm 2 lá', 'Loại 1 (1 tôm 2 lá): Búp 1 tôm 2 lá; lỗi/dập tối đa 3%.', TRUE),
	(114, 93, 'L2', 'Loại 2', 3, 6, 'Búp 1 tôm 3 lá, cánh to', 'Loại 2: Búp 1 tôm 3 lá, cánh to; lỗi/dập tối đa 6%.', TRUE),
	(115, 54, 'T30', 'Củ tươi ≥ 30% bột', 1, 5, 'Hàm lượng tinh bột ≥ 30%', 'Củ tươi ≥ 30% bột: Hàm lượng tinh bột ≥ 30%; lỗi/dập tối đa 5%.', TRUE),
	(116, 54, 'T26', 'Củ tươi 26–30% bột', 2, 8, 'Tinh bột 26–30%', 'Củ tươi 26–30% bột: Tinh bột 26–30%; lỗi/dập tối đa 8%.', TRUE),
	(117, 40, 'L1', 'Loại 1', 1, 5, 'Đều cỡ, không sâu bệnh', 'Loại 1: Đều cỡ, không sâu bệnh; lỗi/dập tối đa 5%.', TRUE),
	(118, 40, 'L2', 'Loại 2', 2, 10, 'Cỡ nhỏ hoặc lệch cỡ', 'Loại 2: Cỡ nhỏ hoặc lệch cỡ; lỗi/dập tối đa 10%.', TRUE),
	(119, 40, 'CB', 'Chế biến', 3, 20, 'Cho nhà máy chế biến, chấp nhận dị dạng', 'Chế biến: Cho nhà máy chế biến, chấp nhận dị dạng; lỗi/dập tối đa 20%.', TRUE),
	(120, 91, 'L1', 'Loại 1', 1, 5, 'Đều cỡ, không sâu bệnh', 'Loại 1: Đều cỡ, không sâu bệnh; lỗi/dập tối đa 5%.', TRUE),
	(121, 91, 'L2', 'Loại 2', 2, 10, 'Cỡ nhỏ hoặc lệch cỡ', 'Loại 2: Cỡ nhỏ hoặc lệch cỡ; lỗi/dập tối đa 10%.', TRUE),
	(122, 91, 'CB', 'Chế biến', 3, 20, 'Cho nhà máy chế biến, chấp nhận dị dạng', 'Chế biến: Cho nhà máy chế biến, chấp nhận dị dạng; lỗi/dập tối đa 20%.', TRUE),
	(123, 85, 'L1', 'Loại 1', 1, 5, 'Đều cỡ, không sâu bệnh', 'Loại 1: Đều cỡ, không sâu bệnh; lỗi/dập tối đa 5%.', TRUE),
	(124, 85, 'L2', 'Loại 2', 2, 10, 'Cỡ nhỏ hoặc lệch cỡ', 'Loại 2: Cỡ nhỏ hoặc lệch cỡ; lỗi/dập tối đa 10%.', TRUE),
	(125, 85, 'CB', 'Chế biến', 3, 20, 'Cho nhà máy chế biến, chấp nhận dị dạng', 'Chế biến: Cho nhà máy chế biến, chấp nhận dị dạng; lỗi/dập tối đa 20%.', TRUE),
	(126, 18, 'XK', 'Xuất khẩu', 1, 3, 'Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu', 'Xuất khẩu: Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu; lỗi/dập tối đa 3%.', TRUE),
	(127, 18, 'L1', 'Loại 1', 2, 6, 'Kích cỡ đều, vỏ sáng, dập ≤ 5%', 'Loại 1: Kích cỡ đều, vỏ sáng, dập ≤ 5%; lỗi/dập tối đa 6%.', TRUE),
	(128, 18, 'L2', 'Loại 2', 3, 12, 'Cho phép lệch cỡ, trầy vỏ nhẹ', 'Loại 2: Cho phép lệch cỡ, trầy vỏ nhẹ; lỗi/dập tối đa 12%.', TRUE),
	(129, 28, 'XK', 'Xuất khẩu', 1, 3, 'Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu', 'Xuất khẩu: Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu; lỗi/dập tối đa 3%.', TRUE),
	(130, 28, 'L1', 'Loại 1', 2, 6, 'Kích cỡ đều, vỏ sáng, dập ≤ 5%', 'Loại 1: Kích cỡ đều, vỏ sáng, dập ≤ 5%; lỗi/dập tối đa 6%.', TRUE),
	(131, 28, 'L2', 'Loại 2', 3, 12, 'Cho phép lệch cỡ, trầy vỏ nhẹ', 'Loại 2: Cho phép lệch cỡ, trầy vỏ nhẹ; lỗi/dập tối đa 12%.', TRUE),
	(132, 29, 'XK', 'Xuất khẩu', 1, 3, 'Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu', 'Xuất khẩu: Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu; lỗi/dập tối đa 3%.', TRUE),
	(133, 29, 'L1', 'Loại 1', 2, 6, 'Kích cỡ đều, vỏ sáng, dập ≤ 5%', 'Loại 1: Kích cỡ đều, vỏ sáng, dập ≤ 5%; lỗi/dập tối đa 6%.', TRUE),
	(134, 29, 'L2', 'Loại 2', 3, 12, 'Cho phép lệch cỡ, trầy vỏ nhẹ', 'Loại 2: Cho phép lệch cỡ, trầy vỏ nhẹ; lỗi/dập tối đa 12%.', TRUE),
	(135, 34, 'L1', 'Loại 1', 1, 5, 'Đều cỡ, không sâu bệnh', 'Loại 1: Đều cỡ, không sâu bệnh; lỗi/dập tối đa 5%.', TRUE),
	(136, 34, 'L2', 'Loại 2', 2, 10, 'Cỡ nhỏ hoặc lệch cỡ', 'Loại 2: Cỡ nhỏ hoặc lệch cỡ; lỗi/dập tối đa 10%.', TRUE),
	(137, 34, 'CB', 'Chế biến', 3, 20, 'Cho nhà máy chế biến, chấp nhận dị dạng', 'Chế biến: Cho nhà máy chế biến, chấp nhận dị dạng; lỗi/dập tối đa 20%.', TRUE),
	(138, 43, 'L1', 'Loại 1', 1, 3, 'Tươi, đều, không úng dập', 'Loại 1: Tươi, đều, không úng dập; lỗi/dập tối đa 3%.', TRUE),
	(139, 43, 'L2', 'Loại 2', 2, 8, 'Lẫn lá già, cỡ không đều', 'Loại 2: Lẫn lá già, cỡ không đều; lỗi/dập tối đa 8%.', TRUE),
	(140, 27, 'XK', 'Xuất khẩu', 1, 3, 'Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu', 'Xuất khẩu: Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu; lỗi/dập tối đa 3%.', TRUE),
	(141, 27, 'L1', 'Loại 1', 2, 6, 'Kích cỡ đều, vỏ sáng, dập ≤ 5%', 'Loại 1: Kích cỡ đều, vỏ sáng, dập ≤ 5%; lỗi/dập tối đa 6%.', TRUE),
	(142, 27, 'L2', 'Loại 2', 3, 12, 'Cho phép lệch cỡ, trầy vỏ nhẹ', 'Loại 2: Cho phép lệch cỡ, trầy vỏ nhẹ; lỗi/dập tối đa 12%.', TRUE)
ON CONFLICT DO NOTHING;
SELECT setval(pg_get_serial_sequence('quality_grade', 'id'), (SELECT max(id) FROM quality_grade));

/** @table quality_attribute  Chỉ tiêu chất lượng người bán khai khi tạo lô. (118 dòng) */
INSERT INTO quality_attribute (id, product_id, unit_id, name, value_type, min_allowed_value, max_allowed_value, is_required, evaluation_method) VALUES
	(1, 1, 17, 'Độ ngọt (Brix)', 'RANGE', 14, 22, TRUE, 'Khúc xạ kế cầm tay, 10 quả/lô'),
	(2, 1, 18, 'Khối lượng quả', 'RANGE', 250, 800, FALSE, 'Cân ngẫu nhiên 20 quả'),
	(3, 1, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(4, 2, 17, 'Độ ngọt (Brix)', 'RANGE', 14, 22, TRUE, 'Khúc xạ kế cầm tay, 10 quả/lô'),
	(5, 2, 18, 'Khối lượng quả', 'RANGE', 300, 900, FALSE, 'Cân ngẫu nhiên 20 quả'),
	(6, 2, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(7, 3, 17, 'Độ ngọt (Brix)', 'RANGE', 25, 36, TRUE, 'Khúc xạ kế cầm tay, 10 quả/lô'),
	(8, 3, 18, 'Khối lượng quả', 'RANGE', 1500, 6000, FALSE, 'Cân ngẫu nhiên 20 quả'),
	(9, 3, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(10, 4, 17, 'Độ ngọt (Brix)', 'RANGE', 9, 13, TRUE, 'Khúc xạ kế cầm tay, 10 quả/lô'),
	(11, 4, 18, 'Khối lượng quả', 'RANGE', 900, 2200, FALSE, 'Cân ngẫu nhiên 20 quả'),
	(12, 4, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(13, 5, 18, 'Khối lượng quả', 'RANGE', 250, 700, FALSE, 'Cân ngẫu nhiên 20 quả'),
	(14, 5, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(15, 6, 17, 'Độ ngọt (Brix)', 'RANGE', 17, 22, TRUE, 'Khúc xạ kế cầm tay, 10 quả/lô'),
	(16, 6, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(17, 7, 17, 'Độ ngọt (Brix)', 'RANGE', 18, 24, TRUE, 'Khúc xạ kế cầm tay, 10 quả/lô'),
	(18, 7, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(19, 8, 17, 'Độ ngọt (Brix)', 'RANGE', 16, 22, TRUE, 'Khúc xạ kế cầm tay, 10 quả/lô'),
	(20, 8, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(21, 9, 17, 'Độ ngọt (Brix)', 'RANGE', 15, 20, TRUE, 'Khúc xạ kế cầm tay, 10 quả/lô'),
	(22, 9, 18, 'Khối lượng quả', 'RANGE', 70, 130, FALSE, 'Cân ngẫu nhiên 20 quả'),
	(23, 9, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(24, 10, 17, 'Độ ngọt (Brix)', 'RANGE', 18, 24, TRUE, 'Khúc xạ kế cầm tay, 10 quả/lô'),
	(25, 10, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(26, 11, 17, 'Độ ngọt (Brix)', 'RANGE', 12, 18, TRUE, 'Khúc xạ kế cầm tay, 10 quả/lô'),
	(27, 11, 18, 'Khối lượng quả', 'RANGE', 700, 1800, FALSE, 'Cân ngẫu nhiên 20 quả'),
	(28, 11, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(29, 12, 17, 'Độ ngọt (Brix)', 'RANGE', 10, 14, TRUE, 'Khúc xạ kế cầm tay, 10 quả/lô'),
	(30, 12, 18, 'Khối lượng quả', 'RANGE', 180, 350, FALSE, 'Cân ngẫu nhiên 20 quả'),
	(31, 12, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(32, 13, 17, 'Độ ngọt (Brix)', 'RANGE', 9, 13, TRUE, 'Khúc xạ kế cầm tay, 10 quả/lô'),
	(33, 13, 18, 'Khối lượng quả', 'RANGE', 150, 300, FALSE, 'Cân ngẫu nhiên 20 quả'),
	(34, 13, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(35, 16, 17, 'Độ ngọt (Brix)', 'RANGE', 13, 18, TRUE, 'Khúc xạ kế cầm tay, 10 quả/lô'),
	(36, 16, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(37, 25, 17, 'Độ ngọt (Brix)', 'RANGE', 5, 8, TRUE, 'Khúc xạ kế cầm tay, 10 quả/lô'),
	(38, 25, 18, 'Khối lượng quả', 'RANGE', 1000, 1800, FALSE, 'Cân ngẫu nhiên 20 quả'),
	(39, 25, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(40, 21, 17, 'Độ ngọt (Brix)', 'RANGE', 12, 17, TRUE, 'Khúc xạ kế cầm tay, 10 quả/lô'),
	(41, 21, 18, 'Khối lượng quả', 'RANGE', 1200, 2500, FALSE, 'Cân ngẫu nhiên 20 quả'),
	(42, 21, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(43, 15, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(44, 17, 17, 'Độ ngọt (Brix)', 'RANGE', 18, 26, TRUE, 'Khúc xạ kế cầm tay, 10 quả/lô'),
	(45, 17, 18, 'Khối lượng quả', 'RANGE', 5000, 15000, FALSE, 'Cân ngẫu nhiên 20 quả'),
	(46, 17, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(47, 31, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(48, 31, NULL, 'Dư lượng thuốc bảo vệ thực vật đạt MRL', 'BOOLEAN', NULL, NULL, FALSE, 'Test nhanh enzyme hoặc phiếu kiểm nghiệm'),
	(49, 32, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(50, 32, NULL, 'Dư lượng thuốc bảo vệ thực vật đạt MRL', 'BOOLEAN', NULL, NULL, FALSE, 'Test nhanh enzyme hoặc phiếu kiểm nghiệm'),
	(51, 33, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(52, 33, NULL, 'Dư lượng thuốc bảo vệ thực vật đạt MRL', 'BOOLEAN', NULL, NULL, FALSE, 'Test nhanh enzyme hoặc phiếu kiểm nghiệm'),
	(53, 41, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(54, 41, NULL, 'Dư lượng thuốc bảo vệ thực vật đạt MRL', 'BOOLEAN', NULL, NULL, FALSE, 'Test nhanh enzyme hoặc phiếu kiểm nghiệm'),
	(55, 44, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(56, 44, NULL, 'Dư lượng thuốc bảo vệ thực vật đạt MRL', 'BOOLEAN', NULL, NULL, FALSE, 'Test nhanh enzyme hoặc phiếu kiểm nghiệm'),
	(57, 51, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(58, 51, NULL, 'Dư lượng thuốc bảo vệ thực vật đạt MRL', 'BOOLEAN', NULL, NULL, FALSE, 'Test nhanh enzyme hoặc phiếu kiểm nghiệm'),
	(59, 52, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(60, 52, NULL, 'Dư lượng thuốc bảo vệ thực vật đạt MRL', 'BOOLEAN', NULL, NULL, FALSE, 'Test nhanh enzyme hoặc phiếu kiểm nghiệm'),
	(61, 55, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(62, 55, NULL, 'Dư lượng thuốc bảo vệ thực vật đạt MRL', 'BOOLEAN', NULL, NULL, FALSE, 'Test nhanh enzyme hoặc phiếu kiểm nghiệm'),
	(63, 57, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(64, 57, NULL, 'Dư lượng thuốc bảo vệ thực vật đạt MRL', 'BOOLEAN', NULL, NULL, FALSE, 'Test nhanh enzyme hoặc phiếu kiểm nghiệm'),
	(65, 61, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(66, 61, NULL, 'Dư lượng thuốc bảo vệ thực vật đạt MRL', 'BOOLEAN', NULL, NULL, FALSE, 'Test nhanh enzyme hoặc phiếu kiểm nghiệm'),
	(67, 62, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(68, 62, NULL, 'Dư lượng thuốc bảo vệ thực vật đạt MRL', 'BOOLEAN', NULL, NULL, FALSE, 'Test nhanh enzyme hoặc phiếu kiểm nghiệm'),
	(69, 63, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(70, 63, NULL, 'Dư lượng thuốc bảo vệ thực vật đạt MRL', 'BOOLEAN', NULL, NULL, FALSE, 'Test nhanh enzyme hoặc phiếu kiểm nghiệm'),
	(71, 67, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(72, 67, NULL, 'Dư lượng thuốc bảo vệ thực vật đạt MRL', 'BOOLEAN', NULL, NULL, FALSE, 'Test nhanh enzyme hoặc phiếu kiểm nghiệm'),
	(73, 69, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(74, 69, NULL, 'Dư lượng thuốc bảo vệ thực vật đạt MRL', 'BOOLEAN', NULL, NULL, FALSE, 'Test nhanh enzyme hoặc phiếu kiểm nghiệm'),
	(75, 74, 16, 'Độ ẩm', 'PERCENT', 0, 14.5, TRUE, 'Máy đo ẩm hạt'),
	(76, 74, 16, 'Tỷ lệ tấm', 'PERCENT', 0, 25, TRUE, 'Sàng tấm theo TCVN 11888'),
	(77, 74, 20, 'Chiều dài hạt trung bình', 'NUMBER', 5, 8, FALSE, 'Đo 100 hạt nguyên'),
	(78, 75, 16, 'Độ ẩm', 'PERCENT', 0, 14.5, TRUE, 'Máy đo ẩm hạt'),
	(79, 75, 16, 'Tỷ lệ tấm', 'PERCENT', 0, 25, TRUE, 'Sàng tấm theo TCVN 11888'),
	(80, 75, 20, 'Chiều dài hạt trung bình', 'NUMBER', 5, 8, FALSE, 'Đo 100 hạt nguyên'),
	(81, 72, 16, 'Độ ẩm', 'PERCENT', 0, 28, TRUE, 'Máy đo ẩm hạt'),
	(82, 72, 16, 'Tỷ lệ hạt lép, lửng', 'PERCENT', 0, 10, FALSE, 'Quạt mẫu 1 kg'),
	(83, 82, 16, 'Độ ẩm', 'PERCENT', 0, 13, TRUE, 'Máy đo ẩm hạt theo TCVN 6928'),
	(84, 82, 16, 'Tỷ lệ hạt đen, vỡ', 'PERCENT', 0, 5, TRUE, 'Đếm trên mẫu 300 g'),
	(85, 82, 22, 'Cỡ sàng chủ đạo', 'NUMBER', 12, 20, FALSE, 'Lắc sàng tròn theo TCVN 4807'),
	(86, 83, 16, 'Độ ẩm', 'PERCENT', 0, 13, TRUE, 'Máy đo ẩm hạt theo TCVN 6928'),
	(87, 83, 16, 'Tỷ lệ hạt đen, vỡ', 'PERCENT', 0, 5, TRUE, 'Đếm trên mẫu 300 g'),
	(88, 83, 22, 'Cỡ sàng chủ đạo', 'NUMBER', 12, 20, FALSE, 'Lắc sàng tròn theo TCVN 4807'),
	(89, 86, 23, 'Dung trọng', 'NUMBER', 450, 600, TRUE, 'Cân 1 lít hạt theo ISO 959-1'),
	(90, 86, 16, 'Độ ẩm', 'PERCENT', 0, 13, TRUE, 'Máy đo ẩm hạt'),
	(91, 86, 16, 'Tạp chất', 'PERCENT', 0, 1, FALSE, 'Sàng và nhặt tay mẫu 500 g'),
	(92, 90, 16, 'Độ ẩm', 'PERCENT', 0, 10, TRUE, 'Máy đo ẩm hạt'),
	(93, 90, 19, 'Số hạt trên kg', 'NUMBER', 150, 230, TRUE, 'Đếm hạt trên 1 kg mẫu'),
	(94, 90, 16, 'Tỷ lệ thu hồi nhân (KOR)', 'PERCENT', 25, 35, FALSE, 'Cắt 1 kg mẫu, cân nhân'),
	(95, 93, 16, 'Độ ẩm', 'PERCENT', 0, 7, TRUE, 'Sấy mẫu ở 103 °C'),
	(96, 93, NULL, 'Ngoại hình cánh chè', 'TEXT', NULL, NULL, FALSE, 'Cảm quan theo TCVN 3218'),
	(97, 54, 16, 'Hàm lượng tinh bột', 'PERCENT', 20, 35, TRUE, 'Cân tỷ trọng củ tại cổng nhà máy'),
	(98, 54, NULL, 'Thời gian từ khi nhổ', 'TEXT', NULL, NULL, FALSE, 'Ghi nhận khi cân'),
	(99, 40, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(100, 40, NULL, 'Dư lượng thuốc bảo vệ thực vật đạt MRL', 'BOOLEAN', NULL, NULL, FALSE, 'Test nhanh enzyme hoặc phiếu kiểm nghiệm')
ON CONFLICT DO NOTHING;
INSERT INTO quality_attribute (id, product_id, unit_id, name, value_type, min_allowed_value, max_allowed_value, is_required, evaluation_method) VALUES
	(101, 91, 16, 'Độ ẩm', 'PERCENT', 0, 8, TRUE, 'Máy đo ẩm hạt'),
	(102, 91, 16, 'Tỷ lệ hạt lỗi', 'PERCENT', 0, 5, FALSE, 'Cắt 100 hạt (cut test)'),
	(103, 85, 16, 'Độ ẩm', 'PERCENT', 0, 8, TRUE, 'Máy đo ẩm hạt'),
	(104, 85, 16, 'Tỷ lệ hạt lỗi', 'PERCENT', 0, 5, FALSE, 'Cắt 100 hạt (cut test)'),
	(105, 18, 17, 'Độ ngọt (Brix)', 'RANGE', 8, 12, TRUE, 'Khúc xạ kế cầm tay, 10 quả/lô'),
	(106, 18, 18, 'Khối lượng quả', 'RANGE', 200, 500, FALSE, 'Cân ngẫu nhiên 20 quả'),
	(107, 18, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(108, 28, 17, 'Độ ngọt (Brix)', 'RANGE', 16, 22, TRUE, 'Khúc xạ kế cầm tay, 10 quả/lô'),
	(109, 28, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(110, 29, 17, 'Độ ngọt (Brix)', 'RANGE', 7, 11, TRUE, 'Khúc xạ kế cầm tay, 10 quả/lô'),
	(111, 29, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(112, 34, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(113, 34, NULL, 'Dư lượng thuốc bảo vệ thực vật đạt MRL', 'BOOLEAN', NULL, NULL, FALSE, 'Test nhanh enzyme hoặc phiếu kiểm nghiệm'),
	(114, 43, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện'),
	(115, 43, NULL, 'Dư lượng thuốc bảo vệ thực vật đạt MRL', 'BOOLEAN', NULL, NULL, FALSE, 'Test nhanh enzyme hoặc phiếu kiểm nghiệm'),
	(116, 27, 17, 'Độ ngọt (Brix)', 'RANGE', 15, 21, TRUE, 'Khúc xạ kế cầm tay, 10 quả/lô'),
	(117, 27, 18, 'Khối lượng quả', 'RANGE', 150, 300, FALSE, 'Cân ngẫu nhiên 20 quả'),
	(118, 27, 16, 'Tỷ lệ dập, khuyết tật', 'PERCENT', 0, 15, TRUE, 'Kiểm tra cảm quan 5% số kiện')
ON CONFLICT DO NOTHING;
SELECT setval(pg_get_serial_sequence('quality_attribute', 'id'), (SELECT max(id) FROM quality_attribute));

/** @table product_standard  Tiêu chuẩn áp dụng được cho từng loại nông sản. (249 dòng) */
INSERT INTO product_standard (product_id, quality_standard_id) VALUES
	(1, 1),
	(1, 2),
	(1, 3),
	(1, 4),
	(1, 5),
	(1, 6),
	(2, 1),
	(2, 2),
	(2, 3),
	(2, 4),
	(2, 5),
	(2, 6),
	(3, 1),
	(3, 2),
	(3, 3),
	(3, 4),
	(3, 5),
	(3, 6),
	(4, 1),
	(4, 2),
	(4, 3),
	(4, 4),
	(4, 5),
	(4, 6),
	(5, 1),
	(5, 2),
	(5, 3),
	(5, 4),
	(5, 5),
	(6, 1),
	(6, 2),
	(6, 3),
	(6, 4),
	(6, 5),
	(7, 1),
	(7, 2),
	(7, 3),
	(7, 4),
	(7, 5),
	(8, 1),
	(8, 2),
	(8, 3),
	(8, 4),
	(8, 5),
	(9, 1),
	(9, 2),
	(9, 3),
	(9, 4),
	(9, 5),
	(10, 1),
	(10, 2),
	(10, 3),
	(10, 4),
	(10, 5),
	(10, 6),
	(11, 1),
	(11, 2),
	(11, 3),
	(11, 4),
	(11, 5),
	(12, 1),
	(12, 2),
	(12, 3),
	(12, 4),
	(12, 5),
	(13, 1),
	(13, 2),
	(13, 3),
	(13, 4),
	(13, 5),
	(16, 1),
	(16, 2),
	(16, 3),
	(16, 4),
	(16, 5),
	(25, 1),
	(25, 2),
	(25, 3),
	(25, 4),
	(25, 5),
	(21, 1),
	(21, 2),
	(21, 3),
	(21, 4),
	(21, 5),
	(15, 1),
	(15, 2),
	(15, 3),
	(15, 4),
	(15, 5),
	(17, 1),
	(17, 2),
	(17, 3),
	(17, 4),
	(17, 5),
	(31, 1),
	(31, 2),
	(31, 3),
	(31, 4),
	(31, 5)
ON CONFLICT DO NOTHING;
INSERT INTO product_standard (product_id, quality_standard_id) VALUES
	(32, 1),
	(32, 2),
	(32, 3),
	(32, 4),
	(32, 5),
	(33, 1),
	(33, 2),
	(33, 3),
	(33, 4),
	(33, 5),
	(41, 1),
	(41, 2),
	(41, 3),
	(41, 4),
	(41, 5),
	(44, 1),
	(44, 2),
	(44, 3),
	(44, 4),
	(44, 5),
	(51, 1),
	(51, 2),
	(51, 3),
	(51, 4),
	(51, 5),
	(52, 1),
	(52, 2),
	(52, 3),
	(52, 4),
	(52, 5),
	(55, 1),
	(55, 2),
	(55, 3),
	(55, 4),
	(55, 5),
	(57, 1),
	(57, 2),
	(57, 3),
	(57, 4),
	(57, 5),
	(61, 1),
	(61, 2),
	(61, 3),
	(62, 1),
	(62, 2),
	(62, 3),
	(63, 1),
	(63, 2),
	(63, 3),
	(67, 1),
	(67, 2),
	(67, 3),
	(67, 4),
	(67, 5),
	(69, 1),
	(69, 2),
	(69, 3),
	(69, 4),
	(69, 5),
	(74, 1),
	(74, 2),
	(74, 3),
	(74, 11),
	(74, 14),
	(75, 1),
	(75, 2),
	(75, 3),
	(75, 11),
	(75, 14),
	(72, 1),
	(72, 2),
	(72, 3),
	(82, 1),
	(82, 2),
	(82, 3),
	(82, 7),
	(82, 9),
	(82, 8),
	(82, 5),
	(83, 1),
	(83, 2),
	(83, 3),
	(83, 7),
	(83, 9),
	(83, 8),
	(83, 5),
	(86, 1),
	(86, 2),
	(86, 3),
	(86, 11),
	(86, 14),
	(90, 1),
	(90, 2),
	(90, 3),
	(90, 11),
	(90, 14),
	(93, 1),
	(93, 2),
	(93, 3),
	(93, 11)
ON CONFLICT DO NOTHING;
INSERT INTO product_standard (product_id, quality_standard_id) VALUES
	(93, 14),
	(54, 1),
	(54, 2),
	(54, 3),
	(54, 4),
	(54, 5),
	(40, 1),
	(40, 2),
	(40, 3),
	(40, 4),
	(40, 5),
	(91, 1),
	(91, 2),
	(91, 3),
	(85, 1),
	(85, 2),
	(85, 3),
	(85, 11),
	(85, 14),
	(18, 1),
	(18, 2),
	(18, 3),
	(18, 4),
	(18, 5),
	(28, 1),
	(28, 2),
	(28, 3),
	(28, 4),
	(28, 5),
	(29, 1),
	(29, 2),
	(29, 3),
	(29, 4),
	(29, 5),
	(34, 1),
	(34, 2),
	(34, 3),
	(34, 4),
	(34, 5),
	(43, 1),
	(43, 2),
	(43, 3),
	(43, 4),
	(43, 5),
	(27, 1),
	(27, 2),
	(27, 3),
	(27, 4),
	(27, 5)
ON CONFLICT DO NOTHING;

/** @table product_zone  Khu vực giao nhận phù hợp với từng loại nông sản. (181 dòng) */
INSERT INTO product_zone (product_id, delivery_zone_id) VALUES
	(1, 8),
	(1, 7),
	(1, 10),
	(1, 9),
	(1, 6),
	(2, 8),
	(2, 5),
	(2, 10),
	(2, 9),
	(2, 3),
	(3, 8),
	(3, 7),
	(3, 10),
	(3, 9),
	(3, 6),
	(4, 8),
	(4, 1),
	(4, 7),
	(4, 10),
	(4, 9),
	(5, 10),
	(5, 9),
	(5, 6),
	(6, 1),
	(6, 10),
	(6, 9),
	(7, 8),
	(7, 1),
	(7, 10),
	(7, 9),
	(8, 8),
	(8, 7),
	(8, 10),
	(8, 9),
	(9, 8),
	(9, 7),
	(9, 10),
	(9, 9),
	(10, 1),
	(10, 7),
	(10, 10),
	(10, 9),
	(10, 6),
	(11, 4),
	(11, 8),
	(11, 1),
	(11, 10),
	(11, 9),
	(12, 4),
	(12, 8),
	(12, 10),
	(12, 9),
	(13, 8),
	(13, 2),
	(13, 10),
	(13, 9),
	(16, 10),
	(16, 9),
	(16, 6),
	(25, 8),
	(25, 10),
	(25, 9),
	(21, 7),
	(21, 10),
	(21, 9),
	(15, 7),
	(15, 10),
	(15, 9),
	(17, 8),
	(17, 10),
	(17, 9),
	(31, 1),
	(31, 10),
	(31, 9),
	(31, 6),
	(32, 7),
	(32, 10),
	(32, 9),
	(32, 6),
	(33, 8),
	(33, 5),
	(33, 10),
	(33, 9),
	(41, 1),
	(41, 10),
	(41, 9),
	(41, 6),
	(44, 1),
	(44, 10),
	(44, 9),
	(44, 6),
	(51, 1),
	(51, 10),
	(51, 9),
	(51, 6),
	(52, 8),
	(52, 10),
	(52, 9),
	(52, 6),
	(55, 1)
ON CONFLICT DO NOTHING;
INSERT INTO product_zone (product_id, delivery_zone_id) VALUES
	(55, 10),
	(55, 9),
	(55, 6),
	(57, 10),
	(57, 9),
	(57, 6),
	(61, 8),
	(61, 5),
	(61, 10),
	(61, 9),
	(62, 5),
	(62, 10),
	(62, 9),
	(63, 10),
	(63, 9),
	(63, 6),
	(67, 8),
	(67, 10),
	(67, 9),
	(69, 10),
	(69, 9),
	(69, 6),
	(74, 8),
	(74, 10),
	(74, 9),
	(75, 8),
	(75, 1),
	(75, 10),
	(75, 9),
	(72, 8),
	(72, 10),
	(72, 9),
	(82, 10),
	(82, 9),
	(82, 6),
	(83, 10),
	(83, 9),
	(83, 3),
	(83, 6),
	(86, 8),
	(86, 7),
	(86, 10),
	(86, 9),
	(86, 6),
	(90, 7),
	(90, 10),
	(90, 9),
	(90, 6),
	(93, 2),
	(93, 10),
	(93, 9),
	(54, 7),
	(54, 10),
	(54, 9),
	(40, 7),
	(40, 10),
	(40, 9),
	(91, 10),
	(91, 9),
	(91, 6),
	(85, 7),
	(85, 10),
	(85, 9),
	(18, 7),
	(18, 10),
	(18, 9),
	(28, 5),
	(28, 10),
	(28, 9),
	(29, 10),
	(29, 9),
	(29, 6),
	(34, 10),
	(34, 9),
	(34, 6),
	(43, 10),
	(43, 9),
	(43, 6),
	(27, 10),
	(27, 9),
	(27, 6)
ON CONFLICT DO NOTHING;


-- =====================================================================================================================
-- @section  Tệp mẫu trong kho tệp (tên, đường dẫn và dung lượng thật của docker/minio/seed)
-- =====================================================================================================================

/** @temp seed_file  Mỗi tệp một dòng. key là đường dẫn không đuôi. */
DROP TABLE IF EXISTS pg_temp.seed_file;
CREATE TEMP TABLE seed_file (key text PRIMARY KEY, file_name text, file_url text, content_type text, size_bytes bigint);
INSERT INTO seed_file VALUES
	('identity-card', 'can-cuoc.pdf', 'seed/documents/identity-card.pdf', 'application/pdf', 43037),
	('household-business', 'giay-ho-kinh-doanh.pdf', 'seed/documents/household-business.pdf', 'application/pdf', 42354),
	('cooperative-cert', 'giay-hop-tac-xa.pdf', 'seed/documents/cooperative-cert.pdf', 'application/pdf', 43101),
	('business-registration', 'giay-dang-ky-doanh-nghiep.pdf', 'seed/documents/business-registration.pdf', 'application/pdf', 43136),
	('tax-registration', 'thong-bao-ma-so-thue.pdf', 'seed/documents/tax-registration.pdf', 'application/pdf', 42516),
	('land-use', 'giay-su-dung-dat.pdf', 'seed/documents/land-use.pdf', 'application/pdf', 42548),
	('puc-code', 'ma-so-vung-trong.pdf', 'seed/documents/puc-code.pdf', 'application/pdf', 43346),
	('vietgap-cert', 'chung-nhan-vietgap.pdf', 'seed/documents/vietgap-cert.pdf', 'application/pdf', 42800),
	('authorization-letter', 'giay-uy-quyen.pdf', 'seed/documents/authorization-letter.pdf', 'application/pdf', 42126),
	('representative-id', 'giay-to-nguoi-dai-dien.pdf', 'seed/documents/representative-id.pdf', 'application/pdf', 41847),
	('test-report', 'phieu-kiem-nghiem.pdf', 'seed/documents/test-report.pdf', 'application/pdf', 42504),
	('lot-profile', 'ho-so-lo-hang.pdf', 'seed/documents/lot-profile.pdf', 'application/pdf', 39815),
	('weight-slip', 'phieu-can.pdf', 'seed/documents/weight-slip.pdf', 'application/pdf', 41018),
	('handover-minute', 'bien-ban-giao-nhan.pdf', 'seed/documents/handover-minute.pdf', 'application/pdf', 40245),
	('inspection-report', 'bien-ban-kiem-tra.pdf', 'seed/documents/inspection-report.pdf', 'application/pdf', 40647),
	('payment-receipt', 'uy-nhiem-chi.pdf', 'seed/documents/payment-receipt.pdf', 'application/pdf', 42204),
	('amendment', 'phu-luc-hop-dong.pdf', 'seed/documents/amendment.pdf', 'application/pdf', 40432),
	('farm/field-1', 'field-1.jpg', 'seed/farm/field-1.jpg', 'image/jpeg', 235676),
	('farm/field-2', 'field-2.jpg', 'seed/farm/field-2.jpg', 'image/jpeg', 129115),
	('farm/orchard-1', 'orchard-1.jpg', 'seed/farm/orchard-1.jpg', 'image/jpeg', 363549),
	('farm/orchard-2', 'orchard-2.jpg', 'seed/farm/orchard-2.jpg', 'image/jpeg', 386013),
	('farm/orchard-3', 'orchard-3.jpg', 'seed/farm/orchard-3.jpg', 'image/jpeg', 204123),
	('inspection/damaged-1', 'damaged-1.jpg', 'seed/inspection/damaged-1.jpg', 'image/jpeg', 159492),
	('produce/avocado-1', 'avocado-1.jpg', 'seed/produce/avocado-1.jpg', 'image/jpeg', 110213),
	('produce/avocado-2', 'avocado-2.jpg', 'seed/produce/avocado-2.jpg', 'image/jpeg', 130410),
	('produce/banana-1', 'banana-1.jpg', 'seed/produce/banana-1.jpg', 'image/jpeg', 78029),
	('produce/chili-1', 'chili-1.jpg', 'seed/produce/chili-1.jpg', 'image/jpeg', 172673),
	('produce/chili-2', 'chili-2.jpg', 'seed/produce/chili-2.jpg', 'image/jpeg', 273148),
	('produce/coffee-1', 'coffee-1.jpg', 'seed/produce/coffee-1.jpg', 'image/jpeg', 113104),
	('produce/coffee-2', 'coffee-2.jpg', 'seed/produce/coffee-2.jpg', 'image/jpeg', 107584),
	('produce/coffee-3', 'coffee-3.jpg', 'seed/produce/coffee-3.jpg', 'image/jpeg', 124817),
	('produce/dragonfruit-1', 'dragonfruit-1.jpg', 'seed/produce/dragonfruit-1.jpg', 'image/jpeg', 186851),
	('produce/dragonfruit-2', 'dragonfruit-2.jpg', 'seed/produce/dragonfruit-2.jpg', 'image/jpeg', 158493),
	('produce/dragonfruit-3', 'dragonfruit-3.jpg', 'seed/produce/dragonfruit-3.jpg', 'image/jpeg', 190210),
	('produce/dragonfruit-4', 'dragonfruit-4.jpg', 'seed/produce/dragonfruit-4.jpg', 'image/jpeg', 229932),
	('produce/durian-1', 'durian-1.jpg', 'seed/produce/durian-1.jpg', 'image/jpeg', 221147),
	('produce/durian-2', 'durian-2.jpg', 'seed/produce/durian-2.jpg', 'image/jpeg', 155370),
	('produce/durian-3', 'durian-3.jpg', 'seed/produce/durian-3.jpg', 'image/jpeg', 207831),
	('produce/durian-4', 'durian-4.jpg', 'seed/produce/durian-4.jpg', 'image/jpeg', 158792),
	('produce/durian-5', 'durian-5.jpg', 'seed/produce/durian-5.jpg', 'image/jpeg', 345815),
	('produce/longan-1', 'longan-1.jpg', 'seed/produce/longan-1.jpg', 'image/jpeg', 240086),
	('produce/longan-2', 'longan-2.jpg', 'seed/produce/longan-2.jpg', 'image/jpeg', 130282),
	('produce/lychee-1', 'lychee-1.jpg', 'seed/produce/lychee-1.jpg', 'image/jpeg', 127893),
	('produce/lychee-2', 'lychee-2.jpg', 'seed/produce/lychee-2.jpg', 'image/jpeg', 67149),
	('produce/mango-1', 'mango-1.jpg', 'seed/produce/mango-1.jpg', 'image/jpeg', 108886),
	('produce/mango-2', 'mango-2.jpg', 'seed/produce/mango-2.jpg', 'image/jpeg', 179084),
	('produce/mango-3', 'mango-3.jpg', 'seed/produce/mango-3.jpg', 'image/jpeg', 94506),
	('produce/mango-4', 'mango-4.jpg', 'seed/produce/mango-4.jpg', 'image/jpeg', 158275),
	('produce/orange-1', 'orange-1.jpg', 'seed/produce/orange-1.jpg', 'image/jpeg', 181891),
	('produce/passionfruit-1', 'passionfruit-1.jpg', 'seed/produce/passionfruit-1.jpg', 'image/jpeg', 204123),
	('produce/pepper-1', 'pepper-1.jpg', 'seed/produce/pepper-1.jpg', 'image/jpeg', 271176),
	('produce/pepper-2', 'pepper-2.jpg', 'seed/produce/pepper-2.jpg', 'image/jpeg', 131004),
	('produce/pineapple-1', 'pineapple-1.jpg', 'seed/produce/pineapple-1.jpg', 'image/jpeg', 327372),
	('produce/pomelo-1', 'pomelo-1.jpg', 'seed/produce/pomelo-1.jpg', 'image/jpeg', 333641),
	('produce/pomelo-2', 'pomelo-2.jpg', 'seed/produce/pomelo-2.jpg', 'image/jpeg', 256492),
	('produce/rice-1', 'rice-1.jpg', 'seed/produce/rice-1.jpg', 'image/jpeg', 221472),
	('produce/rice-2', 'rice-2.jpg', 'seed/produce/rice-2.jpg', 'image/jpeg', 147458),
	('produce/rice-3', 'rice-3.jpg', 'seed/produce/rice-3.jpg', 'image/jpeg', 225387),
	('produce/rice-4', 'rice-4.jpg', 'seed/produce/rice-4.jpg', 'image/jpeg', 52127),
	('produce/tomato-1', 'tomato-1.jpg', 'seed/produce/tomato-1.jpg', 'image/jpeg', 119525),
	('produce/tomato-2', 'tomato-2.jpg', 'seed/produce/tomato-2.jpg', 'image/jpeg', 136974),
	('transport/truck-1', 'truck-1.jpg', 'seed/transport/truck-1.jpg', 'image/jpeg', 237920),
	('transport/truck-2', 'truck-2.jpg', 'seed/transport/truck-2.jpg', 'image/jpeg', 94781),
	('transport/truck-3', 'truck-3.jpg', 'seed/transport/truck-3.jpg', 'image/jpeg', 154121),
	('warehouse/packing-1', 'packing-1.jpg', 'seed/warehouse/packing-1.jpg', 'image/jpeg', 203148),
	('warehouse/packing-2', 'packing-2.jpg', 'seed/warehouse/packing-2.jpg', 'image/jpeg', 270382);

/** @temp seed_image  Ảnh sản phẩm dùng cho từng loại nông sản. */
DROP TABLE IF EXISTS pg_temp.seed_image;
CREATE TEMP TABLE seed_image (product_id int, key text);
INSERT INTO seed_image VALUES
	(72, 'farm/field-1'),
	(72, 'farm/field-2'),
	(5, 'produce/avocado-1'),
	(5, 'produce/avocado-2'),
	(10, 'produce/banana-1'),
	(33, 'produce/chili-1'),
	(33, 'produce/chili-2'),
	(82, 'produce/coffee-1'),
	(82, 'produce/coffee-2'),
	(82, 'produce/coffee-3'),
	(1, 'produce/dragonfruit-1'),
	(1, 'produce/dragonfruit-2'),
	(1, 'produce/dragonfruit-3'),
	(1, 'produce/dragonfruit-4'),
	(3, 'produce/durian-1'),
	(3, 'produce/durian-2'),
	(3, 'produce/durian-3'),
	(3, 'produce/durian-4'),
	(3, 'produce/durian-5'),
	(7, 'produce/longan-1'),
	(7, 'produce/longan-2'),
	(6, 'produce/lychee-1'),
	(6, 'produce/lychee-2'),
	(2, 'produce/mango-1'),
	(2, 'produce/mango-2'),
	(2, 'produce/mango-3'),
	(2, 'produce/mango-4'),
	(12, 'produce/orange-1'),
	(16, 'produce/passionfruit-1'),
	(86, 'produce/pepper-1'),
	(86, 'produce/pepper-2'),
	(11, 'produce/pineapple-1'),
	(4, 'produce/pomelo-1'),
	(4, 'produce/pomelo-2'),
	(74, 'produce/rice-1'),
	(74, 'produce/rice-2'),
	(74, 'produce/rice-3'),
	(74, 'produce/rice-4'),
	(31, 'produce/tomato-1'),
	(31, 'produce/tomato-2');


-- =====================================================================================================================
-- @section  2. Tài khoản: 50 người bán, 50 người mua, 50 điều phối viên, 1 quản trị viên
-- =====================================================================================================================

/** @temp seed_province  Tọa độ trung tâm và khu vực giao nhận của từng tỉnh. */
DROP TABLE IF EXISTS pg_temp.seed_province;
CREATE TEMP TABLE seed_province (name text PRIMARY KEY, lat numeric, lon numeric, zone_id int);
INSERT INTO seed_province VALUES
	('Ha Noi', 21.0040, 105.7800, 1), ('Hai Phong', 20.8300, 106.6500, 1), ('Hung Yen', 20.6500, 106.0500, 1),
	('Bac Ninh', 21.1800, 106.1000, 1), ('Ninh Binh', 20.2500, 105.9700, 1), ('Quang Ninh', 21.0500, 107.0500, 2),
	('Lang Son', 21.8500, 106.7500, 2), ('Thai Nguyen', 21.5900, 105.8500, 2), ('Phu Tho', 21.3200, 105.4000, 2),
	('Lao Cai', 22.3000, 104.1000, 3), ('Son La', 21.3200, 103.9100, 3), ('Thanh Hoa', 19.8100, 105.7700, 4),
	('Nghe An', 19.2300, 105.3000, 4), ('Ha Tinh', 18.3400, 105.9000, 4), ('Quang Tri', 16.7500, 107.1000, 4),
	('Hue', 16.4600, 107.5900, 4), ('Da Nang', 15.9500, 108.1500, 5), ('Quang Ngai', 15.1200, 108.8000, 5),
	('Khanh Hoa', 12.2500, 109.0500, 5), ('Gia Lai', 13.9800, 108.0000, 6), ('Dak Lak', 12.7100, 108.2300, 6),
	('Lam Dong', 11.1500, 108.1000, 6), ('Ho Chi Minh City', 10.8000, 106.6800, 7), ('Dong Nai', 10.9300, 107.2400, 7),
	('Tay Ninh', 11.3100, 106.1000, 7), ('Can Tho', 10.0400, 105.7500, 8), ('Vinh Long', 10.1300, 106.2500, 8),
	('Dong Thap', 10.4600, 105.6400, 8), ('An Giang', 10.2800, 105.2700, 8), ('Ca Mau', 9.2000, 105.1500, 8);

/** @temp seed_person  Người dùng: vai trò, số thứ tự, họ, tên, số ngày kể từ khi đăng ký. */
DROP TABLE IF EXISTS pg_temp.seed_person;
CREATE TEMP TABLE seed_person (role text, n int, last_name text, first_name text, PRIMARY KEY (role, n));
INSERT INTO seed_person VALUES
	-- người bán
	('S', 1, 'Huỳnh Minh', 'Tiến'), ('S', 2, 'Nguyễn Văn', 'Tám'), ('S', 3, 'Trần Văn', 'Hùng'), ('S', 4, 'Phạm Văn', 'Lợi'),
	('S', 5, 'Lê Thị Mỹ', 'Dung'), ('S', 6, 'Đỗ Đức', 'Thắng'), ('S', 7, 'Võ Thanh', 'Phát'), ('S', 8, 'Y Niê', 'Hạnh'),
	('S', 9, 'Lâm Thị', 'Hà'), ('S', 10, 'Phan Công', 'Khanh'), ('S', 11, 'Hoàng Quốc', 'Hưng'), ('S', 12, 'Trương Thanh', 'Khang'),
	('S', 13, 'Ngô Ngọc', 'Thành'), ('S', 14, 'Hồ Kim', 'Vân'), ('S', 15, 'Vũ Kim', 'Nhung'), ('S', 16, 'Thái Thu', 'Hằng'),
	('S', 17, 'Huỳnh Kim', 'My'), ('S', 18, 'Nguyễn Thị', 'Thảo'), ('S', 19, 'Đỗ Hữu', 'Kiên'), ('S', 20, 'Lương Công', 'Vũ'),
	('S', 21, 'Trần Thị', 'Huyền'), ('S', 22, 'Phạm Thanh', 'Quang'), ('S', 23, 'Lê Đình', 'Phúc'), ('S', 24, 'Bùi Văn', 'Sơn'),
	('S', 25, 'Đặng Thị', 'Lan'), ('S', 26, 'Cao Minh', 'Trí'), ('S', 27, 'Mai Xuân', 'Trường'), ('S', 28, 'Lý Văn', 'Bảo'),
	('S', 29, 'Dương Thị', 'Ngân'), ('S', 30, 'Tô Hoài', 'Nam'), ('S', 31, 'Chu Văn', 'Định'), ('S', 32, 'Nông Thị', 'Mai'),
	('S', 33, 'Vàng A', 'Sử'), ('S', 34, 'Lò Văn', 'Panh'), ('S', 35, 'Đinh Công', 'Mạnh'), ('S', 36, 'Trịnh Văn', 'Quý'),
	('S', 37, 'Nguyễn Hữu', 'Nghĩa'), ('S', 38, 'Phan Thị', 'Diễm'), ('S', 39, 'Lê Văn', 'Đực'), ('S', 40, 'Trần Quốc', 'Toản'),
	('S', 41, 'Võ Thị', 'Sáu'), ('S', 42, 'Kiều Văn', 'Lâm'), ('S', 43, 'Hà Thị', 'Tuyết'), ('S', 44, 'Đoàn Văn', 'Hậu'),
	('S', 45, 'Tăng Minh', 'Đức'), ('S', 46, 'Ông Thị', 'Bích'), ('S', 47, 'Giang Văn', 'Tấn'), ('S', 48, 'La Thị', 'Yến'),
	('S', 49, 'Quách Văn', 'Tính'), ('S', 50, 'Mạc Thị', 'Hồng'),
	-- người mua
	('B', 1, 'Huỳnh Minh', 'Tiến'), ('B', 2, 'Võ Thị Bích', 'Ngọc'), ('B', 3, 'Trương Gia', 'Khang'), ('B', 4, 'Nguyễn Hoài', 'Thu'),
	('B', 5, 'Lý Minh', 'Châu'), ('B', 6, 'Đỗ Khánh', 'Linh'), ('B', 7, 'Hoàng Anh', 'Tuấn'), ('B', 8, 'Phan Thị', 'Hòa'),
	('B', 9, 'Lê Quang', 'Vinh'), ('B', 10, 'Trần Thị', 'Yến'), ('B', 11, 'Ngô Đức', 'Anh'), ('B', 12, 'Phạm Thị', 'Nga'),
	('B', 13, 'Đặng Quốc', 'Bình'), ('B', 14, 'Vũ Thị', 'Hương'), ('B', 15, 'Bùi Hải', 'Đăng'), ('B', 16, 'Dương Quỳnh', 'Như'),
	('B', 17, 'Mai Thanh', 'Tùng'), ('B', 18, 'Cao Thị', 'Loan'), ('B', 19, 'Lâm Chí', 'Dũng'), ('B', 20, 'Hồ Ngọc', 'Hân'),
	('B', 21, 'Tạ Minh', 'Quân'), ('B', 22, 'Đinh Thị', 'Thủy'), ('B', 23, 'Chu Đức', 'Long'), ('B', 24, 'Lương Thị', 'Quyên'),
	('B', 25, 'Thái Hữu', 'Kiên'), ('B', 26, 'Nguyễn Thảo', 'Vy'), ('B', 27, 'Trần Hữu', 'Phước'), ('B', 28, 'Lê Thị', 'Kim'),
	('B', 29, 'Võ Đình', 'Trọng'), ('B', 30, 'Phạm Gia', 'Hưng'), ('B', 31, 'Hoàng Thị', 'Ly'), ('B', 32, 'Phan Tấn', 'Tài'),
	('B', 33, 'Đỗ Thị', 'Nhàn'), ('B', 34, 'Bùi Văn', 'Khoa'), ('B', 35, 'Ngô Bảo', 'Trân'), ('B', 36, 'Đặng Hoàng', 'Sang'),
	('B', 37, 'Vũ Đình', 'Lộc'), ('B', 38, 'Lý Thị', 'Thanh'), ('B', 39, 'Hồ Văn', 'Tín'), ('B', 40, 'Dương Minh', 'Hiếu'),
	('B', 41, 'Mai Thị', 'Xuân'), ('B', 42, 'Cao Văn', 'Nghĩa'), ('B', 43, 'Trịnh Thị', 'Hà'), ('B', 44, 'Đoàn Minh', 'Nhật'),
	('B', 45, 'Tống Thị', 'Dung'), ('B', 46, 'Kha Văn', 'Lợi'), ('B', 47, 'Nguyễn Thị', 'Gấm'), ('B', 48, 'Trần Đức', 'Mạnh'),
	('B', 49, 'Lê Hoàng', 'Phi'), ('B', 50, 'Phạm Thị', 'Út'),
	-- điều phối viên
	('C', 1, 'Huỳnh Minh', 'Tiến'), ('C', 2, 'Nguyễn Thu', 'Hà'), ('C', 3, 'Lê Đăng', 'Khoa'), ('C', 4, 'Vũ Ngọc', 'Thắng'),
	('C', 5, 'Lê Đức', 'Trung'), ('C', 6, 'Trần Văn', 'Vinh'), ('C', 7, 'Lương Kim', 'Trang'), ('C', 8, 'Mai Bích', 'Hương'),
	('C', 9, 'Nguyễn Quốc', 'Việt'), ('C', 10, 'Thái Hữu', 'Phong'), ('C', 11, 'Nguyễn Hoàng', 'Lợi'), ('C', 12, 'Lâm Hồng', 'Lan'),
	('C', 13, 'Phan Tấn', 'Tuấn'), ('C', 14, 'Đỗ Thị', 'Quỳnh'), ('C', 15, 'Bùi Thanh', 'Bình'), ('C', 16, 'Hoàng Thị', 'Oanh'),
	('C', 17, 'Đặng Văn', 'Cường'), ('C', 18, 'Ngô Thùy', 'Dương'), ('C', 19, 'Phạm Nhật', 'Minh'), ('C', 20, 'Võ Hoàng', 'Yên'),
	('C', 21, 'Trần Ngọc', 'Ánh'), ('C', 22, 'Lý Gia', 'Bảo'), ('C', 23, 'Hồ Thị', 'Cẩm'), ('C', 24, 'Dương Văn', 'Đạt'),
	('C', 25, 'Cao Thị', 'Giang'), ('C', 26, 'Mai Đức', 'Hải'), ('C', 27, 'Đinh Thị', 'Khuê'), ('C', 28, 'Chu Minh', 'Lâm'),
	('C', 29, 'Tạ Thị', 'Mơ'), ('C', 30, 'Lương Văn', 'Nam'), ('C', 31, 'Phan Thị', 'Oanh'), ('C', 32, 'Vũ Quang', 'Phú'),
	('C', 33, 'Lê Thị', 'Quế'), ('C', 34, 'Nguyễn Tiến', 'Sĩ'), ('C', 35, 'Trịnh Thị', 'Tâm'), ('C', 36, 'Bùi Đức', 'Uy'),
	('C', 37, 'Đỗ Thị', 'Vân'), ('C', 38, 'Hà Minh', 'Xuân'), ('C', 39, 'Kiều Thị', 'Anh'), ('C', 40, 'Tô Văn', 'Bằng'),
	('C', 41, 'Quách Thị', 'Chi'), ('C', 42, 'Đoàn Quốc', 'Duy'), ('C', 43, 'La Văn', 'Giáp'), ('C', 44, 'Ông Thị', 'Hiền'),
	('C', 45, 'Giang Minh', 'Khải'), ('C', 46, 'Nông Văn', 'Lực'), ('C', 47, 'Lò Thị', 'Nhinh'), ('C', 48, 'Tăng Hoài', 'Phương'),
	('C', 49, 'Mạc Đăng', 'Quang'), ('C', 50, 'Vương Thị', 'Thắm'),
	-- quản trị viên
	('A', 1, 'Huỳnh Minh', 'Tiến');

/** @temp seed_account  Tài khoản suy ra từ seed_person: mã, tên đăng nhập, thư, điện thoại, ngày đăng ký. */
DROP TABLE IF EXISTS pg_temp.seed_account;
CREATE TEMP TABLE seed_account AS
SELECT pg_temp.usr(role, n) AS id, role, n,
	CASE WHEN n = 1 THEN 'tien.' || CASE role WHEN 'S' THEN 'ncc' WHEN 'B' THEN 'mua' WHEN 'C' THEN 'dieuphoi' ELSE 'admin' END
		ELSE CASE role WHEN 'S' THEN 'ncc' WHEN 'B' THEN 'mua' ELSE 'dp' END || lpad(n::text, 2, '0') END AS username,
	'09' || CASE role WHEN 'S' THEN '1' WHEN 'B' THEN '2' WHEN 'C' THEN '3' ELSE '4' END || lpad((n * 7919 % 10000000)::text, 7, '0') AS phone,
	-- họ tên đầy đủ nằm trong một ô, đúng như form đăng ký (không tách họ và tên)
	last_name || ' ' || first_name AS full_name,
	-- người còn chờ duyệt hoặc chưa gửi hồ sơ là người mới đăng ký
	pg_temp.at(CASE WHEN role NOT IN ('S', 'B') THEN -(330 - n * 3) WHEN n >= 37 THEN -(60 - n) ELSE -(330 - n * 6) END, 8) AS registered_at
FROM seed_person;

INSERT INTO app_user (id, username, email, phone, first_name, last_name, is_email_verified, account_type, roles, is_enabled,
                      registered_at, first_seen_at, last_seen_at, synced_at, created_at, updated_at)
-- đăng nhập bằng email: tên đăng nhập trong ứng dụng chính là email
SELECT id, username || '@farmora.local', username || '@farmora.local', phone, full_name, NULL, TRUE,
	CASE role WHEN 'S' THEN 'SUPPLIER' WHEN 'B' THEN 'BUYER' END,
	CASE role WHEN 'S' THEN 'SUPPLIER' WHEN 'B' THEN 'BUYER' WHEN 'C' THEN 'COORDINATOR' ELSE 'ADMIN' END, TRUE,
	registered_at, registered_at + interval '1 hour', now() - interval '1 day' * (n % 9) - interval '2 hours', now(), registered_at, registered_at
FROM seed_account
ON CONFLICT DO NOTHING;

INSERT INTO coordinator (id, created_at, updated_at)
SELECT id, registered_at, registered_at FROM seed_account WHERE role = 'C'
ON CONFLICT DO NOTHING;


-- =====================================================================================================================
-- @section  3. Hồ sơ người bán, người mua và vùng trồng
-- =====================================================================================================================
-- Trạng thái hồ sơ: V đã xác minh, P chờ duyệt, N cần bổ sung, R bị từ chối, 0 chưa gửi.

/** @temp seed_status  Đổi ký hiệu ngắn thành trạng thái trong CSDL. */
DROP TABLE IF EXISTS pg_temp.seed_status;
CREATE TEMP TABLE seed_status (k text PRIMARY KEY, status text, note text);
INSERT INTO seed_status VALUES
	('V', 'VERIFIED', NULL),
	('P', 'PENDING_VERIFICATION', NULL),
	('N', 'NEEDS_ADDITIONAL_INFORMATION', 'Bản chụp giấy tờ bị mờ ở phần số và ngày cấp. Vui lòng tải lại bản rõ nét.'),
	('R', 'REJECTED', 'Tên trên giấy tờ không trùng với tên đăng ký và không có văn bản ủy quyền.'),
	('0', 'NOT_SUBMITTED', NULL);

/** @temp seed_supplier  Người bán: loại chủ thể, tên, tỉnh, xã, trạng thái, cây trồng chính và diện tích. */
DROP TABLE IF EXISTS pg_temp.seed_supplier;
CREATE TEMP TABLE seed_supplier (n int PRIMARY KEY, type text, legal_name text, province text, ward text, k text,
	product_id int, variety_id int, grade_id int, ha numeric, price numeric, total_kg numeric);
INSERT INTO seed_supplier VALUES
	(1, 'ENTERPRISE', 'Công ty TNHH Nông sản Minh Tiến', 'Dak Lak', 'Krong Pac', 'V', 3, 10, 7, 61, 82000, 30000),
	(2, 'INDIVIDUAL_FARMER', 'Nguyễn Văn Tám', 'Dong Thap', 'Cai Be', 'V', 3, 9, 7, 2.4, 66000, 14000),
	(3, 'HOUSEHOLD_BUSINESS', 'Hộ kinh doanh Xoài Ba Hùng', 'Dong Thap', 'My Xuong', 'V', 2, 5, 4, 4.5, 27000, 20000),
	(4, 'COOPERATIVE', 'Hợp tác xã Thanh long Hàm Minh', 'Lam Dong', 'Ham Minh', 'V', 1, 2, 1, 32, 24000, 60000),
	(5, 'INDIVIDUAL_FARMER', 'Lê Thị Mỹ Dung', 'Vinh Long', 'Mo Cay', 'V', 4, 13, 10, 1.8, 40000, 9000),
	(6, 'INDIVIDUAL_FARMER', 'Đỗ Đức Thắng', 'Dong Nai', 'Long Khanh', 'V', 3, 9, 7, 3.2, 64000, 16000),
	(7, 'ENTERPRISE', 'Công ty TNHH Cà phê Cao nguyên Phát', 'Dak Lak', 'Cu M gar', 'V', 82, 130, 100, 45, 119000, 60000),
	(8, 'ENTERPRISE', 'Công ty TNHH Nông sản Xanh Krông Pắc', 'Dak Lak', 'Ea Kenh', 'V', 5, 17, 13, 18, 34000, 25000),
	(9, 'COOPERATIVE', 'Hợp tác xã Nông nghiệp Tân Phú', 'An Giang', 'Thoai Son', 'V', 74, 119, 93, 120, 27000, 150000),
	(10, 'INDIVIDUAL_FARMER', 'Phan Công Khanh', 'Tay Ninh', 'Tan Chau', 'V', 11, 32, 31, 5, 12000, 25000),
	(11, 'HOUSEHOLD_BUSINESS', 'Hộ kinh doanh Nhãn Hưng Yên', 'Hung Yen', 'Hong Chau', 'V', 7, 22, 19, 3.5, 32000, 12000),
	(12, 'COOPERATIVE', 'Hợp tác xã Vải thiều Lục Ngạn', 'Bac Ninh', 'Luc Ngan', 'V', 6, 20, 16, 40, 36000, 45000),
	(13, 'INDIVIDUAL_FARMER', 'Ngô Ngọc Thành', 'Son La', 'Moc Chau', 'V', 12, 35, 34, 2.8, 22000, 11000),
	(14, 'HOUSEHOLD_BUSINESS', 'Hộ kinh doanh Rau củ Đơn Dương', 'Lam Dong', 'Don Duong', 'V', 31, 63, 55, 1.5, 15000, 8000),
	(15, 'INDIVIDUAL_FARMER', 'Vũ Kim Nhung', 'Gia Lai', 'Chu Se', 'V', 86, 137, 106, 4, 135000, 9000),
	(16, 'INDIVIDUAL_FARMER', 'Thái Thu Hằng', 'Gia Lai', 'Ia Grai', 'V', 16, 43, 40, 2.2, 14000, 10000),
	(17, 'COOPERATIVE', 'Hợp tác xã Chuối Khoái Châu', 'Hung Yen', 'Khoai Chau', 'V', 10, 29, 28, 25, 9000, 40000),
	(18, 'INDIVIDUAL_FARMER', 'Nguyễn Thị Thảo', 'Dong Thap', 'Lai Vung', 'V', 2, 4, 4, 2, 45000, 7000),
	(19, 'HOUSEHOLD_BUSINESS', 'Hộ kinh doanh Sầu riêng Đỗ Kiên', 'Lam Dong', 'Da Huoai', 'V', 3, 10, 7, 5.5, 79000, 22000),
	(20, 'ENTERPRISE', 'Công ty CP Lúa gạo Sóc Vàng', 'Can Tho', 'Thoi Lai', 'V', 72, 116, 98, 210, 8500, 300000),
	(21, 'INDIVIDUAL_FARMER', 'Trần Thị Huyền', 'Nghe An', 'Quy Hop', 'V', 12, 35, 34, 1.9, 20000, 7500),
	(22, 'COOPERATIVE', 'Hợp tác xã Bưởi da xanh Giồng Trôm', 'Vinh Long', 'Giong Trom', 'V', 4, 13, 10, 28, 39000, 35000),
	(23, 'INDIVIDUAL_FARMER', 'Lê Đình Phúc', 'Tay Ninh', 'Duong Minh Chau', 'V', 33, 68, 61, 1.2, 38000, 4000),
	(24, 'HOUSEHOLD_BUSINESS', 'Hộ kinh doanh Xoài Sơn La', 'Son La', 'Yen Chau', 'V', 2, 5, 4, 6, 25000, 18000),
	(25, 'INDIVIDUAL_FARMER', 'Đặng Thị Lan', 'Khanh Hoa', 'Cam Lam', 'V', 2, 5, 4, 3, 26000, 12000),
	(26, 'ENTERPRISE', 'Công ty TNHH Trái cây Minh Trí', 'Dong Nai', 'Xuan Loc', 'V', 1, 2, 2, 15, 21000, 30000),
	(27, 'INDIVIDUAL_FARMER', 'Mai Xuân Trường', 'Thanh Hoa', 'Tho Xuan', 'V', 11, 32, 31, 4, 11000, 18000),
	(28, 'INDIVIDUAL_FARMER', 'Lý Văn Bảo', 'Lang Son', 'Chi Lang', 'V', 7, 22, 19, 2, 30000, 6000),
	(29, 'COOPERATIVE', 'Hợp tác xã Sầu riêng Cai Lậy', 'Dong Thap', 'Cai Lay', 'V', 3, 9, 7, 36, 67000, 50000),
	(30, 'HOUSEHOLD_BUSINESS', 'Hộ kinh doanh Bơ Tô Nam', 'Lam Dong', 'Bao Lam', 'V', 5, 17, 13, 3.8, 33000, 14000),
	(31, 'INDIVIDUAL_FARMER', 'Chu Văn Định', 'Phu Tho', 'Doan Hung', 'V', 4, 13, 10, 2.5, 35000, 8000),
	(32, 'INDIVIDUAL_FARMER', 'Nông Thị Mai', 'Lao Cai', 'Bao Thang', 'V', 11, 32, 31, 3, 13000, 10000),
	(33, 'INDIVIDUAL_FARMER', 'Vàng A Sử', 'Lao Cai', 'Bac Ha', 'V', 10, 29, 28, 1.6, 8000, 6000),
	(34, 'COOPERATIVE', 'Hợp tác xã Cam Quỳ Hợp', 'Nghe An', 'Minh Hop', 'V', 12, 35, 34, 22, 23000, 28000),
	(35, 'ENTERPRISE', 'Công ty TNHH Hồ tiêu Mạnh Phát', 'Gia Lai', 'Chu Puh', 'V', 86, 137, 106, 30, 140000, 20000),
	(36, 'HOUSEHOLD_BUSINESS', 'Hộ kinh doanh Gạo sạch Quý Đức', 'An Giang', 'Chau Phu', 'V', 74, 119, 93, 12, 26000, 40000),
	(37, 'INDIVIDUAL_FARMER', 'Nguyễn Hữu Nghĩa', 'Dak Lak', 'Buon Ho', 'P', 3, 10, 7, 2.6, 78000, 0),
	(38, 'HOUSEHOLD_BUSINESS', 'Hộ kinh doanh Thanh long Diễm', 'Tay Ninh', 'Chau Thanh', 'P', 1, 2, 1, 3.4, 23000, 0),
	(39, 'INDIVIDUAL_FARMER', 'Lê Văn Đực', 'Vinh Long', 'Cho Lach', 'P', 4, 13, 10, 1.4, 38000, 0),
	(40, 'COOPERATIVE', 'Hợp tác xã Xoài Cù Lao Giêng', 'An Giang', 'Cu Lao Gieng', 'P', 2, 5, 4, 55, 26000, 0),
	(41, 'INDIVIDUAL_FARMER', 'Võ Thị Sáu', 'Dong Thap', 'Thanh Binh', 'P', 2, 4, 4, 1.1, 46000, 0),
	(42, 'ENTERPRISE', 'Công ty TNHH Nông sản Kiều Lâm', 'Lam Dong', 'Duc Trong', 'P', 5, 17, 13, 9, 35000, 0),
	(43, 'HOUSEHOLD_BUSINESS', 'Hộ kinh doanh Cà phê Tuyết Hà', 'Gia Lai', 'Duc Co', 'P', 82, 130, 100, 7, 117000, 0),
	(44, 'INDIVIDUAL_FARMER', 'Đoàn Văn Hậu', 'Dong Nai', 'Dinh Quan', 'N', 3, 9, 7, 2, 65000, 0),
	(45, 'INDIVIDUAL_FARMER', 'Tăng Minh Đức', 'Can Tho', 'Phong Dien', 'N', 7, 22, 19, 1.3, 31000, 0),
	(46, 'HOUSEHOLD_BUSINESS', 'Hộ kinh doanh Rau quả Ông Bích', 'Lam Dong', 'Lac Duong', 'N', 31, 63, 55, 0.9, 16000, 0),
	(47, 'INDIVIDUAL_FARMER', 'Giang Văn Tấn', 'Ca Mau', 'Tran Van Thoi', 'R', 10, 29, 28, 1, 9000, 0),
	(48, 'INDIVIDUAL_FARMER', 'La Thị Yến', 'Quang Ninh', 'Dong Trieu', 'R', 6, 20, 16, 1.5, 34000, 0),
	(49, 'INDIVIDUAL_FARMER', 'Quách Văn Tính', 'Hue', 'Huong Tra', '0', 12, 35, 34, 1, 20000, 0),
	(50, 'HOUSEHOLD_BUSINESS', 'Hộ kinh doanh Nông sản Mạc Hồng', 'Quang Tri', 'Huong Hoa', '0', 82, 130, 100, 2, 115000, 0);

/** @temp seed_buyer  Người mua: loại đơn vị, tên, tỉnh, phường, trạng thái và quy mô thu mua. */
DROP TABLE IF EXISTS pg_temp.seed_buyer;
CREATE TEMP TABLE seed_buyer (n int PRIMARY KEY, business_type text, business_name text, province text, ward text, k text,
	volume text, frequency text, product_ids int[]);
INSERT INTO seed_buyer VALUES
	(1, 'EXPORTER', 'Công ty CP Xuất nhập khẩu Nông sản Tiến Phát', 'Ho Chi Minh City', 'Tan Binh', 'V', '50-80 tấn mỗi tháng', 'WEEKLY', '{3,2,1,4,74,82}'),
	(2, 'DISTRIBUTOR', 'Công ty TNHH Phân phối Phương Nam Việt', 'Ho Chi Minh City', 'Binh Thanh', 'V', '30 tấn mỗi tháng', 'WEEKLY', '{1,2,4}'),
	(3, 'EXPORTER', 'Công ty CP Trái cây Cửu Long Vàng', 'Can Tho', 'Cai Rang', 'V', '100 tấn mỗi vụ', 'SEASONAL', '{3,2,1}'),
	(4, 'FOOD_SERVICE', 'Chuỗi nhà hàng Bếp Mộc', 'Ha Noi', 'Cau Giay', 'V', '4 tấn mỗi tháng', 'DAILY', '{31,33,74}'),
	(5, 'RETAILER', 'Siêu thị Minh Châu', 'Can Tho', 'Ninh Kieu', 'V', '6 tấn mỗi tháng', 'DAILY', '{1,4,12,10}'),
	(6, 'PROCESSING_COMPANY', 'Nhà máy Chế biến Trái cây Khánh Linh', 'Dong Nai', 'Bien Hoa', 'V', '80 tấn mỗi tháng', 'WEEKLY', '{11,16,2}'),
	(7, 'WHOLESALER', 'Vựa trái cây Hoàng Tuấn', 'Ho Chi Minh City', 'Thu Duc', 'V', '60 tấn mỗi tháng', 'DAILY', '{3,4,5,12}'),
	(8, 'PROCESSING_COMPANY', 'Công ty Cà phê Rang xay Hòa Phát', 'Dak Lak', 'Buon Ma Thuot', 'V', '40 tấn mỗi tháng', 'MONTHLY', '{82,86}'),
	(9, 'DISTRIBUTOR', 'Công ty TNHH Lương thực Quang Vinh', 'Ha Noi', 'Long Bien', 'V', '120 tấn mỗi tháng', 'MONTHLY', '{74,72}'),
	(10, 'RETAILER', 'Chuỗi cửa hàng Nông sản sạch Yến', 'Da Nang', 'Hai Chau', 'V', '8 tấn mỗi tháng', 'WEEKLY', '{1,2,4,5}'),
	(11, 'EXPORTER', 'Công ty TNHH Xuất khẩu Đức Anh', 'Hai Phong', 'Hong Bang', 'V', '70 tấn mỗi tháng', 'MONTHLY', '{3,6,7}'),
	(12, 'FOOD_SERVICE', 'Suất ăn công nghiệp Nga Phạm', 'Bac Ninh', 'Tu Son', 'V', '10 tấn mỗi tháng', 'DAILY', '{31,74,10}'),
	(13, 'WHOLESALER', 'Vựa nông sản Bình An', 'Tay Ninh', 'Tan Ninh', 'V', '25 tấn mỗi tuần', 'WEEKLY', '{11,33,1}'),
	(14, 'RETAILER', 'Thực phẩm Hương Quê', 'Hue', 'Thuan Hoa', 'V', '3 tấn mỗi tháng', 'WEEKLY', '{4,12}'),
	(15, 'DISTRIBUTOR', 'Công ty TNHH Hải Đăng Fruit', 'Khanh Hoa', 'Nha Trang', 'V', '20 tấn mỗi tháng', 'WEEKLY', '{2,3,1}'),
	(16, 'PROCESSING_COMPANY', 'Công ty CP Thực phẩm Sấy Quỳnh Như', 'Lam Dong', 'Da Lat', 'V', '35 tấn mỗi tháng', 'MONTHLY', '{5,10,2}'),
	(17, 'COOPERATIVE', 'Hợp tác xã Tiêu dùng Thanh Tùng', 'Vinh Long', 'Long Chau', 'V', '5 tấn mỗi tháng', 'WEEKLY', '{74,4}'),
	(18, 'HOUSEHOLD_BUSINESS', 'Hộ kinh doanh Trái cây Cô Loan', 'Ho Chi Minh City', 'Binh Tan', 'V', '2 tấn mỗi tuần', 'WEEKLY', '{1,3,2}'),
	(19, 'EXPORTER', 'Công ty TNHH Nông sản Dũng Global', 'Dong Nai', 'Trang Bom', 'V', '90 tấn mỗi vụ', 'SEASONAL', '{3,82,86}'),
	(20, 'RETAILER', 'Cửa hàng Hữu cơ Ngọc Hân', 'Ha Noi', 'Tay Ho', 'V', '1,5 tấn mỗi tháng', 'WEEKLY', '{31,74,4}'),
	(21, 'DISTRIBUTOR', 'Công ty TNHH Phân phối Quân Minh', 'Thanh Hoa', 'Hac Thanh', 'V', '15 tấn mỗi tháng', 'MONTHLY', '{74,11}'),
	(22, 'FOOD_SERVICE', 'Khách sạn Thủy Tiên', 'Quang Ninh', 'Bai Chay', 'V', '1 tấn mỗi tháng', 'DAILY', '{1,2,12}'),
	(23, 'WHOLESALER', 'Vựa hoa quả Đức Long', 'Ha Noi', 'Hoang Mai', 'V', '45 tấn mỗi tháng', 'DAILY', '{6,7,3,4}'),
	(24, 'RETAILER', 'Siêu thị mini Quyên', 'Nghe An', 'Truong Vinh', 'V', '2 tấn mỗi tháng', 'WEEKLY', '{12,10}'),
	(25, 'PROCESSING_COMPANY', 'Công ty CP Đồ uống Kiên Thái', 'Ho Chi Minh City', 'Hoc Mon', 'V', '55 tấn mỗi tháng', 'WEEKLY', '{16,11,12}'),
	(26, 'DISTRIBUTOR', 'Công ty TNHH Thảo Vy Foods', 'Can Tho', 'Binh Thuy', 'V', '12 tấn mỗi tháng', 'WEEKLY', '{74,2,4}'),
	(27, 'EXPORTER', 'Công ty CP Hữu Phước Exim', 'Ho Chi Minh City', 'Nha Be', 'V', '65 tấn mỗi tháng', 'MONTHLY', '{1,3,82}'),
	(28, 'RETAILER', 'Cửa hàng thực phẩm Kim', 'Dong Thap', 'Cao Lanh', 'V', '1 tấn mỗi tuần', 'WEEKLY', '{74,2}'),
	(29, 'WHOLESALER', 'Vựa nông sản Trọng Võ', 'Gia Lai', 'Pleiku', 'V', '18 tấn mỗi tuần', 'WEEKLY', '{86,82,5}'),
	(30, 'FOOD_SERVICE', 'Bếp ăn trường học Gia Hưng', 'Hung Yen', 'Pho Hien', 'V', '3 tấn mỗi tháng', 'DAILY', '{74,31,10}'),
	(31, 'DISTRIBUTOR', 'Công ty TNHH Ly Fresh', 'Quang Ngai', 'Cam Thanh', 'V', '9 tấn mỗi tháng', 'WEEKLY', '{1,4,2}'),
	(32, 'PROCESSING_COMPANY', 'Xưởng xay xát Tài Lộc', 'An Giang', 'Long Xuyen', 'V', '200 tấn mỗi vụ', 'SEASONAL', '{72}'),
	(33, 'RETAILER', 'Chợ thực phẩm Nhàn', 'Phu Tho', 'Viet Tri', 'V', '4 tấn mỗi tháng', 'WEEKLY', '{4,31}'),
	(34, 'WHOLESALER', 'Vựa trái cây Khoa Bùi', 'Lang Son', 'Dong Kinh', 'V', '30 tấn mỗi tháng', 'DAILY', '{3,1,7}'),
	(35, 'HOUSEHOLD_BUSINESS', 'Hộ kinh doanh Bảo Trân', 'Ho Chi Minh City', 'Go Vap', 'V', '800 kg mỗi tuần', 'WEEKLY', '{2,12}'),
	(36, 'OTHER', 'Bếp từ thiện Sang Đặng', 'Can Tho', 'O Mon', 'V', '500 kg mỗi tuần', 'WEEKLY', '{74,31}'),
	(37, 'DISTRIBUTOR', 'Công ty TNHH Lộc Vũ Nông sản', 'Ha Noi', 'Ha Dong', 'P', '14 tấn mỗi tháng', 'MONTHLY', '{74,4}'),
	(38, 'RETAILER', 'Cửa hàng rau quả Thanh Lý', 'Hai Phong', 'Le Chan', 'P', '2 tấn mỗi tháng', 'WEEKLY', '{31,1}'),
	(39, 'WHOLESALER', 'Vựa Tín Hồ', 'Dong Nai', 'Long Thanh', 'P', '22 tấn mỗi tháng', 'WEEKLY', '{3,12}'),
	(40, 'PROCESSING_COMPANY', 'Công ty CP Nước ép Hiếu Dương', 'Tay Ninh', 'Trang Bang', 'P', '40 tấn mỗi tháng', 'WEEKLY', '{11,16}'),
	(41, 'FOOD_SERVICE', 'Nhà hàng Xuân Mai', 'Da Nang', 'Son Tra', 'P', '900 kg mỗi tuần', 'DAILY', '{1,2}'),
	(42, 'EXPORTER', 'Công ty TNHH Nghĩa Cao Trading', 'Ho Chi Minh City', 'Tan Phu', 'P', '50 tấn mỗi vụ', 'SEASONAL', '{82,86}'),
	(43, 'RETAILER', 'Siêu thị Hà Trịnh', 'Ninh Binh', 'Hoa Lu', 'P', '3 tấn mỗi tháng', 'WEEKLY', '{74,10}'),
	(44, 'DISTRIBUTOR', 'Công ty TNHH Nhật Đoàn', 'Bac Ninh', 'Kinh Bac', 'N', '11 tấn mỗi tháng', 'MONTHLY', '{6,7}'),
	(45, 'WHOLESALER', 'Vựa Dung Tống', 'Vinh Long', 'Binh Minh', 'N', '16 tấn mỗi tháng', 'WEEKLY', '{4,2}'),
	(46, 'HOUSEHOLD_BUSINESS', 'Hộ kinh doanh Lợi Kha', 'An Giang', 'Chau Doc', 'N', '1 tấn mỗi tuần', 'WEEKLY', '{74}'),
	(47, 'RETAILER', 'Cửa hàng Gấm Nguyễn', 'Ca Mau', 'An Xuyen', 'R', '700 kg mỗi tuần', 'WEEKLY', '{4,1}'),
	(48, 'DISTRIBUTOR', 'Công ty TNHH Mạnh Trần', 'Ha Tinh', 'Thanh Sen', 'R', '8 tấn mỗi tháng', 'MONTHLY', '{74}'),
	(49, 'RETAILER', 'Cửa hàng Phi Lê', 'Khanh Hoa', 'Cam Ranh', '0', '', 'AD_HOC', '{}'),
	(50, 'HOUSEHOLD_BUSINESS', 'Hộ kinh doanh Cô Út', 'Dong Thap', 'Sa Dec', '0', '', 'AD_HOC', '{}');

/** @temp seed_review  Người điều phối đã duyệt và ngày gửi, ngày duyệt của từng hồ sơ. */
DROP TABLE IF EXISTS pg_temp.seed_review;
CREATE TEMP TABLE seed_review AS
SELECT t.role, t.n, t.id, s.status, s.k, s.note,
	-- điều phối viên demo duyệt một phần ba hồ sơ, phần còn lại chia cho các đồng nghiệp
	CASE WHEN s.k IN ('V', 'N', 'R') THEN pg_temp.usr('C', CASE WHEN t.n % 3 = 1 THEN 1 ELSE 2 + t.n % 11 END) END AS decided_by,
	-- hồ sơ đang chờ được gửi cách nhau chừng 11 giờ: có hồ sơ mới, có hồ sơ đã quá hạn xử lý
	CASE WHEN s.k = 'P' THEN now() - make_interval(hours => (44 - t.n) * 11 - 6)
	     WHEN s.k <> '0' THEN t.registered_at + interval '2 days' END AS submitted_at,
	CASE WHEN s.k IN ('V', 'N', 'R') THEN t.registered_at + interval '3 days' END AS decided_at,
	t.registered_at
FROM seed_account t
JOIN (SELECT 'S' AS role, n, k FROM seed_supplier UNION ALL SELECT 'B', n, k FROM seed_buyer) x USING (role, n)
JOIN seed_status s ON s.k = x.k;

INSERT INTO supplier (id, type, legal_name, address, contact_name, contact_phone, contact_email, representative, tax_code,
                      business_reg_no, identity_doc_no, status, review_round, submitted_at, verified_at, verification_note,
                      created_at, updated_at, created_by)
SELECT a.id, s.type, s.legal_name, 'Ấp ' || (1 + s.n % 7) || ', ' || s.ward || ', ' || s.province,
	a.full_name, a.phone, a.username || '@farmora.local', a.full_name,
	CASE WHEN s.type IN ('ENTERPRISE', 'COOPERATIVE') THEN '03' || lpad((10000000 + s.n * 7351)::text, 8, '0') END,
	CASE WHEN s.type <> 'INDIVIDUAL_FARMER' THEN '41' || lpad((s.n * 104729)::text, 8, '0') END,
	'0' || lpad((79200000000 + s.n * 1234567)::text, 11, '0'),
	r.status, CASE WHEN r.k = '0' THEN 0 ELSE 1 END, r.submitted_at, CASE WHEN r.k = 'V' THEN r.decided_at END, r.note,
	a.registered_at, COALESCE(r.decided_at, r.submitted_at, a.registered_at), a.id
FROM seed_supplier s
JOIN seed_account a ON a.role = 'S' AND a.n = s.n
JOIN seed_review r ON r.role = 'S' AND r.n = s.n
ON CONFLICT DO NOTHING;

INSERT INTO buyer (id, business_name, business_type, business_reg_no, tax_code, industry, business_description, website,
                   business_email, business_phone, country, province, ward, street_address, rep_name, rep_position,
                   rep_email, rep_phone, rep_type, authorization_expiry_date, expected_purchase_volume,
                   procurement_frequency, status, review_round, submitted_at, verified_at, verification_note,
                   created_at, updated_at, created_by)
SELECT a.id, b.business_name, b.business_type,
	CASE WHEN b.business_type <> 'OTHER' THEN '03' || lpad((20000000 + b.n * 9973)::text, 8, '0') END,
	'03' || lpad((20000000 + b.n * 9973)::text, 8, '0'),
	CASE b.business_type WHEN 'EXPORTER' THEN 'Xuất khẩu nông sản' WHEN 'PROCESSING_COMPANY' THEN 'Chế biến thực phẩm'
		WHEN 'FOOD_SERVICE' THEN 'Dịch vụ ăn uống' WHEN 'RETAILER' THEN 'Bán lẻ thực phẩm' ELSE 'Phân phối nông sản' END,
	b.business_name || ' thu mua nông sản tại ' || b.province || ', ưu tiên vùng trồng đã xác minh.',
	CASE WHEN b.business_type IN ('EXPORTER', 'DISTRIBUTOR', 'PROCESSING_COMPANY') THEN 'https://mua' || b.n || '.farmora.local' END,
	a.username || '@farmora.local', a.phone, 'VN', b.province, b.ward, (10 + b.n * 3) || ' đường Nguyễn Văn Linh',
	a.full_name,
	CASE WHEN b.n % 5 = 3 THEN 'Trưởng phòng thu mua' ELSE 'Giám đốc' END, a.username || '@farmora.local', a.phone,
	CASE WHEN b.n % 5 = 3 THEN 'AUTHORIZED_REPRESENTATIVE' ELSE 'LEGAL_REPRESENTATIVE' END,
	CASE WHEN b.n % 5 = 3 THEN pg_temp.day(300 + b.n) END, NULLIF(b.volume, ''), b.frequency,
	r.status, CASE WHEN r.k = '0' THEN 0 ELSE 1 END, r.submitted_at, CASE WHEN r.k = 'V' THEN r.decided_at END, r.note,
	a.registered_at, COALESCE(r.decided_at, r.submitted_at, a.registered_at), a.id
FROM seed_buyer b
JOIN seed_account a ON a.role = 'B' AND a.n = b.n
JOIN seed_review r ON r.role = 'B' AND r.n = b.n
ON CONFLICT DO NOTHING;

INSERT INTO buyer_procurement_category (buyer_id, product_id, created_at, created_by)
SELECT pg_temp.usr('B', b.n), p, pg_temp.at(-100), pg_temp.usr('B', b.n)
FROM seed_buyer b CROSS JOIN LATERAL unnest(b.product_ids) AS p
ON CONFLICT DO NOTHING;

INSERT INTO buyer_preferred_region (buyer_id, province, created_at, created_by)
SELECT pg_temp.usr('B', b.n), r.province, pg_temp.at(-100), pg_temp.usr('B', b.n)
FROM seed_buyer b
CROSS JOIN LATERAL (VALUES (b.province), (CASE b.n % 4 WHEN 0 THEN 'Dong Thap' WHEN 1 THEN 'Dak Lak'
	WHEN 2 THEN 'Lam Dong' ELSE 'Vinh Long' END)) AS r (province)
WHERE b.k <> '0'
ON CONFLICT DO NOTHING;

/** @temp seed_area  Vùng trồng: người bán demo có nhiều vùng, mỗi người bán khác một vùng. */
DROP TABLE IF EXISTS pg_temp.seed_area;
CREATE TEMP TABLE seed_area (n int PRIMARY KEY, supplier_n int, name text, province text, ward text, ha numeric, k text, puc text);
INSERT INTO seed_area VALUES
	(101, 1, 'Vườn sầu riêng Krông Pắc', 'Dak Lak', 'Krong Pac', 18, 'V', 'VN-DLOR-0101'),
	(102, 1, 'Vườn xoài cát Cao Lãnh', 'Dong Thap', 'My Xuong', 9, 'V', 'VN-DTOR-0102'),
	(103, 1, 'Vườn thanh long ruột đỏ Hàm Thuận', 'Lam Dong', 'Ham Thuan', 7, 'V', 'VN-LDOR-0103'),
	(104, 1, 'Vườn bưởi da xanh Mỏ Cày', 'Vinh Long', 'Mo Cay', 5, 'V', NULL),
	(105, 1, 'Cánh đồng lúa ST25 Thoại Sơn', 'An Giang', 'Thoai Son', 24, 'V', 'VN-AGOR-0105'),
	(106, 1, 'Rẫy cà phê Robusta Cư M''gar', 'Dak Lak', 'Cu M gar', 12, 'V', NULL);
INSERT INTO seed_area
SELECT s.n, s.n, 'Vùng trồng ' || lower(p.name_vi) || ' ' || s.ward, s.province, s.ward, s.ha, s.k,
	CASE WHEN s.k = 'V' AND s.n % 3 = 0 THEN 'VN-' || upper(substr(replace(s.province, ' ', ''), 1, 4)) || '-' || lpad(s.n::text, 4, '0') END
FROM seed_supplier s JOIN product p ON p.id = s.product_id
WHERE s.n BETWEEN 2 AND 48;

INSERT INTO production_area (id, code, supplier_id, name, province, ward, detail_address, location_source, latitude,
                             longitude, total_area_ha, ownership_type, puc, is_puc_verified, is_location_confirmed, status,
                             review_round, submitted_at, verified_at, verification_note, is_inspection_requested,
                             inspection_requested_at, inspection_result, inspection_recorded_at, created_at, updated_at, created_by)
SELECT pg_temp.uid(1, a.n), pg_temp.code('PA', r.registered_at, a.n), r.id, a.name, a.province, a.ward,
	'Tổ ' || (1 + a.n % 9) || ', ' || a.ward, 'MANUAL',
	p.lat + (a.n % 13 - 6) * 0.004, p.lon + (a.n % 11 - 5) * 0.004, a.ha,
	(ARRAY['OWNED', 'OWNED', 'OWNED', 'LEASED', 'CONTRACT_FARMING', 'COOPERATIVE_MANAGED'])[1 + a.n % 6],
	a.puc, a.puc IS NOT NULL AND a.k = 'V', a.k = 'V', s.status, 1,
	r.registered_at + interval '2 days', CASE WHEN a.k = 'V' THEN r.registered_at + interval '3 days' END, s.note,
	a.n IN (101, 105), CASE WHEN a.n IN (101, 105) THEN r.registered_at + interval '2 days 3 hours' END,
	CASE WHEN a.n IN (101, 105) THEN 'Đã đến vườn: ranh vùng trồng và hiện trạng canh tác đúng với khai báo.' END,
	CASE WHEN a.n IN (101, 105) THEN r.registered_at + interval '3 days' END,
	r.registered_at + interval '1 day', r.registered_at + interval '3 days', r.id
FROM seed_area a
JOIN seed_review r ON r.role = 'S' AND r.n = a.supplier_n
JOIN seed_status s ON s.k = a.k
JOIN seed_province p ON p.name = a.province
ON CONFLICT DO NOTHING;

/** @temp seed_crop  Cây trồng của từng vùng: giống và diện tích. */
DROP TABLE IF EXISTS pg_temp.seed_crop;
CREATE TEMP TABLE seed_crop (area_n int, no int, product_id int, variety_id int, ha numeric, method text, season text);
INSERT INTO seed_crop VALUES
	(101, 1, 3, 10, 10, 'VIETGAP', 'MUA_MUA'), (101, 2, 3, 9, 8, 'VIETGAP', 'MUA_MUA'),
	(102, 1, 2, 4, 5, 'VIETGAP', 'QUANH_NAM'), (102, 2, 2, 5, 4, 'CONVENTIONAL', 'QUANH_NAM'),
	(103, 1, 1, 2, 7, 'GLOBALGAP', 'QUANH_NAM'), (104, 1, 4, 13, 5, 'VIETGAP', 'QUANH_NAM'),
	(105, 1, 74, 119, 24, 'ORGANIC', 'DONG_XUAN'), (106, 1, 82, 130, 12, 'CONVENTIONAL', 'MUA_KHO');
INSERT INTO seed_crop
SELECT s.n, 1, s.product_id, s.variety_id, s.ha,
	(ARRAY['CONVENTIONAL', 'VIETGAP', 'VIETGAP', 'GLOBALGAP'])[1 + s.n % 4],
	(ARRAY['QUANH_NAM', 'DONG_XUAN', 'HE_THU', 'MUA_KHO'])[1 + s.n % 4]
FROM seed_supplier s WHERE s.n BETWEEN 2 AND 48;

INSERT INTO production_area_crop (id, production_area_id, no, variety_id, cultivation_area_ha, cultivation_method, season,
                                  planting_date, harvest_date, expected_yield_kg, created_at)
SELECT pg_temp.uid(2, area_n * 10 + no), pg_temp.uid(1, area_n), no, variety_id, ha, method, season,
	pg_temp.day(-200 - area_n % 30), pg_temp.day(40 + area_n % 50), round(ha * 9000), pg_temp.at(-100)
FROM seed_crop
ON CONFLICT DO NOTHING;


-- =====================================================================================================================
-- @section  4. Giấy tờ, quyết định thẩm định, nhật ký và hồ sơ trong hàng đợi
-- =====================================================================================================================

/** @temp seed_paper  Giấy tờ phải nộp: của ai, loại nào, tệp mẫu nào và trường khai kèm theo. */
DROP TABLE IF EXISTS pg_temp.seed_paper;
CREATE TEMP TABLE seed_paper (id uuid PRIMARY KEY, role text, n int, area_n int, type text, file text, details jsonb);

-- người bán: giấy đăng ký của tổ chức và giấy tờ tùy thân của người chịu trách nhiệm
INSERT INTO seed_paper
SELECT pg_temp.uid(3, s.n * 10 + 1), 'S', s.n, NULL, 'IDENTITY_CARD', 'identity-card',
	jsonb_build_object('dateOfBirth', (date '1975-03-12' + s.n * 137)::text, 'issueDate', pg_temp.day(-900 - s.n)::text,
		'issuedBy', 'Cục Cảnh sát quản lý hành chính về trật tự xã hội')
FROM seed_supplier s WHERE s.k <> '0';
INSERT INTO seed_paper
SELECT pg_temp.uid(3, s.n * 10 + 2), 'S', s.n, NULL,
	CASE s.type WHEN 'HOUSEHOLD_BUSINESS' THEN 'HOUSEHOLD_BUSINESS_CERT' WHEN 'COOPERATIVE' THEN 'COOPERATIVE_CERT'
		ELSE 'BUSINESS_REGISTRATION_CERT' END,
	CASE s.type WHEN 'HOUSEHOLD_BUSINESS' THEN 'household-business' WHEN 'COOPERATIVE' THEN 'cooperative-cert'
		ELSE 'business-registration' END,
	CASE s.type
		WHEN 'HOUSEHOLD_BUSINESS' THEN jsonb_build_object('issuedBy', 'Ủy ban nhân dân xã ' || s.ward,
			'firstIssueDate', pg_temp.day(-1400 - s.n * 11)::text, 'businessLines', 'Trồng, thu mua và bán nông sản')
		WHEN 'COOPERATIVE' THEN jsonb_build_object('issuedBy', 'Phòng Tài chính - Kế hoạch ' || s.province,
			'firstIssueDate', pg_temp.day(-1800 - s.n * 11)::text, 'businessLines', 'Sản xuất và tiêu thụ nông sản',
			'charterCapital', '1000000000', 'memberCount', (20 + s.n)::text)
		ELSE jsonb_build_object('enterpriseType', 'MULTI_LLC', 'issuedBy', 'Sở Tài chính ' || s.province,
			'firstIssueDate', pg_temp.day(-1600 - s.n * 11)::text, 'charterCapital', '5000000000')
	END
FROM seed_supplier s WHERE s.k <> '0' AND s.type <> 'INDIVIDUAL_FARMER';

INSERT INTO seed_paper
SELECT pg_temp.uid(3, s.n * 10 + 3), 'S', s.n, NULL, 'TAX_DOCUMENT', 'tax-registration',
	jsonb_build_object('taxOffice', 'Thuế ' || s.province, 'issueDate', pg_temp.day(-1500 - s.n * 7)::text)
FROM seed_supplier s WHERE s.k <> '0' AND s.type IN ('ENTERPRISE', 'COOPERATIVE');

-- vùng trồng: giấy đất, thêm mã số vùng trồng hoặc chứng nhận VietGAP nếu có
INSERT INTO seed_paper
SELECT pg_temp.uid(4, a.n * 10 + 1), 'S', a.supplier_n, a.n, 'LAND_USE_PROOF', 'land-use',
	jsonb_build_object('documentNo', 'CS-' || lpad((a.n * 317)::text, 6, '0'), 'holderName', s.legal_name)
FROM seed_area a JOIN seed_supplier s ON s.n = a.supplier_n;
INSERT INTO seed_paper
SELECT pg_temp.uid(4, a.n * 10 + 2), 'S', a.supplier_n, a.n, 'PUC_CERTIFICATE', 'puc-code',
	jsonb_build_object('issuedBy', 'Chi cục Trồng trọt và Bảo vệ thực vật ' || a.province, 'issueDate', pg_temp.day(-420 - a.n)::text)
FROM seed_area a WHERE a.puc IS NOT NULL;
INSERT INTO seed_paper
SELECT pg_temp.uid(4, a.n * 10 + 3), 'S', a.supplier_n, a.n, 'PRODUCTION_STANDARD_CERT', 'vietgap-cert',
	jsonb_build_object('certificateNo', 'VIETGAP-' || lpad(a.n::text, 5, '0'), 'certifiedBy', 'Trung tâm Chứng nhận Phù hợp',
		'validUntil', pg_temp.day(400 + a.n)::text)
FROM seed_area a WHERE a.n IN (101, 102, 103, 105, 2, 4, 9, 12, 22, 29);

-- người mua: đăng ký doanh nghiệp, giấy tờ người đại diện, giấy ủy quyền
INSERT INTO seed_paper
SELECT pg_temp.uid(6, b.n * 10 + 1), 'B', b.n, NULL, 'BUSINESS_REGISTRATION', 'business-registration',
	jsonb_build_object('issuedBy', 'Sở Tài chính ' || b.province, 'firstIssueDate', pg_temp.day(-1200 - b.n * 13)::text,
		'charterCapital', '10000000000')
FROM seed_buyer b WHERE b.k <> '0' AND b.business_type <> 'OTHER';
INSERT INTO seed_paper
SELECT pg_temp.uid(6, b.n * 10 + 2), 'B', b.n, NULL, 'REPRESENTATIVE_DOCUMENT', 'representative-id',
	jsonb_build_object('idNumber', lpad((1079000000 + b.n * 7654321)::text, 12, '0'),
		'dateOfBirth', (date '1980-01-05' + b.n * 91)::text, 'issueDate', pg_temp.day(-700 - b.n)::text,
		'issuedBy', 'Cục Cảnh sát quản lý hành chính về trật tự xã hội')
FROM seed_buyer b WHERE b.k <> '0';
INSERT INTO seed_paper
SELECT pg_temp.uid(6, b.n * 10 + 3), 'B', b.n, NULL, 'AUTHORIZATION_DOCUMENT', 'authorization-letter',
	jsonb_build_object('documentNo', 'UQ-' || lpad(b.n::text, 4, '0'), 'authorizedBy', 'Giám đốc ' || b.business_name,
		'scope', 'Ký và thực hiện hợp đồng mua nông sản', 'issueDate', pg_temp.day(-120)::text, 'validUntil', pg_temp.day(300 + b.n)::text)
FROM seed_buyer b WHERE b.k <> '0' AND b.n % 5 = 3;

INSERT INTO verification_document (id, supplier_id, production_area_id, type, file_name, file_url, content_type, size_bytes,
                                   uploaded_at, status, reviewed_by, reviewed_at, review_note, details, created_at, created_by)
SELECT d.id, CASE WHEN d.area_n IS NULL THEN r.id END, pg_temp.uid(1, d.area_n), d.type, f.file_name, f.file_url,
	f.content_type, f.size_bytes, r.registered_at + interval '1 day',
	CASE r.k WHEN 'V' THEN 'ACCEPTED' WHEN 'N' THEN 'NEEDS_REPLACEMENT' WHEN 'R' THEN 'REJECTED' ELSE 'PENDING' END,
	r.decided_by, r.decided_at, CASE WHEN r.k IN ('N', 'R') THEN r.note END, d.details, r.registered_at + interval '1 day', r.id
FROM seed_paper d
JOIN seed_review r ON r.role = 'S' AND r.n = d.n
JOIN seed_file f ON f.key = d.file
WHERE d.role = 'S'
ON CONFLICT DO NOTHING;

INSERT INTO buyer_verification_document (id, buyer_id, type, file_name, file_url, content_type, size_bytes, description,
                                         uploaded_at, status, reviewed_by, reviewed_at, review_note, details, created_at, created_by)
SELECT d.id, r.id, d.type, f.file_name, f.file_url, f.content_type, f.size_bytes, NULL, r.registered_at + interval '1 day',
	CASE r.k WHEN 'V' THEN 'ACCEPTED' WHEN 'N' THEN 'NEEDS_REPLACEMENT' WHEN 'R' THEN 'REJECTED' ELSE 'PENDING' END,
	r.decided_by, r.decided_at, CASE WHEN r.k IN ('N', 'R') THEN r.note END, d.details, r.registered_at + interval '1 day', r.id
FROM seed_paper d
JOIN seed_review r ON r.role = 'B' AND r.n = d.n
JOIN seed_file f ON f.key = d.file
WHERE d.role = 'B'
ON CONFLICT DO NOTHING;

-- quyết định thẩm định người bán: một bản ghi cho chủ thể, một bản ghi cho từng vùng trồng
INSERT INTO verification_record (id, supplier_id, review_round, decided_by, decision, reason_or_request,
                                 requested_document_types, decided_at, created_at, created_by)
SELECT pg_temp.uid(5, r.n), r.id, 1, r.decided_by, r.status, r.note,
	CASE WHEN r.k = 'N' THEN 'IDENTITY_CARD' END, r.decided_at, r.decided_at, r.decided_by
FROM seed_review r WHERE r.role = 'S' AND r.k IN ('V', 'N', 'R')
ON CONFLICT DO NOTHING;

INSERT INTO verification_record (id, production_area_id, review_round, decided_by, decision, reason_or_request,
                                 requested_document_types, decided_at, is_field_inspected, inspection_result,
                                 is_puc_checked, is_location_confirmed, created_at, created_by)
SELECT pg_temp.uid(5, 1000 + a.n), pg_temp.uid(1, a.n), 1, r.decided_by, s.status, s.note,
	CASE WHEN a.k = 'N' THEN 'LAND_USE_PROOF' END, r.decided_at, a.n IN (101, 105),
	CASE WHEN a.n IN (101, 105) THEN 'Ranh vùng trồng và hiện trạng canh tác đúng với khai báo.' END,
	a.puc IS NOT NULL AND a.k = 'V', a.k = 'V', r.decided_at, r.decided_by
FROM seed_area a
JOIN seed_review r ON r.role = 'S' AND r.n = a.supplier_n
JOIN seed_status s ON s.k = a.k
WHERE a.k IN ('V', 'N', 'R')
ON CONFLICT DO NOTHING;

INSERT INTO verification_record_document (verification_record_id, verification_document_id, created_at, created_by)
SELECT pg_temp.uid(5, CASE WHEN d.area_n IS NULL THEN d.n ELSE 1000 + d.area_n END), d.id, r.decided_at, r.decided_by
FROM seed_paper d JOIN seed_review r ON r.role = 'S' AND r.n = d.n
WHERE d.role = 'S' AND r.k IN ('V', 'N', 'R')
ON CONFLICT DO NOTHING;

-- người mua được xét hai bước: đơn vị kinh doanh rồi người đại diện
INSERT INTO buyer_verification_record (id, buyer_id, review_round, reviewed_by, review_stage, result, review_note,
                                       requested_document_types, reviewed_at, created_at, created_by)
SELECT pg_temp.uid(7, r.n * 10 + st.no), r.id, 1, r.decided_by, st.stage,
	CASE r.k WHEN 'V' THEN 'PASSED' ELSE r.status END, r.note,
	CASE WHEN r.k = 'N' THEN 'BUSINESS_REGISTRATION' END, r.decided_at, r.decided_at, r.decided_by
FROM seed_review r
CROSS JOIN (VALUES (1, 'BUSINESS'), (2, 'REPRESENTATIVE')) AS st (no, stage)
WHERE r.role = 'B' AND (r.k = 'V' OR (r.k IN ('N', 'R') AND st.no = 1))
ON CONFLICT DO NOTHING;

INSERT INTO buyer_verification_record_document (buyer_verification_record_id, buyer_verification_document_id, created_at, created_by)
SELECT pg_temp.uid(7, d.n * 10 + CASE WHEN d.type = 'BUSINESS_REGISTRATION' OR r.k <> 'V' THEN 1 ELSE 2 END), d.id,
	r.decided_at, r.decided_by
FROM seed_paper d JOIN seed_review r ON r.role = 'B' AND r.n = d.n
WHERE d.role = 'B' AND r.k IN ('V', 'N', 'R')
ON CONFLICT DO NOTHING;

-- nhật ký xác minh: lượt gửi rồi lượt quyết định của từng đối tượng
/** @temp seed_subject  Đối tượng được thẩm định: người bán, người mua và vùng trồng. */
DROP TABLE IF EXISTS pg_temp.seed_subject;
CREATE TEMP TABLE seed_subject AS
SELECT CASE role WHEN 'S' THEN 'SUPPLIER_IDENTITY' ELSE 'BUYER' END AS subject_type, id::text AS subject_id, k, note,
	id AS owner_id, CASE role WHEN 'S' THEN 'SUPPLIER' ELSE 'BUYER' END AS owner_role, submitted_at, decided_at, decided_by,
	row_number() OVER (ORDER BY role, n) AS no
FROM seed_review WHERE k <> '0';
INSERT INTO seed_subject
SELECT 'PRODUCTION_AREA', pg_temp.uid(1, a.n)::text, a.k, s.note, r.id, 'SUPPLIER', r.submitted_at, r.decided_at, r.decided_by,
	1000 + row_number() OVER (ORDER BY a.n)
FROM seed_area a
JOIN seed_review r ON r.role = 'S' AND r.n = a.supplier_n
JOIN seed_status s ON s.k = a.k
WHERE a.k <> '0';

INSERT INTO verification_event (id, subject_type, subject_id, review_round, type, performed_by, performer_role, detail,
                                created_at, created_by)
SELECT no * 10 + 1, subject_type, subject_id, 1, 'SUBMITTED', owner_id, owner_role, NULL, submitted_at, owner_id
FROM seed_subject
ON CONFLICT DO NOTHING;
INSERT INTO verification_event (id, subject_type, subject_id, review_round, type, performed_by, performer_role, detail,
                                created_at, created_by)
SELECT no * 10 + 2, subject_type, subject_id, 1,
	CASE k WHEN 'V' THEN 'VERIFIED' WHEN 'N' THEN 'MORE_INFORMATION_REQUESTED' ELSE 'REJECTED' END,
	decided_by, 'COORDINATOR', note, decided_at, decided_by
FROM seed_subject WHERE k IN ('V', 'N', 'R')
ON CONFLICT DO NOTHING;

-- hồ sơ hiển thị ở hàng đợi thẩm định: bản chụp dữ liệu lúc gửi
INSERT INTO verification_profile (id, owner_id, owner_role, name, version_major, version_minor, status, submitted_at,
                                  production_area_id, data, decided_by, decided_at, decision_note, created_at, updated_at, created_by)
SELECT pg_temp.uid(8, s.n), r.id, 'SUPPLIER', 'Hồ sơ xác minh ' || s.legal_name, 1, 0, r.status, r.submitted_at,
	pg_temp.uid(1, a.n),
	jsonb_build_object(
		'supplier', jsonb_build_object('supplierType', p.type, 'legalName', p.legal_name, 'address', p.address,
			'contactName', p.contact_name, 'contactPhone', p.contact_phone, 'contactEmail', p.contact_email,
			'representative', p.representative, 'taxCode', p.tax_code, 'businessRegNo', p.business_reg_no,
			'identityDocNo', p.identity_doc_no),
		'area', CASE WHEN a.n IS NULL THEN NULL ELSE jsonb_build_object('areaName', g.name, 'province', g.province,
			'ward', g.ward, 'detailAddress', g.detail_address, 'locationSource', g.location_source, 'placeRef', NULL,
			'latitude', g.latitude, 'longitude', g.longitude, 'totalAreaHa', g.total_area_ha,
			'ownershipType', g.ownership_type, 'puc', g.puc,
			'crops', (SELECT jsonb_agg(jsonb_build_object('varietyId', c.variety_id, 'cultivationAreaHa', c.cultivation_area_ha,
				'cultivationMethod', c.cultivation_method, 'season', c.season, 'plantingDate', c.planting_date,
				'harvestDate', c.harvest_date, 'expectedYieldKg', c.expected_yield_kg) ORDER BY c.no)
				FROM production_area_crop c WHERE c.production_area_id = g.id)) END,
		'buyer', NULL,
		'documentIds', (SELECT jsonb_agg(d.id ORDER BY d.id) FROM seed_paper d
			WHERE d.role = 'S' AND d.n = s.n AND (d.area_n IS NULL OR d.area_n = a.n))),
	r.decided_by, r.decided_at, r.note, r.submitted_at, COALESCE(r.decided_at, r.submitted_at), r.id
FROM seed_supplier s
JOIN seed_review r ON r.role = 'S' AND r.n = s.n
JOIN supplier p ON p.id = r.id
LEFT JOIN seed_area a ON a.n = CASE WHEN s.n = 1 THEN 101 ELSE s.n END
LEFT JOIN production_area g ON g.id = pg_temp.uid(1, a.n)
WHERE r.k <> '0'
ON CONFLICT DO NOTHING;

INSERT INTO verification_profile (id, owner_id, owner_role, name, version_major, version_minor, status, submitted_at,
                                  data, decided_by, decided_at, decision_note, created_at, updated_at, created_by)
SELECT pg_temp.uid(8, 1000 + b.n), r.id, 'BUYER', 'Hồ sơ doanh nghiệp ' || b.business_name, 1, 0, r.status, r.submitted_at,
	jsonb_build_object('supplier', NULL, 'area', NULL,
		'buyer', jsonb_build_object('businessName', p.business_name, 'businessType', p.business_type,
			'businessRegNo', p.business_reg_no, 'taxCode', p.tax_code, 'industry', p.industry,
			'businessDescription', p.business_description, 'website', p.website, 'businessEmail', p.business_email,
			'businessPhone', p.business_phone, 'country', p.country, 'province', p.province, 'ward', p.ward,
			'streetAddress', p.street_address, 'addressPlaceRef', NULL, 'repName', p.rep_name,
			'repPosition', p.rep_position, 'repEmail', p.rep_email, 'repPhone', p.rep_phone, 'repType', p.rep_type,
			'expectedPurchaseVolume', p.expected_purchase_volume, 'procurementFrequency', p.procurement_frequency,
			'procurementProductIds', to_jsonb(b.product_ids), 'preferredProvinces', jsonb_build_array(b.province)),
		'documentIds', (SELECT jsonb_agg(d.id ORDER BY d.id) FROM seed_paper d WHERE d.role = 'B' AND d.n = b.n)),
	r.decided_by, r.decided_at, r.note, r.submitted_at, COALESCE(r.decided_at, r.submitted_at), r.id
FROM seed_buyer b
JOIN seed_review r ON r.role = 'B' AND r.n = b.n
JOIN buyer p ON p.id = r.id
WHERE r.k <> '0'
ON CONFLICT DO NOTHING;


-- =====================================================================================================================
-- @section  5. Khai báo giao dịch: lô hàng, phiên đấu giá, yêu cầu mua, khớp lệnh
-- =====================================================================================================================
-- Khai báo trước vì số lượng giữ chỗ và đang giao dịch của mỗi lô được tính từ các phiên, trao thầu và lệnh khớp.
-- Cột stage cho biết đơn hàng sinh ra đã đi tới đâu:
--   1 chờ người bán lập điều khoản   2 chờ người mua duyệt       3 người mua yêu cầu sửa   4 chờ hai bên ký
--   5 một bên đã ký                  6 hợp đồng hiệu lực, chờ chốt kế hoạch giao          7 đang vận chuyển
--   8 đã giao, chờ nghiệm thu        9 nghiệm thu có sai lệch    10 chờ xác nhận quyết toán
--   11 đã thanh toán một phần        12 hoàn tất

/** @temp seed_lot  Lô hàng. state: LIVE đang chào, DRAFT nháp, OLD quá hạn, CANCELLED đã hủy. */
DROP TABLE IF EXISTS pg_temp.seed_lot;
CREATE TEMP TABLE seed_lot (n int PRIMARY KEY, supplier_n int, area_n int, product_id int, variety_id int, grade_id int,
	name text, total numeric, price numeric, published int, state text);
INSERT INTO seed_lot VALUES
	(1, 1, 101, 3, 10, 7, 'Sầu riêng Monthong loại A đợt 1', 30000, 82000, 65, 'LIVE'),
	(2, 1, 101, 3, 9, 7, 'Sầu riêng Ri6 Krông Pắc chính vụ', 26000, 68000, 60, 'LIVE'),
	(3, 1, 101, 3, 10, 8, 'Sầu riêng Monthong loại B', 20000, 70000, 55, 'LIVE'),
	(4, 1, 102, 2, 4, 4, 'Xoài cát Hòa Lộc bao trái', 16000, 48000, 50, 'LIVE'),
	(5, 1, 102, 2, 5, 4, 'Xoài Cát Chu Cao Lãnh', 22000, 28000, 45, 'LIVE'),
	(6, 1, 102, 2, 4, 4, 'Xoài cát Hòa Lộc vụ nghịch', 8000, 62000, 14, 'LIVE'),
	(7, 1, 103, 1, 2, 1, 'Thanh long ruột đỏ xuất khẩu', 22000, 30000, 38, 'LIVE'),
	(8, 1, 103, 1, 2, 2, 'Thanh long ruột đỏ loại 1', 16000, 22000, 58, 'LIVE'),
	(9, 1, 104, 4, 13, 10, 'Bưởi da xanh Mỏ Cày', 15000, 42000, 48, 'LIVE'),
	(10, 1, 104, 4, 13, 10, 'Bưởi da xanh đợt Tết', 12000, 52000, 18, 'LIVE'),
	(11, 1, 105, 74, 119, 93, 'Gạo ST25 vụ Đông Xuân', 60000, 28000, 44, 'LIVE'),
	(12, 1, 105, 74, 119, 93, 'Gạo ST25 đóng bao 25 kg', 30000, 31000, 55, 'LIVE'),
	(13, 1, 106, 82, 130, 100, 'Cà phê nhân Robusta S18', 40000, 118000, 40, 'LIVE'),
	(14, 1, 106, 82, 130, 100, 'Cà phê Robusta niên vụ mới', 35000, 122000, 35, 'LIVE'),
	(15, 1, 101, 3, 9, 7, 'Sầu riêng Ri6 đợt 2', 12000, 72000, 12, 'LIVE'),
	(16, 1, 103, 1, 2, 1, 'Thanh long ruột đỏ lứa chong đèn', 10000, 34000, 9, 'LIVE'),
	(17, 1, 102, 2, 5, 4, 'Xoài Cát Chu đợt 2', 10000, 30000, 30, 'LIVE'),
	(18, 1, 104, 4, 13, 10, 'Bưởi da xanh vườn mới', 6000, 45000, 2, 'DRAFT'),
	(19, 1, 101, 3, 10, 7, 'Sầu riêng Monthong vụ trước', 9000, 76000, 220, 'OLD'),
	(20, 1, 102, 2, 5, 4, 'Xoài Cát Chu bị ảnh hưởng mưa trái mùa', 5000, 24000, 25, 'CANCELLED');
-- mỗi người bán đã xác minh khác có một lô đang chào
INSERT INTO seed_lot
SELECT 100 + s.n, s.n, s.n, s.product_id, s.variety_id, s.grade_id,
	p.name_vi || ' ' || v.name || ' ' || s.ward, s.total_kg, s.price, 60 + s.n % 30, 'LIVE'
FROM seed_supplier s JOIN product p ON p.id = s.product_id JOIN variety v ON v.id = s.variety_id
WHERE s.k = 'V' AND s.n > 1;

/** @temp seed_auction  Phiên đấu giá trên một lô; start_h và end_h là số giờ so với bây giờ. */
DROP TABLE IF EXISTS pg_temp.seed_auction;
CREATE TEMP TABLE seed_auction (n int PRIMARY KEY, lot_n int, status text, quantity numeric, min_qty numeric,
	start_price numeric, start_h int, end_h int);
INSERT INTO seed_auction VALUES
	-- người bán demo
	(1, 1, 'ACTIVE', 5000, 500, 78000, -48, 96),
	(2, 4, 'ACTIVE', 3000, 300, 45000, -24, 120),
	(3, 11, 'ACTIVE', 10000, 1000, 27000, -12, 168),
	(4, 13, 'ACTIVE', 8000, 1000, 115000, -36, 72),
	(5, 7, 'SCHEDULED', 4000, 500, 29000, 48, 192),
	(6, 10, 'SCHEDULED', 3000, 300, 50000, 96, 240),
	(7, 2, 'ENDED', 6000, 500, 65000, -240, -24),
	(8, 5, 'PENDING_CONFIRMATION', 5000, 500, 26000, -300, -72),
	(9, 9, 'PENDING_CONFIRMATION', 4000, 500, 40000, -280, -60),
	(10, 3, 'COMPLETED', 8000, 500, 66000, -1200, -1040),
	(11, 8, 'COMPLETED', 7000, 500, 20000, -1150, -990),
	(12, 12, 'COMPLETED', 12000, 1000, 29000, -470, -312),
	(13, 14, 'COMPLETED', 10000, 1000, 117000, -390, -240),
	(14, 6, 'DRAFT', 2000, 200, 60000, 24, 240),
	(15, 15, 'CANCELLED', 3000, 300, 70000, 24, 200),
	(16, 17, 'NO_WINNER', 2000, 500, 33000, -420, -250),
	-- người bán khác
	(101, 102, 'ACTIVE', 5000, 500, 64000, -30, 100),
	(102, 103, 'ACTIVE', 6000, 500, 25000, -20, 140),
	(103, 104, 'ACTIVE', 15000, 1000, 22000, -50, 60),
	(104, 119, 'SCHEDULED', 6000, 500, 76000, 72, 220),
	(105, 106, 'COMPLETED', 6000, 500, 62000, -900, -750),
	(106, 107, 'COMPLETED', 12000, 1000, 115000, -240, -96),
	(107, 108, 'PENDING_CONFIRMATION', 6000, 500, 32000, -200, -40),
	(108, 109, 'COMPLETED', 30000, 2000, 26000, -190, -72),
	(109, 110, 'NO_WINNER', 5000, 1000, 13000, -260, -120),
	(110, 111, 'ACTIVE', 3000, 300, 31000, -10, 80);

/** @temp seed_bid  Giá đặt; alloc và alloc_status là phần người bán phân bổ cho người mua đó. */
DROP TABLE IF EXISTS pg_temp.seed_bid;
CREATE TEMP TABLE seed_bid (n serial PRIMARY KEY, auction_n int, buyer_n int, price numeric, quantity numeric, status text,
	alloc numeric, alloc_status text, stage int);
INSERT INTO seed_bid (auction_n, buyer_n, price, quantity, status, alloc, alloc_status, stage) VALUES
	(1, 1, 80000, 2000, 'SUBMITTED', NULL, NULL, NULL), (1, 7, 79000, 3000, 'SUBMITTED', NULL, NULL, NULL),
	(1, 3, 81500, 1500, 'SUBMITTED', NULL, NULL, NULL),
	(2, 1, 46500, 1000, 'SUBMITTED', NULL, NULL, NULL), (2, 10, 47000, 500, 'SUBMITTED', NULL, NULL, NULL),
	(2, 15, 45500, 1200, 'WITHDRAWN', NULL, NULL, NULL),
	(3, 9, 27500, 6000, 'SUBMITTED', NULL, NULL, NULL), (3, 1, 28000, 4000, 'SUBMITTED', NULL, NULL, NULL),
	(4, 8, 116000, 5000, 'SUBMITTED', NULL, NULL, NULL), (4, 19, 117500, 3000, 'SUBMITTED', NULL, NULL, NULL),
	(7, 1, 68000, 3000, 'SUBMITTED', NULL, NULL, NULL), (7, 7, 67000, 2000, 'SUBMITTED', NULL, NULL, NULL),
	(7, 11, 66500, 2500, 'SUBMITTED', NULL, NULL, NULL), (7, 23, 65500, 1500, 'SUBMITTED', NULL, NULL, NULL),
	(8, 1, 27500, 2000, 'ACCEPTED', 2000, 'PENDING_CONFIRMATION', NULL),
	(8, 3, 28500, 2500, 'CONFIRMED', 2500, 'CONFIRMED', 1),
	(8, 18, 26200, 1000, 'REJECTED', NULL, NULL, NULL),
	(9, 7, 43000, 2000, 'ACCEPTED', 2000, 'PENDING_CONFIRMATION', NULL),
	(9, 23, 42000, 2000, 'ACCEPTED', 2000, 'PENDING_CONFIRMATION', NULL),
	(9, 5, 40500, 500, 'REJECTED', NULL, NULL, NULL),
	(10, 1, 69000, 4000, 'CONFIRMED', 4000, 'CONFIRMED', 12),
	(10, 7, 68000, 3000, 'CONFIRMED', 3000, 'CONFIRMED', 11),
	(10, 11, 66500, 1000, 'DECLINED', 1000, 'DECLINED', NULL),
	(11, 2, 22500, 4000, 'CONFIRMED', 4000, 'CONFIRMED', 12),
	(11, 1, 22000, 3000, 'CONFIRMED', 3000, 'CONFIRMED', 10),
	(12, 1, 30500, 7000, 'CONFIRMED', 7000, 'CONFIRMED', 9),
	(12, 9, 30000, 5000, 'CONFIRMED', 5000, 'CONFIRMED', 8),
	(13, 1, 120500, 6000, 'CONFIRMED', 6000, 'CONFIRMED', 7),
	(13, 8, 119000, 4000, 'CONFIRMED', 4000, 'CONFIRMED', 6),
	(13, 19, 117500, 2000, 'REJECTED', NULL, NULL, NULL),
	(16, 13, 33000, 500, 'WITHDRAWN', NULL, NULL, NULL),
	(101, 1, 65500, 2000, 'SUBMITTED', NULL, NULL, NULL), (101, 3, 66000, 2500, 'SUBMITTED', NULL, NULL, NULL),
	(102, 1, 26000, 3000, 'SUBMITTED', NULL, NULL, NULL),
	(103, 2, 22500, 8000, 'SUBMITTED', NULL, NULL, NULL), (103, 5, 22800, 4000, 'SUBMITTED', NULL, NULL, NULL),
	(105, 1, 64000, 4000, 'CONFIRMED', 4000, 'CONFIRMED', 12),
	(105, 7, 63000, 2000, 'CONFIRMED', 2000, 'CONFIRMED', 12),
	(106, 1, 117500, 8000, 'CONFIRMED', 8000, 'CONFIRMED', 4),
	(106, 8, 116500, 4000, 'EXPIRED', 4000, 'EXPIRED', NULL),
	(107, 1, 33500, 2000, 'ACCEPTED', 2000, 'PENDING_CONFIRMATION', NULL),
	(107, 16, 33000, 3000, 'CONFIRMED', 3000, 'CONFIRMED', 2),
	(108, 1, 27800, 18000, 'CONFIRMED', 18000, 'CONFIRMED', 3),
	(108, 9, 27200, 12000, 'CONFIRMED', 12000, 'CONFIRMED', 2),
	(110, 1, 32500, 1000, 'SUBMITTED', NULL, NULL, NULL);

/** @temp seed_demand  Yêu cầu mua. created và due là số ngày so với hôm nay. */
DROP TABLE IF EXISTS pg_temp.seed_demand;
CREATE TEMP TABLE seed_demand (n int PRIMARY KEY, buyer_n int, title text, product_id int, variety_id int, quantity numeric,
	status text, created int, due int);
INSERT INTO seed_demand VALUES
	-- người mua demo
	(1, 1, 'Thu mua sầu riêng Monthong xuất khẩu', 3, 10, 10000, 'PUBLISHED', -6, 7),
	(2, 1, 'Xoài cát Hòa Lộc cho đơn hàng Nhật', 2, 4, 6000, 'PUBLISHED', -4, 10),
	(3, 1, 'Thanh long ruột đỏ đóng container', 1, 2, 8000, 'PUBLISHED', -8, 5),
	(4, 1, 'Gạo ST25 cho hệ thống siêu thị', 74, 119, 15000, 'PUBLISHED', -3, 12),
	(5, 1, 'Cà phê Robusta S18 niên vụ mới', 82, 130, 12000, 'PUBLISHED', -5, 9),
	(6, 1, 'Bưởi da xanh phục vụ Tết', 4, 13, 5000, 'CLOSED', -15, -2),
	(7, 1, 'Sầu riêng Ri6 chính vụ', 3, 9, 8000, 'UNDER_EVALUATION', -20, -6),
	(8, 1, 'Xoài Cát Chu chế biến', 2, 5, 7000, 'UNDER_EVALUATION', -18, -5),
	(9, 1, 'Sầu riêng Monthong đợt bổ sung', 3, 10, 6000, 'AWARDED', -14, -4),
	(10, 1, 'Thanh long ruột đỏ thị trường Trung Đông', 1, 2, 9000, 'AWARDED', -55, -45),
	(11, 1, 'Bưởi da xanh loại đẹp', 4, 13, 4000, 'AWARDED', -46, -38),
	(12, 1, 'Gạo ST25 đơn hàng quý', 74, 119, 20000, 'AWARDED', -36, -28),
	(13, 1, 'Cà phê Robusta rang xay', 82, 130, 8000, 'AWARDED', -14, -5),
	(14, 1, 'Vải thiều tươi đầu vụ', 6, 20, 3000, 'NO_PROPOSAL', -25, -15),
	(15, 1, 'Bơ Booth cho chuỗi cửa hàng', 5, 17, 2500, 'CANCELLED', -22, -12),
	(16, 1, 'Chanh dây ép nước (nháp)', 16, 43, 4000, 'DRAFT', -1, 20),
	(17, 1, 'Hồ tiêu đen (nháp)', 86, 137, 2000, 'DRAFT', -2, 25),
	-- người mua khác
	(101, 2, 'Sầu riêng Ri6 phân phối nội địa', 3, 9, 5000, 'AWARDED', -40, -32),
	(102, 3, 'Xoài Cát Chu xuất khẩu Hàn Quốc', 2, 5, 8000, 'AWARDED', -34, -26),
	(103, 7, 'Bưởi da xanh cho vựa', 4, 13, 3000, 'AWARDED', -24, -16),
	(104, 10, 'Thanh long cho chuỗi cửa hàng', 1, 2, 2000, 'AWARDED', -20, -12),
	(105, 8, 'Cà phê nhân cho nhà máy rang xay', 82, 130, 15000, 'PUBLISHED', -7, 8),
	(106, 9, 'Gạo thơm ST25 giao kho Long Biên', 74, 119, 25000, 'PUBLISHED', -6, 11),
	(107, 11, 'Sầu riêng Monthong đi Trung Quốc', 3, 10, 20000, 'PUBLISHED', -9, 6),
	(108, 4, 'Bưởi da xanh cho nhà hàng', 4, 13, 1500, 'PUBLISHED', -2, 14),
	(109, 15, 'Xoài cát Hòa Lộc cao cấp', 2, 4, 3000, 'UNDER_EVALUATION', -16, -3),
	(110, 13, 'Dứa tươi cho vựa', 11, 32, 10000, 'PUBLISHED', -4, 10),
	(111, 16, 'Bơ sấy dẻo nguyên liệu', 5, 17, 6000, 'CLOSED', -19, -3),
	(112, 12, 'Rau củ cho suất ăn', 31, 63, 2000, 'PUBLISHED', -1, 15);

/** @temp seed_proposal  Đề xuất của người bán; award và award_status là phần được chọn. */
DROP TABLE IF EXISTS pg_temp.seed_proposal;
CREATE TEMP TABLE seed_proposal (n serial PRIMARY KEY, demand_n int, lot_n int, quantity numeric, price numeric, status text,
	award numeric, award_status text, stage int);
INSERT INTO seed_proposal (demand_n, lot_n, quantity, price, status, award, award_status, stage) VALUES
	(1, 1, 6000, 83000, 'SUBMITTED', NULL, NULL, NULL), (1, 119, 5000, 81000, 'SUBMITTED', NULL, NULL, NULL),
	(2, 4, 4000, 49000, 'SUBMITTED', NULL, NULL, NULL), (2, 118, 3000, 47000, 'SUBMITTED', NULL, NULL, NULL),
	(3, 16, 5000, 34500, 'SUBMITTED', NULL, NULL, NULL), (3, 104, 8000, 25000, 'SUBMITTED', NULL, NULL, NULL),
	(4, 11, 10000, 28500, 'SUBMITTED', NULL, NULL, NULL), (4, 109, 15000, 27500, 'SUBMITTED', NULL, NULL, NULL),
	(5, 13, 8000, 119000, 'SUBMITTED', NULL, NULL, NULL), (5, 107, 12000, 118500, 'SUBMITTED', NULL, NULL, NULL),
	(6, 10, 3000, 53000, 'SUBMITTED', NULL, NULL, NULL), (6, 122, 5000, 40500, 'SUBMITTED', NULL, NULL, NULL),
	(7, 15, 5000, 73000, 'UNDER_REVIEW', NULL, NULL, NULL), (7, 129, 8000, 68500, 'UNDER_REVIEW', NULL, NULL, NULL),
	(7, 106, 4000, 66000, 'UNDER_REVIEW', NULL, NULL, NULL),
	(8, 5, 5000, 28500, 'UNDER_REVIEW', NULL, NULL, NULL), (8, 103, 7000, 27500, 'UNDER_REVIEW', NULL, NULL, NULL),
	(8, 125, 4000, 26000, 'UNDER_REVIEW', NULL, NULL, NULL),
	(9, 3, 4000, 74000, 'SELECTED', 4000, 'PENDING_SUPPLIER_CONFIRMATION', NULL),
	(9, 119, 2000, 80000, 'SELECTED', 2000, 'CONFIRMED', 2),
	(9, 102, 6000, 85000, 'NOT_SELECTED', NULL, NULL, NULL),
	(10, 8, 5000, 22800, 'SELECTED', 5000, 'CONFIRMED', 12),
	(10, 104, 4000, 24500, 'SELECTED', 4000, 'CONFIRMED', 11),
	(11, 9, 3000, 43000, 'SELECTED', 3000, 'CONFIRMED', 11),
	(11, 105, 1000, 41000, 'SELECTED', 1000, 'CONFIRMED', 12),
	(11, 122, 4000, 44000, 'NOT_SELECTED', NULL, NULL, NULL),
	(12, 11, 12000, 28200, 'SELECTED', 12000, 'CONFIRMED', 10),
	(12, 109, 8000, 27800, 'SELECTED', 8000, 'CONFIRMED', 12),
	(13, 13, 8000, 119500, 'SELECTED', 8000, 'CONFIRMED', 3),
	(13, 107, 8000, 121000, 'NOT_SELECTED', NULL, NULL, NULL),
	(101, 2, 5000, 69000, 'SELECTED', 5000, 'CONFIRMED', 12),
	(101, 106, 4000, 71000, 'NOT_SELECTED', NULL, NULL, NULL),
	(102, 5, 6000, 29000, 'SELECTED', 6000, 'CONFIRMED', 12),
	(102, 103, 2000, 28000, 'SELECTED', 2000, 'CONFIRMED', 11),
	(103, 9, 3000, 44000, 'SELECTED', 3000, 'CONFIRMED', 12),
	(104, 7, 2000, 31000, 'SELECTED', 2000, 'CONFIRMED', 9),
	(105, 14, 10000, 123000, 'SUBMITTED', NULL, NULL, NULL), (105, 13, 5000, 121000, 'WITHDRAWN', NULL, NULL, NULL),
	(106, 12, 10000, 31500, 'SUBMITTED', NULL, NULL, NULL), (106, 136, 15000, 26500, 'SUBMITTED', NULL, NULL, NULL),
	(107, 1, 10000, 82500, 'SUBMITTED', NULL, NULL, NULL),
	(108, 10, 1500, 54000, 'SUBMITTED', NULL, NULL, NULL),
	(109, 6, 3000, 63000, 'UNDER_REVIEW', NULL, NULL, NULL), (109, 118, 2000, 52000, 'UNDER_REVIEW', NULL, NULL, NULL),
	(110, 132, 8000, 13500, 'SUBMITTED', NULL, NULL, NULL),
	(111, 108, 6000, 34500, 'SUBMITTED', NULL, NULL, NULL);

/** @temp seed_match  Lệnh được khớp trong phiên: ngày, buổi, người mua, lô của người bán. */
DROP TABLE IF EXISTS pg_temp.seed_match;
CREATE TEMP TABLE seed_match (n int PRIMARY KEY, day int, slot text, buyer_n int, lot_n int, quantity numeric, price numeric,
	status text, stage int);
INSERT INTO seed_match VALUES
	(1, -40, 'MORNING', 1, 2, 3000, 68500, 'CONFIRMED', 12),
	(2, -28, 'MIDDAY', 1, 7, 2500, 30500, 'CONFIRMED', 11),
	(3, -21, 'AFTERNOON', 7, 104, 2000, 23500, 'CONFIRMED', 11),
	(4, -3, 'MORNING', 1, 12, 5000, 30800, 'CONFIRMED', 5),
	(5, -3, 'MIDDAY', 1, 106, 1500, 65000, 'CONFIRMED', 2),
	(6, -2, 'MORNING', 8, 107, 3000, 118500, 'CONFIRMED', 1),
	(7, -1, 'MORNING', 1, 15, 2000, 72500, 'PENDING', NULL),
	(8, -15, 'AFTERNOON', 2, 104, 3000, 23500, 'CANCELLED', NULL);


-- =====================================================================================================================
-- @section  6. Giữ chỗ trên lô, kế hoạch sản xuất và lô hàng
-- =====================================================================================================================

/** @temp seed_hold  Từng lần số lượng của lô bị giữ, chốt giao dịch hoặc được trả lại. */
DROP TABLE IF EXISTS pg_temp.seed_hold;
CREATE TEMP TABLE seed_hold (lot_n int, moment timestamptz, operation text, quantity numeric, source_type text, source_ref text, actor varchar);

-- đấu giá: công bố phiên thì giữ chỗ; kết thúc thì chốt phần người mua xác nhận và trả phần còn lại
INSERT INTO seed_hold
SELECT a.lot_n, now() + make_interval(hours => LEAST(a.start_h, 0) - 24), 'RESERVE', a.quantity, 'AUCTION',
	pg_temp.code('AU', now() + make_interval(hours => LEAST(a.start_h, 0) - 24), a.n), pg_temp.usr('S', l.supplier_n)
FROM seed_auction a JOIN seed_lot l ON l.n = a.lot_n
WHERE a.status <> 'DRAFT';
INSERT INTO seed_hold
SELECT a.lot_n, now() + make_interval(hours => a.end_h + 24), 'COMMIT', SUM(b.alloc), 'AUCTION',
	pg_temp.code('AU', now() + make_interval(hours => LEAST(a.start_h, 0) - 24), a.n), pg_temp.usr('S', l.supplier_n)
FROM seed_auction a JOIN seed_lot l ON l.n = a.lot_n JOIN seed_bid b ON b.auction_n = a.n AND b.alloc_status = 'CONFIRMED'
GROUP BY a.n, a.lot_n, a.start_h, a.end_h, l.supplier_n;
INSERT INTO seed_hold
SELECT a.lot_n, now() + make_interval(hours => LEAST(a.end_h + 48, -1)), 'RELEASE',
	a.quantity - COALESCE((SELECT SUM(alloc) FROM seed_bid b WHERE b.auction_n = a.n AND b.alloc_status = 'CONFIRMED'), 0),
	'AUCTION', pg_temp.code('AU', now() + make_interval(hours => LEAST(a.start_h, 0) - 24), a.n), pg_temp.usr('S', l.supplier_n)
FROM seed_auction a JOIN seed_lot l ON l.n = a.lot_n
WHERE a.status IN ('COMPLETED', 'CANCELLED', 'NO_WINNER');

-- thu mua: trao thầu thì giữ chỗ, người bán xác nhận thì chốt
INSERT INTO seed_hold
SELECT p.lot_n, pg_temp.at(d.due + 1, 10), 'RESERVE', p.award, 'AWARD', pg_temp.code('DM', pg_temp.at(d.created), d.n),
	pg_temp.usr('B', d.buyer_n)
FROM seed_proposal p JOIN seed_demand d ON d.n = p.demand_n WHERE p.award_status IS NOT NULL;
INSERT INTO seed_hold
SELECT p.lot_n, pg_temp.at(d.due + 2, 10), 'COMMIT', p.award, 'AWARD', pg_temp.code('DM', pg_temp.at(d.created), d.n),
	pg_temp.usr('S', l.supplier_n)
FROM seed_proposal p JOIN seed_demand d ON d.n = p.demand_n JOIN seed_lot l ON l.n = p.lot_n
WHERE p.award_status = 'CONFIRMED';

-- khớp lệnh
INSERT INTO seed_hold
SELECT m.lot_n, pg_temp.at(m.day, 12), 'RESERVE', m.quantity, 'MATCH', pg_temp.code('MR', pg_temp.at(m.day), m.n),
	pg_temp.usr('S', l.supplier_n)
FROM seed_match m JOIN seed_lot l ON l.n = m.lot_n;
INSERT INTO seed_hold
SELECT m.lot_n, pg_temp.at(LEAST(m.day + 1, -1), 9), CASE m.status WHEN 'CONFIRMED' THEN 'COMMIT' ELSE 'RELEASE' END,
	m.quantity, 'MATCH', pg_temp.code('MR', pg_temp.at(m.day), m.n), pg_temp.usr('S', l.supplier_n)
FROM seed_match m JOIN seed_lot l ON l.n = m.lot_n WHERE m.status IN ('CONFIRMED', 'CANCELLED');

/** @temp seed_stock  Số lượng của từng lô sau mọi biến động, và trạng thái suy ra từ đó. */
DROP TABLE IF EXISTS pg_temp.seed_stock;
CREATE TEMP TABLE seed_stock AS
SELECT t.n, t.reserved, t.in_transaction, l.total - t.reserved - t.in_transaction AS available,
	CASE WHEN l.state = 'DRAFT' THEN 'DRAFT'
	     WHEN l.state = 'CANCELLED' THEN 'CANCELLED'
	     WHEN l.state = 'OLD' THEN 'EXPIRED'
	     WHEN l.total - t.reserved - t.in_transaction > 0
	          THEN CASE WHEN t.reserved + t.in_transaction > 0 THEN 'PARTIALLY_RESERVED' ELSE 'PUBLISHED' END
	     WHEN t.reserved > 0 THEN 'FULLY_RESERVED'
	     ELSE 'IN_TRANSACTION' END AS status
FROM (
	SELECT l.n,
		COALESCE(SUM(CASE h.operation WHEN 'RESERVE' THEN h.quantity WHEN 'RELEASE' THEN -h.quantity
			WHEN 'COMMIT' THEN -h.quantity END), 0) AS reserved,
		COALESCE(SUM(CASE h.operation WHEN 'COMMIT' THEN h.quantity END), 0) AS in_transaction
	FROM seed_lot l LEFT JOIN seed_hold h ON h.lot_n = l.n
	GROUP BY l.n
) t
JOIN seed_lot l ON l.n = t.n;

/** @temp seed_plan  Mỗi cặp vùng trồng và giống có lô hàng là một kế hoạch sản xuất. */
DROP TABLE IF EXISTS pg_temp.seed_plan;
CREATE TEMP TABLE seed_plan AS
SELECT area_n * 1000 + variety_id AS n, area_n, supplier_n, product_id, variety_id, SUM(total) AS quantity
FROM seed_lot GROUP BY area_n, supplier_n, product_id, variety_id;

INSERT INTO production_plan (id, code, supplier_id, production_area_id, product_id, variety_id, year, season, period_from,
                             period_to, sowing_date, growth_days, harvest_from, harvest_to, cultivation_area_ha,
                             cultivation_method, type, expected_quantity, quantity_unit_id, technical_info, note,
                             yield_factors, status, created_at, updated_at, created_by)
SELECT pg_temp.uid(9, p.n), pg_temp.code('PP', pg_temp.at(-240), (row_number() OVER (ORDER BY p.n))::int),
	pg_temp.usr('S', p.supplier_n), pg_temp.uid(1, p.area_n), p.product_id, p.variety_id,
	extract(year FROM pg_temp.day(-90))::int, c.season, pg_temp.day(-260), pg_temp.day(120), pg_temp.day(-240), 180,
	pg_temp.day(-90), pg_temp.day(90), c.ha, c.method, 'OUTDOOR', p.quantity * 1.3, 1,
	'Tưới nhỏ giọt, bón phân hữu cơ theo quy trình ' || c.method || '.', 'Dự kiến thu hoạch làm nhiều đợt.',
	'Mưa trái mùa và sâu bệnh có thể làm giảm sản lượng.', 'ACTIVE', pg_temp.at(-240), pg_temp.at(-30), pg_temp.usr('S', p.supplier_n)
FROM seed_plan p JOIN seed_crop c ON c.area_n = p.area_n AND c.variety_id = p.variety_id
ON CONFLICT DO NOTHING;

-- một vụ đã đóng và một vụ đã hủy để xem lịch sử
INSERT INTO production_plan (id, code, supplier_id, production_area_id, product_id, variety_id, year, season, period_from,
                             period_to, sowing_date, growth_days, harvest_from, harvest_to, cultivation_area_ha,
                             cultivation_method, type, expected_quantity, quantity_unit_id, note, status, closed_at,
                             cancelled_at, created_at, updated_at, created_by)
VALUES
	(pg_temp.uid(9, 1), pg_temp.code('PP', pg_temp.at(-600), 901), pg_temp.usr('S', 1), pg_temp.uid(1, 101), 3, 10,
	 extract(year FROM pg_temp.day(-400))::int, 'MUA_MUA', pg_temp.day(-620), pg_temp.day(-260), pg_temp.day(-600), 180,
	 pg_temp.day(-400), pg_temp.day(-300), 10, 'VIETGAP', 'OUTDOOR', 120000, 1, 'Vụ trước, đã bán hết.', 'CLOSED',
	 pg_temp.at(-255), NULL, pg_temp.at(-620), pg_temp.at(-255), pg_temp.usr('S', 1)),
	(pg_temp.uid(9, 2), pg_temp.code('PP', pg_temp.at(-150), 902), pg_temp.usr('S', 1), pg_temp.uid(1, 104), 4, 13,
	 extract(year FROM pg_temp.day(-100))::int, 'THU_DONG', pg_temp.day(-160), pg_temp.day(200), pg_temp.day(-140), 210,
	 pg_temp.day(60), pg_temp.day(150), 2, 'VIETGAP', 'OUTDOOR', 18000, 1, 'Hủy do cải tạo vườn.', 'CANCELLED',
	 NULL, pg_temp.at(-60), pg_temp.at(-160), pg_temp.at(-60), pg_temp.usr('S', 1))
ON CONFLICT DO NOTHING;

INSERT INTO production_plan_change (id, production_plan_id, changes, changed_by, changed_at, created_at, created_by)
SELECT p.n, pg_temp.uid(9, p.n),
	jsonb_build_object('expectedQuantity', jsonb_build_object('from', round(p.quantity * 1.2)::text, 'to', round(p.quantity * 1.3)::text)),
	pg_temp.usr('S', p.supplier_n), pg_temp.at(-30), pg_temp.at(-30), pg_temp.usr('S', p.supplier_n)
FROM seed_plan p WHERE p.supplier_n IN (1, 2, 4, 9, 20)
ON CONFLICT DO NOTHING;

INSERT INTO supply_lot (id, code, production_plan_id, supplier_id, production_area_id, product_id, variety_id, name,
                        description, harvest_date, expected_harvest_date, available_from, available_to, total_quantity,
                        available_quantity, reserved_quantity, in_transaction_quantity, quantity_unit_id,
                        minimum_order_quantity, quality_grade_id, packaging_type, packaging_spec, storage_condition,
                        storage_temperature, accuracy_confirmed_at, accuracy_confirmed_by, status, current_version,
                        published_at, cancelled_at, cancel_reason, created_at, updated_at, created_by, updated_by)
SELECT pg_temp.uid(10, l.n), pg_temp.code('LOT', pg_temp.at(-l.published), l.n), pg_temp.uid(9, l.area_n * 1000 + l.variety_id),
	pg_temp.usr('S', l.supplier_n), pg_temp.uid(1, l.area_n), l.product_id, l.variety_id, l.name,
	'Thu hoạch tại ' || a.name || ', phân loại và đóng gói tại vườn. Hàng giao đúng hạng đã công bố.',
	pg_temp.day(-l.published - 3), pg_temp.day(-l.published - 3), pg_temp.day(-l.published),
	CASE WHEN l.state = 'OLD' THEN pg_temp.day(-20) ELSE pg_temp.day(35 + l.n % 60) END,
	l.total, s.available, s.reserved, s.in_transaction, 1,
	CASE WHEN l.total >= 20000 THEN 500 ELSE 200 END, l.grade_id,
	CASE l.product_id WHEN 74 THEN 'BAG' WHEN 72 THEN 'BAG' WHEN 82 THEN 'BAG' WHEN 86 THEN 'BAG' WHEN 3 THEN 'CARTON' ELSE 'CRATE' END,
	CASE l.product_id WHEN 74 THEN 'Bao 25 kg hút chân không' WHEN 82 THEN 'Bao đay 60 kg' WHEN 3 THEN 'Thùng carton 18 kg'
		ELSE 'Sọt nhựa 20 kg' END,
	CASE WHEN l.product_id IN (72, 74, 82, 86) THEN 'Kho khô, thông thoáng, kê pallet' ELSE 'Kho mát, tránh nắng, không chồng quá 5 lớp' END,
	CASE WHEN l.product_id IN (72, 74, 82, 86) THEN '25-30°C' ELSE '10-13°C' END,
	CASE WHEN l.state <> 'DRAFT' THEN pg_temp.at(-l.published) END,
	CASE WHEN l.state <> 'DRAFT' THEN pg_temp.usr('S', l.supplier_n) END,
	s.status, CASE WHEN l.state = 'DRAFT' THEN 0 WHEN l.n <= 3 THEN 2 ELSE 1 END,
	CASE WHEN l.state <> 'DRAFT' THEN pg_temp.at(-l.published) END,
	CASE WHEN l.state = 'CANCELLED' THEN pg_temp.at(-10) END,
	CASE WHEN l.state = 'CANCELLED' THEN 'Mưa trái mùa làm trái nứt, không đạt hạng đã công bố.' END,
	pg_temp.at(-l.published - 1), pg_temp.at(LEAST(-l.published + 3, -1)), pg_temp.usr('S', l.supplier_n), pg_temp.usr('S', l.supplier_n)
FROM seed_lot l JOIN seed_stock s ON s.n = l.n JOIN seed_area a ON a.n = l.area_n
ON CONFLICT DO NOTHING;

INSERT INTO supply_lot_terms (id, supply_lot_id, asking_price, currency_unit_id, price_unit_id, price_note, delivery_province,
                              delivery_ward, delivery_address, delivery_location_source, delivery_latitude, delivery_longitude,
                              delivery_zone_id, delivery_method, transport_conditions, transit_storage_conditions,
                              is_partial_supply_allowed, offer_expiry_date, description, created_at, created_by)
SELECT pg_temp.uid(11, l.n), pg_temp.uid(10, l.n), l.price, 6, 9, 'Giá tại nơi giao, chưa gồm thuế.', a.province, a.ward,
	'Kho tập kết ' || a.ward || ', ' || a.province, 'MANUAL', p.lat, p.lon, p.zone_id,
	(ARRAY['SUPPLIER_DELIVERY', 'BUYER_PICKUP', 'THIRD_PARTY_LOGISTICS'])[1 + l.n % 3],
	'Xe thùng kín, xếp dỡ nhẹ tay.', 'Giữ thoáng, tránh mưa nắng trực tiếp.', TRUE, pg_temp.day(30 + l.n % 45),
	'Nhận đơn từ khối lượng tối thiểu trở lên.', pg_temp.at(-l.published), pg_temp.usr('S', l.supplier_n)
FROM seed_lot l JOIN seed_area a ON a.n = l.area_n JOIN seed_province p ON p.name = a.province
ON CONFLICT DO NOTHING;

/** @temp seed_attr  Giá trị khai báo cho các chỉ tiêu chất lượng. */
DROP TABLE IF EXISTS pg_temp.seed_attr;
CREATE TEMP TABLE seed_attr (attribute_id int PRIMARY KEY, value text);
INSERT INTO seed_attr VALUES
	(1, '17'), (2, '450'), (3, '3'), (4, '18'), (5, '550'), (6, '3'), (7, '30'), (8, '3200'), (9, '2'),
	(10, '11'), (11, '1500'), (12, '4'), (75, '13.5'), (76, '5'), (77, '7.2'), (83, '12.5'), (84, '2'), (85, '18');

INSERT INTO supply_lot_quality (id, supply_lot_id, quality_attribute_id, value, declaration_type, created_at, created_by)
SELECT pg_temp.uid(12, l.n * 1000 + q.id::int), pg_temp.uid(10, l.n), q.id, v.value,
	CASE WHEN l.supplier_n = 1 THEN 'DOCUMENT_VERIFIED' ELSE 'SELF_DECLARED' END, pg_temp.at(-l.published), pg_temp.usr('S', l.supplier_n)
FROM seed_lot l JOIN quality_attribute q ON q.product_id = l.product_id JOIN seed_attr v ON v.attribute_id = q.id
ON CONFLICT DO NOTHING;

-- ảnh sản phẩm của mọi lô; lô của người bán demo có thêm ảnh vườn, phiếu kiểm nghiệm và chứng nhận
/** @temp seed_evidence  Tệp đính kèm của từng lô. */
DROP TABLE IF EXISTS pg_temp.seed_evidence;
CREATE TEMP TABLE seed_evidence (n int PRIMARY KEY, lot_n int, type text, file text, description text);
INSERT INTO seed_evidence
SELECT l.n * 10 + 1, l.n, 'PRODUCT_IMAGE', i.key, 'Ảnh hàng tại vườn'
FROM seed_lot l
JOIN LATERAL (SELECT key FROM seed_image WHERE product_id = l.product_id ORDER BY key
	OFFSET l.n % (SELECT count(*) FROM seed_image WHERE product_id = l.product_id) LIMIT 1) i ON TRUE;
INSERT INTO seed_evidence
SELECT l.n * 10 + 2, l.n, 'PRODUCT_IMAGE', i.key, 'Ảnh cận cảnh sản phẩm'
FROM seed_lot l
JOIN LATERAL (SELECT key FROM seed_image WHERE product_id = l.product_id ORDER BY key
	OFFSET (l.n + 1) % (SELECT count(*) FROM seed_image WHERE product_id = l.product_id) LIMIT 1) i ON TRUE
WHERE l.supplier_n = 1;
INSERT INTO seed_evidence
SELECT l.n * 10 + 3, l.n, 'HARVEST_MEDIA', CASE WHEN l.product_id = 74 THEN 'farm/field-1' ELSE 'farm/orchard-' || (1 + l.n % 3) END,
	'Ảnh vùng trồng trong đợt thu hoạch'
FROM seed_lot l WHERE l.supplier_n = 1;
INSERT INTO seed_evidence
SELECT l.n * 10 + 4, l.n, 'TEST_RESULT', 'test-report', 'Phiếu kiểm nghiệm của lô' FROM seed_lot l WHERE l.supplier_n = 1;
INSERT INTO seed_evidence
SELECT l.n * 10 + 5, l.n, 'STANDARD_CERTIFICATE', 'vietgap-cert', 'Chứng nhận VietGAP của vùng trồng'
FROM seed_lot l JOIN seed_crop c ON c.area_n = l.area_n AND c.variety_id = l.variety_id WHERE c.method = 'VIETGAP';

INSERT INTO seed_evidence
SELECT l.n * 10 + 6, l.n, 'OTHER', 'lot-profile', 'Hồ sơ giới thiệu lô hàng' FROM seed_lot l WHERE l.supplier_n = 1;

INSERT INTO supply_lot_evidence (id, supply_lot_id, type, file_name, file_url, content_type, size_bytes, description,
                                 uploaded_by, uploaded_at, first_version, created_at)
SELECT pg_temp.uid(13, e.n), pg_temp.uid(10, e.lot_n), e.type, f.file_name, f.file_url, f.content_type, f.size_bytes,
	e.description, pg_temp.usr('S', l.supplier_n), pg_temp.at(-l.published),
	CASE WHEN l.state <> 'DRAFT' THEN 1 END, pg_temp.at(-l.published)
FROM seed_evidence e JOIN seed_lot l ON l.n = e.lot_n JOIN seed_file f ON f.key = e.file
ON CONFLICT DO NOTHING;

INSERT INTO supply_lot_standard (id, supply_lot_id, quality_standard_id, certificate_evidence_id, created_at, created_by)
SELECT pg_temp.uid(14, l.n), pg_temp.uid(10, l.n), CASE c.method WHEN 'GLOBALGAP' THEN 2 ELSE 1 END,
	CASE WHEN c.method = 'VIETGAP' THEN pg_temp.uid(13, l.n * 10 + 5) END, pg_temp.at(-l.published), pg_temp.usr('S', l.supplier_n)
FROM seed_lot l JOIN seed_crop c ON c.area_n = l.area_n AND c.variety_id = l.variety_id
WHERE c.method IN ('VIETGAP', 'GLOBALGAP')
ON CONFLICT DO NOTHING;
INSERT INTO supply_lot_standard (id, supply_lot_id, other_name, created_at, created_by)
SELECT pg_temp.uid(14, 10000 + l.n), pg_temp.uid(10, l.n), 'OCOP 4 sao', pg_temp.at(-l.published), pg_temp.usr('S', l.supplier_n)
FROM seed_lot l WHERE l.n IN (4, 9, 11)
ON CONFLICT DO NOTHING;

-- bản chụp lô tại mỗi phiên bản đã công bố
INSERT INTO supply_lot_version (id, supply_lot_id, version_no, snapshot, change_reason, created_at, created_by)
SELECT pg_temp.uid(15, l.n * 10 + v.no), s.id, v.no,
	jsonb_build_object('id', s.id, 'lotCode', s.code, 'status', 'PUBLISHED',
		'origin', jsonb_build_object('planId', pp.id, 'planCode', pp.code, 'areaId', pa.id, 'areaCode', pa.code),
		'productId', s.product_id, 'productName', p.name, 'productNameVi', p.name_vi, 'varietyId', s.variety_id,
		'varietyName', va.name, 'lotName', s.name, 'description', s.description, 'harvestDate', s.harvest_date,
		'expectedHarvestDate', s.expected_harvest_date, 'availableFrom', s.available_from, 'availableUntil', s.available_to,
		'totalQuantity', s.total_quantity::text, 'availableQuantity', s.total_quantity::text, 'reservedQuantity', '0',
		'inTransactionQuantity', '0', 'quantityUnit', 'KG', 'minimumOrderQuantity', s.minimum_order_quantity,
		'grade', jsonb_build_object('code', g.code, 'name', g.name, 'rank', g.rank), 'packagingType', s.packaging_type,
		'packagingSpec', s.packaging_spec, 'storageCondition', s.storage_condition, 'storageTemperature', s.storage_temperature,
		'terms', jsonb_build_object('askingPrice', CASE WHEN v.no = 1 AND l.n <= 3 THEN t.asking_price * 1.05 ELSE t.asking_price END,
			'currency', 'VND', 'priceUnit', 'PER_KG', 'priceNote', t.price_note, 'deliveryProvince', t.delivery_province,
			'deliveryWard', t.delivery_ward, 'deliveryAddress', t.delivery_address, 'deliveryZoneCode', z.code,
			'deliveryMethod', t.delivery_method, 'transportConditions', t.transport_conditions,
			'partialSupplyAllowed', t.is_partial_supply_allowed, 'offerValidUntil', t.offer_expiry_date),
		'currentVersion', v.no, 'publishedAt', s.published_at),
	CASE WHEN v.no = 2 THEN 'Điều chỉnh giá chào theo giá thị trường tuần này.' END,
	s.published_at + make_interval(days => (v.no - 1) * 3), s.supplier_id
FROM seed_lot l
JOIN supply_lot s ON s.id = pg_temp.uid(10, l.n)
CROSS JOIN LATERAL generate_series(1, s.current_version) AS v (no)
JOIN production_plan pp ON pp.id = s.production_plan_id
JOIN production_area pa ON pa.id = s.production_area_id
JOIN product p ON p.id = s.product_id
JOIN variety va ON va.id = s.variety_id
JOIN quality_grade g ON g.id = s.quality_grade_id
JOIN supply_lot_terms t ON t.supply_lot_id = s.id
JOIN delivery_zone z ON z.id = t.delivery_zone_id
ON CONFLICT DO NOTHING;

-- sổ biến động: dòng công bố rồi từng lần giữ, chốt, trả; số dư là tổng cộng dồn theo thời gian
INSERT INTO supply_lot_quantity_event (id, supply_lot_id, operation, quantity, source_type, source_ref, available_after,
                                       reserved_after, in_transaction_after, status_after, performed_by, created_at, created_by)
SELECT x.n * 1000 + x.no, pg_temp.uid(10, x.n), x.operation, x.quantity, x.source_type, x.source_ref,
	x.total - x.reserved - x.in_transaction, x.reserved, x.in_transaction,
	CASE WHEN x.total - x.reserved - x.in_transaction > 0
	          THEN CASE WHEN x.reserved + x.in_transaction > 0 THEN 'PARTIALLY_RESERVED' ELSE 'PUBLISHED' END
	     WHEN x.reserved > 0 THEN 'FULLY_RESERVED' ELSE 'IN_TRANSACTION' END,
	x.actor, x.moment, x.actor
FROM (
	SELECT e.*, l.total, row_number() OVER w AS no,
		SUM(CASE e.operation WHEN 'RESERVE' THEN e.quantity WHEN 'RELEASE' THEN -e.quantity WHEN 'COMMIT' THEN -e.quantity ELSE 0 END) OVER w AS reserved,
		SUM(CASE e.operation WHEN 'COMMIT' THEN e.quantity ELSE 0 END) OVER w AS in_transaction
	FROM (
		SELECT n AS lot_n, n, pg_temp.at(-published) AS moment, 'PUBLISH' AS operation, total AS quantity, NULL::text AS source_type,
			NULL::text AS source_ref, pg_temp.usr('S', supplier_n) AS actor
		FROM seed_lot WHERE state <> 'DRAFT'
		UNION ALL
		SELECT lot_n, lot_n, moment, operation, quantity, source_type, source_ref, actor FROM seed_hold WHERE quantity > 0
	) e
	JOIN seed_lot l ON l.n = e.lot_n
	WINDOW w AS (PARTITION BY e.lot_n ORDER BY e.moment, e.operation DESC ROWS UNBOUNDED PRECEDING)
) x
ON CONFLICT DO NOTHING;


-- =====================================================================================================================
-- @section  7. Đấu giá
-- =====================================================================================================================

INSERT INTO auction (id, code, supply_lot_id, supplier_id, name, description, starting_price, currency_unit_id,
                     price_unit_id, quantity, minimum_bid_quantity, start_at, end_at, ended_at, end_reason,
                     delivery_location, delivery_terms, additional_conditions, status, cancel_reason, published_at,
                     created_at, updated_at, created_by, updated_by)
SELECT pg_temp.uid(16, a.n), pg_temp.code('AU', x.published, a.n), pg_temp.uid(10, a.lot_n), pg_temp.usr('S', l.supplier_n),
	'Đấu giá ' || l.name, 'Bán theo phiên, người bán chọn người thắng sau khi phiên kết thúc.', a.start_price, 6, 9,
	a.quantity, a.min_qty, now() + make_interval(hours => a.start_h), now() + make_interval(hours => a.end_h),
	CASE WHEN a.status IN ('ENDED', 'PENDING_CONFIRMATION', 'COMPLETED', 'NO_WINNER') THEN now() + make_interval(hours => a.end_h) END,
	CASE WHEN a.status IN ('ENDED', 'PENDING_CONFIRMATION', 'COMPLETED', 'NO_WINNER') THEN 'SCHEDULED_END' END,
	'Kho tập kết ' || s.ward || ', ' || s.province, 'Người mua nhận tại kho hoặc thỏa thuận xe giao.',
	'Giá chưa gồm thuế; thanh toán trong 7 ngày sau khi nghiệm thu.', a.status,
	CASE WHEN a.status = 'CANCELLED' THEN 'Vườn cần lùi lịch thu hoạch do mưa.' END,
	CASE WHEN a.status <> 'DRAFT' THEN x.published END,
	x.published - interval '2 hours', LEAST(x.published + interval '1 day', now()), pg_temp.usr('S', l.supplier_n), pg_temp.usr('S', l.supplier_n)
FROM seed_auction a
JOIN seed_lot l ON l.n = a.lot_n
JOIN seed_supplier s ON s.n = l.supplier_n
CROSS JOIN LATERAL (SELECT now() + make_interval(hours => LEAST(a.start_h, 0) - 24) AS published) x
ON CONFLICT DO NOTHING;

INSERT INTO bid (id, auction_id, buyer_id, price, quantity, delivery_preference, status, submitted_at, created_at, updated_at, created_by)
SELECT pg_temp.uid(17, b.n), pg_temp.uid(16, b.auction_n), pg_temp.usr('B', b.buyer_n), b.price, b.quantity,
	CASE b.n % 2 WHEN 0 THEN 'Xin giao tại kho người mua' ELSE 'Tự đến nhận hàng' END, b.status, m.moment, m.moment, m.moment,
	pg_temp.usr('B', b.buyer_n)
FROM seed_bid b
JOIN seed_auction a ON a.n = b.auction_n
CROSS JOIN LATERAL (SELECT LEAST(now() + make_interval(hours => a.start_h + 3 + b.n % 5), now() - interval '1 hour') AS moment) m
ON CONFLICT DO NOTHING;

-- một số giá đặt đã được người mua sửa một lần
INSERT INTO bid_history (id, bid_id, no, old_price, old_quantity, changed_at, created_at, created_by)
SELECT b.n, pg_temp.uid(17, b.n), 1, b.price - 500, b.quantity, t.submitted_at, t.submitted_at, t.buyer_id
FROM seed_bid b JOIN bid t ON t.id = pg_temp.uid(17, b.n)
WHERE b.n % 3 = 1
ON CONFLICT DO NOTHING;

INSERT INTO auction_allocation (id, bid_id, auction_id, buyer_id, allocated_quantity, accepted_price, status,
                                confirmation_due_at, confirmed_at, created_at, updated_at, created_by)
SELECT pg_temp.uid(18, b.n), pg_temp.uid(17, b.n), pg_temp.uid(16, b.auction_n), pg_temp.usr('B', b.buyer_n), b.alloc, b.price,
	b.alloc_status,
	CASE WHEN b.alloc_status = 'PENDING_CONFIRMATION' THEN pg_temp.at(10, 17) ELSE now() + make_interval(hours => a.end_h + 72) END,
	CASE WHEN b.alloc_status = 'CONFIRMED' THEN now() + make_interval(hours => a.end_h + 24) END,
	now() + make_interval(hours => a.end_h + 2), now() + make_interval(hours => LEAST(a.end_h + 24, -1)), pg_temp.usr('S', l.supplier_n)
FROM seed_bid b
JOIN seed_auction a ON a.n = b.auction_n
JOIN seed_lot l ON l.n = a.lot_n
WHERE b.alloc IS NOT NULL
ON CONFLICT DO NOTHING;


-- =====================================================================================================================
-- @section  8. Thu mua: yêu cầu mua, đề xuất, đánh giá, thương lượng và trao thầu
-- =====================================================================================================================

INSERT INTO demand (id, code, buyer_id, title, description, delivery_from, delivery_to, delivery_location, currency_unit_id,
                    commercial_terms, additional_requirements, supplier_scope, submission_due_at, status, published_at,
                    closed_at, close_reason, cancel_reason, created_at, updated_at, created_by, updated_by)
SELECT pg_temp.uid(19, d.n), pg_temp.code('DM', pg_temp.at(d.created), d.n), pg_temp.usr('B', d.buyer_n), d.title,
	d.title || ': cần hàng đồng đều, có nguồn gốc vùng trồng rõ ràng.', pg_temp.day(d.due + 5), pg_temp.day(d.due + 35),
	t.street_address || ', ' || t.ward || ', ' || t.province, 6,
	'Thanh toán chuyển khoản trong 7 ngày sau nghiệm thu.', 'Ưu tiên vùng trồng đạt VietGAP hoặc có mã số vùng trồng.',
	'ALL_VERIFIED', pg_temp.at(d.due, 17), d.status,
	CASE WHEN d.status <> 'DRAFT' THEN pg_temp.at(d.created) END,
	CASE WHEN d.status IN ('CLOSED', 'UNDER_EVALUATION', 'AWARDED', 'NO_PROPOSAL') THEN pg_temp.at(d.due, 17) END,
	NULL, CASE WHEN d.status = 'CANCELLED' THEN 'Kế hoạch bán hàng thay đổi, tạm dừng thu mua.' END,
	pg_temp.at(d.created, 8), pg_temp.at(LEAST(GREATEST(d.due, d.created), -1), 18), pg_temp.usr('B', d.buyer_n), pg_temp.usr('B', d.buyer_n)
FROM seed_demand d JOIN buyer t ON t.id = pg_temp.usr('B', d.buyer_n)
ON CONFLICT DO NOTHING;

INSERT INTO demand_item (id, demand_id, no, product_id, variety_id, product_description, required_quantity, quantity_unit_id,
                         quality_requirements, created_at, created_by)
SELECT pg_temp.uid(20, d.n * 10 + 1), pg_temp.uid(19, d.n), 1, d.product_id, d.variety_id, p.name_vi || ' ' || v.name,
	d.quantity, 1, 'Đạt hạng 1 trở lên, tỷ lệ dập nát không quá 5%.', pg_temp.at(d.created), pg_temp.usr('B', d.buyer_n)
FROM seed_demand d JOIN product p ON p.id = d.product_id JOIN variety v ON v.id = d.variety_id
ON CONFLICT DO NOTHING;

INSERT INTO demand_evaluation_criteria (id, demand_id, type, weight, description, created_at, created_by)
SELECT pg_temp.uid(21, d.n * 10 + c.no), pg_temp.uid(19, d.n), c.type, c.weight, c.description, pg_temp.at(d.created), pg_temp.usr('B', d.buyer_n)
FROM seed_demand d
CROSS JOIN (VALUES (1, 'PRICE', 40, 'Giá chào đã gồm đóng gói'), (2, 'QUALITY', 30, 'Hạng và chứng nhận'),
	(3, 'CAPACITY', 20, 'Khối lượng cung ứng được'), (4, 'DELIVERY_TIME', 10, 'Giao đúng lịch')) AS c (no, type, weight, description)
WHERE d.status <> 'DRAFT'
ON CONFLICT DO NOTHING;

INSERT INTO supplier_proposal (id, code, demand_id, supplier_id, supply_lot_id, offered_quantity, quantity_unit_id, unit_price,
                               price_unit_id, currency_unit_id, quality_description, delivery_date, delivery_location,
                               delivery_method, additional_terms, status, submitted_at, withdrawn_at, created_at, updated_at, created_by)
SELECT pg_temp.uid(22, p.n), pg_temp.code('PR', pg_temp.at(d.created + 1), p.n), pg_temp.uid(19, p.demand_n),
	pg_temp.usr('S', l.supplier_n), pg_temp.uid(10, p.lot_n), p.quantity, 1, p.price, 9, 6,
	'Hàng tuyển chọn, đồng đều, đúng hạng công bố trên lô.', pg_temp.day(d.due + 12), dm.delivery_location,
	(ARRAY['SUPPLIER_DELIVERY', 'BUYER_PICKUP', 'THIRD_PARTY_LOGISTICS'])[1 + p.n % 3],
	'Giá giữ trong 10 ngày kể từ khi gửi.', p.status, pg_temp.at(d.created + 1, 8 + p.n % 9),
	CASE WHEN p.status = 'WITHDRAWN' THEN pg_temp.at(LEAST(d.created + 2, -1)) END,
	pg_temp.at(d.created + 1), pg_temp.at(LEAST(d.created + 3, -1)), pg_temp.usr('S', l.supplier_n)
FROM seed_proposal p
JOIN seed_demand d ON d.n = p.demand_n
JOIN seed_lot l ON l.n = p.lot_n
JOIN demand dm ON dm.id = pg_temp.uid(19, p.demand_n)
ON CONFLICT DO NOTHING;

INSERT INTO proposal_evidence (id, supplier_proposal_id, type, file_name, file_url, description, uploaded_at, created_at, created_by)
SELECT pg_temp.uid(23, p.n), pg_temp.uid(22, p.n), e.type, f.file_name, f.file_url, 'Đính kèm cùng đề xuất', s.submitted_at,
	s.submitted_at, s.supplier_id
FROM seed_proposal p
JOIN seed_evidence e ON e.lot_n = p.lot_n AND e.n % 10 = 1
JOIN seed_file f ON f.key = e.file
JOIN supplier_proposal s ON s.id = pg_temp.uid(22, p.n)
ON CONFLICT DO NOTHING;

-- chấm điểm các đề xuất của yêu cầu đang đánh giá hoặc đã trao thầu: giá thấp hơn được điểm cao hơn
INSERT INTO proposal_evaluation (id, supplier_proposal_id, total_score, rank, evaluated_at, created_at, created_by)
SELECT pg_temp.uid(24, n), pg_temp.uid(22, n), 94 - (rnk - 1) * 6, rnk, pg_temp.at(LEAST(due + 1, -1)),
	pg_temp.at(LEAST(due + 1, -1)), pg_temp.usr('B', buyer_n)
FROM (
	SELECT p.n, d.due, d.buyer_n, rank() OVER (PARTITION BY d.n ORDER BY p.price)::int AS rnk
	FROM seed_proposal p JOIN seed_demand d ON d.n = p.demand_n
	WHERE d.status IN ('UNDER_EVALUATION', 'AWARDED')
) x
ON CONFLICT DO NOTHING;

INSERT INTO proposal_criteria_score (proposal_evaluation_id, criteria_type, score, created_at, created_by)
SELECT e.id, c.type, GREATEST(e.total_score + c.delta, 0), e.evaluated_at, e.created_by
FROM proposal_evaluation e
CROSS JOIN (VALUES ('PRICE', 3), ('QUALITY', -2), ('CAPACITY', 0), ('DELIVERY_TIME', -4)) AS c (type, delta)
ON CONFLICT DO NOTHING;

INSERT INTO proposal_negotiation (id, supplier_proposal_id, round_no, initiator_role, proposed_unit_price, proposed_quantity,
                                  proposed_terms, note, status, responded_at, created_at, created_by)
SELECT pg_temp.uid(25, p.n * 10 + r.no), pg_temp.uid(22, p.n), r.no, r.role,
	CASE r.role WHEN 'BUYER' THEN p.price - 2000 ELSE p.price - 1000 END, p.quantity,
	'Giao làm hai đợt, cách nhau một tuần.',
	CASE r.role WHEN 'BUYER' THEN 'Nếu giảm giá được, chúng tôi lấy trọn khối lượng.' ELSE 'Giảm được một phần, giữ nguyên hạng.' END,
	CASE r.no WHEN 1 THEN 'COUNTERED' ELSE 'PENDING' END,
	CASE r.no WHEN 1 THEN pg_temp.at(LEAST(d.due + 2, -1), 14) END,
	pg_temp.at(LEAST(d.due + r.no, -1), 10), CASE r.role WHEN 'BUYER' THEN pg_temp.usr('B', d.buyer_n) ELSE pg_temp.usr('S', l.supplier_n) END
FROM seed_proposal p
JOIN seed_demand d ON d.n = p.demand_n
JOIN seed_lot l ON l.n = p.lot_n
CROSS JOIN (VALUES (1, 'BUYER'), (2, 'SUPPLIER')) AS r (no, role)
WHERE p.status = 'UNDER_REVIEW' AND p.demand_n IN (7, 8)
ON CONFLICT DO NOTHING;

INSERT INTO award (id, demand_id, confirmed_at, total_selected_quantity, status, created_at, created_by)
SELECT pg_temp.uid(26, d.n), pg_temp.uid(19, d.n),
	CASE WHEN bool_and(p.award_status <> 'PENDING_SUPPLIER_CONFIRMATION') THEN pg_temp.at(d.due + 2, 10) END,
	SUM(p.award),
	CASE WHEN bool_and(p.award_status <> 'PENDING_SUPPLIER_CONFIRMATION') THEN 'CONFIRMED'
	     WHEN bool_or(p.award_status = 'CONFIRMED') THEN 'PARTIALLY_CONFIRMED' ELSE 'PENDING_CONFIRMATION' END,
	pg_temp.at(d.due + 1, 10), pg_temp.usr('B', d.buyer_n)
FROM seed_demand d JOIN seed_proposal p ON p.demand_n = d.n AND p.award_status IS NOT NULL
GROUP BY d.n, d.due, d.buyer_n
ON CONFLICT DO NOTHING;

INSERT INTO award_allocation (id, award_id, supplier_proposal_id, agreed_quantity, quantity_unit_id, agreed_unit_price,
                              price_unit_id, currency_unit_id, agreed_terms, is_negotiated, status, supplier_responded_at,
                              confirmation_due_at, created_at, created_by)
SELECT pg_temp.uid(27, p.n), pg_temp.uid(26, p.demand_n), pg_temp.uid(22, p.n), p.award, 1, p.price, 9, 6,
	'Theo đề xuất đã gửi.', FALSE, p.award_status,
	CASE WHEN p.award_status = 'CONFIRMED' THEN pg_temp.at(d.due + 2, 10) END,
	CASE WHEN p.award_status = 'CONFIRMED' THEN pg_temp.at(d.due + 3, 17) ELSE pg_temp.at(8, 17) END,
	pg_temp.at(d.due + 1, 10), pg_temp.usr('B', d.buyer_n)
FROM seed_proposal p JOIN seed_demand d ON d.n = p.demand_n
WHERE p.award_status IS NOT NULL
ON CONFLICT DO NOTHING;


-- =====================================================================================================================
-- @section  9. Khớp lệnh
-- =====================================================================================================================

/** @temp seed_session  Mỗi cặp ngày và buổi có lệnh khớp là một phiên đã xử lý. */
DROP TABLE IF EXISTS pg_temp.seed_session;
CREATE TEMP TABLE seed_session AS
SELECT (row_number() OVER (ORDER BY day, slot))::int AS n, day, slot, SUM(quantity) AS matched, count(*)::int AS pairs
FROM seed_match GROUP BY day, slot;

INSERT INTO matching_session (id, code, trade_date, type, cutoff_at, scheduled_at, started_at, completed_at, status,
                              total_buy_orders, total_sell_orders, total_matched_quantity, created_at)
SELECT pg_temp.uid(28, n), 'MS-' || to_char(pg_temp.day(day), 'YYYYMMDD') || '-' || left(slot, 3), pg_temp.day(day), slot,
	pg_temp.at(day, CASE slot WHEN 'MORNING' THEN 9 WHEN 'MIDDAY' THEN 11 ELSE 14 END),
	pg_temp.at(day, CASE slot WHEN 'MORNING' THEN 9 WHEN 'MIDDAY' THEN 11 ELSE 14 END) + interval '5 minutes',
	pg_temp.at(day, CASE slot WHEN 'MORNING' THEN 9 WHEN 'MIDDAY' THEN 11 ELSE 14 END) + interval '5 minutes',
	pg_temp.at(day, CASE slot WHEN 'MORNING' THEN 9 WHEN 'MIDDAY' THEN 11 ELSE 14 END) + interval '6 minutes',
	'COMPLETED', pairs, pairs, matched, pg_temp.at(day, 0)
FROM seed_session
ON CONFLICT DO NOTHING;
INSERT INTO matching_session (id, code, trade_date, type, cutoff_at, scheduled_at, status, created_at)
VALUES (pg_temp.uid(28, 900), 'MS-' || to_char(pg_temp.day(1), 'YYYYMMDD') || '-MOR', pg_temp.day(1), 'MORNING',
	pg_temp.at(1, 9), pg_temp.at(1, 9) + interval '5 minutes', 'SCHEDULED', pg_temp.at(0, 0))
ON CONFLICT DO NOTHING;

/** @temp seed_order  Lệnh mua (id 2n-1) và lệnh bán (id 2n) của từng cặp khớp, cùng vài lệnh còn treo. */
DROP TABLE IF EXISTS pg_temp.seed_order;
CREATE TEMP TABLE seed_order (n int PRIMARY KEY, type text, buyer_n int, lot_n int, quantity numeric, remaining numeric,
	price numeric, day int, tif text, status text, match_n int);
INSERT INTO seed_order
SELECT m.n * 2 - 1, 'BUY', m.buyer_n, m.lot_n, m.quantity, CASE m.status WHEN 'CONFIRMED' THEN 0 ELSE m.quantity END,
	m.price + 500, m.day, 'DAY', CASE m.status WHEN 'CONFIRMED' THEN 'FILLED' WHEN 'PENDING' THEN 'OPEN' ELSE 'EXPIRED' END, m.n
FROM seed_match m;
INSERT INTO seed_order
SELECT m.n * 2, 'SELL', m.buyer_n, m.lot_n, m.quantity, CASE m.status WHEN 'CONFIRMED' THEN 0 ELSE m.quantity END,
	m.price - 500, m.day, 'DAY', CASE m.status WHEN 'CONFIRMED' THEN 'FILLED' WHEN 'PENDING' THEN 'OPEN' ELSE 'EXPIRED' END, m.n
FROM seed_match m;
INSERT INTO seed_order VALUES
	(101, 'BUY', 1, 1, 4000, 4000, 79000, -1, 'GTC', 'OPEN', NULL), (102, 'BUY', 1, 13, 3000, 3000, 115000, -2, 'GTC', 'OPEN', NULL),
	(103, 'BUY', 1, 11, 5000, 5000, 27000, -3, 'DAY', 'EXPIRED', NULL), (104, 'BUY', 1, 5, 2000, 2000, 26500, -4, 'DAY', 'CANCELLED', NULL),
	(105, 'SELL', 1, 14, 5000, 5000, 125000, -1, 'GTC', 'OPEN', NULL), (106, 'SELL', 1, 9, 2000, 2000, 46000, -2, 'GTC', 'OPEN', NULL),
	(107, 'SELL', 1, 16, 1500, 1500, 36000, -5, 'DAY', 'EXPIRED', NULL), (108, 'BUY', 7, 119, 3000, 3000, 78000, -1, 'GTC', 'OPEN', NULL);

INSERT INTO trade_order (id, code, type, quantity, remaining_quantity, quantity_unit_id, limit_price, currency_unit_id,
                         price_unit_id, delivery_location, delivery_zone_id, delivery_from, delivery_to, delivery_conditions,
                         time_in_force, expires_at, priority_at, status, submitted_at, created_at, updated_at, created_by)
SELECT pg_temp.uid(29, o.n), pg_temp.code('OD', pg_temp.at(o.day), o.n), o.type, o.quantity, o.remaining, 1, o.price, 6, 9,
	t.delivery_address, t.delivery_zone_id, pg_temp.day(o.day + 3), pg_temp.day(o.day + 10), 'Giao trong giờ hành chính.',
	o.tif, CASE WHEN o.tif = 'DAY' THEN pg_temp.at(o.day, 17) ELSE pg_temp.at(30, 17) END, pg_temp.at(o.day, 8), o.status,
	pg_temp.at(o.day, 8), pg_temp.at(o.day, 8), pg_temp.at(o.day, 12),
	CASE o.type WHEN 'BUY' THEN pg_temp.usr('B', o.buyer_n) ELSE pg_temp.usr('S', l.supplier_n) END
FROM seed_order o
JOIN seed_lot l ON l.n = o.lot_n
JOIN supply_lot_terms t ON t.supply_lot_id = pg_temp.uid(10, o.lot_n)
ON CONFLICT DO NOTHING;

INSERT INTO buy_order (id, buyer_id, product_id, variety_id, required_grade_id, quality_requirements, created_at, created_by)
SELECT pg_temp.uid(29, o.n), pg_temp.usr('B', o.buyer_n), l.product_id, l.variety_id, l.grade_id, 'Đúng hạng, không dập nát.',
	pg_temp.at(o.day, 8), pg_temp.usr('B', o.buyer_n)
FROM seed_order o JOIN seed_lot l ON l.n = o.lot_n WHERE o.type = 'BUY'
ON CONFLICT DO NOTHING;

INSERT INTO buy_order_certification (buy_order_id, quality_standard_id, created_at, created_by)
SELECT pg_temp.uid(29, o.n), 1, pg_temp.at(o.day, 8), pg_temp.usr('B', o.buyer_n)
FROM seed_order o WHERE o.type = 'BUY' AND o.n IN (1, 3, 9, 101, 102)
ON CONFLICT DO NOTHING;

INSERT INTO sell_order (id, supply_lot_id, supplier_id, quality_grade_id, quality_information, created_at, created_by)
SELECT pg_temp.uid(29, o.n), pg_temp.uid(10, o.lot_n), pg_temp.usr('S', l.supplier_n), l.grade_id, 'Theo hạng công bố của lô.',
	pg_temp.at(o.day, 8), pg_temp.usr('S', l.supplier_n)
FROM seed_order o JOIN seed_lot l ON l.n = o.lot_n WHERE o.type = 'SELL'
ON CONFLICT DO NOTHING;

INSERT INTO order_history (id, trade_order_id, no, action_type, old_values, new_values, changed_by, changed_at, created_at, created_by)
SELECT o.n * 10 + 1, t.id, 1, 'CREATED', NULL,
	jsonb_build_object('quantity', t.quantity::text, 'limitPrice', t.limit_price::text, 'timeInForce', t.time_in_force),
	t.created_by, t.submitted_at, t.submitted_at, t.created_by
FROM seed_order o JOIN trade_order t ON t.id = pg_temp.uid(29, o.n)
ON CONFLICT DO NOTHING;
INSERT INTO order_history (id, trade_order_id, no, action_type, old_values, new_values, changed_by, changed_at, created_at, created_by)
SELECT o.n * 10 + 2, t.id, 2, o.status, jsonb_build_object('status', 'OPEN'), jsonb_build_object('status', o.status),
	CASE WHEN o.status = 'CANCELLED' THEN t.created_by END, t.updated_at, t.updated_at, t.created_by
FROM seed_order o JOIN trade_order t ON t.id = pg_temp.uid(29, o.n)
WHERE o.status IN ('FILLED', 'CANCELLED', 'EXPIRED')
ON CONFLICT DO NOTHING;

INSERT INTO matching_session_order (matching_session_id, trade_order_id, snapshot_quantity, snapshot_price, snapshot_priority_time, created_at)
SELECT pg_temp.uid(28, s.n), t.id, t.quantity, t.limit_price, t.priority_at, s2.cutoff_at
FROM seed_order o
JOIN seed_match m ON m.n = o.match_n
JOIN seed_session s ON s.day = m.day AND s.slot = m.slot
JOIN trade_order t ON t.id = pg_temp.uid(29, o.n)
JOIN matching_session s2 ON s2.id = pg_temp.uid(28, s.n)
ON CONFLICT DO NOTHING;

INSERT INTO match_result (id, code, matching_session_id, buy_order_id, sell_order_id, matched_quantity, clearing_price,
                          currency_unit_id, price_unit_id, total_amount, buyer_status, supplier_status, status,
                          confirmation_due_at, matched_at, confirmed_at, cancel_reason, created_at)
SELECT pg_temp.uid(30, m.n), pg_temp.code('MR', pg_temp.at(m.day), m.n), pg_temp.uid(28, s.n), pg_temp.uid(29, m.n * 2 - 1),
	pg_temp.uid(29, m.n * 2), m.quantity, m.price, 6, 9, m.quantity * m.price,
	CASE m.status WHEN 'CONFIRMED' THEN 'CONFIRMED' WHEN 'CANCELLED' THEN 'DECLINED' ELSE 'PENDING' END,
	CASE m.status WHEN 'CONFIRMED' THEN 'CONFIRMED' ELSE 'PENDING' END,
	CASE m.status WHEN 'CONFIRMED' THEN 'CONFIRMED' WHEN 'CANCELLED' THEN 'CANCELLED' ELSE 'PENDING_CONFIRMATION' END,
	CASE WHEN m.status = 'PENDING' THEN pg_temp.at(5, 17) ELSE pg_temp.at(LEAST(m.day + 1, -1), 17) END,
	pg_temp.at(m.day, 12), CASE WHEN m.status = 'CONFIRMED' THEN pg_temp.at(LEAST(m.day + 1, -1), 9) END,
	CASE WHEN m.status = 'CANCELLED' THEN 'Người mua không xác nhận.' END, pg_temp.at(m.day, 12)
FROM seed_match m JOIN seed_session s ON s.day = m.day AND s.slot = m.slot
ON CONFLICT DO NOTHING;

INSERT INTO order_execution (id, trade_order_id, match_result_id, executed_quantity, price, status, executed_at, created_at)
SELECT pg_temp.uid(31, o.n), pg_temp.uid(29, o.n), pg_temp.uid(30, m.n), m.quantity, m.price, 'EXECUTED',
	pg_temp.at(LEAST(m.day + 1, -1), 9), pg_temp.at(LEAST(m.day + 1, -1), 9)
FROM seed_order o JOIN seed_match m ON m.n = o.match_n WHERE m.status = 'CONFIRMED'
ON CONFLICT DO NOTHING;


-- =====================================================================================================================
-- @section  10. Đơn hàng, bảng điều khoản và hợp đồng
-- =====================================================================================================================

/** @function later  Một mốc sau khi chốt đơn, không bao giờ vượt quá hiện tại. */
CREATE OR REPLACE FUNCTION pg_temp.later(moment timestamptz, hours int) RETURNS timestamptz LANGUAGE sql STABLE AS $$
	SELECT LEAST(moment + make_interval(hours => hours), now() - interval '30 minutes')
$$;

/** @temp seed_deal  Một đơn hàng cho mỗi phần được xác nhận từ đấu giá, trao thầu hoặc khớp lệnh. */
DROP TABLE IF EXISTS pg_temp.seed_deal;
CREATE TEMP TABLE seed_deal AS
SELECT (row_number() OVER (ORDER BY confirmed_at, lot_n, buyer_n))::int AS n, x.*
FROM (
	SELECT 'SUPPLIER_LED_AUCTION' AS mechanism, pg_temp.uid(18, b.n) AS source_id, b.buyer_n, a.lot_n, b.alloc AS quantity,
		b.price, b.stage, now() + make_interval(hours => a.end_h + 24) AS confirmed_at
	FROM seed_bid b JOIN seed_auction a ON a.n = b.auction_n WHERE b.alloc_status = 'CONFIRMED'
	UNION ALL
	SELECT 'BUYER_LED_PROCUREMENT', pg_temp.uid(27, p.n), d.buyer_n, p.lot_n, p.award, p.price, p.stage, pg_temp.at(d.due + 2, 10)
	FROM seed_proposal p JOIN seed_demand d ON d.n = p.demand_n WHERE p.award_status = 'CONFIRMED'
	UNION ALL
	SELECT 'ORDER_MATCHING', pg_temp.uid(30, m.n), m.buyer_n, m.lot_n, m.quantity, m.price, m.stage, pg_temp.at(LEAST(m.day + 1, -1), 9)
	FROM seed_match m WHERE m.status = 'CONFIRMED'
) x;

INSERT INTO trade_transaction (id, code, source_mechanism, award_allocation_id, auction_allocation_id, match_result_id,
                               buyer_id, supplier_id, supply_lot_id, quantity, quantity_unit_id, agreed_price, price_unit_id,
                               currency_unit_id, total_amount, quality_terms, delivery_terms, additional_terms,
                               buyer_confirmed_at, supplier_confirmed_at, status, confirmed_at, created_at, updated_at, created_by)
SELECT pg_temp.uid(32, d.n), pg_temp.code('TX', d.confirmed_at, d.n), d.mechanism,
	CASE WHEN d.mechanism = 'BUYER_LED_PROCUREMENT' THEN d.source_id END,
	CASE WHEN d.mechanism = 'SUPPLIER_LED_AUCTION' THEN d.source_id END,
	CASE WHEN d.mechanism = 'ORDER_MATCHING' THEN d.source_id END,
	pg_temp.usr('B', d.buyer_n), pg_temp.usr('S', l.supplier_n), pg_temp.uid(10, d.lot_n), d.quantity, 1, d.price, 9, 6,
	d.quantity * d.price,
	'Đúng ' || lower(g.name) || '; tỷ lệ dập nát không quá 5%',
	'Giao tại ' || b.street_address || ', ' || b.ward || ', ' || b.province, NULL,
	d.confirmed_at, d.confirmed_at, 'CONFIRMED', d.confirmed_at, d.confirmed_at, d.confirmed_at, pg_temp.usr('B', d.buyer_n)
FROM seed_deal d
JOIN seed_lot l ON l.n = d.lot_n
JOIN quality_grade g ON g.id = l.grade_id
JOIN buyer b ON b.id = pg_temp.usr('B', d.buyer_n)
ON CONFLICT DO NOTHING;

/** @temp seed_sheet  Nội dung bảng điều khoản của từng đơn đã được người bán lập. rev: đã sửa một lần. */
DROP TABLE IF EXISTS pg_temp.seed_sheet;
CREATE TEMP TABLE seed_sheet AS
SELECT d.n, d.stage, d.confirmed_at, t.buyer_id, t.supplier_id, t.code AS trade_code,
	(d.stage >= 4 AND d.n % 3 = 0) AS rev,
	jsonb_build_object('transactionCode', t.code, 'sourceMechanism', t.source_mechanism,
		'sourceRef', COALESCE(dm.code, au.code, mr.code), 'confirmedAt', round(extract(epoch FROM t.confirmed_at) * 1000),
		'buyerName', b.business_name, 'supplierName', s.legal_name, 'lotCode', l.code, 'crop', p.name_vi, 'variety', v.name,
		'quantity', t.quantity, 'quantityUnit', 'KG', 'agreedPrice', t.agreed_price, 'priceUnit', 'PER_KG', 'currency', 'VND',
		'totalAmount', t.total_amount, 'qualitySummary', t.quality_terms, 'basicDeliveryTerms', t.delivery_terms) AS snapshot,
	jsonb_build_object(
		'packaging', jsonb_build_object('specification', l.packaging_spec,
			'material', CASE l.packaging_type WHEN 'CARTON' THEN 'Thùng carton' WHEN 'BAG' THEN 'Bao, túi' ELSE 'Sọt, két nhựa' END,
			'unitWeight', 'Theo quy cách đóng gói', 'labelling', 'Tem ghi mã lô ' || l.code),
		'storage', jsonb_build_object('temperature', l.storage_temperature, 'humidityAndVentilation', 'Thông thoáng',
			'preHandoverRequirement', l.storage_condition),
		'transportation', jsonb_build_object('deliveryLocation', b.street_address || ', ' || b.ward || ', ' || b.province,
			'deliveryFrom', (d.confirmed_at + interval '6 days')::date, 'deliveryTo', (d.confirmed_at + interval '12 days')::date,
			'deliveryMethod', lt.delivery_method,
			'transportCostBy', CASE lt.delivery_method WHEN 'SUPPLIER_DELIVERY' THEN 'SUPPLIER' ELSE 'BUYER' END,
			'vehicleAndLoading', 'Xe thùng kín, xếp dỡ nhẹ tay'),
		'inspection', jsonb_build_object('method', 'Quan sát và lấy mẫu ngẫu nhiên 5% số kiện',
			'timingAndLocation', 'Khi hàng tới, tại nơi nhận của bên mua', 'evaluationNotes', 'Có ảnh chụp và phiếu cân kèm theo'),
		'acceptance', jsonb_build_object('criteria', jsonb_build_array('Đúng giống ' || v.name, t.quality_terms),
			'tolerancePercent', 2, 'acceptanceWindow', 'Trong 24 giờ sau khi nhận hàng'),
		'rejection', jsonb_build_object('conditions', 'Phần hàng dập, thối hoặc không đạt tiêu chí nghiệm thu',
			'handlingProcedure', 'Bên mua lập biên bản kèm ảnh, hai bên thống nhất cách xử lý trong 24 giờ'),
		'settlement', jsonb_build_object('paymentMethod', 'Chuyển khoản ngân hàng',
			'instalments', CASE WHEN d.n % 3 = 0
				THEN jsonb_build_array(jsonb_build_object('label', 'Đợt 1 sau nghiệm thu', 'percent', 30, 'dueDays', 3),
					jsonb_build_object('label', 'Đợt 2 thanh toán phần còn lại', 'percent', 70, 'dueDays', 10))
				ELSE jsonb_build_array(jsonb_build_object('label', 'Thanh toán một lần', 'percent', 100, 'dueDays', 7)) END,
			'requiredDocuments', 'Biên bản giao nhận, phiếu cân, hóa đơn'),
		'otherTerms', jsonb_build_object('penalties', 'Giao trễ quá 2 ngày: giảm 2% giá trị phần giao trễ',
			'disputeResolution', 'Thương lượng, sau đó đưa ra tòa án có thẩm quyền', 'notes', '')) AS terms
FROM seed_deal d
JOIN trade_transaction t ON t.id = pg_temp.uid(32, d.n)
JOIN supply_lot l ON l.id = t.supply_lot_id
JOIN supply_lot_terms lt ON lt.supply_lot_id = l.id
JOIN product p ON p.id = l.product_id
JOIN variety v ON v.id = l.variety_id
JOIN buyer b ON b.id = t.buyer_id
JOIN supplier s ON s.id = t.supplier_id
LEFT JOIN award_allocation aa ON aa.id = t.award_allocation_id
LEFT JOIN award aw ON aw.id = aa.award_id
LEFT JOIN demand dm ON dm.id = aw.demand_id
LEFT JOIN auction_allocation xa ON xa.id = t.auction_allocation_id
LEFT JOIN auction au ON au.id = xa.auction_id
LEFT JOIN match_result mr ON mr.id = t.match_result_id
WHERE d.stage >= 2;

INSERT INTO term_sheet (id, code, trade_transaction_id, current_version, transaction_snapshot, additional_terms, status,
                        generated_at, submitted_at, confirmed_at, created_at, updated_at, created_by, updated_by)
SELECT pg_temp.uid(33, n), pg_temp.code('TS', confirmed_at, n), pg_temp.uid(32, n), CASE WHEN rev THEN 2 ELSE 1 END,
	snapshot, terms,
	CASE stage WHEN 2 THEN 'PENDING_BUYER_REVIEW' WHEN 3 THEN 'REVISION_REQUESTED' ELSE 'CONFIRMED' END,
	confirmed_at, pg_temp.later(confirmed_at, CASE WHEN rev THEN 36 ELSE 12 END),
	CASE WHEN stage >= 4 THEN pg_temp.later(confirmed_at, 48) END,
	confirmed_at, pg_temp.later(confirmed_at, CASE WHEN stage >= 4 THEN 48 WHEN stage = 3 THEN 24 ELSE 12 END), supplier_id,
	CASE WHEN stage = 2 THEN supplier_id ELSE buyer_id END
FROM seed_sheet
ON CONFLICT DO NOTHING;

INSERT INTO term_sheet_version (id, term_sheet_id, version_no, transaction_snapshot, additional_terms, change_reason, status,
                                submitted_by, created_at, created_by)
SELECT pg_temp.uid(34, s.n * 10 + v.no), pg_temp.uid(33, s.n), v.no, s.snapshot, s.terms,
	CASE WHEN v.no = 2 THEN 'Bổ sung tem mã lô và khung giờ nhận hàng theo yêu cầu của người mua.' END,
	CASE WHEN s.rev AND v.no = 1 THEN 'SUPERSEDED' WHEN s.stage >= 4 THEN 'CONFIRMED' ELSE 'SUBMITTED' END,
	s.supplier_id, pg_temp.later(s.confirmed_at, CASE v.no WHEN 1 THEN 12 ELSE 36 END), s.supplier_id
FROM seed_sheet s CROSS JOIN LATERAL generate_series(1, CASE WHEN s.rev THEN 2 ELSE 1 END) AS v (no)
ON CONFLICT DO NOTHING;

INSERT INTO term_sheet_review (id, term_sheet_version_id, term_sheet_id, reviewed_by, result, comment, reviewed_at, created_at, created_by)
SELECT pg_temp.uid(35, s.n * 10 + 1), pg_temp.uid(34, s.n * 10 + 1), pg_temp.uid(33, s.n), s.buyer_id, 'REVISION_REQUESTED',
	'Đề nghị bổ sung tem mã lô trên từng kiện và khung giờ nhận hàng.', pg_temp.later(s.confirmed_at, 24),
	pg_temp.later(s.confirmed_at, 24), s.buyer_id
FROM seed_sheet s WHERE s.rev OR s.stage = 3
ON CONFLICT DO NOTHING;
INSERT INTO term_sheet_review (id, term_sheet_version_id, term_sheet_id, reviewed_by, result, comment, reviewed_at, created_at, created_by)
SELECT pg_temp.uid(35, s.n * 10 + 2), pg_temp.uid(34, s.n * 10 + CASE WHEN s.rev THEN 2 ELSE 1 END), pg_temp.uid(33, s.n),
	s.buyer_id, 'CONFIRMED', 'Đồng ý với toàn bộ điều khoản.', pg_temp.later(s.confirmed_at, 48),
	pg_temp.later(s.confirmed_at, 48), s.buyer_id
FROM seed_sheet s WHERE s.stage >= 4
ON CONFLICT DO NOTHING;

INSERT INTO contract (id, code, term_sheet_version_id, term_sheet_id, trade_transaction_id, file_url, effective_date,
                      expiry_date, status, activated_at, created_at, updated_at, created_by)
SELECT pg_temp.uid(36, s.n), pg_temp.code('CT', s.confirmed_at, s.n), pg_temp.uid(34, s.n * 10 + CASE WHEN s.rev THEN 2 ELSE 1 END),
	pg_temp.uid(33, s.n), pg_temp.uid(32, s.n), '/api/trades/' || s.trade_code || '/contract',
	pg_temp.later(s.confirmed_at, 48)::date, (s.confirmed_at + interval '50 days')::date,
	CASE s.stage WHEN 4 THEN 'PENDING_REVIEW' WHEN 5 THEN 'PARTIALLY_SIGNED' ELSE 'ACTIVE' END,
	CASE WHEN s.stage >= 6 THEN pg_temp.later(s.confirmed_at, 72) END,
	pg_temp.later(s.confirmed_at, 48), pg_temp.later(s.confirmed_at, CASE WHEN s.stage >= 5 THEN 72 ELSE 48 END), s.buyer_id
FROM seed_sheet s WHERE s.stage >= 4
ON CONFLICT DO NOTHING;

INSERT INTO contract_signing (id, contract_id, party_role, signed_by, status, signed_at, confirmed_at, created_at, created_by)
SELECT pg_temp.uid(37, s.n * 10 + r.no), pg_temp.uid(36, s.n), r.role,
	CASE WHEN x.signed THEN CASE r.role WHEN 'BUYER' THEN s.buyer_id ELSE s.supplier_id END END,
	CASE WHEN x.signed THEN 'SIGNED' ELSE 'PENDING' END,
	CASE WHEN x.signed THEN pg_temp.later(s.confirmed_at, 68 + r.no * 2) END,
	CASE WHEN x.signed THEN pg_temp.later(s.confirmed_at, 68 + r.no * 2) END,
	pg_temp.later(s.confirmed_at, 48), s.buyer_id
FROM seed_sheet s
CROSS JOIN (VALUES (1, 'BUYER'), (2, 'SUPPLIER')) AS r (no, role)
-- đơn ở bước một bên đã ký: số chẵn là người bán ký, số lẻ là người mua ký
CROSS JOIN LATERAL (SELECT s.stage >= 6 OR (s.stage = 5 AND r.role = CASE WHEN s.n % 2 = 0 THEN 'SUPPLIER' ELSE 'BUYER' END) AS signed) x
WHERE s.stage >= 4
ON CONFLICT DO NOTHING;

INSERT INTO contract_amendment (id, code, contract_id, description, document_url, status, approved_at, created_at, updated_at, created_by, updated_by)
SELECT pg_temp.uid(38, x.no), pg_temp.code('CA', s.confirmed_at, x.no), pg_temp.uid(36, s.n), x.description,
	'seed/documents/amendment.pdf', x.status,
	CASE WHEN x.status = 'APPROVED' THEN pg_temp.later(s.confirmed_at, 120) END,
	pg_temp.later(s.confirmed_at, 96), pg_temp.later(s.confirmed_at, 120), s.buyer_id,
	CASE WHEN x.status <> 'PENDING_APPROVAL' THEN s.supplier_id END
FROM (
	SELECT n, stage, confirmed_at, buyer_id, supplier_id, (row_number() OVER (ORDER BY n))::int AS no
	FROM seed_sheet WHERE stage >= 6 AND (supplier_id = pg_temp.usr('S', 1) OR buyer_id = pg_temp.usr('B', 1))
) s
JOIN (VALUES
	(1, 'Lùi thời gian giao hàng thêm 2 ngày do mưa tại vùng trồng.', 'APPROVED'),
	(2, 'Đổi địa điểm nhận sang kho Bình Dương của bên mua.', 'REJECTED'),
	(3, 'Chia khối lượng giao làm hai chuyến.', 'PENDING_APPROVAL')) AS x (no, description, status) ON x.no = s.no
ON CONFLICT DO NOTHING;


-- =====================================================================================================================
-- @section  11. Vận chuyển, nghiệm thu và quyết toán
-- =====================================================================================================================

INSERT INTO logistics_partner (id, code, business_name, business_reg_no, business_address, description, contact_name,
                               contact_phone, contact_email, website, information_source, last_verified_at, status, created_at)
SELECT pg_temp.uid(39, n), 'LP-' || lpad(n::text, 4, '0'), name, '03' || lpad((50000000 + n * 7717)::text, 8, '0'), address,
	description, contact, '09' || lpad((80000000 + n * 3571)::text, 8, '0'), 'dieuphoi@lp' || n || '.farmora.local',
	'https://lp' || n || '.farmora.local', 'Thông tin do đối tác cung cấp, điều phối viên đã gọi xác nhận.',
	CASE WHEN status = 'PUBLISHED' THEN pg_temp.at(-20 - n) END, status, pg_temp.at(-200)
FROM (VALUES
	(1, 'Công ty TNHH Vận tải lạnh Kim Phát', '274 Phạm Văn Đồng, Thủ Đức, TP. Hồ Chí Minh', 'Xe lạnh 2-8°C chở trái cây tuyến miền Tây và Tây Nguyên.', 'Vũ Minh Toàn', 'PUBLISHED'),
	(2, 'Công ty CP Giao nhận Bến Nghé', '96 Nguyễn Tất Thành, Quận 4, TP. Hồ Chí Minh', 'Giao nhận nội địa và đưa hàng ra cảng.', 'Đỗ Ngọc Sơn', 'PUBLISHED'),
	(3, 'Hợp tác xã Vận tải Cao Nguyên', '12 Lê Duẩn, Buôn Ma Thuột, Đắk Lắk', 'Xe tải thùng kín chở cà phê, hồ tiêu và trái cây.', 'Y Bhăm', 'PUBLISHED'),
	(4, 'Công ty TNHH Đường thủy Cửu Long', '45 Trần Phú, Ninh Kiều, Cần Thơ', 'Sà lan và ghe chở lúa gạo đồng bằng sông Cửu Long.', 'Lâm Văn Út', 'PUBLISHED'),
	(5, 'Công ty TNHH Vận tải Bắc Nam Hòa Bình', '24 Trường Chinh, Đống Đa, Hà Nội', 'Tuyến Bắc - Nam, ghép hàng và nguyên chuyến.', 'Phạm Ngọc Hòa', 'PUBLISHED'),
	(6, 'Công ty TNHH Giao nhận Việt Thắng', '60 Hai Bà Trưng, Hải Châu, Đà Nẵng', 'Đang bổ sung giấy phép kinh doanh vận tải.', 'Hoàng Ngọc Thành', 'DRAFT'),
	(7, 'Công ty TNHH Vận tải Ngọc Lan', '127 Lý Thường Kiệt, Hoàn Kiếm, Hà Nội', 'Tạm ngừng nhận đơn để bảo trì đội xe.', 'Bùi Thanh Vinh', 'INACTIVE')
) AS p (n, name, address, description, contact, status)
ON CONFLICT DO NOTHING;

INSERT INTO logistics_service_capability (id, logistics_partner_id, transport_method, vehicle_capacity_range,
                                          is_temperature_controlled, description, created_at)
SELECT pg_temp.uid(40, n), pg_temp.uid(39, partner), method, capacity, cold, note, pg_temp.at(-200)
FROM (VALUES
	(1, 1, 'ROAD', '5-15 tấn', TRUE, 'Xe lạnh có giám sát nhiệt độ'), (2, 2, 'ROAD', '2-10 tấn', FALSE, 'Xe tải mui bạt'),
	(3, 2, 'MULTIMODAL', 'Container 20-40 feet', TRUE, 'Đường bộ kết hợp đường biển'), (4, 3, 'ROAD', '8-18 tấn', FALSE, 'Xe thùng kín'),
	(5, 4, 'WATERWAY', '100-300 tấn', FALSE, 'Sà lan chở hàng khô'), (6, 5, 'ROAD', '10-30 tấn', TRUE, 'Đầu kéo container lạnh'),
	(7, 5, 'RAIL', 'Toa hàng 30 tấn', FALSE, 'Ghép toa tuyến Bắc - Nam'), (8, 7, 'ROAD', '1-5 tấn', FALSE, 'Xe tải nhỏ nội thành')
) AS c (n, partner, method, capacity, cold, note)
ON CONFLICT DO NOTHING;

INSERT INTO capability_vehicle_type (logistics_service_capability_id, vehicle_type, created_at)
SELECT pg_temp.uid(40, n), vehicle, pg_temp.at(-200)
FROM (VALUES (1, 'REEFER_TRUCK'), (2, 'BOX_TRUCK'), (2, 'TARP_TRUCK'), (3, 'REEFER_CONTAINER'), (4, 'BOX_TRUCK'), (5, 'BARGE'),
	(6, 'REEFER_CONTAINER'), (7, 'RAIL_WAGON'), (8, 'BOX_TRUCK')) AS x (n, vehicle)
ON CONFLICT DO NOTHING;

INSERT INTO capability_cargo_category (logistics_service_capability_id, cargo_category, created_at)
SELECT pg_temp.uid(40, n), cargo, pg_temp.at(-200)
FROM (VALUES (1, 'FRESH_FRUIT'), (1, 'VEGETABLE'), (2, 'FRESH_FRUIT'), (2, 'DRY_GOODS'), (3, 'FRESH_FRUIT'), (4, 'DRY_GOODS'),
	(5, 'DRY_GOODS'), (6, 'FRESH_FRUIT'), (7, 'DRY_GOODS'), (8, 'VEGETABLE')) AS x (n, cargo)
ON CONFLICT DO NOTHING;

INSERT INTO capability_service_region (logistics_service_capability_id, province, created_at)
SELECT pg_temp.uid(40, n), province, pg_temp.at(-200)
FROM (VALUES (1, 'Ho Chi Minh City'), (1, 'Dong Thap'), (1, 'Dak Lak'), (2, 'Ho Chi Minh City'), (2, 'Dong Nai'),
	(3, 'Ho Chi Minh City'), (3, 'Hai Phong'), (4, 'Dak Lak'), (4, 'Gia Lai'), (4, 'Lam Dong'), (5, 'Can Tho'), (5, 'An Giang'),
	(6, 'Ha Noi'), (6, 'Ho Chi Minh City'), (7, 'Ha Noi'), (7, 'Nghe An'), (8, 'Ha Noi')) AS x (n, province)
ON CONFLICT DO NOTHING;

/** @temp seed_move  Đơn đã có hợp đồng hiệu lực: phương thức giao và các mốc vận chuyển. */
DROP TABLE IF EXISTS pg_temp.seed_move;
CREATE TEMP TABLE seed_move AS
SELECT s.n, s.stage, s.confirmed_at, s.buyer_id, s.supplier_id, t.supply_lot_id, t.quantity, t.agreed_price,
	lt.delivery_method, lt.delivery_address AS pickup, substr(t.delivery_terms, 10) AS dropoff,
	pg_temp.later(s.confirmed_at, 144) AS departed_at, pg_temp.later(s.confirmed_at, 168) AS arrived_at
FROM seed_sheet s
JOIN trade_transaction t ON t.id = pg_temp.uid(32, s.n)
JOIN supply_lot_terms lt ON lt.supply_lot_id = t.supply_lot_id
WHERE s.stage >= 6;

INSERT INTO transportation_plan (id, code, trade_transaction_id, supply_lot_id, responsible_party, cost_responsible_party,
                                 planned_quantity, quantity_unit_id, transport_method, pickup_location, delivery_location,
                                 planned_pickup_at, planned_delivery_at, vehicle_requirements, packaging_requirements, note,
                                 revision_comment, status, confirmed_by, confirmed_at, created_at, updated_at, created_by)
SELECT pg_temp.uid(41, n), pg_temp.code('TP', confirmed_at, n), pg_temp.uid(32, n), supply_lot_id,
	CASE delivery_method WHEN 'SUPPLIER_DELIVERY' THEN 'SUPPLIER' WHEN 'BUYER_PICKUP' THEN 'BUYER' ELSE 'THIRD_PARTY' END,
	CASE delivery_method WHEN 'SUPPLIER_DELIVERY' THEN 'SUPPLIER' WHEN 'BUYER_PICKUP' THEN 'BUYER' ELSE 'SHARED' END,
	quantity, 1, 'ROAD', pickup, dropoff,
	CASE WHEN stage = 6 THEN pg_temp.at(2, 6) ELSE departed_at END, CASE WHEN stage = 6 THEN pg_temp.at(3, 8) ELSE arrived_at END,
	'Xe thùng kín, sàn sạch, không chở chung hàng hóa chất.', 'Xếp tối đa 5 lớp, có thanh chắn.', 'Liên hệ kho trước giờ lấy hàng 2 tiếng.',
	NULL, CASE WHEN stage = 6 THEN 'PENDING_CONFIRMATION' ELSE 'CONFIRMED' END,
	CASE WHEN stage > 6 THEN buyer_id END, CASE WHEN stage > 6 THEN pg_temp.later(confirmed_at, 96) END,
	pg_temp.later(confirmed_at, 72), pg_temp.later(confirmed_at, 96), supplier_id
FROM seed_move
ON CONFLICT DO NOTHING;

INSERT INTO shipment_tracking (id, code, transportation_plan_id, trade_transaction_id, pickup_location, arrival_location,
                               transport_provider_name, vehicle_information, departed_at, estimated_arrival_at, arrived_at,
                               reported_arrived_quantity, departure_note, completion_note, status, created_at, created_by)
SELECT pg_temp.uid(42, m.n), pg_temp.code('SH', m.confirmed_at, m.n), pg_temp.uid(41, m.n), pg_temp.uid(32, m.n), m.pickup, m.dropoff,
	p.business_name, 'Xe tải 15 tấn, biển 51C-' || lpad((m.n * 1237 % 100000)::text, 5, '0'), m.departed_at,
	CASE WHEN m.stage = 7 THEN pg_temp.at(1, 10) ELSE m.arrived_at END, CASE WHEN m.stage >= 8 THEN m.arrived_at END,
	CASE WHEN m.stage >= 8 THEN m.quantity END, 'Đã niêm phong thùng xe.', CASE WHEN m.stage >= 8 THEN 'Đến nơi, niêm phong nguyên vẹn.' END,
	CASE WHEN m.stage >= 8 THEN 'ARRIVED' ELSE 'IN_TRANSIT' END, m.departed_at, m.supplier_id
FROM seed_move m JOIN logistics_partner p ON p.id = pg_temp.uid(39, 1 + m.n % 3)
WHERE m.stage >= 7
ON CONFLICT DO NOTHING;

INSERT INTO transportation_event (id, shipment_tracking_id, type, description, occurred_at, location_description, reported_by,
                                  created_at, created_by)
SELECT m.n * 10 + e.no, pg_temp.uid(42, m.n), e.type, e.description, m.departed_at + make_interval(mins => e.no * 40),
	CASE e.type WHEN 'DEPARTED' THEN m.pickup WHEN 'ARRIVED' THEN m.dropoff ELSE 'Quốc lộ 1A' END, m.supplier_id,
	m.departed_at + make_interval(mins => e.no * 40), m.supplier_id
FROM seed_move m
CROSS JOIN (VALUES (1, 'DEPARTED', 'Xe rời kho tập kết.'), (2, 'IN_TRANSIT', 'Đang trên đường, nhiệt độ thùng ổn định.'),
	(3, 'ARRIVED', 'Đã tới nơi nhận.')) AS e (no, type, description)
WHERE m.stage >= 7 AND (e.type <> 'ARRIVED' OR m.stage >= 8)
ON CONFLICT DO NOTHING;

/** @temp seed_trouble  Vài chuyến gặp sự cố: chuyến đang đi còn mở, chuyến đã tới thì đã xử lý. */
DROP TABLE IF EXISTS pg_temp.seed_trouble;
CREATE TEMP TABLE seed_trouble AS
SELECT (row_number() OVER (ORDER BY stage, n))::int AS no, m.*
FROM (SELECT * FROM seed_move WHERE stage = 7 OR (stage >= 8 AND n % 4 = 0)) m;

INSERT INTO transportation_incident (id, code, shipment_tracking_id, type, description, impact_level, status, reported_by,
                                     reported_at, assignee_id, resolved_at, resolution_note, created_at, created_by)
SELECT pg_temp.uid(43, no), pg_temp.code('IN', departed_at, no), pg_temp.uid(42, n),
	CASE WHEN no % 2 = 0 THEN 'VEHICLE_BREAKDOWN' ELSE 'DELIVERY_DELAY' END,
	CASE WHEN no % 2 = 0 THEN 'Xe hỏng lốp trên đèo, chờ thay.' ELSE 'Kẹt xe do ngập, dự kiến trễ 3 giờ.' END,
	CASE WHEN no % 2 = 0 THEN 'MEDIUM' ELSE 'LOW' END, CASE WHEN stage = 7 THEN 'OPEN' ELSE 'RESOLVED' END, supplier_id,
	departed_at + interval '2 hours', pg_temp.usr('C', 1), CASE WHEN stage >= 8 THEN departed_at + interval '6 hours' END,
	CASE WHEN stage >= 8 THEN 'Đã khắc phục, hàng tới nơi không hư hỏng.' END, departed_at + interval '2 hours', supplier_id
FROM seed_trouble
ON CONFLICT DO NOTHING;

INSERT INTO transportation_event (id, shipment_tracking_id, type, description, occurred_at, location_description, reported_by,
                                  created_at, created_by)
SELECT n * 10 + 4, pg_temp.uid(42, n), 'DELAYED', 'Chuyến hàng bị chậm, đã cập nhật giờ đến dự kiến.',
	departed_at + interval '2 hours', 'Quốc lộ 14', supplier_id, departed_at + interval '2 hours', supplier_id
FROM seed_trouble
ON CONFLICT DO NOTHING;

INSERT INTO incident_evidence (id, transportation_incident_id, file_name, file_url, file_type, description, uploaded_by,
                               uploaded_at, created_at, created_by)
SELECT pg_temp.uid(44, t.no), pg_temp.uid(43, t.no), f.file_name, f.file_url, 'IMAGE', 'Ảnh hiện trường', t.supplier_id,
	t.departed_at + interval '2 hours', t.departed_at + interval '2 hours', t.supplier_id
FROM seed_trouble t JOIN seed_file f ON f.key = 'transport/truck-' || (1 + t.no % 2)
ON CONFLICT DO NOTHING;

INSERT INTO acceptance_criteria (id, trade_transaction_id, category, name, expected_value, unit_id, is_mandatory,
                                 observed_value, is_passed, created_at, created_by)
SELECT pg_temp.uid(45, m.n * 10 + c.no), pg_temp.uid(32, m.n), c.category, c.name,
	CASE c.category WHEN 'QUANTITY' THEN m.quantity::text ELSE c.expected END,
	CASE c.category WHEN 'QUANTITY' THEN 1 END, TRUE,
	CASE WHEN m.stage >= 9 THEN CASE c.category
		WHEN 'QUANTITY' THEN CASE WHEN m.stage = 9 THEN round(m.quantity * 0.98)::text ELSE m.quantity::text END
		WHEN 'QUALITY' THEN CASE WHEN m.stage = 9 THEN '6%' ELSE '2%' END ELSE 'Nguyên vẹn' END END,
	CASE WHEN m.stage >= 9 THEN NOT (m.stage = 9 AND c.category = 'QUALITY') END,
	pg_temp.later(m.confirmed_at, 72), m.buyer_id
FROM seed_move m
CROSS JOIN (VALUES (1, 'QUANTITY', 'Khối lượng giao', NULL), (2, 'QUALITY', 'Tỷ lệ dập nát', 'Không quá 5%'),
	(3, 'PACKAGING', 'Bao bì', 'Nguyên vẹn, đủ tem mã lô')) AS c (no, category, name, expected)
ON CONFLICT DO NOTHING;

INSERT INTO delivery_record (id, code, shipment_tracking_id, trade_transaction_id, arrived_at, delivered_at, receiving_location,
                             received_by, receiver_name, delivered_quantity, quantity_unit_id, status, note, confirmed_at,
                             created_at, created_by)
SELECT pg_temp.uid(46, m.n), pg_temp.code('DR', m.arrived_at, m.n), pg_temp.uid(42, m.n), pg_temp.uid(32, m.n), m.arrived_at,
	m.arrived_at + interval '20 minutes', m.dropoff, m.buyer_id, u.first_name,
	CASE WHEN m.stage = 9 THEN round(m.quantity * 0.98) ELSE m.quantity END, 1,
	CASE WHEN m.stage = 8 THEN 'RECEIVED_PENDING_INSPECTION' WHEN m.stage = 9 THEN 'DISCREPANCY_PROCESSING' ELSE 'CONFIRMED' END,
	'Giao đủ số kiện theo phiếu xuất.', CASE WHEN m.stage >= 10 THEN m.arrived_at + interval '4 hours' END,
	m.arrived_at + interval '20 minutes', m.buyer_id
FROM seed_move m JOIN app_user u ON u.id = m.buyer_id
WHERE m.stage >= 8
ON CONFLICT DO NOTHING;

/** @temp seed_check  Kết quả nghiệm thu: đơn ở bước sai lệch, hoặc một số đơn hoàn tất, chỉ nhận một phần. */
DROP TABLE IF EXISTS pg_temp.seed_check;
CREATE TEMP TABLE seed_check AS
SELECT m.*, (stage = 9 OR (stage = 12 AND n % 4 = 0)) AS partial,
	CASE WHEN stage = 9 OR (stage = 12 AND n % 4 = 0) THEN round(quantity * 0.95) ELSE quantity END AS accepted
FROM seed_move m WHERE stage >= 9;

INSERT INTO acceptance_record (id, code, delivery_record_id, inspected_by, inspector_name, inspected_at, result,
                               accepted_quantity, rejected_quantity, quantity_unit_id, rejection_reason, inspection_note,
                               created_at, created_by)
SELECT pg_temp.uid(47, c.n), pg_temp.code('AC', c.arrived_at, c.n), pg_temp.uid(46, c.n), c.buyer_id, u.first_name,
	c.arrived_at + interval '3 hours', CASE WHEN c.partial THEN 'PARTIALLY_ACCEPTED' ELSE 'FULLY_ACCEPTED' END, c.accepted,
	CASE WHEN c.stage = 9 THEN round(c.quantity * 0.98) - c.accepted ELSE c.quantity - c.accepted END, 1,
	CASE WHEN c.partial THEN 'Một phần trái dập trong lúc vận chuyển.' END, 'Lấy mẫu ngẫu nhiên 5% số kiện.',
	c.arrived_at + interval '3 hours', c.buyer_id
FROM seed_check c JOIN app_user u ON u.id = c.buyer_id
ON CONFLICT DO NOTHING;

INSERT INTO delivery_discrepancy (id, code, acceptance_record_id, type, description, affected_quantity, quantity_unit_id,
                                  impact_level, proposed_resolution_type, supplier_response, agreed_resolution_type,
                                  resolution_note, status, reported_by, reported_at, resolved_at, created_at, created_by)
SELECT pg_temp.uid(48, c.n), pg_temp.code('DD', c.arrived_at, c.n), pg_temp.uid(47, c.n), 'QUALITY_DEFECT',
	'Trái dập, nứt vỏ vượt tỷ lệ cho phép.', c.quantity - c.accepted, 1, 'MEDIUM', 'PRICE_REDUCTION',
	'Đồng ý trừ tiền phần hàng lỗi.', CASE WHEN c.stage = 12 THEN 'PRICE_REDUCTION' END,
	CASE WHEN c.stage = 12 THEN 'Trừ giá trị phần hàng lỗi vào quyết toán.' END,
	CASE WHEN c.stage = 12 THEN 'RESOLVED' ELSE 'NEGOTIATING' END, c.buyer_id, c.arrived_at + interval '4 hours',
	CASE WHEN c.stage = 12 THEN c.arrived_at + interval '20 hours' END, c.arrived_at + interval '4 hours', c.buyer_id
FROM seed_check c WHERE c.partial
ON CONFLICT DO NOTHING;

/** @temp seed_proof  Chứng từ giao nhận: gắn với biên bản nhận, nghiệm thu hoặc sai lệch. */
DROP TABLE IF EXISTS pg_temp.seed_proof;
CREATE TEMP TABLE seed_proof (no int, target text, category text, file text, file_type text, description text, from_stage int, only_partial boolean);
INSERT INTO seed_proof VALUES
	(1, 'D', 'WEIGHT_SLIP', 'weight-slip', 'PDF', 'Phiếu cân tại nơi nhận', 8, FALSE),
	(2, 'D', 'HANDOVER_MINUTE', 'handover-minute', 'PDF', 'Biên bản giao nhận hai bên', 8, FALSE),
	(3, 'D', 'RECEIVING_PHOTO', 'warehouse/packing-1', 'IMAGE', 'Ảnh hàng lúc nhận', 8, FALSE),
	(4, 'A', 'INDEPENDENT_INSPECTION_REPORT', 'inspection-report', 'PDF', 'Biên bản kiểm tra chất lượng', 9, FALSE),
	(5, 'X', 'DEFECT_PHOTO', 'inspection/damaged-1', 'IMAGE', 'Ảnh hàng lỗi', 9, TRUE);

INSERT INTO delivery_evidence (id, delivery_record_id, acceptance_record_id, delivery_discrepancy_id, category, file_name,
                               file_url, file_type, description, uploaded_by, uploaded_at, created_at, created_by)
SELECT pg_temp.uid(49, m.n * 10 + p.no), CASE p.target WHEN 'D' THEN pg_temp.uid(46, m.n) END,
	CASE p.target WHEN 'A' THEN pg_temp.uid(47, m.n) END, CASE p.target WHEN 'X' THEN pg_temp.uid(48, m.n) END,
	p.category, f.file_name, f.file_url, p.file_type, p.description, m.buyer_id, m.arrived_at + interval '4 hours',
	m.arrived_at + interval '4 hours', m.buyer_id
FROM seed_move m
JOIN seed_proof p ON m.stage >= p.from_stage AND (NOT p.only_partial OR m.stage = 9 OR (m.stage = 12 AND m.n % 4 = 0))
JOIN seed_file f ON f.key = p.file
ON CONFLICT DO NOTHING;

/** @temp seed_adjust  Khoản cộng, trừ khi quyết toán. */
DROP TABLE IF EXISTS pg_temp.seed_adjust;
CREATE TEMP TABLE seed_adjust AS
SELECT n, 1 AS no, 'TRANSPORTATION_COST' AS type, 'ADDITION' AS direction, 1500000::numeric AS amount,
	'Phí vận chuyển người bán ứng trước' AS description, 'Hai bên chia phí xe theo điều khoản.' AS reason, stage
FROM seed_check WHERE delivery_method = 'THIRD_PARTY_LOGISTICS' OR n % 5 = 0
UNION ALL
SELECT n, 2, 'QUALITY_ADJUSTMENT', 'DEDUCTION', round((quantity - accepted) * agreed_price * 0.1), 'Giảm giá hàng không đạt hạng',
	'Một phần hàng nhận được xếp hạng thấp hơn.', stage
FROM seed_check WHERE partial;

INSERT INTO settlement (id, code, trade_transaction_id, total_accepted_quantity, unit_price, gross_amount, additional_charges,
                        total_deductions, amount, currency_unit_id, status, buyer_confirmed_at, supplier_confirmed_at,
                        created_at, updated_at, created_by)
SELECT pg_temp.uid(50, c.n), pg_temp.code('ST', c.arrived_at, c.n), pg_temp.uid(32, c.n), c.accepted, c.agreed_price,
	c.accepted * c.agreed_price, a.plus, a.minus, c.accepted * c.agreed_price + a.plus - a.minus, 6,
	CASE WHEN c.stage = 9 THEN 'DRAFT' WHEN c.stage = 10 THEN 'PENDING_CONFIRMATION' ELSE 'CONFIRMED' END,
	CASE WHEN c.stage >= 11 THEN pg_temp.later(c.arrived_at, 30) END, CASE WHEN c.stage >= 10 THEN pg_temp.later(c.arrived_at, 24) END,
	pg_temp.later(c.arrived_at, 20), pg_temp.later(c.arrived_at, 30), c.supplier_id
FROM seed_check c
CROSS JOIN LATERAL (
	SELECT COALESCE(SUM(amount) FILTER (WHERE direction = 'ADDITION'), 0) AS plus,
		COALESCE(SUM(amount) FILTER (WHERE direction = 'DEDUCTION'), 0) AS minus
	FROM seed_adjust x WHERE x.n = c.n
) a
ON CONFLICT DO NOTHING;

INSERT INTO settlement_adjustment (id, settlement_id, delivery_discrepancy_id, type, direction, amount, description, reason,
                                   is_buyer_agreed, is_supplier_agreed, created_at)
SELECT pg_temp.uid(51, x.n * 10 + x.no), pg_temp.uid(50, x.n), CASE WHEN x.type = 'QUALITY_ADJUSTMENT' THEN pg_temp.uid(48, x.n) END,
	x.type, x.direction, x.amount, x.description, x.reason, x.stage >= 11, x.stage >= 10, s.created_at
FROM seed_adjust x JOIN settlement s ON s.id = pg_temp.uid(50, x.n)
ON CONFLICT DO NOTHING;

/** @temp seed_due  Nghĩa vụ thanh toán theo từng đợt; paid là số người bán đã xác nhận nhận được. */
DROP TABLE IF EXISTS pg_temp.seed_due;
CREATE TEMP TABLE seed_due AS
SELECT c.n * 10 + i.no AS id, c.n, i.no, c.stage, c.buyer_id, c.supplier_id, c.arrived_at, i.days,
	CASE WHEN i.parts = 1 THEN s.amount WHEN i.no = 1 THEN round(s.amount * 0.3) ELSE s.amount - round(s.amount * 0.3) END AS amount,
	CASE WHEN c.stage = 12 THEN 'PAID' WHEN i.no = 1 AND i.parts = 2 THEN 'PAID' WHEN i.parts = 1 THEN 'PARTIALLY_PAID' ELSE 'PENDING' END AS status
FROM seed_check c
JOIN settlement s ON s.id = pg_temp.uid(50, c.n)
CROSS JOIN LATERAL (
	SELECT * FROM (VALUES (1, 1, 7), (2, 1, 3), (2, 2, 10)) AS v (parts, no, days) WHERE v.parts = CASE WHEN c.n % 3 = 0 THEN 2 ELSE 1 END
) i
WHERE c.stage >= 11;

INSERT INTO payment_obligation (id, code, settlement_id, installment_no, payer_id, payee_id, amount, currency_unit_id, method,
                                due_date, terms, paid_amount, outstanding_amount, status, created_at, created_by)
SELECT pg_temp.uid(52, id), pg_temp.code('PO', arrived_at, id), pg_temp.uid(50, n), no, buyer_id, supplier_id, amount, 6,
	'BANK_TRANSFER', (arrived_at + make_interval(days => days))::date, 'Chuyển khoản, ghi mã đơn hàng trong nội dung.',
	x.paid, amount - x.paid, status, pg_temp.later(arrived_at, 31), supplier_id
FROM seed_due d
CROSS JOIN LATERAL (SELECT CASE d.status WHEN 'PAID' THEN d.amount WHEN 'PARTIALLY_PAID' THEN round(d.amount * 0.5) ELSE 0 END AS paid) x
ON CONFLICT DO NOTHING;

INSERT INTO payment_record (id, code, payment_obligation_id, amount, paid_at, method, reference_no, note, reported_by,
                            confirmed_by, confirmed_at, status, created_at, created_by)
SELECT pg_temp.uid(53, d.id * 10 + r.no), pg_temp.code('PM', d.arrived_at, d.id * 10 + r.no), pg_temp.uid(52, d.id), r.amount,
	pg_temp.later(d.arrived_at, 40 + r.no * 5), 'BANK_TRANSFER', 'FT' || lpad((d.id * 7919 + r.no)::text, 10, '0'),
	'Người mua báo đã chuyển khoản.', d.buyer_id, CASE WHEN r.status = 'CONFIRMED' THEN d.supplier_id END,
	CASE WHEN r.status = 'CONFIRMED' THEN pg_temp.later(d.arrived_at, 48) END, r.status, pg_temp.later(d.arrived_at, 40), d.buyer_id
FROM seed_due d
CROSS JOIN LATERAL (
	SELECT 1 AS no, d.amount AS amount, 'CONFIRMED' AS status WHERE d.status = 'PAID'
	UNION ALL SELECT 1, round(d.amount * 0.5), 'CONFIRMED' WHERE d.status = 'PARTIALLY_PAID'
	UNION ALL SELECT 2, d.amount - round(d.amount * 0.5), 'PENDING_VERIFICATION' WHERE d.status = 'PARTIALLY_PAID'
) r
ON CONFLICT DO NOTHING;

INSERT INTO payment_evidence (id, payment_record_id, file_name, file_url, file_type, description, uploaded_by, uploaded_at,
                              created_at, created_by)
SELECT pg_temp.uid(54, d.id * 10 + r.no), pg_temp.uid(53, d.id * 10 + r.no), f.file_name, f.file_url, 'PDF',
	'Ủy nhiệm chi của ngân hàng', d.buyer_id, pg_temp.later(d.arrived_at, 40), pg_temp.later(d.arrived_at, 40), d.buyer_id
FROM seed_due d
CROSS JOIN (VALUES (1), (2)) AS r (no)
JOIN seed_file f ON f.key = 'payment-receipt'
WHERE EXISTS (SELECT 1 FROM payment_record p WHERE p.id = pg_temp.uid(53, d.id * 10 + r.no))
ON CONFLICT DO NOTHING;


-- =====================================================================================================================
-- @section  12. Nội dung website, thông báo chung, quy tắc vận hành và thông báo cá nhân
-- =====================================================================================================================

-- không đè lên chữ của trang chủ (trang đó đã có bản dịch hai ngôn ngữ); chỉ lưu thông tin liên hệ hỗ trợ
INSERT INTO site_content (content_key, content_value, updated_at, updated_by) VALUES
	('support.hotline', '1900 636 525', pg_temp.at(-60), 'tien.admin@farmora.local'),
	('support.email', 'hotro@farmora.local', pg_temp.at(-60), 'tien.admin@farmora.local'),
	('support.workingHours', 'Thứ Hai đến thứ Bảy, 07:30 - 17:30', pg_temp.at(-60), 'tien.admin@farmora.local')
ON CONFLICT DO NOTHING;

INSERT INTO announcement (id, message, tone, audiences, starts_at, ends_at, active, created_at, updated_at, updated_by) VALUES
	(1, 'Đang vào chính vụ sầu riêng Tây Nguyên: kiểm tra lịch giao và mã số vùng trồng trước khi công bố lô.', 'INFO',
	 'SUPPLIER,BUYER', pg_temp.at(-5), pg_temp.at(25), TRUE, pg_temp.at(-5), pg_temp.at(-5), 'tien.admin@farmora.local'),
	(2, 'Mưa lớn tại Tây Nguyên, các chuyến qua Quốc lộ 14 có thể trễ vài giờ.', 'WARNING',
	 'SUPPLIER,BUYER,COORDINATOR', pg_temp.at(-2), pg_temp.at(5), TRUE, pg_temp.at(-2), pg_temp.at(-2), 'tien.admin@farmora.local'),
	(3, 'Có hồ sơ xác minh đang chờ quá thời hạn xử lý, đề nghị điều phối viên ưu tiên.', 'URGENT',
	 'COORDINATOR', pg_temp.at(-1), pg_temp.at(6), TRUE, pg_temp.at(-1), pg_temp.at(-1), 'tien.admin@farmora.local'),
	(4, 'Farmora mở đăng ký cho vụ trái cây Tết. Đăng lô sớm để người mua đặt trước.', 'INFO',
	 'PUBLIC', pg_temp.at(-10), pg_temp.at(30), TRUE, pg_temp.at(-10), pg_temp.at(-10), 'tien.admin@farmora.local'),
	(5, 'Bảo trì hệ thống đã hoàn tất, các phiên khớp lệnh chạy lại bình thường.', 'INFO',
	 'SUPPLIER,BUYER', pg_temp.at(-40), pg_temp.at(-38), FALSE, pg_temp.at(-40), pg_temp.at(-38), 'tien.admin@farmora.local')
ON CONFLICT DO NOTHING;

INSERT INTO platform_setting (setting_key, setting_value, updated_at, updated_by) VALUES
	('sessionCutoffMinutes', 10, pg_temp.at(-60), 'tien.admin@farmora.local'),
	('acceptanceWindowHours', 24, pg_temp.at(-60), 'tien.admin@farmora.local'),
	('maxEvidenceFileSizeMb', 15, pg_temp.at(-60), 'tien.admin@farmora.local')
ON CONFLICT DO NOTHING;

/** @temp seed_note  Thông báo cá nhân suy ra từ đơn hàng, hồ sơ và phiên đấu giá ở trên. */
DROP TABLE IF EXISTS pg_temp.seed_note;
CREATE TEMP TABLE seed_note (recipient_id varchar, title text, body text, link text, moment timestamptz);

INSERT INTO seed_note
SELECT side.id, 'Đơn hàng ' || t.code || ' đã hình thành', 'Khối lượng ' || round(t.quantity) || ' kg, giá ' || round(t.agreed_price) || ' đ/kg.',
	side.prefix || t.code, t.confirmed_at
FROM trade_transaction t
CROSS JOIN LATERAL (VALUES (t.buyer_id, '/buyer/transactions/'), (t.supplier_id, '/supplier/transactions/')) AS side (id, prefix)
WHERE t.id IN (SELECT pg_temp.uid(32, n) FROM seed_deal);

INSERT INTO seed_note
SELECT p.owner_id,
	'Hồ sơ "' || p.name || '" ' || CASE p.status WHEN 'VERIFIED' THEN 'đã được duyệt' WHEN 'REJECTED' THEN 'bị từ chối' ELSE 'cần bổ sung' END,
	p.decision_note, CASE p.owner_role WHEN 'SUPPLIER' THEN '/supplier/verification' ELSE '/buyer/company' END, p.decided_at
FROM verification_profile p
WHERE p.decided_at IS NOT NULL AND p.created_by IN (SELECT id FROM seed_account);

INSERT INTO seed_note
SELECT a.supplier_id, a.code || ' đã kết thúc', 'Chọn người thắng và khối lượng phân bổ.', '/supplier/auctions/' || a.code, a.ended_at
FROM auction a WHERE a.status = 'ENDED' AND a.id IN (SELECT pg_temp.uid(16, n) FROM seed_auction);

INSERT INTO seed_note
SELECT x.buyer_id, 'Bạn được phân bổ trong ' || a.code, 'Xác nhận trước hạn để giữ phần hàng.', '/buyer/auctions/' || a.code, x.created_at
FROM auction_allocation x JOIN auction a ON a.id = x.auction_id
WHERE x.status = 'PENDING_CONFIRMATION' AND x.id IN (SELECT pg_temp.uid(18, n) FROM seed_bid);

INSERT INTO seed_note
SELECT p.supplier_id, 'Đề xuất của bạn được chọn cho ' || d.code, 'Xác nhận phân bổ để lập đơn hàng.', '/supplier/demands/' || d.code, x.created_at
FROM award_allocation x
JOIN supplier_proposal p ON p.id = x.supplier_proposal_id
JOIN demand d ON d.id = p.demand_id
WHERE x.status = 'PENDING_SUPPLIER_CONFIRMATION' AND x.id IN (SELECT pg_temp.uid(27, n) FROM seed_proposal);

INSERT INTO notification (id, recipient_id, title, body, link, read_at, created_at)
SELECT no, recipient_id, left(title, 200), body, link, CASE WHEN moment < now() - interval '10 days' THEN moment + interval '2 hours' END, moment
FROM (SELECT (row_number() OVER (ORDER BY moment, recipient_id, title))::int AS no, * FROM seed_note) x
ON CONFLICT DO NOTHING;


-- =====================================================================================================================
-- @section  13. Đưa các bộ đếm vượt qua khóa đã dùng, để bản ghi tạo trong ứng dụng không trùng mã
-- =====================================================================================================================

SELECT setval(pg_get_serial_sequence('verification_event', 'id'), (SELECT max(id) FROM verification_event));
SELECT setval(pg_get_serial_sequence('production_plan_change', 'id'), (SELECT max(id) FROM production_plan_change));
SELECT setval(pg_get_serial_sequence('supply_lot_quantity_event', 'id'), (SELECT max(id) FROM supply_lot_quantity_event));
SELECT setval(pg_get_serial_sequence('bid_history', 'id'), (SELECT max(id) FROM bid_history));
SELECT setval(pg_get_serial_sequence('order_history', 'id'), (SELECT max(id) FROM order_history));
SELECT setval(pg_get_serial_sequence('transportation_event', 'id'), (SELECT max(id) FROM transportation_event));
SELECT setval(pg_get_serial_sequence('notification', 'id'), (SELECT max(id) FROM notification));
SELECT setval(pg_get_serial_sequence('announcement', 'id'), (SELECT max(id) FROM announcement));

-- mã dạng PREFIX-năm-số: bộ đếm bắt đầu từ 10001 nên không chạm vào các mã đã ghi ở trên
SELECT setval(s::regclass, 10000)
FROM unnest(ARRAY['production_area_code_seq', 'production_plan_code_seq', 'supply_lot_code_seq', 'demand_code_seq',
	'supplier_proposal_code_seq', 'auction_code_seq', 'trade_order_code_seq', 'match_result_code_seq',
	'trade_transaction_code_seq', 'term_sheet_code_seq', 'contract_code_seq', 'contract_amendment_code_seq',
	'transportation_plan_code_seq', 'shipment_tracking_code_seq', 'transportation_incident_code_seq', 'delivery_record_code_seq',
	'acceptance_record_code_seq', 'delivery_discrepancy_code_seq', 'settlement_code_seq', 'payment_obligation_code_seq',
	'payment_record_code_seq']) AS s
WHERE (SELECT last_value FROM pg_sequences q WHERE q.sequencename = s) IS NULL
   OR (SELECT last_value FROM pg_sequences q WHERE q.sequencename = s) < 10000;
