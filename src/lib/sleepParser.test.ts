import { describe, expect, it } from 'vitest';
import { parseSleepImportText } from './sleepParser';

describe('parseSleepImportText', () => {
  it('парсит Fitbit JSON с фазами сна и дедупликацией по дате', () => {
    const payload = JSON.stringify({
      sleep: [
        {
          dateOfSleep: '2026-12-26',
          minutesAsleep: 90,
          duration: 6000000,
          efficiency: 85,
        },
        {
          dateOfSleep: '2026-12-26',
          minutesAsleep: 455,
          duration: 28800000,
          efficiency: 92,
          overall_score: 88,
          levels: {
            summary: {
              deep: { minutes: 84 },
              rem: { minutes: 102 },
              light: { minutes: 269 },
              wake: { minutes: 25 },
            },
          },
        },
      ],
    });

    const result = parseSleepImportText(`\uFEFF${payload}`, 'sleep.json');
    expect(result.error).toBeNull();
    expect(result.entries).toHaveLength(1);
    expect(result.entries[0]).toMatchObject({
      date: '2026-12-26',
      durationMin: 455,
      deepMin: 84,
      remMin: 102,
      lightMin: 269,
      awakeMin: 25,
      score: 88,
      source: 'fitbit',
    });
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  it('парсит Google Health / Health Connect JSON с ISO startTime/endTime и фазами', () => {
    const payload = JSON.stringify({
      records: [
        {
          startTime: '2026-12-25T23:00:00Z',
          endTime: '2026-12-26T06:45:00Z',
          sleepStages: [
            {
              stage: 'DEEP',
              startTime: '2026-12-25T23:30:00Z',
              endTime: '2026-12-26T01:00:00Z',
            },
            {
              stage: 'REM',
              startTime: '2026-12-26T03:00:00Z',
              endTime: '2026-12-26T04:30:00Z',
            },
            {
              stage: 'AWAKE',
              startTime: '2026-12-26T04:30:00Z',
              endTime: '2026-12-26T04:45:00Z',
            },
          ],
          score: 81,
        },
      ],
    });

    const result = parseSleepImportText(payload, 'health_connect.json');
    expect(result.error).toBeNull();
    expect(result.entries).toHaveLength(1);
    expect(result.entries[0]).toMatchObject({
      date: '2026-12-26',
      durationMin: 450, // 7 ч 45 мин - 15 мин бодрствования
      deepMin: 90,
      remMin: 90,
      awakeMin: 15,
      score: 81,
      source: 'health_connect',
    });
  });

  it('парсит русский CSV с разделителем ; и длительностью ЧЧ:ММ', () => {
    const csv = [
      'Дата;Длительность;Глубокий;Быстрый;Лёгкий;Оценка',
      '27.12.2026;7:30;85;110;255;86',
      '26.12.2026;6ч 15м;60;80;235;72',
      '26.12.2026;0:45;0;0;45;50',
    ].join('\n');

    const result = parseSleepImportText(csv, 'сон.csv');
    expect(result.error).toBeNull();
    expect(result.entries).toHaveLength(2);
    expect(result.entries[0]).toMatchObject({
      date: '2026-12-27',
      durationMin: 450,
      deepMin: 85,
      remMin: 110,
      lightMin: 255,
      score: 86,
      source: 'csv',
    });
    expect(result.entries[1]).toMatchObject({
      date: '2026-12-26',
      durationMin: 375,
      score: 72,
    });
  });

  it('возвращает понятную ошибку на русском для пустого или некорректного файла', () => {
    const emptyRes = parseSleepImportText('   ');
    expect(emptyRes.entries).toHaveLength(0);
    expect(emptyRes.error).toBeTruthy();

    const badJson = parseSleepImportText('{invalid json', 'bad.json');
    expect(badJson.entries).toHaveLength(0);
    expect(badJson.error).toContain('JSON');

    const unknownCsv = parseSleepImportText('foo,bar\n1,2', 'other.csv');
    expect(unknownCsv.entries).toHaveLength(0);
    expect(unknownCsv.error).toBeTruthy();
  });
});
