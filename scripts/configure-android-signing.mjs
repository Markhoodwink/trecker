import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const SIGNING_START_MARKER = '// TRECKER_RELEASE_SIGNING_CONFIG_START';
const SIGNING_END_MARKER = '// TRECKER_RELEASE_SIGNING_CONFIG_END';
const SIGNING_ATTACH_MARKER = '// TRECKER_RELEASE_SIGNING_ATTACH';

const REQUIRED_SIGNING_ENV_VARS = [
  'KEYSTORE_FILE',
  'KEYSTORE_PASSWORD',
  'KEY_ALIAS',
  'KEY_PASSWORD',
];

export function computeVersionCode(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(String(version).trim());
  if (!match) {
    throw new Error(`Некорректный формат версии для Android versionCode: "${version}"`);
  }
  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = Number(match[3]);
  return major * 10000 + minor * 100 + patch;
}

export function readPackageVersion(cwd = process.cwd()) {
  const pkgPath = path.resolve(cwd, 'package.json');
  if (!fs.existsSync(pkgPath)) {
    return null;
  }
  const parsed = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
  return typeof parsed?.version === 'string' && parsed.version.trim().length > 0
    ? parsed.version.trim()
    : null;
}

export function validateSigningEnv(env = process.env, requireReleaseSigning = false) {
  const missing = REQUIRED_SIGNING_ENV_VARS.filter(
    (name) => !env[name] || String(env[name]).trim().length === 0,
  );
  if (requireReleaseSigning && missing.length > 0) {
    throw new Error(
      `Для release-подписи Android APK не заданы переменные окружения: ${missing.join(', ')}`,
    );
  }
  return {
    configured: missing.length === 0,
    missing,
  };
}

function buildSigningConfigBlock(indent) {
  const lines = [
    `${indent}${SIGNING_START_MARKER}`,
    `${indent}def treckerKeystoreFile = System.getenv("KEYSTORE_FILE")`,
    `${indent}def treckerKeystorePassword = System.getenv("KEYSTORE_PASSWORD")`,
    `${indent}def treckerKeyAlias = System.getenv("KEY_ALIAS")`,
    `${indent}def treckerKeyPassword = System.getenv("KEY_PASSWORD")`,
    `${indent}def treckerRequireReleaseSigning = System.getenv("REQUIRE_RELEASE_SIGNING") == "true"`,
    `${indent}def treckerHasReleaseSigning = treckerKeystoreFile && treckerKeystorePassword && treckerKeyAlias && treckerKeyPassword`,
    `${indent}if (treckerRequireReleaseSigning && !treckerHasReleaseSigning) {`,
    `${indent}    throw new GradleException("Отсутствуют переменные окружения для подписи release APK (KEYSTORE_FILE, KEYSTORE_PASSWORD, KEY_ALIAS, KEY_PASSWORD)")`,
    `${indent}}`,
    `${indent}signingConfigs {`,
    `${indent}    release {`,
    `${indent}        if (treckerHasReleaseSigning) {`,
    `${indent}            storeFile file(treckerKeystoreFile)`,
    `${indent}            storePassword treckerKeystorePassword`,
    `${indent}            keyAlias treckerKeyAlias`,
    `${indent}            keyPassword treckerKeyPassword`,
    `${indent}        }`,
    `${indent}    }`,
    `${indent}}`,
    `${indent}${SIGNING_END_MARKER}`,
  ];
  return lines.join('\n');
}

function buildReleaseAttachBlock(indent) {
  const lines = [
    `${indent}${SIGNING_ATTACH_MARKER}`,
    `${indent}if (treckerHasReleaseSigning) {`,
    `${indent}    signingConfig signingConfigs.release`,
    `${indent}}`,
  ];
  return lines.join('\n');
}

