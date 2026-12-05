const assert = require('assert');
const S = require(require('path').resolve(process.argv[2] || __dirname + '/../app.js'));

// shortcode
assert.strictEqual(S.parseShortcode('https://www.instagram.com/p/CxYz_12-ab/?igsh=abc'), 'CxYz_12-ab');
assert.strictEqual(S.parseShortcode('instagram.com/reel/ABC123/'), 'ABC123');
assert.strictEqual(S.parseShortcode('https://www.instagram.com/usuario/p/XYZ9/'), 'XYZ9');
assert.strictEqual(S.parseShortcode('https://example.com/p/ABC'), null);
assert.strictEqual(S.parseShortcode(''), null);

// pegado
const p = S.parsePasted('@ana me encanta @luis @pedro\nbeto: quiero\n\ncarla\nana segundo comentario\n@@@');
assert.deepStrictEqual(p.map(x=>x.username), ['ana','beto','carla','ana']);
assert.strictEqual(p[0].text, 'me encanta @luis @pedro');

// reglas
let e = S.buildEntries(p, {});
assert.strictEqual(e.length, 3);                       // ana una sola vez
e = S.buildEntries(p, {exclude:['@Beto']});
assert.deepStrictEqual(e.map(x=>x.username), ['ana','carla']);
e = S.buildEntries(p, {minMentions:2});
assert.deepStrictEqual(e.map(x=>x.username), ['ana']);
e = S.buildEntries(p, {keyword:'QUIERO'});
assert.deepStrictEqual(e.map(x=>x.username), ['beto']);

// sorteo
const r = S.pickWinners(e = [1,2,3,4,5].map(i=>({username:'u'+i})), 2, 2);
assert.strictEqual(r.winners.length, 2); assert.strictEqual(r.backups.length, 2);
assert.strictEqual(new Set([...r.winners,...r.backups].map(x=>x.username)).size, 4);
assert.strictEqual(S.pickWinners(e, 10, 5).winners.length, 5);
assert.strictEqual(S.pickWinners(e, 10, 5).backups.length, 0);

// uniformidad (chi-cuadrado aproximado, 6 participantes, 60000 sorteos)
const N=6, T=60000, c=new Array(N).fill(0);
for(let i=0;i<T;i++) c[S.randInt(N)]++;
const exp=T/N, chi=c.reduce((a,o)=>a+(o-exp)**2/exp,0);
console.log('conteos', c, 'chi2', chi.toFixed(2), '(crítico 0.001 con 5 gl = 20.5)');
assert.ok(chi < 20.5);
console.log('TODO OK');
