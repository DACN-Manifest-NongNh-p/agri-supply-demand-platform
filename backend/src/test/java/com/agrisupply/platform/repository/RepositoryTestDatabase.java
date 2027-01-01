package com.agrisupply.platform.repository;

import java.sql.Connection;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;

/**
 * Runs SQL against a real, EMPTY PostgreSQL database; skipped unless FARMORA_TEST_DB_URL names one:
 * docker run --rm -e POSTGRES_PASSWORD=test -p 55433:5432 postgres:16-alpine
 * FARMORA_TEST_DB_URL="jdbc:postgresql://localhost:55433/postgres?user=postgres&password=test" mvn test
 *
 * The schema comes from db/migration, without the sample data. Each test runs in a transaction that is rolled back.
 * Foreign keys are off inside it, so a test only inserts the rows it is about; every CHECK still applies.
 */
@EnabledIfEnvironmentVariable(named = "FARMORA_TEST_DB_URL", matches = ".+")
abstract class RepositoryTestDatabase {

    private Connection connection;
    protected NamedParameterJdbcTemplate jdbc;

    @BeforeEach
    void begin() throws Exception {
        var database = new DriverManagerDataSource(System.getenv("FARMORA_TEST_DB_URL"));
        Flyway.configure().dataSource(database).locations("classpath:db/migration").load().migrate();
        connection = database.getConnection();
        connection.setAutoCommit(false);
        jdbc = new NamedParameterJdbcTemplate(new SingleConnectionDataSource(connection, true));
        sql("SET LOCAL session_replication_role = replica");
    }

    @AfterEach
    void rollBack() throws Exception {
        if (connection != null) {
            connection.rollback();
            connection.close();
        }
    }

    protected void sql(String statement) {
        jdbc.getJdbcOperations().execute(statement);
    }
}
