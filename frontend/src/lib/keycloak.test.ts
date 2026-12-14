// Role routing: after login each user lands on the area of their role (lib/keycloak.ts, getRoleHome).
import { beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ authenticated: false, roles: new Set<string>() }));

vi.mock("keycloak-js", () => ({
  default: class {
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
    ["PRODUCER", "/producer"],
    ["BUYER", "/buyer"],
    ["COORDINATOR", "/coordinator"],
    ["LOGISTICS", "/logistics"],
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
    signIn("BUYER", "PRODUCER");
    expect(getRoleHomePath()).toBe("/producer");

    signIn("ADMIN", "BUYER");
    expect(getRoleHomePath()).toBe("/buyer");

    signIn("ADMIN", "COORDINATOR");
    expect(getRoleHomePath()).toBe("/coordinator");
  });
});

describe("hasRole", () => {
  it("reads the realm roles of the token", () => {
    signIn("LOGISTICS");
    expect(hasRole("LOGISTICS")).toBe(true);
    expect(hasRole("ADMIN")).toBe(false);
  });
});
