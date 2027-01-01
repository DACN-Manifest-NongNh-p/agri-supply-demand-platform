package com.agrisupply.platform.repository;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** The questions asked before legal details of a verified account may change. */
class OpenCommitmentsRepositoryTest extends RepositoryTestDatabase {

    @Test
    void anAccountWithoutTradesHasNothingOpen() {
        assertThat(new BuyerRepository(jdbc).hasOpenCommitments("b1")).isFalse();
        assertThat(new SupplyLotRepository(jdbc).reservedOfSupplier("s1")).isZero();
    }

    @Test
    void aPublishedDemandIsOpenAndADraftIsNot() {
        sql("INSERT INTO demand (code, buyer_id, delivery_from, delivery_to, delivery_location, status)"
                + " VALUES ('D-1', 'b1', CURRENT_DATE, CURRENT_DATE, 'Kho 1', 'DRAFT')");
        assertThat(new BuyerRepository(jdbc).hasOpenCommitments("b1")).isFalse();

        sql("UPDATE demand SET status = 'PUBLISHED' WHERE buyer_id = 'b1'");
        assertThat(new BuyerRepository(jdbc).hasOpenCommitments("b1")).isTrue();
        assertThat(new BuyerRepository(jdbc).hasOpenCommitments("b2")).isFalse();
    }
}
