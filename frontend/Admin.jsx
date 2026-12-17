import { bankRequest } from './api';
import React, { useEffect, useState, useRef } from 'react';
import {
  Landmark,
  Mail,
  Users,
  History,
  LogOut,
  ChevronRight,
  ArrowLeft,
  ShieldCheck,
  Wallet,
  Search,
  Trash2,
} from 'lucide-react';
import { Credentials } from './Credentials';

import { money } from './format';
const when = (t) => new Date(t).toLocaleString('en-IN');
const names = {
  father: 'Father’s name',
  dob: 'Date of birth',
  postal: 'Postal code',
  pan: 'Demo PAN',
  aadhaar: 'Demo Aadhaar',
  existing: 'Existing account',
  marital: 'Marital status',
  senior: 'Senior citizen',
};

function Pages({ offset, count, busy, move }) {
  if (!offset && count <= 20) return null;
  return (
    <div className="actions">
      <button disabled={busy || !offset} onClick={() => move(offset - 20)}>
        Previous
      </button>
      Page {1 + offset / 20}
      <button disabled={busy || count <= 20} onClick={() => move(offset + 20)}>
        Next
      </button>
    </div>
  );
}

function DeleteMessage({ message, busy, onDelete }) {
  const dialog = useRef(null);
  return (
    <>
      <button className="delete-message" disabled={busy} onClick={() => dialog.current.showModal()}>
        <Trash2 />
        Delete message
      </button>
      <dialog ref={dialog} className="delete-dialog" aria-labelledby={'delete-' + message.id}>
        <Trash2 />
        <h3 id={'delete-' + message.id}>Delete this message?</h3>
        <strong>{message.subject}</strong>
        <p>This permanently removes the message from your inbox. You can’t undo this.</p>
        <div>
          <button onClick={() => dialog.current.close()}>Cancel</button>
          <button
            className="confirm-delete"
            disabled={busy}
            onClick={() => {
              dialog.current.close();
              onDelete();
            }}
          >
            Delete message
          </button>
        </div>
      </dialog>
    </>
  );
}

