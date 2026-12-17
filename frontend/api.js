export async function bankRequest(action, values, token = '') {
  const response = await fetch('/api', {
    method: 'POST',
    headers: { 'X-Bank': '1' },
    body: new URLSearchParams({ token, ...values, op: action }),
  });
  if (!response.ok) {
    const reason = await response.text();
    if (action === 'register' && reason === 'Session expired') {
      throw Error(
        'This server is running an older version of Harbor Bank. Restart StartBank.cmd, then try registering again.',
      );
    }
    throw Error(reason);
  }
  return response.json();
}
