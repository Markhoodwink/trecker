import { useEffect, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy, Plus, RefreshCw, Shield } from 'lucide-react';
import type { SyncSettings } from '../../shared/types';
import {
  isValidSyncCode,
  normalizeSyncCode,
  type CheckRemoteProfileResult,
} from '../lib/syncClient';

export interface SyncProfileCardProps {
  syncCode: string;
  syncSettings: SyncSettings;
  resolvedApiBaseUrl: string;
  onChangeSyncSettings: (settings: SyncSettings) => void;
  onCheckRemoteProfile: (code: string) => Promise<CheckRemoteProfileResult>;
  onSwitchSyncCode: (
    code: string,
    mode: 'replace' | 'merge',
  ) => Promise<{ ok: boolean; error: string | null }>;
  onCreateFreshProfile: () => void;
}

export function SyncProfileCard({
  syncCode,
  syncSettings,
  resolvedApiBaseUrl,
  onChangeSyncSettings,
  onCheckRemoteProfile,
  onSwitchSyncCode,
  onCreateFreshProfile,
}: SyncProfileCardProps) {
  const [copied, setCopied] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [checking, setChecking] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [pendingProfile, setPendingProfile] = useState<{
    normalizedCode: string;
    exists: boolean;
    workoutsCount: number;
  } | null>(null);
  const [switchFeedback, setSwitchFeedback] = useState<string | null>(null);
  const [confirmFreshOpen, setConfirmFreshOpen] = useState(false);

  const [serverExpanded, setServerExpanded] = useState(false);
  const [apiBaseUrlInput, setApiBaseUrlInput] = useState(syncSettings.apiBaseUrl);
  const [apiKeyInput, setApiKeyInput] = useState(syncSettings.apiKey);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setApiBaseUrlInput(syncSettings.apiBaseUrl);
    setApiKeyInput(syncSettings.apiKey);
  }, [syncSettings.apiBaseUrl, syncSettings.apiKey]);

  const handleCopyCode = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(syncCode);
      } else {
        const helper = document.createElement('textarea');
        helper.value = syncCode;
        helper.style.position = 'fixed';
        helper.style.opacity = '0';
        document.body.appendChild(helper);
        helper.select();
        document.execCommand('copy');
        helper.remove();
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleCheckCode = async (event: React.FormEvent) => {
    event.preventDefault();
    setCheckError(null);
    setSwitchFeedback(null);
    setPendingProfile(null);

    const normalized = normalizeSyncCode(codeInput);
    if (!isValidSyncCode(normalized)) {
      setCheckError('Проверь формат кода. Пример: TRK-A1B2-C3D4.');
      return;
    }

    if (normalized === syncCode) {
      setCheckError('Этот код уже активен на этом устройстве.');
      return;
    }

    setChecking(true);
    try {
      const result = await onCheckRemoteProfile(normalized);
      if (!result.ok) {
        setCheckError(result.error);
        return;
      }
      setPendingProfile({
        normalizedCode: result.normalizedCode,
        exists: result.exists,
        workoutsCount: result.workoutsCount,
      });
    } finally {
      setChecking(false);
    }
  };

  const handleApplySwitch = async (mode: 'replace' | 'merge') => {
    if (!pendingProfile) return;
    setSwitching(true);
    setCheckError(null);
    try {
      const res = await onSwitchSyncCode(pendingProfile.normalizedCode, mode);
      setPendingProfile(null);
      setCodeInput('');
      if (res.ok) {
        setSwitchFeedback(
          mode === 'replace'
            ? `Подключён профиль ${pendingProfile.normalizedCode}.`
            : `Текущие данные объединены с профилем ${pendingProfile.normalizedCode}.`,
        );
      } else {
        setSwitchFeedback(
          res.error ?? `Код переключён на ${pendingProfile.normalizedCode}. Данные синхронизируются при появлении сети.`,
        );
      }
    } finally {
      setSwitching(false);
    }
  };

  const handleSaveServerSettings = (event: React.FormEvent) => {
    event.preventDefault();
    onChangeSyncSettings({
      apiBaseUrl: apiBaseUrlInput.trim(),
      apiKey: apiKeyInput.trim(),
    });
    setSettingsSavedMsg('Параметры подключения сохранены.');
    window.setTimeout(() => setSettingsSavedMsg(null), 3000);
  };

  return (
    <section className="card-elevated rounded-2xl p-4 space-y-4">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <Shield size={16} strokeWidth={1.85} className="text-[#EF4444] shrink-0" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-[#F4F4F5]">Код твоего профиля</h3>
        </div>
        <p className="text-xs text-[#A1A1AA] leading-relaxed">
          У каждого пользователя свой изолированный профиль по коду — можно перенести тренировки на другой телефон или скинуть APK другу.
        </p>
      </div>

      {/* Активный код */}
      <div className="card-inset rounded-xl p-3 flex items-center justify-between gap-2.5">
        <code
          data-testid="active-sync-code"
          className="text-base sm:text-lg font-mono font-semibold tracking-wider text-[#F4F4F5] tabular-nums select-all truncate"
        >
          {syncCode}
        </code>
        <button
          type="button"
          onClick={() => void handleCopyCode()}
          className="btn-tactile-secondary min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 whitespace-nowrap"
        >
          {copied ? (
            <>
              <Check size={14} strokeWidth={2.2} className="text-[#4ADE80]" aria-hidden="true" />
              <span>Скопировано</span>
            </>
          ) : (
            <>
              <Copy size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Скопировать</span>
            </>
          )}
        </button>
      </div>

      {/* Подключение другого кода */}
      <form onSubmit={(e) => void handleCheckCode(e)} className="space-y-2.5 pt-1 border-t border-[#24242A]">
        <label htmlFor="switch-sync-code-input" className="block text-xs font-medium text-[#D4D4D8]">
          Подключить другой код
        </label>
        <input
          id="switch-sync-code-input"
          type="text"
          value={codeInput}
          onChange={(e) => {
            setCodeInput(e.target.value.toUpperCase());
            setCheckError(null);
            setPendingProfile(null);
          }}
          placeholder="TRK-XXXX-XXXX"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          className="card-inset w-full min-h-[44px] px-3 rounded-xl text-base font-mono tracking-wide text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#EF4444]"
        />
        <button
          type="submit"
          disabled={checking || codeInput.trim().length === 0}
          className="btn-tactile-secondary w-full min-h-[44px] rounded-xl text-xs font-semibold disabled:opacity-50 flex items-center justify-center gap-1.5"
        >
          <RefreshCw size={14} strokeWidth={1.75} className={checking ? 'animate-spin' : ''} aria-hidden="true" />
          <span>{checking ? 'Проверяю код…' : 'Проверить и подключить'}</span>
        </button>
      </form>

      {checkError && (
        <div className="px-3 py-2 rounded-xl bg-[#7F1D1D]/20 border border-[#991B1B] text-xs text-[#F4F4F5]">
          {checkError}
        </div>
      )}

      {pendingProfile && (
        <div className="card-inset rounded-xl p-3 space-y-2.5 border-[#EF4444]/40">
          <div className="text-xs text-[#F4F4F5] leading-relaxed">
            <span className="font-mono font-semibold">{pendingProfile.normalizedCode}</span>:{' '}
            {pendingProfile.exists
              ? `найден профиль (тренировок: ${pendingProfile.workoutsCount}).`
              : 'новый пустой код на сервере.'}{' '}
            Как подключить?
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              disabled={switching}
              onClick={() => void handleApplySwitch('replace')}
              className="btn-tactile-primary min-h-[44px] px-3 rounded-xl text-xs font-semibold disabled:opacity-50"
            >
              Загрузить профиль
            </button>
            <button
              type="button"
              disabled={switching}
              onClick={() => void handleApplySwitch('merge')}
              className="btn-tactile-secondary min-h-[44px] px-3 rounded-xl text-xs font-semibold disabled:opacity-50"
            >
              Объединить с текущим
            </button>
          </div>
          <button
            type="button"
            disabled={switching}
            onClick={() => setPendingProfile(null)}
            className="w-full min-h-[44px] rounded-xl text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5]"
          >
            Отмена
          </button>
        </div>
      )}

      {switchFeedback && (
        <div className="card-inset rounded-xl px-3 py-2 text-xs text-[#F4F4F5]">
          {switchFeedback}
        </div>
      )}

      {/* Новый пустой профиль */}
      <div className="pt-1 border-t border-[#24242A]">
        {!confirmFreshOpen ? (
          <button
            type="button"
            onClick={() => setConfirmFreshOpen(true)}
            className="w-full min-h-[44px] rounded-xl text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] flex items-center justify-center gap-1.5 transition-colors"
          >
            <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Создать новый пустой профиль</span>
          </button>
        ) : (
          <div className="card-inset rounded-xl p-3 space-y-2.5 border-[#991B1B]/60">
            <div className="text-xs text-[#F4F4F5] leading-relaxed">
              Будет создан новый код и очищены локальные данные на этом устройстве. Старый профиль останется на сервере по коду{' '}
              <span className="font-mono font-semibold">{syncCode}</span>.
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmFreshOpen(false)}
                className="btn-tactile-secondary min-h-[44px] rounded-xl text-xs font-medium text-[#D4D4D8]"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmFreshOpen(false);
                  setPendingProfile(null);
                  setSwitchFeedback(null);
                  onCreateFreshProfile();
                }}
                className="btn-tactile-primary min-h-[44px] rounded-xl text-xs font-semibold"
              >
                Создать новый
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Свёрнутые расширенные настройки сервера */}
      <div className="pt-1 border-t border-[#24242A]">
        <button
          type="button"
          aria-expanded={serverExpanded}
          onClick={() => setServerExpanded((prev) => !prev)}
          className="w-full min-h-[44px] flex items-center justify-between gap-2 text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors"
        >
          <span>Расширенные настройки сервера</span>
          {serverExpanded ? (
            <ChevronUp size={16} strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <ChevronDown size={16} strokeWidth={1.75} aria-hidden="true" />
          )}
        </button>

        {serverExpanded && (
          <form onSubmit={handleSaveServerSettings} className="space-y-3 pt-2">
            <div className="space-y-1">
              <label htmlFor="settings-api-url" className="block text-xs font-medium text-[#A1A1AA]">
                Адрес API
              </label>
              <input
                id="settings-api-url"
                type="url"
                value={apiBaseUrlInput}
                onChange={(e) => setApiBaseUrlInput(e.target.value)}
                placeholder={resolvedApiBaseUrl || 'http://localhost:3010'}
                className="card-inset w-full min-h-[44px] px-3 rounded-xl text-base text-[#F4F4F5] placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#EF4444]"
              />
              <p className="text-[11px] text-[#A1A1AA]">
                Пустое поле — автоматический выбор ({resolvedApiBaseUrl}).
              </p>
            </div>
            <div className="space-y-1">
              <label htmlFor="settings-api-key" className="block text-xs font-medium text-[#A1A1AA]">
                Ключ доступа (необязательно)
              </label>
              <input
                id="settings-api-key"
                type="password"
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder="Необязательный ключ TRECKER_API_KEY"
                autoComplete="off"
                className="card-inset w-full min-h-[44px] px-3 rounded-xl text-base text-[#F4F4F5] placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#EF4444]"
              />
              <p className="text-[11px] text-[#A1A1AA]">
                По умолчанию сервер открыт без экрана входа и пароля. Ключ нужен, только если он задан на сервере.
              </p>
            </div>
            {settingsSavedMsg && (
              <div className="card-inset text-xs text-[#F4F4F5] rounded-xl px-3 py-2">
                {settingsSavedMsg}
              </div>
            )}
            <button type="submit" className="btn-tactile-primary w-full min-h-[44px] rounded-xl text-xs font-semibold">
              Сохранить параметры
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
