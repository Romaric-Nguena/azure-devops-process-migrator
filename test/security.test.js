const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { normalizeOrganizationUrl, registerSecret, resetLogSecrets, redactSensitiveText } = require('../build/common/Security.js');
const { NodeJsUtility } = require('../build/nodejs/NodeJsUtilities.js');
const { FileLogger } = require('../build/nodejs/FileLogger.js');
const { LogLevel, Modes } = require('../build/common/Interfaces.js');
const { Utility } = require('../build/common/Utilities.js');
const { parseCommandLine } = require('../build/nodejs/ConfigurationProcessor.js');

for (const url of [
  'https://attacker.example/org', 'http://dev.azure.com/org',
  'https://dev.azure.com.attacker.example/org', 'https://org.visualstudio.com.attacker.example/',
  'https://dev.azure.com@attacker.example/org', 'https://user:password@dev.azure.com/org',
  'https://dev.azure.com/org?access_token=private', 'https://dev.azure.com/org#private',
  'https://dev.azure.com:8443/org', 'https://dev.azure.com/org/extra',
  'https://dev.azure.com/org%2Fextra', 'https://dev.azure.com\\org', ' https://dev.azure.com/org'
]) {
  test(`credentials cannot target untrusted URL shape: ${url.replace(/password|private/g, 'example')}`, () => {
    assert.equal(normalizeOrganizationUrl(url), undefined);
    assert.throws(() => NodeJsUtility.createAuthenticatedWebApi(url, 'synthetic-pat'), /untrusted organization/);
  });
}

test('Azure cloud and legacy organization URLs are accepted and normalized', () => {
  assert.equal(normalizeOrganizationUrl('https://dev.azure.com/example-org/'), 'https://dev.azure.com/example-org');
  assert.equal(normalizeOrganizationUrl('https://example-org.visualstudio.com/'), 'https://example-org.visualstudio.com');
});

test('authenticated HTTP client blocks redirects and cross-origin Authorization', () => {
  const client = NodeJsUtility.createAuthenticatedWebApi('https://dev.azure.com/example', 'synthetic-pat');
  assert.equal(client.options.allowRedirects, false);
  assert.equal(client.options.allowRedirectDowngrade, false);
  assert.equal(client.options.ignoreSslError, false);
  const first = { host: 'dev.azure.com', headers: {} };
  client.authHandler.prepareRequest(first);
  assert.match(first.headers.Authorization, /^Basic /);
  const redirected = { host: 'attacker.example', headers: {} };
  client.authHandler.prepareRequest(redirected);
  assert.equal(redirected.headers.Authorization, undefined);
});

test('console and file logs redact PATs, Basic credentials, URL secrets and terminal controls', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'azdo-security-'));
  const filename = path.join(temp, 'run.log');
  const pat = 'synthetic-pat-only&value=private';
  resetLogSecrets();
  registerSecret(pat);
  const basic = Buffer.from(`PAT:${pat}`).toString('base64');
  const messages = [];
  const original = console.log;
  console.log = value => messages.push(String(value));
  try {
    const logger = new FileLogger(filename, LogLevel.verbose);
    logger.logException(new Error(`PAT ${pat}; Authorization: Basic ${basic}; https://example.invalid/?access_token=unregistered-value ; control=\u001b[2J`));
    const output = messages.join('\n') + fs.readFileSync(filename, 'utf8');
    for (const secret of [pat, basic, 'unregistered-value', '\u001b']) assert.ok(!output.includes(secret));
    assert.match(output, /REDACTED/);
    assert.match(output, /\\u001b/);
  } finally {
    console.log = original;
    resetLogSecrets();
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

test('configuration error logs do not echo URL userinfo or query secrets', () => {
  const messages = [];
  const original = console.log;
  console.log = value => messages.push(String(value));
  try {
    assert.equal(Utility.validateConfiguration({
      sourceAccountUrl: 'https://user:hidden-value@dev.azure.com/org?token=other-hidden',
      sourceAccountToken: 'synthetic-pat', sourceProcessName: 'Example', options: {}
    }, Modes.export), false);
    assert.ok(!messages.join('\n').includes('hidden-value'));
    assert.ok(!messages.join('\n').includes('other-hidden'));
  } finally { console.log = original; }
});

test('unknown option errors do not echo arbitrary command-line content', () => {
  assert.throws(() => parseCommandLine(['--unknown=secret-value']), error =>
    /Unknown command-line option/.test(error.message) && !error.message.includes('secret-value'));
});

test('sensitive output files are owner-only on POSIX, including existing files', { skip: process.platform === 'win32' }, async () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'azdo-private-output-'));
  const filename = path.join(temp, 'process.json');
  try {
    fs.writeFileSync(filename, '{}', { mode: 0o644 });
    fs.chmodSync(filename, 0o644);
    await NodeJsUtility.writeJsonToFile(filename, { private: 'example' });
    assert.equal(fs.statSync(filename).mode & 0o777, 0o600);
    const log = path.join(temp, 'run.log');
    new FileLogger(log, LogLevel.verbose);
    assert.equal(fs.statSync(log).mode & 0o777, 0o600);
  } finally { fs.rmSync(temp, { recursive: true, force: true }); }
});

test('output writers refuse symbolic-link targets without modifying the referenced file', async t => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'azdo-link-output-'));
  const target = path.join(temp, 'keep.txt');
  const link = path.join(temp, 'output.json');
  try {
    fs.writeFileSync(target, 'unchanged');
    try { fs.symlinkSync(target, link, 'file'); }
    catch (error) {
      if (['EPERM', 'EACCES', 'ENOTSUP'].includes(error.code)) { t.skip('Symlink creation unavailable'); return; }
      throw error;
    }
    await assert.rejects(NodeJsUtility.writeJsonToFile(link, { overwrite: true }), /symbolic-link/);
    assert.throws(() => new FileLogger(link, LogLevel.verbose), /symbolic-link/);
    assert.equal(fs.readFileSync(target, 'utf8'), 'unchanged');
  } finally { fs.rmSync(temp, { recursive: true, force: true }); }
});

test('output writers refuse hard-linked existing files before truncation', async () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'azdo-hardlink-output-'));
  const target = path.join(temp, 'keep.txt');
  const link = path.join(temp, 'output.json');
  try {
    fs.writeFileSync(target, 'unchanged');
    fs.linkSync(target, link);
    await assert.rejects(NodeJsUtility.writeJsonToFile(link, { overwrite: true }), /shared output/);
    assert.equal(fs.readFileSync(target, 'utf8'), 'unchanged');
  } finally { fs.rmSync(temp, { recursive: true, force: true }); }
});
