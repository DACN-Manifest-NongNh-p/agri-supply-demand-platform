package com.agrisupply.platform.service;

import static com.agrisupply.platform.service.VerificationFixtures.signedIn;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.agrisupply.platform.exception.ValidationFailedException;
import com.agrisupply.platform.repository.TermSheetRepository;
import com.agrisupply.platform.repository.TermSheetRepository.SheetRow;
import com.agrisupply.platform.repository.TermSheetRepository.VersionRow;
import com.agrisupply.platform.repository.TradeRepository;
import com.agrisupply.platform.repository.TradeRepository.TradeRow;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;

class TermSheetServiceTest {

    private static final String COMPLETE = """
            {"packaging": {"specification": "Thùng 10 kg", "material": "Carton"},
             "storage": {"temperature": "12 °C", "preHandoverRequirement": "Nơi khô"},
             "transportation": {"deliveryLocation": "Kho A", "deliveryFrom": "2027-01-10", "deliveryTo": "2027-01-12",
                                "deliveryMethod": "BUYER_PICKUP", "transportCostBy": "BUYER"},
             "inspection": {"method": "Lấy mẫu", "timingAndLocation": "Khi nhận"},
             "acceptance": {"criteria": ["Đúng hạng"], "tolerancePercent": 2, "acceptanceWindow": "24 giờ"},
             "rejection": {"conditions": "Dập thối", "handlingProcedure": "Lập biên bản"},
             "settlement": {"paymentMethod": "Chuyển khoản", "instalments": [{"label": "Một lần", "percent": 100, "dueDays": 7}]}}""";

    private final TradeRepository trades = mock(TradeRepository.class);
    private final TermSheetRepository repo = mock(TermSheetRepository.class);
    private final PlatformRuleService rules = mock(PlatformRuleService.class);
    private final NotificationService notices = mock(NotificationService.class);
    private final TradeRow trade = mock(TradeRow.class);
    private final UUID sheetId = UUID.randomUUID();
    private final TermSheetService service = new TermSheetService(signedIn("b1"), trades, repo, mock(ContractService.class),
            rules, notices, new TermsJson(new ObjectMapper().registerModule(new JavaTimeModule())));

    @BeforeEach
    void order() {
        when(rules.value(any())).thenReturn(BigDecimal.valueOf(48));
        when(trade.id()).thenReturn(UUID.randomUUID());
        when(trade.code()).thenReturn("TX-1");
        when(trade.buyerId()).thenReturn("b1");
        when(trade.supplierId()).thenReturn("s1");
        when(trades.trade("TX-1")).thenReturn(Optional.of(trade));
    }

    /** The draft on term_sheet differs from the version that was sent. */
    private void sheet(String status, int currentVersion) {
        SheetRow row = new SheetRow(sheetId, "TS-1", currentVersion, status,
                "{\"confirmedAt\": 1797598800000, \"transactionCode\": \"TX-1\"}", "{\"otherTerms\": {\"notes\": \"draft\"}}",
                null, null);
        when(repo.find(trade.id())).thenReturn(Optional.of(row));
        when(repo.lock(trade.id())).thenReturn(Optional.of(row));
    }

    @Test
    void theBuyerReadsTheSentVersionNeverTheDraft() {
        sheet("REVISION_REQUESTED", 1);
        when(repo.versions(sheetId)).thenReturn(List.of(new VersionRow(UUID.randomUUID(), 1, null,
                "{\"transportation\": {\"deliveryMethod\": \"AGREED_CARRIER\"}, \"otherTerms\": {\"notes\": \"sent\"}}",
                null, Instant.now(), "REVISION_REQUESTED", "Đổi ngày giao", Instant.now())));

        var view = service.get(null, "TX-1");

        assertThat(view.terms().otherTerms().notes()).isEqualTo("sent");
        assertThat(view.terms().transportation().deliveryMethod()).isEqualTo("THIRD_PARTY_LOGISTICS");
        assertThat(view.transaction().confirmedAt()).isEqualTo(Instant.ofEpochMilli(1797598800000L));
        assertThat(view.revisionRounds()).isEqualTo(1);
        assertThat(view.lastComment()).isEqualTo("Đổi ngày giao");
    }

    @Test
    void termsAreEmptyUntilAVersionIsSent() {
        sheet("PENDING_SUPPLIER_INPUT", 0);

        assertThat(service.get(null, "TX-1").terms()).isNull();
    }

    @Test
    void theSupplierSendsTheDraftAsTheNextVersion() {
        when(trade.buyerId()).thenReturn("s1");
        when(trade.supplierId()).thenReturn("b1");
        SheetRow row = new SheetRow(sheetId, "TS-1", 1, "REVISION_REQUESTED", "{}", COMPLETE, null, null);
        when(repo.find(trade.id())).thenReturn(Optional.of(row));
        when(repo.lock(trade.id())).thenReturn(Optional.of(row));

        Throwable silent = catchThrowable(() -> service.submit(null, "TX-1", " "));
        service.submit(null, "TX-1", "Giảm dung sai còn 2%");

        assertThat(((ValidationFailedException) silent).getErrors()).containsOnlyKeys("changeReason");
        verify(repo).addVersion(eq(sheetId), eq(2), eq("{}"), any(), eq("Giảm dung sai còn 2%"), eq("b1"));
        verify(repo).markSubmitted(sheetId, 2, "b1");
    }

    @Test
    void anUnfinishedDraftCannotBeSentAndTheBuyerCannotWriteOne() {
        sheet("PENDING_SUPPLIER_INPUT", 0);

        Throwable asBuyer = catchThrowable(() -> service.submit(null, "TX-1", null));
        when(trade.buyerId()).thenReturn("s1");
        when(trade.supplierId()).thenReturn("b1");
        Throwable unfinished = catchThrowable(() -> service.submit(null, "TX-1", null));

        assertThat(asBuyer).hasMessageContaining("not found");
        assertThat(((ValidationFailedException) unfinished).getErrors())
                .containsKeys("packaging.specification", "transportation.deliveryWindow", "settlement.instalments");
        verify(repo, never()).addVersion(any(), anyInt(), any(), any(), any(), any());
    }

    @Test
    void askingForAChangeNeedsACommentAndTermsThatWaitForTheBuyer() {
        sheet("PENDING_BUYER_REVIEW", 1);

        Throwable blank = catchThrowable(() -> service.requestRevision(null, "TX-1", "  "));

        assertThat(blank).isInstanceOf(ValidationFailedException.class);
        assertThat(((ValidationFailedException) blank).getErrors()).containsKey("comment");
        sheet("CONFIRMED", 1);
        assertThat(catchThrowable(() -> service.requestRevision(null, "TX-1", "Đổi dung sai")))
                .hasMessageContaining("not waiting for you");
        verify(repo, never()).setStatus(any(), any(), any());
    }
}
