import assert from "node:assert/strict";
import { test } from "node:test";
import { documentAccess, documentIndex } from "../../api/src/documents.ts";

const env = { OWNER_EMAIL: "owner@example.com", BETTER_AUTH_URL: "https://dev-api.caulk.lol" };
const user = { email: env.OWNER_EMAIL, role: "admin" };
const browser = { cookie: "session=test", origin: "https://dev-admin.caulk.lol" };

test("only the owner browser session can read the private catalog and downloads", () => {
  const allowed = (headers, identity) => documentAccess(new Headers(headers), identity, env);
  assert.equal(allowed(browser, user), true);
  assert.equal(allowed({ cookie: browser.cookie }, user), true);
  assert.equal(allowed(browser, undefined), false);
  assert.equal(allowed({}, user), false);
  assert.equal(allowed(browser, { ...user, email: "other@example.com" }), false);
  assert.equal(allowed(browser, { ...user, role: "user" }), false);
  assert.equal(allowed({ ...browser, origin: "https://dev.caulk.lol" }, user), false);
  assert.equal(allowed({ ...browser, authorization: "Bearer test" }, user), false);
  assert.equal(allowed({ ...browser, "x-api-key": "test" }, user), false);
});

test("the object index accepts only opaque IDs and safe download filenames", () => {
  const record = { id: "6aadb822-c8c1-4461-881a-89b2cabc38e8", name: "Example.pdf" };
  assert.deepEqual(documentIndex.parse([record]), [record]);
  for (const patch of [{ id: "../index" }, { name: "file\r\nHeader: x" }, { name: "../name" }]) {
    assert.equal(documentIndex.safeParse([{ ...record, ...patch }]).success, false);
  }
});
