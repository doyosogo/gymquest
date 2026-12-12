const credentialName = key => /^(?:x)?(?:rapidapi(?:key|token)|apikey|apitoken|accesskey|subscriptionkey|auth|authtoken|accesstoken|oauthtoken|jwt|token|authorization|credential(?:s)?|password|secret|clientsecret|signature|sig|xamz(?:signature|credential|securitytoken)|xgoog(?:signature|credential))$/i
  .test(key.replace(/[^a-z0-9]/gi, ''))

const remoteUrl = /(?:\bhttps?:)?\/\/[^\s"'<>\x60\\]+/gi

const urlCredential = key => key.toLowerCase() === 'key' || credentialName(key)

function sensitiveUrl(text) {
  try {
    const url = new URL(text, 'https://invalid.example')
    return Boolean(url.username || url.password ||
      [...url.searchParams.keys()].some(urlCredential) ||
      [...new URLSearchParams(url.hash.slice(1)).keys()].some(urlCredential))
  } catch {
    return true
  }
}

export function exerciseDetailText(value) {
  return typeof value === 'string' ? value.replace(remoteUrl, '[external link omitted]').trim() : ''
}

// Work on an export copy. Legacy migration continues to verify the original strings.
export function redactRecoveryValue(raw) {
  function redactString(value) {
    if (/^\s*[[{]/.test(value)) {
      let parsed
      try { parsed = JSON.parse(value) } catch { /* inspect malformed text below */ }
      if (parsed !== undefined) {
        const next = JSON.stringify(parsed, (key, item) => {
          if (credentialName(key)) return '[redacted]'
          return typeof item === 'string' ? redactString(item) : item
        })
        return next === JSON.stringify(parsed) ? value : next
      }
    }
    if (/^\s*[[{]/.test(value)) {
      for (const match of value.matchAll(/["']([\w-]+)["']\s*:/g)) {
        if (credentialName(match[1])) return '[malformed credential-bearing data omitted]'
      }
    }
    const normalised = value.replace(/\\\//g, '/').replace(/\\u(0026|003d|003f|003a|002f)/gi,
      (_, hex) => String.fromCharCode(Number.parseInt(hex, 16)))
    const next = normalised.replace(remoteUrl, url => sensitiveUrl(url) ? '[credential-bearing URL omitted]' : url)
    if (next !== normalised) return next
    return value
  }
  return redactString(raw)
}
