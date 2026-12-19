package com.agrisupply.platform.service;

import java.sql.Types;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.agrisupply.platform.dto.SupplyDtos.NotificationView;

/**
 * In-app notices to one account (SRD02-FR-50). Written in the transaction of the change they report, so a notice
 * exists exactly when the change does.
 */
@Service
public class NotificationService {

    private final NamedParameterJdbcTemplate jdbc;

    public NotificationService(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void notify(String recipientId, String title, String body, String link) {
        jdbc.update("INSERT INTO notification (recipient_id, title, body, link) VALUES (:to, :title, :body, :link)",
                new MapSqlParameterSource("to", recipientId).addValue("title", title)
                        .addValue("body", body, Types.VARCHAR).addValue("link", link, Types.VARCHAR));
    }

    @Transactional(readOnly = true)
    public List<NotificationView> mine(Jwt jwt) {
        return jdbc.query("SELECT id, title, body, link, created_at, read_at FROM notification WHERE recipient_id = :me "
                        + "ORDER BY created_at DESC, id DESC LIMIT 100", new MapSqlParameterSource("me", jwt.getSubject()),
                (rs, i) -> new NotificationView(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getString(4),
                        rs.getTimestamp(5).toInstant(), rs.getTimestamp(6) == null ? null : rs.getTimestamp(6).toInstant()));
    }

    @Transactional
    public void markRead(Jwt jwt, long id) {
        int updated = jdbc.update("UPDATE notification SET read_at = COALESCE(read_at, now()) WHERE id = :id AND recipient_id = :me",
                new MapSqlParameterSource("id", id).addValue("me", jwt.getSubject()));
        if (updated == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Notification not found");
        }
    }
}
