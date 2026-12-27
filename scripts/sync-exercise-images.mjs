import fs from 'node:fs/promises';
import path from 'node:path';

const OUT_DIR = path.resolve(process.cwd(), 'public', 'exercises');
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const MIN_BYTES = 3072;
const MAX_BYTES = 3_000_000;
const CONCURRENCY = 5;

/**
 * 40 канонических поз → слаги fitnessprogramer.com (с резервными вариантами).
 */
const CANONICAL_POSE_SLUGS = {
  squat_back: ['squat', 'barbell-pin-squat'],
  squat_front: ['front-squat'],
  hack_squat: ['hack-squats-machine', 'barbell-hack-squats'],
  leg_press: ['leg-press', 'horizontal-leg-press'],
  bulgarian_split_squat: ['dumbbell-bulgarian-split-squat', 'barbell-bulgarian-split-squat'],
  lunge_dumbbell: ['dumbbell-walking-lunge', 'dumbbell-reverse-lunge'],
  romanian_deadlift: ['romanian-deadlift', 'dumbbell-romanian-deadlift'],
  deadlift: ['deadlift', 'sumo-deadlift'],
  leg_extension: ['leg-extension'],
  leg_curl_lying: ['leg-curl', 'banded-lying-leg-curl'],
  leg_curl_seated: ['seated-leg-curl'],
  hip_thrust: ['barbell-hip-thrusts', 'hip-thrust-machine'],
  calf_raise_standing: ['standing-calf-raise', 'calf-raise'],
  calf_raise_seated: ['lever-seated-calf-raise', 'weighted-seated-calf-raise'],
  bench_barbell: ['bench-press', 'wide-grip-bench-press'],
  bench_dumbbell: ['dumbbell-press', 'alternate-dumbbell-bench-press'],
  incline_bench: ['incline-barbell-bench-press', 'incline-dumbbell-press'],
  fly_cable: ['cable-crossover', 'pec-deck-fly'],
  pushup: ['push-up'],
  dip: ['chest-dips', 'triceps-dips'],
  ohp_barbell: ['barbell-shoulder-press', 'barbell-military-press'],
  ohp_dumbbell: ['dumbbell-shoulder-press', 'standing-dumbbell-shoulder-press'],
  lateral_raise: ['dumbbell-lateral-raise', 'cable-lateral-raise'],
  rear_delt_fly: ['rear-delt-machine-fly', 'dumbbell-reverse-fly'],
  pullup: ['pull-up'],
  pulldown_wide: ['lat-pulldown'],
  row_barbell: ['barbell-bent-over-row', 'reverse-grip-barbell-row'],
  row_dumbbell: ['dumbbell-row', 'bent-over-dumbbell-row'],
  row_cable: ['seated-cable-row'],
  back_extension: ['hyperextension', 'weighted-back-extension'],
  curl_barbell: ['barbell-curl', 'close-grip-barbell-curl'],
  curl_dumbbell: ['dumbbell-curl', 'seated-incline-dumbbell-curl'],
  hammer_curl: ['hammer-curl', 'seated-hammer-curl'],
  tricep_pushdown: ['rope-pushdown', 'v-bar-pushdown'],
  tricep_overhead: ['cable-rope-overhead-triceps-extension', 'dumbbell-triceps-extension'],
  skullcrusher: [
    'barbell-reverse-grip-skullcrusher',
    'dumbbell-skull-crusher',
    'cable-lying-triceps-extension',
  ],
  wrist_curl: ['wrist-curl', 'dumbbell-wrist-curl'],
  plank: ['plank', 'high-plank'],
  crunch: ['crunch', 'floor-crunch'],
  hanging_leg_raise: ['hanging-leg-raises', 'leg-raise'],
};

/**
 * Дополнительные отдельные иллюстрации для упражнений, заметно отличающихся от базовой позы.
 */
const EXERCISE_OVERRIDE_SLUGS = {
  chinup: ['chin-up'],
  'gravitron-pullup': ['assisted-pull-up'],
  'gravitron-dip': ['assisted-chest-dip'],
  'incline-dumbbell-press': ['incline-dumbbell-press'],
  'pec-deck-fly': ['pec-deck-fly'],
  't-bar-row': ['t-bar-row', 'lever-t-bar-row'],
  'cable-lateral-raise': ['cable-lateral-raise'],
  'cable-crunch': ['kneeling-cable-crunch', 'standing-cable-crunch'],
  'reverse-crunch': ['reverse-crunch'],
  'hip-abduction-machine': ['hip-abduction-machine'],
  'farmers-walk': ['farmers-walk'],
  'dumbbell-rdl': ['dumbbell-romanian-deadlift'],
  'reverse-barbell-curl': ['barbell-reverse-curl'],
  'reverse-wrist-curl': ['barbell-reverse-wrist-curl', 'reverse-wrist-curl'],
  'bodyweight-glute-bridge': ['glute-bridge'],
  'machine-hip-thrust': ['hip-thrust-machine'],
  'leg-press-calf-raise': ['leg-press-calf-raise'],
};

