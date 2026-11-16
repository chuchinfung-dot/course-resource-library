import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';

const origin = process.env.API_ORIGIN;
const studentIds = [process.env.STUDENT_ID_1, process.env.STUDENT_ID_2];

test('live API contract', { timeout: 120_000 }, async (t) => {
  assert.ok(origin, 'Set API_ORIGIN to the server origin; see tests/README.md');
  assert.ok(studentIds.every((id) => id && /^[A-Za-z0-9_-]+$/.test(id)),
    'Set STUDENT_ID_1 and STUDENT_ID_2 to the explicit API path IDs');
  const server = new URL(origin);
  assert.ok(['http:', 'https:'].includes(server.protocol) && server.pathname === '/' &&
    !server.search && !server.hash && !server.username && !server.password,
  'API_ORIGIN must be an HTTP(S) origin without a path or credentials');
  const base = `${server.origin}/API/${studentIds.join('/')}/`;
  const suffix = randomBytes(8).toString('hex');
  const passwords = [`T1!${randomBytes(12).toString('hex')}`, `T2!${randomBytes(12).toString('hex')}`];
  const accounts = passwords.map((password, i) => ({
    username: `apitest${i}${suffix}`,
    password,
  }));
  const created = new Map();
  let ownerToken;

  function noPasswords(value) {
    if (typeof value === 'string') {
      for (const password of passwords) assert.ok(!value.includes(password), 'response leaked a password');
    } else if (value && typeof value === 'object') {
      for (const [key, nested] of Object.entries(value)) {
        assert.doesNotMatch(key, /password/i, 'response exposed a password field');
        noPasswords(nested);
      }
    }
  }

  async function request(path, { method = 'GET', token, body } = {}) {
    const headers = { Accept: 'application/json' };
    if (token !== undefined) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(new URL(path, base), {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10_000), redirect: 'error',
    });
    const text = await response.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      assert.fail(`${method} ${path} returned non-JSON (status ${response.status})`);
    }
    noPasswords(json);
    return { status: response.status, json };
  }

  function success(result, expectedStatus) {
    if (expectedStatus !== undefined) assert.equal(result.status, expectedStatus);
    else assert.ok(result.status >= 200 && result.status < 300, `expected success, got ${result.status}`);
    assert.ok(result.json && typeof result.json === 'object' && !Array.isArray(result.json));
    assert.ok(Object.hasOwn(result.json, 'data'), 'success response lacks data');
    assert.ok(!Object.hasOwn(result.json, 'error'), 'success response contains error');
    return result.json.data;
  }

  function error(result, statuses) {
    assert.ok(statuses.includes(result.status), `expected ${statuses.join('/')} error, got ${result.status}`);
    assert.ok(result.json && typeof result.json === 'object' && !Array.isArray(result.json));
    assert.ok(result.json.error && typeof result.json.error.message === 'string');
    assert.ok(result.json.error.message.length > 0);
    assert.ok(!Object.hasOwn(result.json, 'data'), 'error response contains data');
  }

  function record(data, expected, owner) {
    assert.ok(data && typeof data === 'object' && !Array.isArray(data));
    assert.ok((typeof data.id === 'number' && Number.isSafeInteger(data.id) && data.id > 0) ||
      (typeof data.id === 'string' && /^[1-9]\d*$/.test(data.id)), 'invalid resource ID');
    for (const [key, value] of Object.entries(expected)) assert.equal(data[key], value, key);
    assert.equal(String(data.owner_id), String(owner.id));
    assert.equal(data.owner_name, owner.username);
  }

  function rememberCreated(result, token) {
    if (result.status >= 200 && result.status < 300 && result.json?.data?.id !== undefined) {
      const id = String(result.json.data.id);
      if (/^[1-9]\d*$/.test(id)) created.set(id, token);
    }
  }

  // Only IDs returned by successful creates in this run are eligible for cleanup.
  t.after(async () => {
    const failures = [];
    for (const [id, token] of created) {
      try {
        const result = await request(`resources/${id}`, { method: 'DELETE', token });
        const data = success(result);
        assert.equal(data.deleted, true);
      } catch (e) {
        failures.push(`resource ${id}: ${e.message}`);
      }
    }
    assert.deepEqual(failures, [], `Cleanup failed; remove only these test-created resources: ${failures.join('; ')}`);
  });

  await t.test('rejects invalid registration and login', async () => {
    error(await request('auth/register', { method: 'POST', body: { username: '', password: '' } }), [400, 422]);
    error(await request('auth/login', { method: 'POST', body: { username: `missing${suffix}`, password: passwords[0] } }), [400, 401, 403]);
  });

  const users = [];
  for (const account of accounts) {
    const user = success(await request('auth/register', { method: 'POST', body: account }), 201);
    assert.ok(user && (typeof user.id === 'number' || typeof user.id === 'string'));
    assert.equal(user.username, account.username);
    assert.ok(typeof user.role === 'string' && user.role.length > 0);
    const login = success(await request('auth/login', { method: 'POST', body: account }));
    assert.ok(login && typeof login.token === 'string' && login.token.length > 0);
    assert.equal(String(login.user.id), String(user.id));
    assert.equal(login.user.username, user.username);
    assert.equal(login.user.role, user.role);
    users.push({ ...user, token: login.token });
  }
  ownerToken = users[0].token;
  await t.test('me identifies the logged-in user', async () => {
    const user = success(await request('auth/me', { token: ownerToken }));
    assert.equal(String(user.id), String(users[0].id));
    assert.equal(user.username, users[0].username);
    assert.equal(user.role, users[0].role);
  });
  await t.test('missing and invalid bearer tokens are rejected', async () => {
    for (const token of [undefined, 'not-a-valid-token']) {
      error(await request('auth/me', { token }), [401, 403]);
      error(await request('resources', { method: 'POST', token, body: {} }), [401, 403]);
    }
  });
  if (process.env.EXPIRED_TOKEN) {
    await t.test('expired bearer token is rejected', async () => {
      error(await request('auth/me', { token: process.env.EXPIRED_TOKEN }), [401, 403]);
    });
  } else {
    await t.test('expired bearer token is rejected', { skip: 'set EXPIRED_TOKEN to a genuinely expired token' }, () => {});
  }

  const fixtures = [
    { title: `API ${suffix} alpha`, subject: '資訊科技', type: '課程', description: 'First integration fixture', url: 'https://example.com/alpha' },
    { title: `API ${suffix} beta`, subject: '數學', type: '教學網站', description: 'Second integration fixture', url: 'https://example.com/beta' },
    { title: `API ${suffix} gamma`, subject: '科學', type: '影片', description: 'Third integration fixture', url: 'https://example.com/gamma' },
    { title: `API ${suffix} delta`, subject: '其他', type: '筆記', description: 'Fourth integration fixture', url: 'https://example.com/delta' },
  ];
  const resources = [];
  await t.test('owner creates each supported subject and type', async () => {
    for (const fixture of fixtures) {
      const result = await request('resources', { method: 'POST', token: ownerToken, body: fixture });
      // Capture before field assertions so cleanup still runs if a response is malformed.
      rememberCreated(result, ownerToken);
      const data = success(result);
      record(data, fixture, users[0]);
      resources.push(data);
    }
  });

  // Subsequent tests need a successfully created resource; never guess an ID.
  if (resources.length !== fixtures.length) return;
  const targetId = String(resources[0].id);
  await t.test('missing and invalid tokens cannot modify resources', async () => {
    for (const token of [undefined, 'not-a-valid-token']) {
      error(await request(`resources/${targetId}`, { method: 'PUT', token, body: fixtures[1] }), [401, 403]);
      error(await request(`resources/${targetId}`, { method: 'DELETE', token }), [401, 403]);
    }
    record(success(await request(`resources/${targetId}`)), fixtures[0], users[0]);
  });
  await t.test('anonymous list, detail, and filters expose matching resources', async () => {
    const list = success(await request('resources'));
    assert.ok(Array.isArray(list));
    for (let i = 0; i < fixtures.length; i++) {
      const item = list.find((entry) => String(entry.id) === String(resources[i].id));
      record(item, fixtures[i], users[0]);
    }
    record(success(await request(`resources/${targetId}`)), fixtures[0], users[0]);
    for (const query of [
      { search: `${suffix} alpha` },
      { subject: '資訊科技' },
      { type: '課程' },
      { search: suffix, subject: '資訊科技', type: '課程' },
    ]) {
      const filtered = success(await request(`resources?${new URLSearchParams(query)}`));
      assert.ok(Array.isArray(filtered));
      assert.ok(filtered.some((item) => String(item.id) === targetId), 'filter omitted matching fixture');
      assert.ok(!filtered.some((item) => String(item.id) === String(resources[1].id)), 'filter included nonmatching fixture');
    }
  });
  await t.test('rejects invalid resource input', async () => {
    for (const body of [
      { ...fixtures[0], title: '' },
      { ...fixtures[0], subject: 'invalid-subject' },
      { ...fixtures[0], type: 'invalid-type' },
      { ...fixtures[0], url: 'not a url' },
    ]) {
      const result = await request('resources', { method: 'POST', token: ownerToken, body });
      rememberCreated(result, ownerToken);
      error(result, [400, 422]);
    }
    error(await request(`resources/${targetId}`, {
      method: 'PUT', token: ownerToken, body: { ...fixtures[0], subject: 'invalid-subject' },
    }), [400, 422]);
    record(success(await request(`resources/${targetId}`)), fixtures[0], users[0]);
  });
  await t.test('another user cannot update or delete an owned resource', async () => {
    error(await request(`resources/${targetId}`, { method: 'PUT', token: users[1].token, body: fixtures[1] }), [401, 403]);
    error(await request(`resources/${targetId}`, { method: 'DELETE', token: users[1].token }), [401, 403]);
    record(success(await request(`resources/${targetId}`)), fixtures[0], users[0]);
  });
  await t.test('owner can update and delete their resource', async () => {
    const updated = { title: `API ${suffix} updated`, subject: '數學', type: '筆記', description: 'Updated fixture', url: 'https://example.com/updated' };
    record(success(await request(`resources/${targetId}`, { method: 'PUT', token: ownerToken, body: updated })), updated, users[0]);
    record(success(await request(`resources/${targetId}`)), updated, users[0]);
    const result = await request(`resources/${targetId}`, { method: 'DELETE', token: ownerToken });
    // Retain the ID for cleanup if deletion failed or returned malformed JSON.
    const data = success(result);
    assert.equal(data.deleted, true);
    created.delete(targetId);
    error(await request(`resources/${targetId}`), [404]);
    error(await request(`resources/${targetId}`, { method: 'PUT', token: ownerToken, body: updated }), [404]);
    error(await request(`resources/${targetId}`, { method: 'DELETE', token: ownerToken }), [404]);
  });
  await t.test('logout invalidates the bearer token', async () => {
    success(await request('auth/logout', { method: 'POST', token: users[1].token }));
    error(await request('auth/me', { token: users[1].token }), [401, 403]);
  });
});
