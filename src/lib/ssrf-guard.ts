// SSRF protection — block requests to private/internal IPs and risky ports
// Used by /api/generate when sourceType=url

const BLOCKED_HOST_PATTERNS = [
  /^127\./,                              // loopback
  /^10\./,                               // RFC1918 private
  /^172\.(1[6-9]|2\d|3[01])\./,          // RFC1918 private
  /^192\.168\./,                         // RFC1918 private
  /^169\.254\./,                         // link-local (AWS/GCP/Azure IMDS)
  /^0\./,                                // null route
  /^::1$/,                               // IPv6 loopback
  /^::ffff:/i,                           // IPv4-mapped IPv6; avoid normalization bypasses
  /^fc00:/i,                             // IPv6 unique local
  /^fe80:/i,                             // IPv6 link-local
  /^localhost$/i,
  /\.internal$/i,                        // GCP internal
  /\.local$/i,                           // mDNS / Bonjour
];

const BLOCKED_PORTS = new Set([
  22, 23, 25, 110, 143,                  // SSH/Telnet/SMTP/POP3/IMAP
  3306, 5432, 5433, 6379, 11211,         // DB / cache
  9200, 9300, 27017, 28017,              // Elasticsearch / Mongo
  2375, 2376,                            // Docker
  8080, 8443, 9000,                      // common internal HTTP
]);

export function isSafeUrl(raw: string): { safe: boolean; reason?: string } {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { safe: false, reason: "Invalid URL format" };
  }

  if (!["http:", "https:"].includes(url.protocol)) {
    return { safe: false, reason: `Scheme ${url.protocol} not allowed` };
  }

  const host = url.hostname
    .replace(/^\[|\]$/g, "")             // strip IPv6 brackets
    .replace(/\.$/, "")                  // normalize localhost. / internal.
    .toLowerCase();

  // Reject IP-as-decimal tricks (e.g., http://2130706433 = 127.0.0.1)
  if (/^\d+$/.test(host)) {
    return { safe: false, reason: "Numeric host not allowed" };
  }

  for (const pattern of BLOCKED_HOST_PATTERNS) {
    if (pattern.test(host)) {
      return { safe: false, reason: "Private or reserved host range" };
    }
  }

  const port = url.port
    ? parseInt(url.port, 10)
    : (url.protocol === "https:" ? 443 : 80);
  if (BLOCKED_PORTS.has(port)) {
    return { safe: false, reason: `Port ${port} not allowed` };
  }

  return { safe: true };
}
