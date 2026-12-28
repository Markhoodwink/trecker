import { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { CheckCircle2, Download, ExternalLink, Info, RefreshCw } from 'lucide-react';
import { APP_VERSION } from '../data/changelog';
import {
  checkForGitHubUpdate,
  formatBytesRu,
  GITHUB_RELEASES_PAGE_URL,
  triggerApkDownload,
  triggerWebAppRefresh,
  type AppUpdateInfo,
} from '../lib/appUpdater';
import { formatDateRu } from '../lib/format';

export interface AppUpdateCardProps {
  onOpenChangelog: () => void;
}

type UpdateState =
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'up_to_date'; info: AppUpdateInfo }
  | { status: 'available'; info: AppUpdateInfo }
  | { status: 'error'; message: string };

export function AppUpdateCard({ onOpenChangelog }: AppUpdateCardProps) {
  const [state, setState] = useState<UpdateState>({ status: 'idle' });
  const isNative = Capacitor.isNativePlatform();

  const handleCheckUpdates = async () => {
    setState({ status: 'checking' });
    const result = await checkForGitHubUpdate(APP_VERSION);
    if (!result.ok) {
      setState({ status: 'error', message: result.error });
      return;
    }
    setState(
      result.info.hasUpdate
        ? { status: 'available', info: result.info }
        : { status: 'up_to_date', info: result.info },
    );
  };

  const handleDownloadUpdate = (info: AppUpdateInfo) => {
    const targetUrl = info.downloadUrl ?? info.releaseUrl;
    triggerApkDownload(targetUrl, info.apkName);
  };

  return (
    <section className="card-elevated rounded-2xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-[#F4F4F5] tabular-nums">
            Трекер v{APP_VERSION}
          </div>
          <div className="text-xs text-[#A1A1AA]">
            Дневник силовых тренировок и восстановления
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenChangelog}
          className="btn-tactile-secondary min-h-[44px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 whitespace-nowrap"
        >
          <Info size={15} strokeWidth={1.75} aria-hidden="true" />
          Что нового
        </button>
      </div>

      {state.status === 'available' && (
        <div className="card-inset rounded-xl border-[#EF4444]/45 p-3 space-y-2.5">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-[#F4F4F5] tabular-nums">
              Доступна версия v{state.info.latestVersion}
            </div>
            <div className="text-[11px] text-[#A1A1AA] tabular-nums">
              {[
                state.info.publishedAt ? formatDateRu(state.info.publishedAt) : null,
                state.info.apkSizeBytes ? formatBytesRu(state.info.apkSizeBytes) : null,
                state.info.apkName ? 'Android APK' : 'Релиз GitHub',
              ]
                .filter(Boolean)
                .join(' · ')}
            </div>
          </div>
          {state.info.notes && (
            <p className="text-xs text-[#D4D4D8] leading-relaxed line-clamp-3">
              {state.info.notes}
            </p>
          )}
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => handleDownloadUpdate(state.info)}
              className="btn-tactile-primary w-full min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Download size={15} strokeWidth={1.85} aria-hidden="true" />
              {state.info.downloadUrl
                ? 'Скачать обновление (APK)'
                : 'Открыть релиз на GitHub'}
            </button>
            {!isNative && (
              <button
                type="button"
                onClick={() => void triggerWebAppRefresh()}
                className="btn-tactile-secondary w-full min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <RefreshCw size={14} strokeWidth={1.75} aria-hidden="true" />
                Обновить веб-версию
              </button>
            )}
          </div>
        </div>
      )}

      {state.status === 'up_to_date' && (
        <div className="card-inset rounded-xl px-3 py-2.5 flex items-center gap-2 text-xs text-[#D4D4D8]">
          <CheckCircle2 size={15} strokeWidth={2} className="text-[#4ADE80] shrink-0" aria-hidden="true" />
          <span className="tabular-nums">
            Установлена актуальная версия v{APP_VERSION}
          </span>
        </div>
      )}

      {state.status === 'error' && (
        <div className="rounded-xl border border-[#991B1B] bg-[#7F1D1D]/20 px-3 py-2.5 space-y-2">
          <div className="text-xs text-[#F4F4F5]">{state.message}</div>
          <a
            href={GITHUB_RELEASES_PAGE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#FCA5A5] underline underline-offset-2"
          >
            Открыть релизы GitHub
            <ExternalLink size={12} aria-hidden="true" />
          </a>
        </div>
      )}

      <button
        type="button"
        onClick={() => void handleCheckUpdates()}
        disabled={state.status === 'checking'}
        className="btn-tactile-secondary w-full min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
      >
        <RefreshCw
          size={15}
          strokeWidth={1.75}
          className={state.status === 'checking' ? 'animate-spin' : ''}
          aria-hidden="true"
        />
        {state.status === 'checking' ? 'Проверяю обновления…' : 'Проверить обновления'}
      </button>
    </section>
  );
}
