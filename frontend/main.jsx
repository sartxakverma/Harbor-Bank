import { bankRequest } from './api';
import Welcome from './Welcome';
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Sun, Moon, Landmark, LogOut, ShieldCheck } from 'lucide-react';
import Dashboard from './Dashboard';
import { money } from './format';
import Application from './Application';
import Admin from './Admin';
import { Setup, Secret } from './Credentials';

try {
  if (localStorage.getItem('harbor-theme') === 'dark')
    document.documentElement.dataset.theme = 'dark';
} catch {
  // Use the default theme when browser storage is unavailable.
}

function ThemeSwitch() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark');
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';

  function toggle() {
    const theme = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = theme;
    setDark(!dark);
    try {
      localStorage.setItem('harbor-theme', theme);
    } catch {
      // The selected theme still applies until the page reloads.
    }
  }
  return (
    <button className="theme" type="button" onClick={toggle} title={label} aria-label={label}>
      {dark ? <Sun /> : <Moon />}
    </button>
  );
}

function App() {
  const [account, setAccount] = useState(null);
  const [operation, setOperation] = useState('register');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [loginName, setLoginName] = useState('');

  function go(next) {
    setOperation(next);
    setError('');
    setMessage('');
    window.scrollTo(0, 0);
  }

  async function send(action, values = {}) {
    if (busy) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      let data = await bankRequest(action, values, account?.token);
      if (action === 'contact') {
        go('register');
        setMessage('Your message was sent to the admin inbox.');
        return;
      }
      if (action === 'register') {
        const username = data.username;
        try {
          data = await bankRequest('login', { username, password: values.password });
        } catch {
          setLoginName(username);
          go('login');
          setError(
            'Registration succeeded, but automatic login failed. Please log in to continue.',
          );
          return;
        }
      }
      if (data.registered) {
        const username = data.username;
        setLoginName(username);
        go('login');
        setMessage('Login set up. Use your new username and password.');
        return;
      }
      setAccount(data.token ? data : null);
      setLoginName('');
      go(!data.token ? 'login' : action === 'statement' ? 'statement' : 'home');
      if (action === 'signup') setMessage('Your bank account is open.');
      if (action === 'password') setMessage('Password updated.');
      if (action === 'pin') setMessage('Transaction PIN updated.');
      if (action === 'balance') setMessage('Balance refreshed.');
      if (values.amount)
        setMessage(
          money(Number(values.amount)) + (action === 'deposit' ? ' deposited.' : ' withdrawn.'),
        );
    } catch (e) {
      if (e.message === 'Session expired' || action === 'logout') {
        setAccount(null);
        go('login');
      }
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  function submit(e) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    if (fields.confirm && fields.confirm !== fields.next) return setError('PINs do not match');
    if (fields.repeat && fields.repeat !== fields.password)
      return setError('Passwords do not match');
    delete fields.repeat;
    send(operation, fields);
  }
  const warning = error && <p role="alert">{error}</p>;
  const status = message && <p role="status">{message}</p>;
  const back = (
    <button disabled={busy} type="button" onClick={() => go(account ? 'home' : 'login')}>
      ← Back to {account ? 'dashboard' : 'sign in'}
    </button>
  );
  if (!account && ['register', 'login', 'cardLogin', 'contact'].includes(operation))
    return (
      <Welcome
        {...{ op: operation, go, busy, submit, loginName, warning, status }}
        theme={<ThemeSwitch />}
      />
    );
  return (
    <>
      <header>
        <b>
          <Landmark />
          Harbor Bank
        </b>
        <div className="tools">
          <ThemeSwitch />
          {account ? (
            <button disabled={busy} onClick={() => send('logout')}>
              <LogOut /> Sign out
            </button>
          ) : null}
        </div>
      </header>
      {account?.needsAccount ? (
        operation === 'signup' ? (
          <Application
            email={account.email}
            send={send}
            error={error}
            clear={setError}
            cancel={() => go('home')}
            busy={busy}
          />
        ) : (
          <section className="review onboarding">
            <small>LOGGED IN AS @{account.username}</small>
            <h2>Open your first bank account</h2>
            <p>
              Your website registration is complete. Fill in your personal details, choose an
              account type and set a six-digit transaction PIN.
            </p>
            {warning}
            <button className="primary" disabled={busy} onClick={() => go('signup')}>
              <Landmark />
              Open an account
            </button>
            <p>You can also sign out and apply the next time you log in.</p>
          </section>
        )
      ) : operation === 'upgrade' ? (
        <section>
          <h2>Set up your login</h2>
          <p>
            For existing accounts with a four-digit PIN. You’ll only need your card number this
            once.
          </p>
          <form onSubmit={submit}>
            <div className="fields">
              <label>
                Card number
                <input
                  name="card"
                  required
                  inputMode="numeric"
                  maxLength={19}
                  placeholder="16-digit card number"
                />
              </label>
              <Secret name="pin" digits={4} label="Old PIN" />
            </div>
            <Setup />
            {warning}
            <button className="primary" disabled={busy}>
              Save login
            </button>
            {back}
          </form>
        </section>
      ) : (
        <Dashboard
          key={operation}
          account={account}
          operation={operation}
          {...{ busy, send, go, submit, warning, status, back }}
        />
      )}
      <footer>
        <ShieldCheck />
        Banking simulator · Use fictional details only{' '}
        {!account && <a href="/admin">Admin sign in</a>}
      </footer>
    </>
  );
}
const adminPage = window.location.pathname === '/admin';
createRoot(document.getElementById('root')).render(
  adminPage ? <Admin themeSwitch={<ThemeSwitch />} /> : <App />,
);
