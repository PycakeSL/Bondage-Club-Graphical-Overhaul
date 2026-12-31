// Looks for things that must never get into this public repository: passwords, tokens, e-mail
// addresses, folders of somebody's computer. It says where they are, never what they are.
//   node tools/check-secrets.mjs            every file that git has or would take
//   node tools/check-secrets.mjs --staged   only the coming commit, and who it says made it
//
// Your own private words, such as your name, go in the file .private-words, one on each line.
// Git ignores that file.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const KINDS = [
  ['a private key', /-----BEGIN [A-Z ]*PRIVATE KEY/],
  [
    'a token',
    /\b(gh[pousr]_[A-Za-z0-9]{20}|github_pat_\w{20}|glpat-[\w-]{20}|npm_[A-Za-z0-9]{30})/,
  ],
  [
    'a token',
    /\b(sk-[\w-]{20}|AKIA[A-Z0-9]{16}|AIza[\w-]{30}|xox[abeprs]-[\w-]{10}|eyJ[\w-]{15,}\.eyJ)/,
  ],
  ['a webhook', /discord(app)?\.com\/api\/webhooks\/\d/i],
  // password: "…", also with other names, and PASSWORD=… as in a settings file. Not
  // "$(…)", which only says where to get it.
  [
    'a password',
    /(passw(or)?d|passwort|pwd|secret|token|api_?key)["'`]?\s*[:=]=*\s*(["'`])(?!\3|\$[({]).{3,}?\3/i,
  ],
  ['a password', /(PASSWORD|SECRET|TOKEN|API_?KEY)\w*\s*=\s*[^\s"'`$=]{4,}/],
  // Not name@1.2.3, which is a version of a package.
  ['an e-mail address', /[\w.+-]+@(?!\d+\.\d+\.)([\w-]+\.)+[a-z]{2,}/i],
  ['a folder of somebody', /([a-z]:[\\/]+|\/[a-z]\/)users[\\/]+\w|(?<![\w.])\/(home|Users)\/\w/i],
];

/** Addresses that belong to nobody, or to a service. */
const HARMLESS =
  /\bgit@|[\w.+-]*noreply[\w.-]*@[\w.-]+|[\w.+-]+@([\w-]+\.)*(noreply\.[\w.-]+|example\.\w+)/gi;

/**
 * @param {string} text
 * @param {string[]} [privateWords]
 * @returns {{ line: number, kind: string }[]}
 */
export function findSecrets(text, privateWords = []) {
  const words = privateWords.map((word) => word.toLowerCase());
  return text.split('\n').flatMap((content, index) => {
    const rest = content.replace(HARMLESS, ' ');
    const kinds = KINDS.filter(([, pattern]) => pattern.test(rest)).map(([kind]) => kind);
    if (words.some((word) => content.toLowerCase().includes(word))) kinds.push('a private word');
    return [...new Set(kinds)].map((kind) => ({ line: index + 1, kind }));
  });
}

function main() {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const git = (...args) => execFileSync('git', args, { cwd: root, maxBuffer: 2 ** 28 });
  const list = (...args) =>
    git(...args, '-z')
      .toString()
      .split('\0')
      .filter(Boolean);

  const own = `${root}.private-words`;
  const words = existsSync(own)
    ? readFileSync(own, 'utf8')
        .split('\n')
        .map((word) => word.trim())
        .filter(Boolean)
    : [];

  const staged = process.argv.includes('--staged');
  const files = staged
    ? list('diff', '--cached', '--name-only', '--diff-filter=d')
    : list('ls-files', '--cached', '--others', '--exclude-standard').filter((file) =>
        existsSync(root + file),
      );

  const found = [];
  for (const file of files) {
    for (const { kind } of findSecrets(file, words)) found.push(`${file}: ${kind} in its name`);
    const content = staged ? git('show', `:${file}`) : readFileSync(root + file);
    if (content.includes(0)) continue; // a picture
    for (const { line, kind } of findSecrets(content.toString(), words)) {
      found.push(`${file}:${line}: ${kind}`);
    }
  }
  if (staged) {
    // Everybody may use their own address, but not one they called private.
    for (const who of ['GIT_AUTHOR_IDENT', 'GIT_COMMITTER_IDENT']) {
      const name = git('var', who).toString().toLowerCase();
      if (words.some((word) => name.includes(word.toLowerCase()))) {
        found.push(
          'the name or e-mail address that git would write into the commit: a private word',
        );
      }
    }
  }

  if (found.length > 0) {
    console.error(`This must not get into a public repository:\n  ${found.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`Nothing private in ${files.length} files.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
