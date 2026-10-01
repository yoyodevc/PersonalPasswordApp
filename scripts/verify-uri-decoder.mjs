import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

if (!process.argv.includes('--worker')) {
  const result = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--worker'], {
    timeout: 5000,
    encoding: 'utf8',
  });
  assert.equal(result.error, undefined, 'Query decoding exceeded the bounded check');
  assert.equal(result.status, 0, result.stderr);
  process.stdout.write(result.stdout);
} else {
  const require = createRequire(import.meta.url);
  const routerRequire = createRequire(require.resolve('expo-router'));
  const query = (await import(pathToFileURL(routerRequire.resolve('query-string')))).default;
  const cases = [
    ['', {}],
    ['title=DemoPortal', { title: 'DemoPortal' }],
    ['q=hello%20world', { q: 'hello world' }],
    ['q=a+b', { q: 'a b' }],
    ['q=%F0%9F%94%90', { q: '🔐' }],
    ['q=%26%3D%3F%23', { q: '&=?#' }],
    ['a=1&a=2', { a: ['1', '2'] }],
    ['a=&b&c=0', { a: '', b: null, c: '0' }],
    ['n=12&enabled=true', { enabled: 'true', n: '12' }],
    ['route=%2Faccount&return=%2Fsync', { return: '/sync', route: '/account' }],
    ['code=SyntheticOnly&state=fixture', { code: 'SyntheticOnly', state: 'fixture' }],
    ['q=%25', { q: '%' }],
  ];
  for (const [input, expected] of cases) {
    assert.deepEqual({ ...query.parse(input) }, expected);
    assert.deepEqual({ ...query.parse(query.stringify(expected)) }, expected);
  }
  for (const malformed of ['%E0%A4%A', '%C2', '%FE%FF', '%C0'.repeat(2048)]) {
    assert.equal(typeof query.parse(`q=${malformed}`).q, 'string');
  }
  console.log('URI decoder: 12 query round trips and 4 malformed inputs passed');
}
