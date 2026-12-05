import assert from 'assert';
import worker from '../worker/index.mjs';
const env = { APIFY_TOKEN: 'secret', ALLOWED_ORIGIN: 'https://ok.test' };
const req = (body, origin = 'https://ok.test', method = 'POST') =>
  new Request('https://w.test/', { method, headers: { Origin: origin, 'Content-Type': 'application/json' }, body: method === 'POST' ? JSON.stringify(body) : undefined });
let calls = [];
globalThis.fetch = async (u, o) => { calls.push({ u, o }); return new Response(JSON.stringify([
  { ownerUsername: 'ana', text: 'hola', ownerProfilePicUrl: 'p' }, { text: 'sin usuario' }]), { status: 200 }); };

let r = await worker.fetch(req({ url: 'https://www.instagram.com/p/AbC123/', limit: 99999 }), env);
let j = await r.json();
assert.strictEqual(r.status, 200); assert.deepStrictEqual(j.comments, [{ username: 'ana', text: 'hola', pic: 'p' }]);
assert.ok(calls[0].u.includes('token=secret')); assert.strictEqual(JSON.parse(calls[0].o.body).resultsLimit, 2000);
assert.strictEqual((await worker.fetch(req({ url: 'https://evil.com/p/x' }), env)).status, 400);
assert.strictEqual((await worker.fetch(req({ url: 'https://instagram.com/p/a/' }, 'https://otro.test'), env)).status, 403);
assert.strictEqual((await worker.fetch(req({}, 'https://ok.test', 'GET'), env)).status, 405);
assert.strictEqual((await worker.fetch(req({ url: 'https://instagram.com/p/a/' }), {})).status, 500);
assert.ok(!JSON.stringify(j).includes('secret'));
console.log('WORKER OK');
