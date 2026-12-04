const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

async function digest(text) {
  const data = new TextEncoder().encode(text);
  return hex(await crypto.subtle.digest('SHA-256', data));
}

/** Solve the server's proof-of-work challenge (only when REQUIRE_POW=true). */
export async function solveChallenge(challenge) {
  const prefix = '0'.repeat(challenge.difficulty);
  let nonce = 0;
  while (nonce < 5_000_000) {
    if ((await digest(`${challenge.challenge}${nonce}`)).startsWith(prefix)) break;
    nonce++;
  }
  return { challenge: challenge.challenge, nonce, expires: challenge.expires, signature: challenge.signature };
}

export const powHeader = (payload) => btoa(JSON.stringify(payload));
