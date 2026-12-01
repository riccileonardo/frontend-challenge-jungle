import { useCallback, useEffect, useState } from 'react';
import { MainMenu } from '@/pages/MainMenu';
import { OptionsModal } from '@/components/OptionsModal';
import {
  getPlayerProfile,
  loadLastCompletedMatch,
  loadPendingMatches,
  loadSettings,
  saveSettings,
} from '@/storage/localStorage';
import { useSubmitMatchMutation } from '@/api/matchApi';
import type { MatchRecord, PlayerSettings } from '@/types/game';

export default function App() {
  const [profile] = useState(() => getPlayerProfile());
  const [settings, setSettings] = useState<PlayerSettings>(() => loadSettings());
  const [isOptionsOpen, setIsOptionsOpen] = useState(false);
  const [screen, setScreen] = useState<'menu' | 'arena'>('menu');
  const [lastMatch, setLastMatch] = useState<MatchRecord | null>(() => loadLastCompletedMatch());
  const [pendingMatches, setPendingMatches] = useState<MatchRecord[]>(() => loadPendingMatches());

  const refreshPending = useCallback(() => {
    setPendingMatches(loadPendingMatches());
    setLastMatch(loadLastCompletedMatch());
  }, []);

  const submitMutation = useSubmitMatchMutation(refreshPending);

  // Auto-retry first pending match when returning to menu if any exist
  useEffect(() => {
    if (screen === 'menu' && pendingMatches.length > 0 && !submitMutation.isPending) {
      submitMutation.mutate(pendingMatches[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  const handleSaveSettings = (next: PlayerSettings) => {
    saveSettings(next);
    setSettings(next);
  };

  return (
    <div className="h-full w-full">
      {screen === 'menu' ? (
        <MainMenu
          playerId={profile.playerId}
          playerName={profile.playerName}
          settings={settings}
          lastCompletedMatch={lastMatch}
          pendingMatches={pendingMatches}
          onPlay={() => setScreen('arena')}
          onOpenOptions={() => setIsOptionsOpen(true)}
          onRetryPending={(record) => submitMutation.mutate(record)}
          isRetryingPending={submitMutation.isPending}
        />
      ) : (
        <div
          data-testid="arena-placeholder"
          className="flex h-full w-full flex-col items-center justify-center gap-4 bg-slate-950 text-white"
        >
          <p className="text-lg font-bold text-amber-300">Arena Engine Loading Next (PR #3)...</p>
          <button
            type="button"
            onClick={() => setScreen('menu')}
            className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-semibold hover:bg-slate-700"
          >
            Back to Menu
          </button>
        </div>
      )}

      <OptionsModal
        isOpen={isOptionsOpen}
        settings={settings}
        onSave={handleSaveSettings}
        onClose={() => setIsOptionsOpen(false)}
      />
    </div>
  );
}
