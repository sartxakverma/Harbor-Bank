import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export function Secret({ name, label, digits, fresh = false, minimum = 8 }) {
  const [show, setShow] = useState(false);
  return (
    <label>
      {label}
      <span className="secret">
        <input
          type={show ? 'text' : 'password'}
          name={name}
          required
          autoComplete={digits ? 'off' : fresh ? 'new-password' : 'current-password'}
          minLength={digits || minimum}
          maxLength={digits || 128}
          inputMode={digits ? 'numeric' : undefined}
          pattern={digits ? '[0-9]{' + digits + '}' : undefined}
          placeholder={
            digits ? digits + ' digits' : fresh ? `At least ${minimum} characters` : 'Enter your password'
          }
        />
        {!digits && (
          <button
            type="button"
            aria-label={(show ? 'Hide ' : 'Show ') + label}
            onClick={() => setShow(!show)}
          >
            {show ? <EyeOff /> : <Eye />}
          </button>
        )}
      </span>
    </label>
  );
}

export function Credentials({ fresh = false, username = '', minimum = 8 }) {
  return (
    <>
      <label>
        Username
        <input
          name="username"
          defaultValue={username}
          required
          autoComplete="username"
          pattern="[a-zA-Z0-9._]{3,40}"
          title="3–40 letters, digits, dots or underscores"
          placeholder={fresh ? 'Choose a username' : 'Enter your username'}
        />
      </label>
      <Secret name="password" label="Password" fresh={fresh} minimum={minimum} />
    </>
  );
}

export function CardLogin({ card = '' }) {
  return (
    <>
      <label>
        Card number
        <input
          name="card"
          defaultValue={card}
          required
          inputMode="numeric"
          maxLength={19}
          placeholder="16-digit card number"
          autoComplete="off"
        />
      </label>
      <Secret name="pin" label="Six-digit PIN" digits={6} />
    </>
  );
}

export function PasswordSetup() {
  return (
    <>
      <Secret fresh name="password" label="New password" />
      <Secret fresh name="repeat" label="Confirm password" />
    </>
  );
}

export function SetPin() {
  return (
    <>
      <Secret name="next" label="New transaction PIN" digits={6} />
      <Secret name="confirm" label="Confirm PIN" digits={6} />
    </>
  );
}

export function Setup() {
  return (
    <fieldset>
      <legend>Online banking</legend>
      <div className="fields">
        <Credentials fresh />
        <SetPin />
      </div>
      <p>
        Use at least 8 characters for your password. Your six-digit PIN confirms deposits and
        withdrawals.
      </p>
    </fieldset>
  );
}
