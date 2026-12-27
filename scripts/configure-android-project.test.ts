import { execFileSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SCRIPT_PATH = path.resolve(
  process.cwd(),
  'scripts/configure-android-project.mjs',
);

describe('configure-android-project', () => {
  it('idempotently patches styles.xml, colors.xml, AndroidManifest.xml and copies real launcher icons', async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'trecker-android-'));
    try {
      const androidDir = path.join(tempRoot, 'android');
      const mainDir = path.join(androidDir, 'app', 'src', 'main');
      const valuesDir = path.join(mainDir, 'res', 'values');
      await fs.mkdir(valuesDir, { recursive: true });

      const stylesPath = path.join(valuesDir, 'styles.xml');
      const manifestPath = path.join(mainDir, 'AndroidManifest.xml');

      await fs.writeFile(
        stylesPath,
        `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="AppTheme.NoActionBar" parent="Theme.AppCompat.DayNight.NoActionBar">
        <item name="windowActionBar">false</item>
        <item name="android:windowLightStatusBar">true</item>
    </style>
</resources>
`,
        'utf-8',
      );
      await fs.writeFile(
        manifestPath,
        `<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <application android:label="@string/app_name" android:usesCleartextTraffic="true">
        <activity android:name=".MainActivity" android:windowSoftInputMode="adjustPan" />
    </application>
</manifest>
`,
        'utf-8',
      );

      execFileSync(process.execPath, [SCRIPT_PATH, androidDir], {
        cwd: process.cwd(),
        stdio: 'pipe',
      });
      const stylesOnce = await fs.readFile(stylesPath, 'utf-8');
      const manifestOnce = await fs.readFile(manifestPath, 'utf-8');

      // Второй запуск должен быть строго идемпотентным
      execFileSync(process.execPath, [SCRIPT_PATH, androidDir], {
        cwd: process.cwd(),
        stdio: 'pipe',
      });
      const stylesTwice = await fs.readFile(stylesPath, 'utf-8');
      const manifestTwice = await fs.readFile(manifestPath, 'utf-8');

      expect(stylesTwice).toBe(stylesOnce);
      expect(manifestTwice).toBe(manifestOnce);

      expect(stylesOnce).toContain(
        '<item name="android:windowBackground">#09090B</item>',
      );
      expect(stylesOnce).toContain(
        '<item name="android:statusBarColor">#09090B</item>',
      );
      expect(stylesOnce).toContain(
        '<item name="android:navigationBarColor">#09090B</item>',
      );
      expect(stylesOnce).toContain(
        '<item name="android:windowLightStatusBar">false</item>',
      );
      expect(stylesOnce).toContain(
        '<item name="android:windowLightNavigationBar">false</item>',
      );

      expect(manifestOnce).toContain('android:usesCleartextTraffic="false"');
      expect(manifestOnce).toContain('android:label="Трекер"');
      expect(manifestOnce).toContain('android:windowSoftInputMode="adjustResize"');

      const colors = await fs.readFile(path.join(valuesDir, 'colors.xml'), 'utf-8');
      expect(colors).toContain('#09090B');

      const bgXml = await fs.readFile(
        path.join(valuesDir, 'ic_launcher_background.xml'),
        'utf-8',
      );
      expect(bgXml).toContain('#09090B');

      const iconBytes = await fs.readFile(
        path.join(mainDir, 'res', 'mipmap-xxxhdpi', 'ic_launcher.png'),
      );
      expect(iconBytes.length).toBeGreaterThan(1000);
    } finally {
      await fs.rm(tempRoot, { recursive: true, force: true });
    }
  });
});
