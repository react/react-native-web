#!/usr/bin/env node

import childProcess, { type ExecSyncOptions } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { isCancel, password, select } from '@clack/prompts';

const execSync = (
  command: string,
  options: Omit<ExecSyncOptions, 'encoding'> = {}
) =>
  childProcess.execSync(command, {
    stdio: 'inherit',
    ...options,
    encoding: 'utf-8'
  });

if (execSync('git status --porcelain', { stdio: 'pipe' }).trim() !== '') {
  console.error('A release needs a clean git working tree.');
  process.exit(1);
}

const { version: currentVersion }: { version: string } = JSON.parse(
  fs.readFileSync('packages/react-native-web/package.json', {
    encoding: 'utf-8'
  })
);

const distTags = {
  canary: 'canary',
  rc: 'next',
  stable: 'latest'
} as const;

type ReleaseType = keyof typeof distTags;

const abort = () => {
  console.log('Aborted.');
};

const selectVersion = async (type: ReleaseType) => {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-rc\.(\d+))?$/.exec(currentVersion);

  if (!match) {
    throw new Error(`Unsupported package version: ${currentVersion}`);
  }

  const [, major, minor, patch, rc] = match;
  const nextMinor = `${major}.${Number(minor) + 1}.0`;

  if (type === 'canary') {
    const date = new Date().toISOString().slice(0, 10).replaceAll('-', '');

    const sha = execSync('git rev-parse --short=7 HEAD', {
      stdio: 'pipe'
    }).trim();

    return `${nextMinor}-canary-${date}-${sha}`;
  }

  if (rc != null) {
    const base = `${major}.${minor}.${patch}`;
    return type === 'rc' ? `${base}-rc.${Number(rc) + 1}` : base;
  }

  const options =
    type === 'rc'
      ? [
          { label: 'Minor', value: `${nextMinor}-rc.0` },
          { label: 'Major', value: `${Number(major) + 1}.0.0-rc.0` }
        ]
      : [
          { label: 'Patch', value: `${major}.${minor}.${Number(patch) + 1}` },
          { label: 'Minor', value: nextMinor },
          { label: 'Major', value: `${Number(major) + 1}.0.0` }
        ];

  return select({
    message: 'Version bump',
    options: options.map(({ label, value }) => ({
      label: `${label} (${value})`,
      value
    }))
  });
};

const main = async () => {
  console.log(`Current version: ${currentVersion}`);

  const type = await select<ReleaseType>({
    message: 'Release type',
    options: Object.entries(distTags).map(([value, distTag]) => ({
      value: value as ReleaseType,
      label: `${value} (npm tag: ${distTag})`
    }))
  });

  if (isCancel(type)) {
    return abort();
  }

  const distTag = distTags[type];
  const version = await selectVersion(type);

  if (isCancel(version)) {
    return abort();
  }

  const mode = await select<'dry-run' | 'publish'>({
    message: `Release react-native-web@${version} with npm tag "${distTag}"`,
    initialValue: 'dry-run',
    options: [
      { label: 'Dry run (pack tarballs only)', value: 'dry-run' },
      { label: 'Publish', value: 'publish' }
    ]
  });

  if (isCancel(mode)) {
    return abort();
  }

  if (mode === 'publish') {
    try {
      execSync('pnpm whoami', { stdio: 'ignore' });
    } catch {
      console.error('You must be logged in to npm. Run `pnpm login` first.');
      process.exit(1);
    }
  }

  execSync('pnpm test');

  // Ctrl+C makes execSync throw, so the finally block still runs
  process.on('SIGINT', () => {});

  let publishStarted = false;

  try {
    execSync(
      `pnpm -r --filter './packages/*react-native-web*' version ${version} --no-git-checks`
    );

    // The docs show the version, so build after the version change
    execSync('pnpm clean');

    // Also builds react-native-web and the examples app
    execSync('pnpm --filter react-native-web-docs build');

    if (mode === 'dry-run') {
      const packages: { name: string; private: boolean }[] = JSON.parse(
        execSync('pnpm -r ls --json --depth -1', { stdio: 'pipe' })
      );

      const filters = packages
        .filter((pkg) => !pkg.private)
        .map((pkg) => `--filter ${pkg.name}`)
        .join(' ');

      const destination = path.resolve('build');

      fs.rmSync(destination, { recursive: true, force: true });
      execSync(`pnpm ${filters} pack --pack-destination "${destination}"`);
      console.log(`Tarballs: ${destination}`);

      return;
    }

    const oneTimeCode = await password({
      message: 'npm one-time password',
      validate: (value) => {
        if (!value?.trim()) {
          return 'The one-time password is required.';
        }
      }
    });

    if (isCancel(oneTimeCode)) {
      return abort();
    }

    publishStarted = true;

    execSync(
      `pnpm -r publish --tag ${distTag} --otp ${oneTimeCode.trim()} --no-git-checks`
    );
  } catch (error) {
    if (publishStarted && type !== 'canary') {
      console.error(
        `The version changes are kept. Run \`pnpm -r publish --tag ${distTag} --no-git-checks\` to publish the missing packages, then commit and tag ${version}.`
      );
    }

    throw error;
  } finally {
    // Once the publish starts, keep the rc and stable versions
    if (type === 'canary' || !publishStarted) {
      execSync('git checkout -- .');
    }
  }

  // Commit and tag only after a successful publish
  if (type !== 'canary') {
    execSync('git add .');
    execSync(`git commit -m "${version}" --no-verify`);
    execSync(`git tag -fam ${version} "${version}"`);
    execSync('git push --tags origin master');
  }

  // Deploy the docs to GitHub Pages
  if (type === 'stable') {
    execSync('git fetch origin gh-pages');
    execSync('git checkout -B gh-pages FETCH_HEAD');

    try {
      fs.rmSync('docs', { recursive: true, force: true });
      fs.renameSync('packages/react-native-web-docs/dist', 'docs');

      execSync('git add docs');
      execSync('git commit -m "Deploy documentation"');
      execSync('git push origin gh-pages');
    } finally {
      execSync('git checkout -');
    }
  }
};

await main();