const FALLBACK_SEARCH_TERMS = {
  squat_back: 'Barbell Full Squat',
  squat_front: 'Front Barbell Squat',
  hack_squat: 'Hack Squat',
  leg_press: 'Leg Press',
  bulgarian_split_squat: 'Split Squats',
  lunge_dumbbell: 'Dumbbell Lunges',
  romanian_deadlift: 'Romanian Deadlift',
  deadlift: 'Barbell Deadlift',
  leg_extension: 'Leg Extensions',
  leg_curl_lying: 'Lying Leg Curls',
  leg_curl_seated: 'Seated Leg Curl',
  hip_thrust: 'Barbell Hip Thrust',
  calf_raise_standing: 'Standing Calf Raises',
  calf_raise_seated: 'Seated Calf Raise',
  bench_barbell: 'Barbell Bench Press - Medium Grip',
  bench_dumbbell: 'Dumbbell Bench Press',
  incline_bench: 'Barbell Incline Bench Press',
  fly_cable: 'Cable Crossover',
  pushup: 'Pushups',
  dip: 'Dips - Chest Version',
  ohp_barbell: 'Standing Military Press',
  ohp_dumbbell: 'Dumbbell Shoulder Press',
  lateral_raise: 'Side Lateral Raise',
  rear_delt_fly: 'Seated Bent-Over Rear Delt Raise',
  pullup: 'Pullups',
  pulldown_wide: 'Wide-Grip Lat Pulldown',
  row_barbell: 'Bent Over Barbell Row',
  row_dumbbell: 'One-Arm Dumbbell Row',
  row_cable: 'Seated Cable Rows',
  back_extension: 'Hyperextensions',
  curl_barbell: 'Barbell Curl',
  curl_dumbbell: 'Dumbbell Bicep Curl',
  hammer_curl: 'Hammer Curls',
  tricep_pushdown: 'Triceps Pushdown - Rope Attachment',
  tricep_overhead: 'Cable Rope Overhead Triceps Extension',
  skullcrusher: 'EZ-Bar Skullcrusher',
  wrist_curl: 'Palms-Up Barbell Wrist Curl',
  plank: 'Plank',
  crunch: 'Crunches',
  hanging_leg_raise: 'Hanging Leg Raise',
};

function detectImageFormat(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) {
    return 'gif';
  }
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return 'png';
  }
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'jpg';
  }
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

function extractMainGifUrl(html) {
  const articleMatch = /<article[\s\S]*?<\/article>/i.exec(html);
  const scope = articleMatch ? articleMatch[0] : html;
  const re = /https:\/\/fitnessprogramer\.com\/wp-content\/uploads\/[^\s"'<>]+\.gif/gi;
  const matches = scope.match(re) ?? [];
  const filtered = matches.filter(
    (url) => !/logo|icon|fav|banner|avatar/i.test(url),
  );
  if (filtered.length > 0) return filtered[0];

  const globalMatches = html.match(re) ?? [];
  const globalFiltered = globalMatches.filter(
    (url) => !/logo|icon|fav|banner|avatar/i.test(url),
  );
  return globalFiltered[0] ?? null;
}

async function fetchWithRetry(url, retries = 2) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': UA,
          Accept: 'text/html,application/xhtml+xml,image/gif,image/webp,image/*;q=0.9,*/*;q=0.8',
          Referer: 'https://fitnessprogramer.com/',
        },
        signal: AbortSignal.timeout(20_000),
      });
      if (!response.ok) {
        lastError = new Error(`HTTP ${response.status} for ${url}`);
        if (response.status === 404) throw lastError;
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
        continue;
      }
      return response;
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
      }
    }
  }
  throw lastError;
}

let cachedFallbackDb = null;

async function getFallbackDb() {
  if (cachedFallbackDb) return cachedFallbackDb;
  const res = await fetchWithRetry(
    'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json',
    1,
  );
  cachedFallbackDb = await res.json();
  return cachedFallbackDb;
}

