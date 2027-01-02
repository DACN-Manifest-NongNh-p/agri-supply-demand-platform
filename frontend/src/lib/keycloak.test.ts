// @vitest-environment happy-dom
// Role routing: after login each user lands on the area of their role (lib/keycloak.ts, getRoleHome).
import { beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({
  authenticated: false,
  roles: new Set<string>(),
  client: undefined as { onAuthRefreshError?: () => void } | undefined,
  login: vi.fn(async (options: { redirectUri: string }) => void options),
}));

vi.mock("keycloak-js", () => ({
  default: class {
    onAuthRefreshError?: () => void;
    login = session.login;
    constructor() {
      session.client = this;
    }
    async init() {
      return false;
    }
    get authenticated() {
      return session.authenticated;
    }
    hasRealmRole(role: string) {
      return session.roles.has(role);
    }
  },
}));

import { getRoleHome, getRoleHomePath, hasRole } from "./keycloak";

function signIn(...roles: string[]) {
  session.authenticated = true;
  session.roles = new Set(roles);
}

beforeEach(() => {
  session.authenticated = false;
  session.roles = new Set();
});

describe("getRoleHome", () => {
  it.each([
    ["SUPPLIER", "/supplier"],
    ["BUYER", "/buyer"],
    ["COORDINATOR", "/coordinator"],
    ["ADMIN", "/admin"],
  ])("sends a %s to %s", (role, path) => {
    signIn(role);
    expect(getRoleHome()).toEqual({ role, path });
    expect(getRoleHomePath()).toBe(path);
  });

  it("has no home for a visitor who is not signed in, whatever the roles", () => {
    session.roles = new Set(["ADMIN"]);
    expect(getRoleHome()).toBeNull();
    expect(getRoleHomePath()).toBeNull();
  });

  it("has no home for a signed-in user without a Farmora role", () => {
    signIn("offline_access", "default-roles-agri-platform");
    expect(getRoleHome()).toBeNull();
  });

  it("uses the priority order when a user has several roles", () => {
    signIn("BUYER", "SUPPLIER");
    expect(getRoleHomePath()).toBe("/supplier");

    signIn("ADMIN", "BUYER");
    expect(getRoleHomePath()).toBe("/buyer");

    signIn("ADMIN", "COORDINATOR");
    expect(getRoleHomePath()).toBe("/coordinator");
  });
});

describe("a session that ends while the app is open", () => {
  beforeEach(() => {
    session.login.mockClear();
    window.history.replaceState(null, "", "/supplier/lots?page=2");
  });

  it("logs in again and comes back to the same page", async () => {
    session.client?.onAuthRefreshError?.();
    await vi.waitFor(() => expect(session.login).toHaveBeenCalled());
    const redirect = new URL(session.login.mock.calls[0][0].redirectUri);
    expect(redirect.pathname).toBe("/auth/callback");
    expect(redirect.searchParams.get("returnTo")).toBe("/supplier/lots?page=2");
  });

  it("stays on the page when only the connection failed", async () => {
    signIn("SUPPLIER");
    session.client?.onAuthRefreshError?.();
    await Promise.resolve();
    expect(session.login).not.toHaveBeenCalled();
  });
});

describe("hasRole", () => {
  it("reads the realm roles of the token", () => {
    signIn("SUPPLIER");
    expect(hasRole("SUPPLIER")).toBe(true);
    expect(hasRole("ADMIN")).toBe(false);
  });
});
