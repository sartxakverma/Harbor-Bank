import React from 'react';
import { Landmark, ArrowRight, CreditCard, LogIn, Mail } from 'lucide-react';
import { Credentials, CardLogin, Secret } from './Credentials';

export default function Welcome({ op, go, busy, submit, loginName, warning, status, theme }) {
  const register = op === 'register',
    contact = op === 'contact';
  const card = op === 'cardLogin';
  const shortcuts = [
    ['cardLogin', CreditCard, 'Card & PIN login'],
    ['login', LogIn, 'Username login'],
  ];

  function select(next) {
    go(next);
    if (next === 'cardLogin' || next === 'login') {
      requestAnimationFrame(() => document.querySelector('.access input')?.focus());
    }
  }
  return (
    <div className="portal">
      <div className="utility">
        <div className="wrap">
          <span>Simulator · Use fictional details only</span>
          <a href="/admin">
            <LogIn />
            Admin sign in
          </a>
          {theme}
        </div>
      </div>
      <div className="mast">
        <div className="wrap">
          <strong>
            <Landmark />
            Harbor Bank
          </strong>
          <button disabled={busy} onClick={() => go(contact ? 'register' : 'contact')}>
            <Mail />
            {contact ? 'Back' : 'Help & suggestions'}
          </button>
        </div>
      </div>
      <div className="scene" role="main">
        <div className="wrap split">
          <div className="hello">
            <h1>Hello!</h1>
            <h2>Welcome to Harbor Bank</h2>
          </div>
          <form className={'access ' + op} key={op} onSubmit={submit}>
            <h2>{register ? 'Register' : contact ? 'Message admin' : 'Log in'}</h2>
            {status}
            {contact ? (
              <>
                <p>
                  Send a help request or suggestion. Never include a password, PIN or card number.
                </p>
                <label>
                  Your email
                  <input
                    name="email"
                    required
                    type="email"
                    maxLength={120}
                    placeholder="you@example.com"
                  />
                </label>
                <label>
                  Subject
                  <input required name="subject" maxLength={100} placeholder="How can we help?" />
                </label>
                <label>
                  Message
                  <textarea
                    name="message"
                    required
                    maxLength={1000}
                    rows={4}
                    placeholder="Write your message here"
                  />
                </label>
              </>
            ) : register ? (
              <>
                <label>
                  Email
                  <input
                    name="email"
                    autoComplete="email"
                    type="email"
                    maxLength={120}
                    required
                    placeholder="you@example.com"
                  />
                </label>
                <Credentials fresh />
                <Secret name="repeat" fresh label="Confirm password" />
              </>
            ) : (
              <>
                <div className="methods">
                  <button
                    type="button"
                    disabled={busy}
                    aria-pressed={!card}
                    onClick={() => select('login')}
                  >
                    Username &amp; password
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    aria-pressed={card}
                    onClick={() => select('cardLogin')}
                  >
                    Card &amp; PIN
                  </button>
                </div>
                {card ? <CardLogin /> : <Credentials username={loginName} />}
              </>
            )}
            {warning}
            <button className="solid" disabled={busy}>
              {busy ? 'Please wait…' : register ? 'Register' : contact ? 'Send message' : 'Log in'}
              <ArrowRight />
            </button>
            <div className="help">
              {register ? 'Already have an account?' : contact ? '' : 'New here?'}
              <button
                type="button"
                disabled={busy}
                onClick={() => go(register ? 'login' : 'register')}
              >
                {register ? 'Log in' : contact ? 'Back to registration' : 'Register'}
              </button>
            </div>
            {card && (
              <button
                className="legacy"
                type="button"
                disabled={busy}
                onClick={() => go('upgrade')}
              >
                Using a four-digit PIN?
              </button>
            )}
          </form>
        </div>
      </div>
      <div className="quick">
        <svg viewBox="0 0 1440 80" preserveAspectRatio="none" aria-hidden="true">
          <path fill="#9968bc" d="M0 24 Q320 96 855 25 T1440 42 V80 H0Z" />
          <path fill="currentColor" d="M0 38 Q320 110 855 39 T1440 56 V80 H0Z" />
        </svg>
        <div className="wrap">
          <b>Quick actions</b>
          {shortcuts.map(([next, Icon, label]) => (
            <button key={next} disabled={busy} onClick={() => select(next)}>
              <Icon />
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
