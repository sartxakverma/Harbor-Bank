import { WandSparkles } from 'lucide-react';
import { SetPin } from './Credentials';
import React, { useState } from 'react';

const personal = [
  ['name', 'Full name'],
  ['father', 'Father’s name'],
  ['dob', 'Date of birth', 'date'],
  ['gender', 'Gender', ['Male', 'Female', 'Other']],
  ['email', 'Email address', 'email'],
  ['marital', 'Marital status', ['Married', 'Unmarried', 'Other']],
  ['address', 'Address'],
  ['city', 'City'],
  ['postal', 'PIN code'],
  ['state', 'State'],
];
const additional = [
  ['religion', 'Religion', ['Hindu', 'Muslim', 'Sikh', 'Christian', 'Other']],
  ['category', 'Category', ['General', 'OBC', 'SC', 'ST', 'Other']],
  [
    'income',
    'Annual income',
    [
      'No income',
      'Below ₹1,50,000',
      '₹1,50,000 to ₹2,49,999',
      '₹2,50,000 to ₹5,00,000',
      'Over ₹5,00,000 to ₹10,00,000',
      'Above ₹10,00,000',
    ],
  ],
  ['education', 'Education', ['Non-graduate', 'Graduate', 'Postgraduate', 'Doctorate', 'Other']],
  [
    'occupation',
    'Occupation',
    ['Salaried', 'Self-employed', 'Business', 'Student', 'Retired', 'Other'],
  ],
  ['pan', 'Demo PAN'],
  ['aadhaar', 'Demo Aadhaar'],
  ['senior', 'Senior citizen', ['Yes', 'No']],
  ['existing', 'Existing account', ['Yes', 'No']],
];
const steps = ['Personal details', 'Additional details', 'Account details'];
const services = [
  'ATM card',
  'Internet banking',
  'Mobile banking',
  'Email alerts',
  'Cheque book',
  'E-statement',
];

const demoProfile = {
  dob: '2000-06-15',
  gender: 'Male',
  marital: 'Unmarried',
  address: '42 Sample Lane',
  city: 'Noida',
  postal: '201301',
  state: 'Uttar Pradesh',
  religion: 'Other',
  category: 'Other',
  income: 'No income',
  education: 'Graduate',
  occupation: 'Student',
  pan: 'DEMO-2468',
  aadhaar: 'DEMO-1357',
  senior: 'No',
  existing: 'No',
};
const pad = (n) => String(n).padStart(2, '0');
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function BirthDate({ value, onChange }) {
  const [year = '', month = '', day = ''] = value.split('-');
  const today = new Date(),
    current = today.getFullYear();
  const maxMonth = Number(year) === current ? today.getMonth() + 1 : 12;

  function days(y, m) {
    if (!m) return 31;
    if (Number(y) === current && Number(m) === today.getMonth() + 1) return today.getDate();
    return new Date(y.length === 4 ? Number(y) : 2000, Number(m), 0).getDate();
  }

  function change(y, m, d) {
    if (Number(y) === current && Number(m) > today.getMonth() + 1) m = '';
    onChange([y, m, d].join('-'));
  }
  return (
    <div role="group" className="birth" aria-label="Date of birth">
      Date of birth
      <div>
        <input
          required
          aria-label="Birth day"
          placeholder="DD"
          inputMode="numeric"
          maxLength={2}
          pattern={Array.from({ length: days(year, month) }, (_, i) =>
            i < 9 ? '0?' + (i + 1) : String(i + 1),
          ).join('|')}
          title={`Enter a day from 1 to ${days(year, month)}`}
          value={day}
          onChange={(e) => change(year, month, e.target.value.replace(/\D/g, ''))}
        />
        <select
          required
          aria-label="Birth month"
          value={month}
          onChange={(e) => change(year, e.target.value, day)}
        >
          <option disabled value="">
            Month
          </option>
          {months.slice(0, maxMonth).map((m, i) => (
            <option key={m} value={pad(i + 1)}>
              {m}
            </option>
          ))}
        </select>
        <input
          required
          aria-label="Birth year"
          placeholder="YYYY"
          inputMode="numeric"
          maxLength={4}
          pattern="[0-9]{4}"
          title="Enter a four-digit year"
          value={year}
          ref={(input) =>
            input?.setCustomValidity(
              year && (Number(year) < 1900 || Number(year) > current)
                ? 'Enter a year from 1900 to ' + current
                : '',
            )
          }
          onChange={(e) => change(e.target.value.replace(/\D/g, ''), month, day)}
        />
      </div>
      <input type="hidden" name="dob" value={[year, month, pad(day)].join('-')} />
    </div>
  );
}

