// Fetches the copy of the game that the tests play in, into .game/repo. Only its code is
// fetched now; pictures follow one by one, when a test first needs them.
//   pnpm game            fetches it, or brings it up to date
//   pnpm game <address>  from somewhere else than the game's public repository
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { GAME } from '../test/game/paths.mjs';

const address = process.argv[2] ?? 'https://gitgud.io/BondageProjects/Bondage-College.git';
const CODE = ['*.js', '*.ts', '*.csv', '*.txt', '*.md', '*.css', '*.html', '*.json'];

function git(...args) {
  const { status } = spawnSync('git', args, { stdio: 'inherit' });
  if (status !== 0) process.exit(status ?? 1);
}

if (existsSync(GAME.game)) {
  git('-C', GAME.game, 'pull', '--ff-only');
} else {
  git('clone', '--filter=blob:none', '--depth=1', '--no-checkout', address, GAME.game);
  git('-C', GAME.game, 'sparse-checkout', 'set', '--no-cone', ...CODE);
  git('-C', GAME.game, 'checkout');
}