export default function Admin({ themeSwitch }) {
  const [notice, setNotice] = useState('');
  const [token, setToken] = useState('');
  const [screen, setScreen] = useState('customers');
  const [data, setData] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const [query, setQuery] = useState('');
  const person = data.rows?.[0];
  const [expires, setExpiry] = useState(0);
  useEffect(() => {
    if (!token) return;
    const timeout = setTimeout(
      () => {
        clear();
        setError('Admin session expired');
      },
      Math.max(0, expires - Date.now()),
    );
    return () => clearTimeout(timeout);
  }, [expires, token]);

  function clear() {
    setToken('');
    setData({});
    setSearch('');
    setQuery('');
    setOffset(0);
    setScreen('customers');
  }

  async function request(op, fields = {}) {
    const started = Date.now();
    const result = await bankRequest(op, fields, token);
    setExpiry(started + 10 * 60 * 1000);
    return result;
  }

  async function run(action, fields = {}) {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (action === 'logout') {
        await request('adminLogout');
        clear();
        return;
      }
      if (action === 'login') {
        const result = await request('adminLogin', fields);
        fields = { token: result.token };
        action = 'customers';
      }
      if (action === 'customers') {
        const q = fields.search ?? query,
          start = fields.offset ?? offset;
        const result = await request('adminList', { ...fields, search: q, offset: start });
        if (fields.token) setToken(fields.token);
        setData(result);
        setOffset(start);
        setQuery(q);
        setSearch(q);
      }
      if (action === 'inbox') setData(await request('adminInbox', fields));
      if (action === 'deleteMessage') {
        setData(await request('adminDeleteMessage', fields));
        setNotice('Message deleted.');
        return;
      }
      if (action === 'audit') setData(await request('adminAudit'));
      if (action === 'profile') setData(await request('adminDetail', fields));
      setScreen(action);
      window.scrollTo(0, 0);
    } catch (e) {
      if (e.message === 'Admin session expired' || action === 'logout') clear();
      setError(
        action === 'deleteMessage' && e.message === 'Unknown admin action'
          ? 'Restart Harbor Bank to enable message deletion.'
          : e.message,
      );
    } finally {
      setBusy(false);
    }
  }

  function submit(action) {
    return (e) => {
      e.preventDefault();
      const form = e.currentTarget,
        values = Object.fromEntries(new FormData(form));
      run(action, values);
    };
  }
  const alert = error && <p role="alert">{error}</p>;
  return (
    <div className="admin">
      <header>
        <b>
          <Landmark />
          Harbor Bank
        </b>
        <div className="tools">
          {themeSwitch}
          {token ? (
            <button disabled={busy} onClick={() => run('logout')}>
              <LogOut />
              Sign out
            </button>
          ) : (
            <a href="/">Customer sign in</a>
          )}
        </div>
      </header>
      {!token ? (
        <main>
          <aside>
            <ShieldCheck />
            <h1>
              Customer
              <br />
              support desk
            </h1>
            <small>HARBOR BANK · ADMIN</small>
          </aside>
          <form onSubmit={submit('login')}>
            <h2>Admin sign in</h2>
            <p>Use your administrator account.</p>
            <Credentials />
            {alert}
            <button className="primary" disabled={busy}>
              Sign in to admin
              <ChevronRight />
            </button>
            <details>
              <summary>First-time setup</summary>
              <p>
                In the project terminal, run <code>.\StartBank.cmd --setup-admin</code> to create
                the administrator.
              </p>
            </details>
          </form>
        </main>
      ) : (
        <section className="dashboard">
          <div className="admin-tabs">
            <button
              aria-pressed={['customers', 'profile'].includes(screen)}
              disabled={busy}
              onClick={() => run('customers')}
            >
              <Users />
              Customers
            </button>
            <button aria-pressed={screen === 'inbox'} disabled={busy} onClick={() => run('inbox')}>
              <Mail />
              Inbox
            </button>
            <button aria-pressed={screen === 'audit'} disabled={busy} onClick={() => run('audit')}>
              <History />
              Activity log
            </button>
          </div>
          {alert}
          {screen === 'customers' ? (
            <>
              <div className="stats">
                {[
                  [Users, 'Customers', data.stats[0].count],
                  [Wallet, 'Total balance', money(data.stats[0].total)],
                ].map(([Icon, label, value]) => (
                  <div key={label}>
                    <Icon />
                    <p>{label}</p>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>
              <h2>Customers</h2>
              <form
                className="search"
                onSubmit={(e) => {
                  e.preventDefault();
                  run('customers', { search, offset: 0 });
                }}
              >
                <input
                  aria-label="Search customers"
                  placeholder="Name, username, account or card number"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <button disabled={busy}>
                  <Search />
                  Search
                </button>
              </form>
              {!data.rows.length && <p>No matching customers.</p>}
              {data.rows.slice(0, 20).map((c) => (
                <button
                  key={c.username}
                  className="row customer"
                  disabled={busy}
                  onClick={() => run('profile', { customer: c.username })}
                >
                  <div>
                    {c.name}
                    <p>
                      @{c.username} · {c.type} · Card •••• {c.last}
                    </p>
                    {c.accountNumber && (
                      <span className="account-number">
                        Account number <b>{c.accountNumber}</b>
                      </span>
                    )}
                  </div>
                  <strong>{money(c.balance)}</strong>
                  <ChevronRight />
                </button>
              ))}
              <Pages
                offset={offset}
                count={data.rows.length}
                busy={busy}
                move={(offset) => run('customers', { offset })}
              />
            </>
          ) : screen === 'inbox' ? (
            <>
              <h2>Help & suggestions</h2>
              {notice && <p role="status">{notice}</p>}
              {!data.rows.length && <p>No messages yet.</p>}
              {data.rows.slice(0, 20).map((m) => (
                <details key={m.id} className="mail">
                  <summary>
                    <strong>{m.subject}</strong>
                    <span>
                      {m.email} · {when(m.time)}
                    </span>
                  </summary>
                  <p>{m.message}</p>
                  <DeleteMessage
                    message={m}
                    busy={busy}
                    onDelete={() => run('deleteMessage', { id: m.id, offset: data.offset })}
                  />
                </details>
              ))}
              <Pages
                offset={data.offset}
                count={data.rows.length}
                busy={busy}
                move={(offset) => run('inbox', { offset })}
              />
            </>
          ) : screen === 'audit' ? (
            <>
              <h2>Activity log</h2>
              <p>Latest 100 administrator events</p>
              {data.rows.map((event, i) => (
                <div className="row" key={i}>
                  <div>
                    {event.action}
                    <p>
                      {event.actor} {event.last && ' · Card ending ' + event.last}
                    </p>
                  </div>
                  <p>{when(event.time)}</p>
                </div>
              ))}
            </>
          ) : (
            <>
              <button onClick={() => run('customers')} disabled={busy}>
                <ArrowLeft />
                Customer list
              </button>
              <div className="overview">
                <div>
                  <small>
                    {person.type} · Card •••• {person.last}
                  </small>
                  <h2>{person.name}</h2>@{person.username}
                  {person.accountNumber && (
                    <div className="account-number">
                      Account number <b>{person.accountNumber}</b>
                    </div>
                  )}
                </div>
                <div>
                  <small>AVAILABLE BALANCE</small>
                  <h2>{money(person.balance)}</h2>
                </div>
              </div>
              <div>
                <h2>Bank account application</h2>
                <dl>
                  {Object.entries({ ...person.details, services: person.services }).map(
                    ([key, value]) => (
                      <div key={key}>
                        <dt>{names[key] || key}</dt>
                        <dd>{value || '—'}</dd>
                      </div>
                    ),
                  )}
                </dl>
              </div>
              <h2>Transactions</h2>
              {!data.history.length && <p>No transactions yet.</p>}
              {data.history.map(([date, amount, balance, kind], i) => (
                <div className="row" key={i}>
                  <div>
                    {{ deposit: 'Deposit', withdraw: 'Withdrawal', fast: 'Fast cash' }[kind]}
                    <p>{when(date)}</p>
                  </div>
                  <div>
                    {money(amount)}
                    <p>Balance {money(balance)}</p>
                  </div>
                </div>
              ))}
            </>
          )}
        </section>
      )}
    </div>
  );
}