async function downloadFromFitnessProgramer(key, slugs) {
  for (const slug of slugs) {
    try {
      const pageUrl = `https://fitnessprogramer.com/exercise/${slug}/`;
      const pageRes = await fetchWithRetry(pageUrl, 2);
      const html = await pageRes.text();
      const gifUrl = extractMainGifUrl(html);
      if (!gifUrl) continue;

      const mediaRes = await fetchWithRetry(gifUrl, 2);
      const buf = Buffer.from(await mediaRes.arrayBuffer());
      const format = detectImageFormat(buf);
      if (!format) continue;
      if (buf.length <= MIN_BYTES || buf.length >= MAX_BYTES) {
        console.warn(`[warn] ${key}: skipped ${gifUrl} (${buf.length} bytes)`);
        continue;
      }

      const fileName = `${key}.${format}`;
      await fs.writeFile(path.join(OUT_DIR, fileName), buf);
      return {
        key,
        fileName,
        bytes: buf.length,
        source: `fitnessprogramer:${slug}`,
        surfaceTone: 'light',
        url: gifUrl,
      };
    } catch {
      // Переходим к следующему резервному слагу
    }
  }
  return null;
}

async function downloadFromFreeExerciseDb(key) {
  const query = (FALLBACK_SEARCH_TERMS[key] ?? key.replace(/[-_]/g, ' ')).toLowerCase();
  try {
    const db = await getFallbackDb();
    const match =
      db.find((item) => item.name.toLowerCase() === query && item.images?.length) ??
      db.find((item) => item.name.toLowerCase().includes(query) && item.images?.length);
    if (!match) return null;

    const imgUrl = `https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/${match.images[0]}`;
    const res = await fetchWithRetry(imgUrl, 1);
    const buf = Buffer.from(await res.arrayBuffer());
    const format = detectImageFormat(buf);
    if (!format || buf.length <= MIN_BYTES || buf.length >= MAX_BYTES) return null;

    const fileName = `${key}.${format}`;
    await fs.writeFile(path.join(OUT_DIR, fileName), buf);
    return {
      key,
      fileName,
      bytes: buf.length,
      source: `free-exercise-db:${match.id}`,
      surfaceTone: 'dark',
      url: imgUrl,
    };
  } catch {
    return null;
  }
}

async function runPool(items, worker, concurrency) {
  const results = new Array(items.length);
  let cursor = 0;
  async function next() {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      results[idx] = await worker(items[idx], idx);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => next()),
  );
  return results;
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });

  const tasks = [
    ...Object.entries(CANONICAL_POSE_SLUGS).map(([key, slugs]) => ({
      key,
      slugs,
      isCanonical: true,
    })),
    ...Object.entries(EXERCISE_OVERRIDE_SLUGS).map(([key, slugs]) => ({
      key,
      slugs,
      isCanonical: false,
    })),
  ];

  console.log(`Downloading ${tasks.length} anatomical exercise assets to ${OUT_DIR}...`);

  const results = await runPool(
    tasks,
    async (task) => {
      let info = await downloadFromFitnessProgramer(task.key, task.slugs);
      if (!info && task.isCanonical) {
        info = await downloadFromFreeExerciseDb(task.key);
      }
      if (!info) {
        console.error(`[FAIL] ${task.key} (slugs: ${task.slugs.join(', ')})`);
        return { key: task.key, isCanonical: task.isCanonical, ok: false };
      }
      const kb = (info.bytes / 1024).toFixed(1);
      console.log(`[OK] ${info.fileName} (${kb} KB) <- ${info.source}`);
      return { ...info, isCanonical: task.isCanonical, ok: true };
    },
    CONCURRENCY,
  );

  const succeeded = results.filter((r) => r.ok);
  const failedCanonical = results.filter((r) => !r.ok && r.isCanonical);
  const failedOverrides = results.filter((r) => !r.ok && !r.isCanonical);
  const totalBytes = succeeded.reduce((sum, r) => sum + (r.bytes ?? 0), 0);
  const totalMb = (totalBytes / (1024 * 1024)).toFixed(2);

  const fpCount = succeeded.filter((r) => r.source.startsWith('fitnessprogramer:')).length;
  const fallbackCount = succeeded.filter((r) => r.source.startsWith('free-exercise-db:')).length;

  console.log('--- SUMMARY ---');
  console.log(`Downloaded: ${succeeded.length}/${tasks.length}`);
  console.log(`Sources: fitnessprogramer=${fpCount}, free-exercise-db=${fallbackCount}`);
  console.log(`Total size: ${totalMb} MB`);
  console.log(`Failed canonical: ${failedCanonical.length}`);
  console.log(`Failed overrides: ${failedOverrides.length}`);

  if (failedCanonical.length > 0) {
    console.error('Missing canonical poses:', failedCanonical.map((r) => r.key).join(', '));
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