function patchDefaultConfigVersion(content, version) {
  if (!version) {
    return content;
  }
  const versionCode = computeVersionCode(version);
  let next = content;
  next = next.replace(
    /(defaultConfig\s*\{[\s\S]*?\bversionCode\s+)\d+/,
    `$1${versionCode}`,
  );
  next = next.replace(
    /(defaultConfig\s*\{[\s\S]*?\bversionName\s+["'])[^"']*(["'])/,
    `$1${version}$2`,
  );
  return next;
}

export function patchAndroidBuildGradle(content, options = {}) {
  const eol = content.includes('\r\n') ? '\r\n' : '\n';
  let normalized = content.replace(/\r\n/g, '\n');

  if (options.version) {
    normalized = patchDefaultConfigVersion(normalized, options.version);
  }

  const buildTypesMatch = /^([ \t]*)buildTypes\s*\{/m.exec(normalized);
  if (!buildTypesMatch) {
    throw new Error('В android/app/build.gradle не найден блок buildTypes { ... }');
  }
  const blockIndent = buildTypesMatch[1];
  const signingBlock = buildSigningConfigBlock(blockIndent);

  const existingBlockRegex = new RegExp(
    `[ \\t]*${SIGNING_START_MARKER}[\\s\\S]*?${SIGNING_END_MARKER}`,
  );
  if (existingBlockRegex.test(normalized)) {
    normalized = normalized.replace(existingBlockRegex, signingBlock);
  } else {
    normalized = normalized.replace(
      /^([ \t]*)buildTypes\s*\{/m,
      `${signingBlock}\n$1buildTypes {`,
    );
  }

  const buildTypesIndex = normalized.search(/^[ \t]*buildTypes\s*\{/m);
  const afterBuildTypes = normalized.slice(buildTypesIndex);
  const releaseMatch = /^([ \t]*)release\s*\{/m.exec(afterBuildTypes);
  if (!releaseMatch) {
    throw new Error('В android/app/build.gradle не найден блок buildTypes.release { ... }');
  }

  if (!normalized.includes(SIGNING_ATTACH_MARKER)) {
    const releaseIndent = `${releaseMatch[1]}    `;
    const attachBlock = buildReleaseAttachBlock(releaseIndent);
    const patchedAfter = afterBuildTypes.replace(
      /^([ \t]*)release\s*\{/m,
      `$1release {\n${attachBlock}`,
    );
    normalized = normalized.slice(0, buildTypesIndex) + patchedAfter;
  }

  return eol === '\r\n' ? normalized.replace(/\n/g, '\r\n') : normalized;
}

export function configureAndroidSigning(gradlePath, options = {}) {
  const env = options.env ?? process.env;
  const requireReleaseSigning =
    Boolean(options.requireReleaseSigning) || env.REQUIRE_RELEASE_SIGNING === 'true';

  validateSigningEnv(env, requireReleaseSigning);

  const resolvedPath = path.resolve(gradlePath);
  if (!fs.existsSync(resolvedPath)) {
    throw new Error(`Файл Gradle не найден: ${resolvedPath}`);
  }

  const original = fs.readFileSync(resolvedPath, 'utf-8');
  const version = options.version ?? readPackageVersion(options.cwd ?? process.cwd());
  const patched = patchAndroidBuildGradle(original, { version });

  if (patched !== original) {
    fs.writeFileSync(resolvedPath, patched, 'utf-8');
  }

  return {
    changed: patched !== original,
    gradlePath: resolvedPath,
    version,
  };
}

function parseCliArgs(argv) {
  let gradlePath = 'android/app/build.gradle';
  let requireReleaseSigning = false;
  let version = undefined;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--require-release-signing') {
      requireReleaseSigning = true;
    } else if (arg === '--version' && argv[i + 1]) {
      version = argv[i + 1];
      i += 1;
    } else if (!arg.startsWith('--')) {
      gradlePath = arg;
    }
  }

  return { gradlePath, requireReleaseSigning, version };
}

function isExecutedDirectly() {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return pathToFileURL(path.resolve(entry)).href === import.meta.url;
  } catch {
    return false;
  }
}

if (isExecutedDirectly()) {
  try {
    const args = parseCliArgs(process.argv.slice(2));
    const result = configureAndroidSigning(args.gradlePath, {
      requireReleaseSigning: args.requireReleaseSigning,
      version: args.version,
    });
    console.log(
      `[android-signing] ${result.changed ? 'Обновлён' : 'Уже актуален'}: ${result.gradlePath}${
        result.version ? ` (версия ${result.version})` : ''
      }`,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[android-signing] Ошибка: ${message}`);
    process.exit(1);
  }
}