function Field({ field: [key, label, kind], value = '', update }) {
  if (kind === 'date') return <BirthDate value={value} onChange={update} />;
  const demo = ['pan', 'aadhaar'].includes(key);
  if (key === 'email')
    return (
      <label>
        Registered email
        <input type="email" name="email" value={value} readOnly autoComplete="off" />
      </label>
    );
  const props = { name: key, required: true, value, onChange: (e) => update(e.target.value) };
  return (
    <label>
      {label}
      {Array.isArray(kind) ? (
        <select {...props}>
          <option value="" disabled>
            Select
          </option>
          {kind.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      ) : (
        <input
          {...props}
          autoComplete="off"
          type={kind || 'text'}
          maxLength={key === 'name' ? 60 : 120}
          inputMode={key === 'postal' ? 'numeric' : undefined}
          pattern={demo ? 'DEMO-[0-9]{4}' : key === 'postal' ? '[0-9]{6}' : undefined}
          placeholder={demo ? 'DEMO-1234' : undefined}
          title={demo ? 'Use DEMO- followed by four digits' : undefined}
        />
      )}
    </label>
  );
}

export default function Application({ email, cancel, send, busy, error, clear }) {
  const [step, setStep] = useState(0);
  const [notice, setNotice] = useState('');
  const [values, setValues] = useState(() => ({
    email,
    form: String(10000000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 90000000)),
  }));

  function fillDemoDetails() {
    const keys = (step ? additional : personal)
      .map(([key]) => key)
      .filter((key) => Object.hasOwn(demoProfile, key));
    const missing = keys.filter(
      (key) => !values[key]?.trim() || (key === 'dob' && values.dob.split('-').some((v) => !v)),
    );
    setNotice(
      missing.length
        ? 'Filled ' + missing.length + ' blank fields on this page.'
        : 'All demo fields are already filled.',
    );
    setValues((current) => {
      const filled = { ...current };
      for (const key of missing) {
        filled[key] = demoProfile[key];
      }
      if (!step && current.dob) {
        const [year, month, day] = current.dob.split('-');
        const thisYear = Number(year) === new Date().getFullYear();
        filled.dob = [year || '2000', month || '01', day || (thisYear ? '01' : '15')].join('-');
      }
      return filled;
    });
  }

  function move(form, direction) {
    setNotice('');
    const data = new FormData(form);
    const next = { ...values, ...Object.fromEntries(data) };
    if (step === 2) {
      next.services = data.getAll('service').join(',');
      next.declare = data.get('declare') || '';
      delete next.service;
    }
    const { password, confirm, next: pin, ...safe } = next;
    setValues(safe);
    if (step === 2 && direction === 1 && pin !== confirm) return clear('PINs do not match');
    if (step === 2 && direction === 1) return send('signup', next);
    clear('');
    setStep(step + direction);
    window.scrollTo(0, 0);
  }
  return (
    <section className="application">
      <small>APPLICATION · PAGE {step + 1} OF 3</small>
      <ol>
        {steps.map((s, i) => (
          <li key={s} className={i <= step ? 'active' : ''}>
            {s}
          </li>
        ))}
      </ol>
      <div className="step-title">
        <h2>{steps[step]}</h2>
        {step < 2 && (
          <button type="button" onClick={fillDemoDetails} title="Fill empty fields on this page">
            <WandSparkles />
            Dummy details
          </button>
        )}
      </div>
      <p>
        Use fictional details only.{' '}
        {step === 0 && 'Your email comes from your website registration and cannot be edited here.'}{' '}
        {step === 1 && 'For both IDs, enter DEMO- followed by four digits.'}
      </p>
      {notice && <p role="status">{notice}</p>}
      <form
        autoComplete="off"
        key={step}
        onChange={() => setNotice('')}
        onSubmit={(e) => {
          e.preventDefault();
          move(e.currentTarget, 1);
        }}
      >
        {step < 2 ? (
          <div className="fields">
            {(step ? additional : personal).map((field) => (
              <Field
                key={field[0]}
                field={field}
                value={values[field[0]]}
                update={(v) => setValues((old) => ({ ...old, [field[0]]: v }))}
              />
            ))}
          </div>
        ) : (
          <>
            <fieldset>
              <legend>Account type</legend>
              <div className="fields">
                {['Savings', 'Current', 'Fixed deposit', 'Recurring deposit'].map((t) => (
                  <label key={t}>
                    <input
                      type="radio"
                      name="type"
                      value={t}
                      required
                      defaultChecked={values.type === t}
                    />
                    {t} account
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>Transaction PIN</legend>
              <div className="fields">
                <SetPin />
              </div>
              <p>Choose six digits for card login and transactions.</p>
            </fieldset>
            <fieldset>
              <legend>Services requested</legend>
              <div className="fields">
                {services.map((s) => (
                  <label key={s}>
                    <input
                      type="checkbox"
                      name="service"
                      value={s}
                      defaultChecked={values.services?.split(',').includes(s)}
                    />
                    {s}
                  </label>
                ))}
              </div>
            </fieldset>
            <label>
              <input
                required
                type="checkbox"
                name="declare"
                value="yes"
                defaultChecked={!!values.declare}
              />
              I confirm the details on this demo application are correct.
            </label>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          <button type="button" onClick={cancel} disabled={busy}>
            Cancel
          </button>
          {step > 0 && (
            <button type="button" onClick={(e) => move(e.currentTarget.form, -1)} disabled={busy}>
              Back
            </button>
          )}
          <button className="primary" disabled={busy}>
            {step === 2 ? 'Submit application' : 'Next'}
          </button>
        </div>
      </form>
    </section>
  );
}
