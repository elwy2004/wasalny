const YEAR_S = 31_536_000;

/** Language and theme: a cookie so the website's server can render them, and localStorage because iOS apps have no cookies. */
export function savePreference(name: string, value: string): void {
  document.cookie = `${name}=${value}; path=/; max-age=${YEAR_S}; samesite=lax`;
  try {
    localStorage.setItem(name, value);
  } catch {
    // Private browsing: the cookie still covers the website.
  }
}

export function readPreference(name: string): string | null {
  try {
    return localStorage.getItem(name);
  } catch {
    return null;
  }
}
