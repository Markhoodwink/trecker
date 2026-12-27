import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const DARK_BG = '#09090B';
const ACCENT_RED = '#DC2626';
const APP_LABEL = 'Трекер';

function buildColorsXml() {
  return `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="colorPrimary">${DARK_BG}</color>
    <color name="colorPrimaryDark">${DARK_BG}</color>
    <color name="colorAccent">${ACCENT_RED}</color>
    <color name="treckerBackground">${DARK_BG}</color>
</resources>
`;
}

function buildLauncherBgXml() {
  return `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">${DARK_BG}</color>
</resources>
`;
}

function removeColorResourceEntries(valuesDir, colorNames, keepFileName) {
  if (!fs.existsSync(valuesDir)) return;
  for (const entry of fs.readdirSync(valuesDir, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.xml')) continue;
    if (entry.name === keepFileName) continue;
    const filePath = path.join(valuesDir, entry.name);
    const original = fs.readFileSync(filePath, 'utf-8');
    let updated = original;
    for (const colorName of colorNames) {
      const escaped = colorName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const pattern = new RegExp(
        `^[ \\t]*<color\\s+name="${escaped}"[^>]*>[\\s\\S]*?<\\/color>\\s*\\r?\\n?`,
        'gm',
      );
      updated = updated.replace(pattern, '');
    }
    if (updated !== original) {
      fs.writeFileSync(filePath, updated, 'utf-8');
    }
  }
}

function upsertStyleItem(styleBody, itemName, itemValue) {
  const escaped = itemName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`(<item\\s+name="${escaped}"[^>]*>)([\\s\\S]*?)(<\\/item>)`);
  if (pattern.test(styleBody)) {
    return styleBody.replace(pattern, `$1${itemValue}$3`);
  }
  return `${styleBody}        <item name="${itemName}">${itemValue}</item>\n`;
}

export function patchStylesXml(content) {
  const darkItems = [
    ['android:windowBackground', DARK_BG],
    ['android:statusBarColor', DARK_BG],
    ['android:navigationBarColor', DARK_BG],
    ['android:windowLightStatusBar', 'false'],
    ['android:windowLightNavigationBar', 'false'],
  ];

  const targetStyles = [
    { name: 'AppTheme', parent: 'Theme.AppCompat.Light.DarkActionBar' },
    { name: 'AppTheme.NoActionBar', parent: 'Theme.AppCompat.DayNight.NoActionBar' },
    { name: 'AppTheme.NoActionBarLaunch', parent: 'Theme.SplashScreen' },
  ];

  let next = content && content.trim().length > 0
    ? content
    : `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n</resources>\n`;

  for (const styleSpec of targetStyles) {
    const escapedName = styleSpec.name.replace(/\./g, '\\.');
    const blockRegex = new RegExp(
      `(<style\\s+name="${escapedName}"[^>]*>)([\\s\\S]*?)(<\\/style>)`,
    );

    if (blockRegex.test(next)) {
      next = next.replace(blockRegex, (_match, openTag, body, closeTag) => {
        let updatedBody = `${body.trimEnd()}\n`;
        for (const [itemName, itemValue] of darkItems) {
          updatedBody = upsertStyleItem(updatedBody, itemName, itemValue);
        }
        return `${openTag}${updatedBody}    ${closeTag}`;
      });
    } else {
      let body = '\n';
      for (const [itemName, itemValue] of darkItems) {
        body = upsertStyleItem(body, itemName, itemValue);
      }
      const snippet = `    <style name="${styleSpec.name}" parent="${styleSpec.parent}">${body}    </style>\n`;
      if (next.includes('</resources>')) {
        next = next.replace('</resources>', `${snippet}</resources>`);
      } else {
        next = `${next}\n<resources>\n${snippet}</resources>\n`;
      }
    }
  }

  return next;
}

function setXmlTagAttribute(tag, attrName, attrValue) {
  const escapedAttr = attrName.replace(/[:.]/g, '\\$&');
  const attrRegex = new RegExp(`\\s${escapedAttr}="[^"]*"`);
  if (attrRegex.test(tag)) {
    return tag.replace(attrRegex, ` ${attrName}="${attrValue}"`);
  }
  const closing = tag.endsWith('/>') ? '/>' : '>';
  const prefix = tag.slice(0, -closing.length);
  return `${prefix} ${attrName}="${attrValue}"${closing}`;
}

