package com.agrisupply.platform.service;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

import com.agrisupply.platform.dto.TradeDtos.Acceptance;
import com.agrisupply.platform.dto.TradeDtos.AdditionalTerms;
import com.agrisupply.platform.dto.TradeDtos.Inspection;
import com.agrisupply.platform.dto.TradeDtos.Instalment;
import com.agrisupply.platform.dto.TradeDtos.OtherTerms;
import com.agrisupply.platform.dto.TradeDtos.Packaging;
import com.agrisupply.platform.dto.TradeDtos.Rejection;
import com.agrisupply.platform.dto.TradeDtos.SettlementTerms;
import com.agrisupply.platform.dto.TradeDtos.Storage;
import com.agrisupply.platform.dto.TradeDtos.TransactionSnapshot;
import com.agrisupply.platform.dto.TradeDtos.Transportation;
import com.agrisupply.platform.repository.TermSheetRepository.Source;

/** What a new term sheet starts with, taken from the order, the lot and the chosen proposal. The supplier edits it. */
public final class TermSheetDefaults {

    private static final Map<String, String> PACKAGING = Map.of("CARTON", "Thùng carton", "CRATE", "Sọt, két nhựa",
            "BAG", "Bao, túi", "BASKET", "Giỏ, sọt", "BULK", "Hàng xá, không đóng gói", "OTHER", "Khác");

    private TermSheetDefaults() {
    }

    public static TransactionSnapshot snapshot(Source source) {
        return new TransactionSnapshot(source.transactionCode(), source.sourceMechanism(), source.sourceCode(),
                source.confirmedAt(), source.buyerName(), source.supplierName(), source.lotCode(), source.crop(),
                source.variety(), source.quantity(), source.quantityUnit(), source.price(), source.priceUnit(),
                source.currency() == null ? "VND" : source.currency(), source.total(), text(source.qualityTerms()),
                source.deliveryTerms());
    }

    public static AdditionalTerms terms(Source source, BigDecimal tolerancePercent, int acceptanceHours) {
        String method = source.deliveryMethod();
        String paidBy = "SUPPLIER_DELIVERY".equals(method) ? "SUPPLIER" : "BUYER_PICKUP".equals(method) ? "BUYER" : null;
        List<String> criteria = Arrays.stream(text(source.qualityTerms()).split("[\\n;]+")).map(String::strip)
                .filter(line -> !line.isEmpty()).toList();
        return new AdditionalTerms(
                new Packaging(text(source.packagingSpec()), PACKAGING.getOrDefault(text(source.packagingType()), ""), "", ""),
                new Storage(source.storageTemperature() == null ? "Nhiệt độ thường, tránh nắng" : source.storageTemperature(), "",
                        source.storageCondition() == null ? "Giữ nơi khô, thoáng cho tới khi giao" : source.storageCondition()),
                new Transportation(text(source.deliveryLocation()), source.deliveryDate(), source.deliveryDate(), method, paidBy, ""),
                new Inspection("Quan sát và lấy mẫu ngẫu nhiên 5 kiện", "Khi hàng tới, tại nơi nhận của bên mua", ""),
                new Acceptance(criteria.isEmpty() ? List.of("Đúng chủng loại và hạng chất lượng đã thỏa thuận") : criteria,
                        tolerancePercent, "Trong " + acceptanceHours + " giờ sau khi nhận hàng"),
                new Rejection("Phần hàng dập, thối hoặc không đạt tiêu chí nghiệm thu",
                        "Bên mua lập biên bản kèm ảnh, hai bên thống nhất cách xử lý trong 24 giờ"),
                new SettlementTerms("Chuyển khoản ngân hàng",
                        List.of(new Instalment("Thanh toán một lần", BigDecimal.valueOf(100), 7)),
                        "Biên bản giao nhận, phiếu cân, hóa đơn"),
                new OtherTerms("", "", ""));
    }

    private static String text(String value) {
        return value == null ? "" : value;
    }
}
