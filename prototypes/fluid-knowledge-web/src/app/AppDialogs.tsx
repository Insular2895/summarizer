import type { ReactNode } from "react";
import type { SessionState } from "./useSessionState.ts";
import type { Navigation } from "./useNavigation.ts";
import type { SourceJobs } from "./useSourceJobs.ts";
import type { Decisions } from "./useDecisions.ts";
import type { Exports } from "./useExports.ts";
import type { HistoryActions } from "./useHistoryActions.ts";
import { ApiKeySettingsDialog } from "../features/api-keys/ApiKeySettingsDialog.tsx";
import { QuotaDialog } from "../features/api-keys/QuotaDialog.tsx";
import { DetailDialog } from "../features/detail/DetailDialog.tsx";
import { ExportWorkflowAnimation } from "../features/export/ExportWorkflowAnimation.tsx";
import { HistoryDetailDialog } from "../features/history/HistoryDetailDialog.tsx";
import { saveStoredValue } from "../features/session/storage.ts";
import { EMPTY_DEEP_DIVES, VISUAL_MODE_STORAGE_KEY } from "./config.ts";
import text from "./content/fr.json";

interface AppDialogsProps {
  session: SessionState & Navigation & SourceJobs & Decisions & Exports & HistoryActions;
  archivedMaxiBrainAction: ReactNode;
}

export function AppDialogs({ session, archivedMaxiBrainAction }: AppDialogsProps) {
  const {
    activeVideo,
    apiKeySettings,
    apiKeys,
    decide,
    deepDives,
    deleteHistoryEntry,
    detailOpen,
    detailTab,
    exportHistoryReceipt,
    exportSelection,
    exportState,
    exportWorkflowOpen,
    finalized,
    geminiAvailable,
    isDeciding,
    keptCount,
    navigateTo,
    notes,
    openCompletedExportReceipt,
    quotaDialogOpen,
    receiptExportState,
    reducedMotion,
    reviewComplete,
    selectedHistory,
    sessionSaveState,
    setAnnouncement,
    setApiKeySettings,
    setApiKeys,
    setDeepDives,
    setDetailOpen,
    setDetailTab,
    setExportState,
    setNotes,
    setQuotaDialogOpen,
    setSelectedHistoryId,
    setVideoAnalysisMode,
    videoAnalysisMode,
  } = session;

  return (
    <>
      {exportWorkflowOpen ? (
        <div className="export-workflow-overlay" role="dialog" aria-modal="true" aria-label={text.progressionDeExport}>
          <ExportWorkflowAnimation
            mode="live"
            status={exportState.status}
            progress={exportState.progress}
            cardCount={keptCount}
            format={exportState.format}
            fileName={exportState.fileName}
            message={exportState.message}
            onRetry={exportState.retry ?? (exportState.format ? () => void exportSelection(exportState.format ?? "") : undefined)}
            onDismiss={() => setExportState({ status: "idle", format: null, fileName: "", progress: null, message: "" })}
            onContinue={exportState.status === "success" ? openCompletedExportReceipt : undefined}
          />
        </div>
      ) : null}

      {detailOpen && activeVideo && !reviewComplete && !finalized ? (
        <DetailDialog
          video={activeVideo}
          tab={detailTab}
          setTab={setDetailTab}
          note={notes[activeVideo.id] || ""}
          onNoteChange={(value) => setNotes((current) => ({ ...current, [activeVideo.id]: value }))}
          savedDeepDives={deepDives[activeVideo.id] || EMPTY_DEEP_DIVES}
          onDeepDiveSaved={(entry) => setDeepDives((current) => ({
            ...current,
            [activeVideo.id]: [...(current[activeVideo.id] || []), entry].slice(-50),
          }))}
          saveState={sessionSaveState}
          geminiAvailable={geminiAvailable}
          geminiConfigured={apiKeys.geminiDeepDive}
          onOpenApiKeys={(reason = "first-use") => setApiKeySettings({ open: true, reason })}
          onQuotaReached={() => setQuotaDialogOpen(true)}
          onAnnounce={setAnnouncement}
          onClose={() => setDetailOpen(false)}
          onSwipeDecision={(decision) => {
            setDetailOpen(false);
            void decide(decision, { animateCard: false });
          }}
          isDeciding={isDeciding}
          reducedMotion={reducedMotion}
        />
      ) : null}

      {selectedHistory ? (
        <HistoryDetailDialog
          entry={selectedHistory}
          maxiBrainAction={archivedMaxiBrainAction}
          onClose={() => setSelectedHistoryId(null)}
          onReview={() => navigateTo("review")}
          onDelete={deleteHistoryEntry}
          onExport={(format) => void exportHistoryReceipt(selectedHistory, format)}
          exportState={receiptExportState}
        />
      ) : null}

      {apiKeySettings.open ? (
        <ApiKeySettingsDialog
          reason={apiKeySettings.reason}
          configured={apiKeys}
          onConfigured={setApiKeys}
          videoAnalysisMode={videoAnalysisMode}
          onVideoAnalysisModeChange={(mode) => {
            setVideoAnalysisMode(mode);
            saveStoredValue(VISUAL_MODE_STORAGE_KEY, mode);
          }}
          onClose={() => setApiKeySettings({ open: false, reason: "settings" })}
        />
      ) : null}

      {quotaDialogOpen ? (
        <QuotaDialog
          onOpenSettings={() => {
            setQuotaDialogOpen(false);
            setApiKeySettings({ open: true, reason: "quota" });
          }}
          onClose={() => setQuotaDialogOpen(false)}
        />
      ) : null}
    </>
  );
}
