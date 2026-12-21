// Isolated fixtures compute a response using their own random test key. There
// is no test flag or fixed challenge code in the deployed application.
import { challenge, answer } from '../cloud/challenge.mjs';
import { randomBytes } from 'node:crypto';
const password = randomBytes(24).toString('hex');
export async function signForm(key, extra = {}) {
  const { nonce } = await challenge(key);
  const captcha = await answer(key, nonce.split('.').slice(0, 2).join('.'));
  return new URLSearchParams({
    username: 'operator',
    password,
    confirm: password,
    setup: key,
    nonce,
    captcha,
    ...extra,
  });
}
