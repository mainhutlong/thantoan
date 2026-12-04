const { execFileSync } = require('child_process');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const tsxCli = path.join(rootDir, 'node_modules', 'tsx', 'dist', 'cli.mjs');
const tsScript = path.join(__dirname, 'build_templates.ts');

execFileSync(process.execPath, [tsxCli, tsScript], {
  cwd: rootDir,
  stdio: 'inherit',
});
