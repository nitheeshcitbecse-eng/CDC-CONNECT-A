// Pulls the invite token out of whatever the alumnus pasted: a web join link
// (https://site/join/<token>), an app link (cdcconnect://join/<token>) or the bare token.
const TOKEN = /^[A-Za-z0-9_-]{8,64}$/;

export function extractInviteToken(input = "") {
  const text = String(input).trim();
  if (!text) return null;
  const fromLink = /\/join\/([A-Za-z0-9_-]{8,64})(?:[/?#]|$)/.exec(text);
  if (fromLink) return fromLink[1];
  return TOKEN.test(text) ? text : null;
}
