/** URL safe to log: user name and password removed. */
export function redactUrl(raw: string): string {
  try {
    const u = new URL(raw);
    if (u.username || u.password) { u.username = ''; u.password = ''; }
    return u.toString().replace(/\/$/, '');
  } catch {
    return '(invalid URL)';
  }
}
