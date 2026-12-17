import React, { useState } from 'react';
import {
  Landmark,
  ArrowDownLeft,
  ArrowUpRight,
  Zap,
  KeyRound,
  Receipt,
  RefreshCw,
  Nfc,
  Eye,
  EyeOff,
  ChevronRight,
} from 'lucide-react';
import { Secret, SetPin, PasswordSetup, Credentials, CardLogin } from './Credentials';
import { money } from './format';

const actions = {
  deposit: ['Deposit', ArrowDownLeft],
  withdraw: ['Cash withdrawal', ArrowUpRight],
  fast: ['Fast cash', Zap],
  statement: ['Mini statement', Receipt],
  pin: ['Change PIN', KeyRound],
  balance: ['Balance enquiry', RefreshCw],
  password: ['Change password', KeyRound],
};
function Card({ account }) {
  const [cardVisible, setCardVisible] = useState(false);
  return (
    <article>
      <div>
        <b>HARBOR</b>
        <Nfc />
      </div>
      <i />
      <strong>
        {cardVisible
          ? account.card.match(/.{4}/g).join(' ')
          : '••••  ••••  ••••  ' + account.card.slice(-4)}
      </strong>
      <div>
        <button onClick={() => setCardVisible(!cardVisible)}>
          {cardVisible ? <EyeOff /> : <Eye />}
          {cardVisible ? 'Hide' : 'Show'} card number
        </button>
        <em>DEBIT</em>
      </div>
    </article>
  );
}

const submitLabels = {
  password: 'Save new password',
  pin: 'Save new PIN',
  deposit: 'Confirm deposit',
  withdraw: 'Confirm withdrawal',
  fast: 'Confirm withdrawal',
};

export default function Dashboard({
  account,
  operation,
  busy,
  send,
  go,
  submit,
  warning,
  status,
  back,
}) {
  const [amount, setAmount] = useState('');

  function selectAction(action) {
    if (action === 'balance' || action === 'statement') return send(action);
    const requiresPin = ['deposit', 'withdraw', 'fast', 'password'].includes(action);
    go(account.needsPin && requiresPin ? 'pin' : action);
  }
  return (
    <section className="dashboard">
      {' '}
      <div className="overview">
        <div>
          <p>
            Welcome, {account.name} · @{account.username}
          </p>
          <small>AVAILABLE BALANCE</small>
          <h1>{money(account.balance)}</h1>
          <span>{account.type} account</span>
          {account.accountNumber && (
            <div className="account-number">
              Account number <b>{account.accountNumber}</b>
            </div>
          )}
        </div>
        <Card account={account} />
      </div>
      {operation === 'home' ? (
        <>
          {account.needsPin && (
            <button className="primary" onClick={() => go('pin')}>
              Set your six-digit transaction PIN
            </button>
          )}
          <h2>Quick actions</h2>
          {status}
          {warning}
          <nav>
            {Object.entries(actions).map(([action, [label, Icon]]) => (
              <button key={action} disabled={busy} onClick={() => selectAction(action)}>
                <Icon />
                {account.needsPin && action === 'pin' ? 'Set PIN' : label}
                <ChevronRight />
              </button>
            ))}
          </nav>
        </>
      ) : operation === 'statement' ? (
        <>
          <h2>Mini statement</h2>
          {!account.history.length ? (
            <p>No transactions yet.</p>
          ) : (
            account.history.map(([date, delta, balance, action], index) => (
              <div className="row" key={index}>
                <div>
                  {actions[action][0]}
                  <p>{new Date(date).toLocaleString('en-IN')}</p>
                </div>
                <div>
                  {delta > 0 ? '+' : '−'}
                  {money(Math.abs(delta))}
                  <p>Balance {money(balance)}</p>
                </div>
              </div>
            ))
          )}
          {back}
        </>
      ) : (
        <form key={operation} onSubmit={submit}>
          <h2>
            {operation === 'pin' && account.needsPin
              ? 'Set transaction PIN'
              : actions[operation][0]}
          </h2>
          {operation === 'password' ? (
            <>
              <p>Confirm your card and six-digit PIN to choose a new password.</p>
              <div className="fields">
                <CardLogin card={account.card} />
                <PasswordSetup />
              </div>
            </>
          ) : operation === 'pin' ? (
            <>
              <p>Confirm your login to set a new PIN. You don’t need your old PIN.</p>
              <div className="fields">
                <Credentials username={account.username} />
                <SetPin />
              </div>
            </>
          ) : (
            <>
              {operation === 'fast' ? (
                <fieldset>
                  <legend>Choose a withdrawal amount</legend>
                  <div className="presets">
                    {[100, 500, 1000, 2000, 5000, 10000].map((n) => (
                      <label key={n}>
                        <input
                          type="radio"
                          name="amount"
                          required
                          checked={amount === n}
                          value={n}
                          onChange={() => setAmount(n)}
                        />
                        {money(n)}
                      </label>
                    ))}
                  </div>
                </fieldset>
              ) : (
                <>
                  {operation === 'withdraw' && <p>Maximum withdrawal is ₹10,000.</p>}
                  <label>
                    Amount in rupees
                    <input
                      required
                      name="amount"
                      inputMode="numeric"
                      pattern="[1-9][0-9]{0,8}"
                      placeholder="₹ 0"
                    />
                  </label>
                </>
              )}
              <Secret name="pin" digits={6} label="Transaction PIN" />
              <button type="button" disabled={busy} onClick={() => go('pin')}>
                Forgot PIN?
              </button>
            </>
          )}
          {warning}
          <button disabled={busy} className="primary">
            {submitLabels[operation]}
          </button>
          {back}
        </form>
      )}
    </section>
  );
}
