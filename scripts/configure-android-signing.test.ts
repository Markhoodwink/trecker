import { execFileSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const SCRIPT_PATH = path.resolve(process.cwd(), 'scripts/configure-android-signing.mjs');

const SAMPLE_CAPACITOR_GRADLE = `apply plugin: 'com.android.application'

android {
    namespace "ru.markkun.trecker"
    compileSdk rootProject.ext.compileSdkVersion
    defaultConfig {
        applicationId "ru.markkun.trecker"
        minSdkVersion rootProject.ext.minSdkVersion
        targetSdkVersion rootProject.ext.targetSdkVersion
        versionCode 1
        versionName "1.0"
        testInstrumentationRunner "androidx.test.runner.AndroidJUnitRunner"
    }
    buildTypes {
        debug {
            debuggable true
        }
        release {
            minifyEnabled false
            proguardFiles getDefaultFiles('proguard-android.txt'), 'proguard-rules.pro'
        }
    }
}
`;

const tempDirs: string[] = [];

async function createTempGradle(content = SAMPLE_CAPACITOR_GRADLE): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'trecker-gradle-'));
  tempDirs.push(dir);
  const filePath = path.join(dir, 'build.gradle');
  await fs.writeFile(filePath, content, 'utf-8');
  return filePath;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  }
});

describe('configure-android-signing.mjs', () => {
  it('патчет build.gradle идемпотентно без дублирования блоков и не трогает buildTypes.debug', async () => {
    const gradlePath = await createTempGradle();

    execFileSync(process.execPath, [SCRIPT_PATH, gradlePath, '--version', '1.0.1'], {
      stdio: 'pipe',
      env: { ...process.env, REQUIRE_RELEASE_SIGNING: '' },
    });

    const firstPass = await fs.readFile(gradlePath, 'utf-8');
    expect(firstPass).toContain('System.getenv("KEYSTORE_FILE")');
    expect(firstPass).toContain('System.getenv("KEYSTORE_PASSWORD")');
    expect(firstPass).toContain('System.getenv("KEY_ALIAS")');
    expect(firstPass).toContain('System.getenv("KEY_PASSWORD")');
    expect(firstPass).toContain('signingConfigs {');
    expect(firstPass).toContain('signingConfig signingConfigs.release');
    expect(firstPass).toContain('versionCode 10001');
    expect(firstPass).toContain('versionName "1.0.1"');
    expect(firstPass).toContain('debug {\n            debuggable true\n        }');

    execFileSync(process.execPath, [SCRIPT_PATH, gradlePath, '--version', '1.0.1'], {
      stdio: 'pipe',
      env: { ...process.env, REQUIRE_RELEASE_SIGNING: '' },
    });

    const secondPass = await fs.readFile(gradlePath, 'utf-8');
    expect(secondPass).toBe(firstPass);
    expect(secondPass.match(/signingConfigs\s*\{/g)?.length).toBe(1);
    expect(secondPass.match(/signingConfig signingConfigs\.release/g)?.length).toBe(1);
  });

  it('падает с ошибкой при REQUIRE_RELEASE_SIGNING=true, если секреты подписи не заданы', async () => {
    const gradlePath = await createTempGradle();

    const env: NodeJS.ProcessEnv = {
      ...process.env,
      REQUIRE_RELEASE_SIGNING: 'true',
      KEYSTORE_FILE: '',
      KEYSTORE_PASSWORD: '',
      KEY_ALIAS: '',
      KEY_PASSWORD: '',
    };

    expect(() =>
      execFileSync(process.execPath, [SCRIPT_PATH, gradlePath, '--require-release-signing'], {
        stdio: 'pipe',
        env,
      }),
    ).toThrow();
  });

  it('успешно проходит при REQUIRE_RELEASE_SIGNING=true, когда заданы все 4 переменные', async () => {
    const gradlePath = await createTempGradle();

    const env: NodeJS.ProcessEnv = {
      ...process.env,
      REQUIRE_RELEASE_SIGNING: 'true',
      KEYSTORE_FILE: '/tmp/release.jks',
      KEYSTORE_PASSWORD: 'test-store-password',
      KEY_ALIAS: 'trecker',
      KEY_PASSWORD: 'test-key-password',
    };

    execFileSync(
      process.execPath,
      [SCRIPT_PATH, gradlePath, '--require-release-signing', '--version', '1.2.3'],
      { stdio: 'pipe', env },
    );

    const content = await fs.readFile(gradlePath, 'utf-8');
    expect(content).toContain('versionCode 10203');
    expect(content).toContain('versionName "1.2.3"');
  });
});
