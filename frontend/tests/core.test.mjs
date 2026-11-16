import test from "node:test";
import assert from "node:assert/strict";
import * as core from "../src/core.mjs";

test("external resource links only allow absolute HTTP and HTTPS URLs", () => {
  assert.equal(typeof core.isSafeExternalUrl, "function");
  assert.equal(core.isSafeExternalUrl("https://example.edu/course"), true);
  assert.equal(core.isSafeExternalUrl("http://example.edu"), true);
  assert.equal(core.isSafeExternalUrl("javascript:alert(1)"), false);
  assert.equal(core.isSafeExternalUrl("data:text/html,hello"), false);
  assert.equal(core.isSafeExternalUrl("//example.edu/path"), false);
  assert.equal(core.isSafeExternalUrl("https://user:pass@example.edu"), false);
});

test("resource validation rejects missing details, unknown categories, and unsafe links", () => {
  assert.equal(typeof core.validateResource, "function");
  const errors = core.validateResource({
    title: " ",
    subject: "未分類",
    type: "課程",
    description: "有效簡介",
    url: "javascript:alert(1)",
  });
  assert.deepEqual(Object.keys(errors).sort(), ["subject", "title", "url"]);
  assert.ok(Object.values(errors).every((message) => message.length > 0));
});

test("usernames are limited to 3–32 ASCII letters, digits, or underscores", () => {
  assert.equal(typeof core.validateCredentials, "function");
  const validPassword = "12345678";
  for (const username of [
    "ab",
    "a".repeat(33),
    "student-name",
    "用戶1",
    "two words",
    " student",
    "student ",
  ]) {
    assert.ok(
      core.validateCredentials({ username, password: validPassword }, "register")
        .username,
      `${JSON.stringify(username)} should be rejected`,
    );
  }
  for (const username of ["a".repeat(3), "Student_9", "Z".repeat(32)]) {
    assert.equal(
      core.validateCredentials({ username, password: validPassword }, "register")
        .username,
      undefined,
      `${JSON.stringify(username)} should be accepted`,
    );
  }
});

test("credential password limits are measured in UTF-8 bytes", () => {
  const cases = [
    { password: "1234567", valid: false },
    { password: "密碼", valid: false },
    { password: "12345678", valid: true },
    { password: "學".repeat(24), valid: true },
    { password: "學".repeat(25), valid: false },
    { password: "a".repeat(73), valid: false },
  ];

  for (const { password, valid } of cases) {
    const errors = core.validateCredentials({ username: "student_1", password });
    assert.equal(
      Boolean(errors.password),
      !valid,
      `should ${valid ? "accept" : "reject"} ${new TextEncoder().encode(password).length} UTF-8 bytes`,
    );
  }
});

test("API routes include both student IDs and preserve the configured base", () => {
  assert.equal(typeof core.buildApiUrl, "function");
  assert.equal(
    core.buildApiUrl("../API/STUDENT_ID_1/STUDENT_ID_2/", "/resources?type=筆記"),
    "../API/STUDENT_ID_1/STUDENT_ID_2/resources?type=筆記",
  );
  assert.equal(
    core.buildApiUrl("https://school.example/api/ID-A/ID-B", "auth/me"),
    "https://school.example/api/ID-A/ID-B/auth/me",
  );
});

test("API client sends bearer credentials and unwraps successful data", async () => {
  assert.equal(typeof core.createApiClient, "function");
  let observedRequest;
  const api = core.createApiClient({
    baseUrl: "../API/ID1/ID2",
    tokenProvider: () => "session-token",
    fetchImpl: async (url, options) => {
      observedRequest = { url, options };
      return { ok: true, json: async () => ({ data: { id: 8 } }) };
    },
  });

  assert.deepEqual(
    await api.request("resources", {
      method: "POST",
      body: { title: "Notes" },
    }),
    { id: 8 },
  );
  assert.equal(observedRequest.url, "../API/ID1/ID2/resources");
  assert.equal(observedRequest.options.headers.Authorization, "Bearer session-token");
  assert.equal(observedRequest.options.headers["Content-Type"], "application/json");
  assert.equal(observedRequest.options.body, '{"title":"Notes"}');
});

test("resource field limits match the API and schema", () => {
  const base = {
    subject: "資訊科技",
    type: "課程",
    description: "有效簡介",
    url: "https://example.edu/course",
  };
  assert.equal(core.validateResource({ ...base, title: "題".repeat(200) }).title, undefined);
  assert.ok(core.validateResource({ ...base, title: "題".repeat(201) }).title);
  assert.equal(
    core.validateResource({ ...base, title: "題", description: "述".repeat(5000) }).description,
    undefined,
  );
  assert.ok(
    core.validateResource({ ...base, title: "題", description: "述".repeat(5001) }).description,
  );
});

test("API client surfaces the server error message instead of hiding failures", async () => {
  const api = core.createApiClient({
    baseUrl: "/API/ID1/ID2",
    fetchImpl: async () => ({
      ok: false,
      status: 401,
      json: async () => ({ error: { message: "連線已拒絕。" } }),
    }),
  });

  await assert.rejects(api.request("resources"), (error) => {
    assert.match(error.message, /連線已拒絕。/);
    assert.equal(error.status, 401);
    return true;
  });
});
