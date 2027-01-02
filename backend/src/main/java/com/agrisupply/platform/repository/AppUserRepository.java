package com.agrisupply.platform.repository;

import java.time.Instant;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.agrisupply.platform.domain.AppUser;

public interface AppUserRepository extends JpaRepository<AppUser, String> {

    /** Most recent visitors first, then people who never signed in, newest account first. */
    @Query("select u from AppUser u order by u.lastSeenAt desc nulls last, u.registeredAt desc nulls last, u.username")
    List<AppUser> findAllForAdmin();

    /**
     * At sign-in: insert or refresh in one statement, so two first requests from the same user cannot collide.
     * Name and phone are the user's own once stored (USR01-BR-04): an old token must not undo an edit.
     * Keep comments out of the query text: an apostrophe there stops the application from starting.
     */
    @Modifying
    @Query(nativeQuery = true, value = """
            INSERT INTO app_user (id, username, email, phone, first_name, last_name, is_email_verified, account_type, roles, first_seen_at, last_seen_at)
            VALUES (:id, :username, :email, :phone, :firstName, :lastName, :emailVerified, :accountType, :roles, :now, :now)
            ON CONFLICT (id) DO UPDATE SET
                username = EXCLUDED.username,
                email = EXCLUDED.email,
                phone = COALESCE(NULLIF(app_user.phone, ''), EXCLUDED.phone),
                first_name = COALESCE(NULLIF(app_user.first_name, ''), EXCLUDED.first_name),
                last_name = COALESCE(NULLIF(app_user.last_name, ''), EXCLUDED.last_name),
                is_email_verified = EXCLUDED.is_email_verified,
                account_type = EXCLUDED.account_type,
                roles = EXCLUDED.roles,
                first_seen_at = COALESCE(app_user.first_seen_at, EXCLUDED.first_seen_at),
                last_seen_at = EXCLUDED.last_seen_at,
                updated_at = now()
            """)
    void upsert(@Param("id") String id, @Param("username") String username, @Param("email") String email, @Param("phone") String phone,
                @Param("firstName") String firstName, @Param("lastName") String lastName,
                @Param("emailVerified") boolean emailVerified, @Param("accountType") String accountType,
                @Param("roles") String roles, @Param("now") Instant now);

    /** The display name and work phone a coordinator or admin edits on their profile (USR-01). */
    @Modifying
    @Query(nativeQuery = true, value = """
            UPDATE app_user SET first_name = :firstName, last_name = :lastName, phone = :phone, updated_at = now(), updated_by = :id
            WHERE id = :id
            """)
    void updatePersonalDetails(@Param("id") String id, @Param("firstName") String firstName, @Param("lastName") String lastName,
                               @Param("phone") String phone);

    /** A supplier's or buyer's account phone follows their contact phone. */
    @Modifying
    @Query(nativeQuery = true, value = "UPDATE app_user SET phone = :phone, updated_at = now(), updated_by = :id WHERE id = :id")
    void updatePhone(@Param("id") String id, @Param("phone") String phone);

    /** From Keycloak's user list: refresh the account details and leave the sign-in times alone. */
    @Modifying
    @Query(nativeQuery = true, value = """
            INSERT INTO app_user (id, username, email, phone, first_name, last_name, is_email_verified, account_type, roles, is_enabled, registered_at, synced_at)
            VALUES (:id, :username, :email, :phone, :firstName, :lastName, :emailVerified, :accountType, :roles, :enabled, :registeredAt, :now)
            ON CONFLICT (id) DO UPDATE SET
                username = EXCLUDED.username,
                email = EXCLUDED.email,
                phone = EXCLUDED.phone,
                first_name = EXCLUDED.first_name,
                last_name = EXCLUDED.last_name,
                is_email_verified = EXCLUDED.is_email_verified,
                account_type = EXCLUDED.account_type,
                roles = EXCLUDED.roles,
                is_enabled = EXCLUDED.is_enabled,
                registered_at = EXCLUDED.registered_at,
                synced_at = EXCLUDED.synced_at,
                updated_at = now()
            """)
    void upsertFromDirectory(@Param("id") String id, @Param("username") String username, @Param("email") String email, @Param("phone") String phone,
                             @Param("firstName") String firstName, @Param("lastName") String lastName,
                             @Param("emailVerified") boolean emailVerified, @Param("accountType") String accountType,
                             @Param("roles") String roles, @Param("enabled") boolean enabled,
                             @Param("registeredAt") Instant registeredAt, @Param("now") Instant now);
}
