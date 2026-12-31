import test from "node:test";
import assert from "node:assert/strict";
import { configuredRole } from "../server/store.js";

test("configured admin emails receive admin access independent of login provider", (t) => {
  const previous = process.env.ADMIN_EMAIL;
  process.env.ADMIN_EMAIL = "owner@example.invalid, faculty@example.invalid";
  t.after(() => {
    if (previous === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = previous;
  });

  assert.equal(
    configuredRole({
      email: "owner@example.invalid",
      role: "student",
      provider: "credentials",
    }).role,
    "admin",
  );
  assert.equal(
    configuredRole({
      email: "FACULTY@example.invalid",
      role: "student",
      provider: "google",
    }).role,
    "admin",
  );
});

test("configured admin emails do not grant admin access to other accounts", (t) => {
  const previous = process.env.ADMIN_EMAIL;
  const previousId = process.env.ADMIN_USER_ID;
  process.env.ADMIN_EMAIL = "owner@example.invalid";
  delete process.env.ADMIN_USER_ID;
  t.after(() => {
    if (previous === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = previous;
    if (previousId === undefined) delete process.env.ADMIN_USER_ID;
    else process.env.ADMIN_USER_ID = previousId;
  });

  assert.equal(
    configuredRole({
      email: "other@example.invalid",
      role: "admin",
      _id: "not-the-admin",
    }).role,
    "student",
  );
});
