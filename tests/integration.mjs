import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, cpSync } from 'node:fs';
import { resolve, join, delimiter } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';

const cwd = mkdtempSync(join(tmpdir(), 'bank-test-'));
cpSync('public', join(cwd, 'public'), { recursive: true });
let server, token;
const url = 'http://127.0.0.1:18082';
async function start() {
  server = spawn(
    'java',
    [
      '-cp',
      [resolve('out/web'), resolve('lib/mysql-connector-j.jar')].join(delimiter),
      'BankServer',
    ],
    {
      cwd,
      env: { ...process.env, BANK_HTTP_PORT: '18082', BANK_DB_NAME: 'harbor_bank_test' },
      stdio: ['ignore', 'pipe', 'inherit'],
    },
  );
  await Promise.race([
    once(server.stdout, 'data'),
    once(server, 'exit').then(() => {
      throw Error('Server failed to start');
    }),
  ]);
  for (const path of ['/', '/admin', '/style.css', '/app.js'])
    assert.equal((await fetch(url + path)).status, 200);
}
async function api(op, fields = {}, status = 200) {
  const r = await fetch(url + '/api', {
    method: 'POST',
    headers: { 'X-Bank': '1' },
    body: new URLSearchParams({ op, token, ...fields }),
  });
  const body = await r.text();
  assert.equal(r.status, status, body);
  if (status === 200) {
    const a = JSON.parse(body);
    token = a.token;
    return a;
  }
}
try {
  await start();
  const emptyRegistration = await fetch(url + '/api', {
    method: 'POST',
    headers: { 'X-Bank': '1' },
    body: 'op=register',
  });
  assert.equal(emptyRegistration.status, 400);
  assert.match(await emptyRegistration.text(), /username/i);
  if (process.env.TEST_LEGACY_FIXTURE) {
    const oldLogin = {
      username: 'legacy_demo',
      password: 'local test',
      card: '6042000000000031',
      pin: '1234',
      next: '001234',
    };
    await api('upgrade', { ...oldLogin, pin: '9876' }, 400);
    assert.ok((await api('upgrade', oldLogin)).registered);
    await api('upgrade', oldLogin, 400);
    const existing = await api('login', {
      username: oldLogin.username,
      password: oldLogin.password,
    });
    assert.equal(existing.balance, 500);
    assert.equal(existing.card, oldLogin.card);
    await api('logout');
  }
  const form = {
    form: String(Math.floor(Math.random() * 90000000) + 10000000),
    name: 'Demo User',
    type: 'Savings',
    father: 'Demo Parent',
    dob: '2001-02-01',
    gender: 'Other',
    email: 'demo@example.com',
    marital: 'Other',
    address: 'Example',
    city: 'Demo',
    postal: '100000',
    state: 'Demo',
    religion: 'Other',
    category: 'Other',
    income: 'No income',
    education: 'Graduate',
    occupation: 'Student',
    pan: 'DEMO-0001',
    aadhaar: 'DEMO-0002',
    senior: 'No',
    existing: 'No',
    services: 'ATM card,Email alerts',
    declare: 'yes',
  };
  const auth = { username: 'demo' + form.form, password: 'demo password ' };
  const pin = '012345',
    next = '654321';
  Object.assign(form, auth, { next: pin });
  await api('signup', form, 400);
  await api('register', { ...auth, email: form.email, password: 'short' }, 400);
  const registration = await api('register', { ...auth, email: form.email });
  assert.ok(registration.registered && !registration.card);
  await api('signup', form, 400);
  await api('login', { ...auth, password: 'wrong password' }, 400);
  const applicant = await api('login', auth);
  assert.equal(applicant.email, form.email);
  assert.ok(applicant.needsAccount && !applicant.card);
  await api('balance', {}, 400);
  await api('logout');
  await api('signup', { ...form, token: applicant.token }, 400);
  const otherLogin = await api('login', auth);
  await api('login', auth);
  await api('signup', { ...form, declare: '' }, 400);
  await api('signup', { ...form, next: '1234' }, 400);
  await api('signup', { ...form, father: '' }, 400);
  const opened = await api('signup', {
    ...form,
    email: 'other@example.com',
    username: 'unrelated',
    password: 'ignored',
  });
  assert.equal(opened.username, auth.username);
  assert.match(opened.accountNumber, /^[0-9]{12}$/);
  assert.notEqual(opened.accountNumber, opened.card);
  assert.equal((await api('balance')).balance, 0);
  await api('signup', { ...form, token: otherLogin.token }, 400);
  await api('register', { ...auth, email: form.email }, 400);
  await api('login', { ...auth, password: 'demo password' }, 400);
  const { card } = await api('login', auth);
  await api('upgrade', { ...auth, card, pin: '1234', next }, 400);
  await api('deposit', { amount: 500 }, 400);
  await api('withdraw', { pin: '000000', amount: 100 }, 400);
  await api('deposit', { pin, amount: 20000 });
  await api('withdraw', { pin, amount: 10001 }, 400);
  await api('fast', { pin, amount: 250 }, 400);
  await api('withdraw', { pin, amount: 10000 });
  await api('fast', { pin, amount: 10000 });
  await api('deposit', { pin, amount: -1 }, 400);
  await api('deposit', { pin, amount: 3000 });
  await api('withdraw', { pin, amount: 4000 }, 400);
  await api('withdraw', { pin, amount: 250 });
  await api('fast', { pin, amount: 500 });
  assert.equal((await api('balance')).balance, 2250);
  await api('pin', { ...auth, password: 'wrongpass', next }, 400);
  await api('pin', { ...auth, username: 'other', next }, 400);
  await api('pin', { ...auth, next });
  await api('fast', { pin, amount: 100 }, 400);
  const old = token;
  await api('logout');
  await api('balance', { token: old }, 400);
  server.kill();
  await once(server, 'exit');
  await start();
  await api('login', { card, pin }, 400);
  const account = await api('login', auth);
  await api('deposit', { pin: next, amount: 100 });
  assert.equal(account.accountNumber, opened.accountNumber);
  assert.equal(account.balance, 2250);
  assert.equal((await api('statement')).history.length, 7);
  await api('cardLogin', { card, pin }, 400);
  const byCard = await api('cardLogin', { card, pin: next });
  assert.equal(byCard.username, auth.username);
  const password = 'updated demo';
  await api('password', { card, pin, password }, 400);
  await api('password', { card, pin: next, password });
  await api('login', auth, 400);
  const changed = await api('login', { username: auth.username, password });
  assert.equal(changed.card, card);
  assert.ok(!('code' in changed));
  await api('code', {}, 400);
  await api('recover', {}, 400);
  await api('assistedReset', {}, 400);
  await api('password', { card, pin: next, password: auth.password });
  assert.equal((await api('login', auth)).balance, 2350);
  await api('pin', { ...auth, next: pin });
  assert.equal((await api('cardLogin', { card, pin })).username, auth.username);
  await api('adminList', {}, 400);
  const quick = {
    username: 'new_' + form.form,
    password: 'sample password',
    email: 'test@example.com',
  };
  await api('register', { ...quick, email: 'invalid' }, 400);
  assert.ok((await api('register', quick)).registered);
  await api('register', quick, 400);
  const customer = await api('login', quick);
  assert.equal(customer.needsAccount, true);
  assert.ok(!customer.card);
  await api('deposit', { amount: 50, pin }, 400);
  await api('pin', { ...quick, next: pin }, 400);
  await api('adminInbox', {}, 400);
  await api('logout');
  const message = {
    email: quick.email,
    subject: 'Help & suggestions',
    message: 'First line\n"Second" + हिंदी',
  };
  await api('contact', { ...message, message: '  ' }, 400);
  assert.ok((await api('contact', message)).sent);
  await api('adminInbox', {}, 400);
  if (process.env.TEST_ADMIN_PASSWORD) {
    const secret = process.env.TEST_ADMIN_PASSWORD;
    const owner = await api('adminLogin', { username: 'operator', password: secret });
    assert.equal(owner.superAdmin, true);
    const admin = owner.token;
    const credentials = { username: 'staff' + Date.now(), password: secret };
    const add = { ...credentials, token: admin, confirm: secret };
    await api('adminRemove', { token: admin, id: 1, username: 'operator' }, 400);
    await api('adminAdd', { ...add, confirm: 'different' }, 400);
    const members = await api('adminAdd', add);
    const staff = members.rows.find((row) => row.username === credentials.username);
    assert.ok(staff);
    const remove = { token: admin, ...staff };
    try {
      await api('adminAdd', { ...add, username: add.username.toUpperCase() }, 400);
      const second = await api('adminAdd', { ...add, username: add.username + '_extra' });
      assert.ok(second.rows.length >= 3);
      const extra = second.rows.find((row) => row.username === add.username + '_extra');
      await api('adminRemove', { token: admin, ...extra });
      const login = await api('adminLogin', credentials);
      assert.equal(login.superAdmin, false);
      const session = { token: login.token };
      await api('adminList', session);
      await api('adminMembers', session, 400);
      await api('adminAdd', { ...add, username: 'other', ...session }, 400);
      await api('adminRemove', { ...remove, ...session }, 400);
      await api('adminRemove', remove);
      await api('adminList', session, 400);
      await api('adminLogin', credentials, 400);
    } finally {
      const current = await api('adminMembers', { token: admin });
      for (const row of current.rows) {
        if ([credentials.username, credentials.username + '_extra'].includes(row.username)) {
          await api('adminRemove', { token: admin, ...row });
        }
      }
    }
    await api('balance', {}, 400);
    const list = await api('adminList', { token: admin, search: auth.username });
    assert.equal(list.rows[0].username, auth.username);
    assert.equal(list.rows[0].accountNumber, opened.accountNumber);
    const found = await api('adminList', { token: admin, search: opened.accountNumber });
    assert.equal(found.rows[0].username, auth.username);
    const inbox = await api('adminInbox', { token: admin });
    for (const key of Object.keys(message)) assert.equal(inbox.rows[0][key], message[key]);
    const id = inbox.rows[0].id;
    await api('adminDeleteMessage', { token: '', id }, 400);
    const updated = await api('adminDeleteMessage', { token: admin, id });
    assert.ok(!updated.rows.some((row) => row.id === id));
    await api('adminDeleteMessage', { token: admin, id }, 400);
    assert.ok(
      (await api('adminAudit', { token: admin })).rows.some(
        (row) => row.action === 'Deleted inbox message #' + id,
      ),
    );
    const pending = await api('adminList', { token: admin, search: quick.username });
    assert.equal(pending.rows.length, 0);
    await api('adminDetail', { token: admin, customer: quick.username }, 400);
    const target = { token: admin, customer: auth.username };
    const detail = await api('adminDetail', target);
    assert.equal(detail.history.length, 7);
    assert.equal(detail.rows[0].accountNumber, opened.accountNumber);
    assert.ok(!('form' in detail.rows[0]));
    assert.equal(detail.rows[0].details.email, form.email);
    assert.equal(detail.rows[0].details.pan, form.pan);
    await api('adminIssue', target, 400);
    assert.ok((await api('adminAudit', { token: admin })).rows.length >= 2);
    await api('adminLogout', { token: admin });
    await api('adminList', { token: admin }, 400);
    console.log('Admin tests passed');
  }
  console.log('Bank API and persistence tests passed');
} finally {
  server?.kill();
}