export function patchAndroidManifestXml(content) {
  let next = content;

  next = next.replace(/<application\b[^>]*>/, (tag) => {
    let updated = setXmlTagAttribute(tag, 'android:usesCleartextTraffic', 'false');
    updated = setXmlTagAttribute(updated, 'android:label', APP_LABEL);
    return updated;
  });

  next = next.replace(/<activity\b[^>]*>/, (tag) =>
    setXmlTagAttribute(tag, 'android:windowSoftInputMode', 'adjustResize'),
  );

  return next;
}

export function configureAndroidProject(androidDir, repoRoot = process.cwd()) {
  const resDir = path.join(androidDir, 'app', 'src', 'main', 'res');
  const valuesDir = path.join(resDir, 'values');
  const manifestPath = path.join(androidDir, 'app', 'src', 'main', 'AndroidManifest.xml');

  fs.mkdirSync(valuesDir, { recursive: true });

  // 1. colors.xml and ic_launcher_background.xml (без дубликатов color/*)
  fs.writeFileSync(path.join(valuesDir, 'colors.xml'), buildColorsXml(), 'utf-8');
  fs.writeFileSync(
    path.join(valuesDir, 'ic_launcher_background.xml'),
    buildLauncherBgXml(),
    'utf-8',
  );
  removeColorResourceEntries(
    valuesDir,
    ['ic_launcher_background'],
    'ic_launcher_background.xml',
  );
  removeColorResourceEntries(
    valuesDir,
    ['colorPrimary', 'colorPrimaryDark', 'colorAccent', 'treckerBackground'],
    'colors.xml',
  );

  // 2. styles.xml
  const stylesPath = path.join(valuesDir, 'styles.xml');
  const existingStyles = fs.existsSync(stylesPath)
    ? fs.readFileSync(stylesPath, 'utf-8')
    : '';
  fs.writeFileSync(stylesPath, patchStylesXml(existingStyles), 'utf-8');

  // 3. AndroidManifest.xml
  if (fs.existsSync(manifestPath)) {
    const manifest = fs.readFileSync(manifestPath, 'utf-8');
    fs.writeFileSync(manifestPath, patchAndroidManifestXml(manifest), 'utf-8');
  }

  // 4. Replace default Capacitor launcher icons with real barbell PNG icons
  const icon192 = path.join(repoRoot, 'public', 'icon-192.png');
  const icon512 = path.join(repoRoot, 'public', 'icon-512.png');
  const copiedIcons = [];

  if (fs.existsSync(icon192) && fs.existsSync(icon512)) {
    const targets = [
      { folder: 'mipmap-mdpi', src: icon192 },
      { folder: 'mipmap-hdpi', src: icon192 },
      { folder: 'mipmap-xhdpi', src: icon192 },
      { folder: 'mipmap-xxhdpi', src: icon512 },
      { folder: 'mipmap-xxxhdpi', src: icon512 },
    ];
    const fileNames = [
      'ic_launcher.png',
      'ic_launcher_round.png',
      'ic_launcher_foreground.png',
    ];

    for (const target of targets) {
      const targetDir = path.join(resDir, target.folder);
      fs.mkdirSync(targetDir, { recursive: true });
      for (const fileName of fileNames) {
        const destPath = path.join(targetDir, fileName);
        fs.copyFileSync(target.src, destPath);
        copiedIcons.push(destPath);
      }
    }
  }

  return {
    valuesDir,
    stylesPath,
    manifestPath,
    copiedIconsCount: copiedIcons.length,
  };
}

const isCliRun =
  process.argv[1] &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isCliRun) {
  const androidDir = path.resolve(process.argv[2] ?? 'android');
  const result = configureAndroidProject(androidDir, process.cwd());
  console.log(
    `[configure-android-project] Настроен Android-проект: ${androidDir} (иконок обновлено: ${result.copiedIconsCount})`,
  );
}
