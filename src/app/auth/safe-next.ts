// Only same-site paths may be a post-login destination ("/tracker", "/?companies=…"),
// never "//evil.com" or "https://evil.com" — that would be an open redirect.
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return '/';
  return next;
}
