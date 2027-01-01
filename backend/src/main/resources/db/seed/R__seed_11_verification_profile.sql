-- =====================================================================================================================
-- Farmora seed 11: Hồ sơ xác minh (tên, phiên bản) suy ra từ trạng thái của seed 03.
-- =====================================================================================================================
-- Viết tay; seed được nạp sau mọi migration nên gọi lại hàm của V2__verification_profile.sql. Chạy lại không tạo dòng trùng.

SELECT backfill_verification_profile();
