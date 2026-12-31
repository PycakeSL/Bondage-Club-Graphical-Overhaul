import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findSecrets } from '../../tools/check-secrets.mjs';

const kinds = (text, words) => findSecrets(text, words).map(({ kind }) => kind);

// Put together from pieces, or the check would find them in this very file.
const at = '@';
const word = 'pass' + 'word';
const users = 'Users';

for (const [name, text, kind] of [
  ['a GitHub token', 'x = gh' + 'p_' + 'a1B2'.repeat(9), 'a token'],
  ['a fine-grained GitHub token', 'github' + '_pat_' + 'a1B2'.repeat(9), 'a token'],
  ['a key of a service', 'sk' + '-ant-' + 'a1B2'.repeat(9), 'a token'],
  ['a private key', '-----BEGIN RSA ' + 'PRIVATE KEY-----', 'a private key'],
  ['a password in code', `${word}: 'hunter2'`, 'a password'],
  ['a password in JSON', `{ "${word}": "hunter2" }`, 'a password'],
  ['a password in a comparison', `if (${word} === "hunter2")`, 'a password'],
  ['a password in a settings file', `BOT_${word.toUpperCase()}=hunter2`, 'a password'],
  ['an e-mail address', `write to someone${at}mail.org please`, 'an e-mail address'],
  ['an address that starts with numbers', `someone${at}163.com`, 'an e-mail address'],
  [
    'a private address beside a harmless one',
    `a${at}example.com b${at}mail.org`,
    'an e-mail address',
  ],
  ['a Windows folder', `C:\\${users}\\somebody\\game`, 'a folder of somebody'],
  ['a Windows folder in JSON', `C:\\\\${users}\\\\somebody`, 'a folder of somebody'],
  ['a Windows folder in Git Bash', `/c/${users}/somebody`, 'a folder of somebody'],
  ['a Linux folder', `cd /ho${'me'}/somebody`, 'a folder of somebody'],
]) {
  test(`finds ${name}`, () => assert.deepEqual(kinds(text), [kind]));
}

for (const [name, text] of [
  ['a package with its version', 'pnpm@12.31.0 @eslint/js@10.0.1 thing@1.0.0-rc.one'],
  ['an address that belongs to nobody', 'noreply@anthropic.com 1+a@users.noreply.github.com'],
  ['where to fetch a repository', 'git@github.com:PycakeSL/thing.git'],
  ['the mere word', `Never put a ${word} here; the ${word} field stays empty: ${word} = ''`],
  ['a token that is fetched, not written down', 'GH_TOKEN="$(gh auth token)"'],
  ['a web page about users', 'https://example.com/users/list'],
]) {
  test(`leaves alone ${name}`, () => assert.deepEqual(kinds(text), []));
}

test('finds your own private words, in any spelling, and says on which line', () => {
  assert.deepEqual(findSecrets('one\ntwo SomeBody2 three', ['somebody']), [
    { line: 2, kind: 'a private word' },
  ]);
});
