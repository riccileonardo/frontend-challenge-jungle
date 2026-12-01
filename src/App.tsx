import { useCallback, useEffect, useState } from 'react';
import { MainMenu } from '@/pages/MainMenu';
import { ArenaView } from '@/pages/ArenaView';
import { OptionsModal } from '@/components/OptionsModal';
import {
  getPlayerProfile,
  loadLastCompletedMatch,
  loadPendingMatches,
  loadSettings,
  saveLastCompletedMatch,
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

  const refreshLocalRecords = useCallback(() => {
    setPendingMatches(loadPendingMatches());
    setLastMatch(loadLastCompletedMatch());
  }, []);

  const submitMutation = useSubmitMatchMutation(refreshLocalRecords);

  // Automatically retry pending submissions when returning to menu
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

  const handleMatchRecorded = (record: MatchRecord) => {
    saveLastCompletedMatch(record);
    setLastMatch(record);
    submitMutation.mutate(record);
  };

  const submissionStatus = submitMutation.isPending
    ? 'submitting'
    : submitMutation.isError
      ? 'error'
      : 'saved';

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
        <ArenaView
          settings={settings}
          playerId={profile.playerId}
          playerName={profile.playerName}
          onMatchRecorded={handleMatchRecorded}
          submissionStatus={submissionStatus}
          submissionError={(submitMutation.error as Error | null)?.message ?? null}
          onRetrySubmit={(record) => submitMutation.mutate(record)}
          onExitToMenu={() => setScreen('menu')}
        />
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
