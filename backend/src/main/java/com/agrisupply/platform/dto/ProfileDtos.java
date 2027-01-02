package com.agrisupply.platform.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/** The caller's own profile (USR-01) and what others see of a supplier or buyer (USR-02). */
public final class ProfileDtos {

    private ProfileDtos() {
    }

    // ── USR-01 ─────────────────────────────────────────────────────────────

    /** The sign-in account, read-only here: Keycloak owns it. */
    public record AccountBlockView(String userId, String username, String loginEmail, boolean emailVerified,
                                   String primaryRole, Instant memberSince, String avatarUrl) {
    }

    /** What verification checks, read-only here; null for coordinators and admins. */
    public record VerifiedLegalBlockView(String verificationStatus, Instant verifiedAt, String entityType, String legalName,
                                         String representative, String maskedIdentityDocNo, String taxCode,
                                         String registeredAddress, String verificationPath) {
    }

    /** What the owner changes directly; only the fields of their role are filled. */
    public record OperatingBlockView(String firstName, String lastName, String phone, String contactName, String contactPhone,
                                     String contactEmail, String businessPhone, String businessEmail, String industry,
                                     String website, String expectedPurchaseVolume, String businessDescription) {
    }

    /** Areas a supplier declared (rejected ones left out); null for the other roles. */
    public record SupplierAreasSummaryView(int totalAreas, int verifiedAreas, BigDecimal totalAreaHa) {
    }

    public record PersonalProfileView(AccountBlockView account, VerifiedLegalBlockView legal, OperatingBlockView operating,
                                      SupplierAreasSummaryView areasSummary) {
    }

    /** Fields outside the caller's role are ignored. */
    public record PersonalProfileUpdateRequest(String firstName, String lastName, String phone, String contactName,
                                               String contactPhone, String contactEmail, String businessPhone,
                                               String businessEmail, String industry, String website,
                                               String expectedPurchaseVolume, String businessDescription) {
    }

    public record AvatarView(String avatarUrl) {
    }

    // ── USR-02 ─────────────────────────────────────────────────────────────

    /**
     * The hover card and the head of the public profile. displayName is null when the person gave no name.
     * staffVisibleStatus is for coordinators and admins only; unlockedPhone only when contactUnlocked.
     */
    public record UserCardView(String userId, String role, String displayName, String avatarUrl, String entityType,
                               String province, Instant memberSince, boolean identityVerified, String staffVisibleStatus,
                               int verifiedAreaCount, int totalAreaCount, int openLotCount, int openDemandCount,
                               int confirmedTradeCount, boolean contactUnlocked, String unlockedPhone) {
    }

    public record UnlockedContactView(String contactName, String contactPhone, String contactEmail, String address,
                                      String taxCode) {
    }

    /** A production area without its street address or map position. */
    public record PublicAreaItemView(String areaCode, String name, String ward, String province, BigDecimal totalAreaHa,
                                     boolean originVerified, String verifiedPuc) {
    }

    public record PublicLotItemView(String lotCode, String productName, String productNameVi, String varietyName,
                                    String gradeName, BigDecimal availableQuantity, String unit, LocalDate availableFrom,
                                    LocalDate availableTo, boolean originVerified) {
    }

    /** The first item of the demand, and how many items it has. */
    public record PublicDemandItemView(String demandCode, String title, String productName, String productNameVi,
                                       String varietyName, BigDecimal quantity, String unit, int itemCount,
                                       Instant submissionDueAt) {
    }

    /** A trade between the viewer and the profile's owner. */
    public record SharedTradeItemView(String transactionCode, String productName, String productNameVi, BigDecimal quantity,
                                      String unit, BigDecimal agreedPrice, String contractStatus, Instant confirmedAt) {
    }

    public record UserPublicProfileView(UserCardView card, boolean selfPreview, Boolean accountEnabled, Instant verifiedAt,
                                        String industry, String businessDescription, String website,
                                        String expectedPurchaseVolume, UnlockedContactView contact,
                                        List<PublicAreaItemView> areas, List<PublicLotItemView> openLots,
                                        List<PublicDemandItemView> openDemands, List<SharedTradeItemView> sharedTrades) {
    }
}
