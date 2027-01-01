import { useHistoryActions } from "./useHistoryActions.ts";
import { useExports } from "./useExports.ts";
import { useDecisions } from "./useDecisions.ts";
import { useSourceJobs } from "./useSourceJobs.ts";
import { useNavigation } from "./useNavigation.ts";
import { AppDialogs } from "./AppDialogs.tsx";
import { GearIcon } from "@radix-ui/react-icons";
import { CompletionWorkspace } from "../features/completion/CompletionWorkspace.tsx";
import { FinalizedWorkspace } from "../features/completion/FinalizedWorkspace.tsx";
import { LocalMaxiBrainAction } from "../features/completion/LocalMaxiBrainAction.tsx";
import { RemoteMaxiBrainAction } from "../features/completion/RemoteMaxiBrainAction.tsx";
import { ExportWorkflowPreview } from "../features/export/ExportWorkflowPreview.tsx";
import { reviewForMaxiBrain } from "../features/export/exportEntries.ts";
import { exportIsBusy } from "../features/export/portableExport.ts";
import { HistoryWorkspace } from "../features/history/HistoryWorkspace.tsx";
import { HomeBrand } from "../features/home/HomeBrand.tsx";
import { HomeWorkspace } from "../features/home/HomeWorkspace.tsx";
import { ReviewWorkspace } from "../features/review/ReviewWorkspace.tsx";
import { WaitingWorkspace } from "../features/review/WaitingWorkspace.tsx";
import { historyJobId, readStoredValue, storageKeysFor } from "../features/session/storage.ts";
import { EXPORT_WORKFLOW_PREVIEW, REMOTE_ANALYSIS, REMOTE_PREVIEW } from "./config.ts";
import text from "./content/fr.json";
import { navigation } from "./navigation.ts";
import { useSessionState } from "./useSessionState.ts";
import { useScrollLock } from "./useScrollLock.ts";
import { usePersistence } from "./usePersistence.ts";
import { useAmbientParallax } from "./useAmbientParallax.ts";
import { useServerSync } from "./useServerSync.ts";
import { useReviewKeyboard } from "./useReviewKeyboard.ts";

export function App() {
  const state = useSessionState();
  useScrollLock(state);
  const navSession = { ...state, ...useNavigation(state) };
  usePersistence(navSession);
  useAmbientParallax(navSession);
  useServerSync(navSession);
  const jobsSession = { ...navSession, ...useSourceJobs(navSession) };
  const decideSession = { ...jobsSession, ...useDecisions(jobsSession) };
  useReviewKeyboard(decideSession);
  const exportSession = { ...decideSession, ...useExports(decideSession) };
  const historySession = { ...exportSession, ...useHistoryActions(exportSession) };
  const {
    activateJob,
    activeHistoryEntry,
    activeVideo,
    ambientBackgroundRef,
    announcement,
    backgroundRibbon,
    clearHistory,
    completeExport,
    decide,
    decidedCount,
    decisions,
    deepDives,
    deleteHistoryEntries,
    discardTintOpacity,
    discardedCount,
    exportSelection,
    exportState,
    finalized,
    handleDragEnd,
    historyEntries,
    isDeciding,
    keepTintOpacity,
    keptCount,
    lastDecision,
    lightRibbon,
    maxiBrainAvailable,
    navigateTo,
    notes,
    playlist,
    progressPercent,
    reducedMotion,
    reviewComplete,
    rotate,
    scale,
    section,
    selectedHistory,
    sessionHydrated,
    setApiKeySettings,
    setDetailOpen,
    setDetailTab,
    setExportState,
    setReviewingSavedCards,
    setSelectedHistoryId,
    setSourceError,
    setSourceState,
    setSourceUrl,
    setVideoIndex,
    sourceError,
    sourceJob,
    sourceState,
    sourceUrl,
    submitSource,
    totalVideos,
    undo,
    videoImportAvailable,
    videoIndex,
    videos,
    waitingForCards,
    x,
  } = historySession;

  function openHome() {
    navigateTo("home");
    window.scrollTo(0, 0);
  }
  const currentMaxiBrainAction = keptCount > 0 && (reviewComplete || finalized)
    ? REMOTE_ANALYSIS && /^job_[a-f0-9]{24}$/.test(playlist.id)
      ? (
        <RemoteMaxiBrainAction
          key={playlist.id}
          jobId={playlist.id}
          getReview={() => reviewForMaxiBrain(videos.map((video, index) => ({ id: video.id, decision: decisions[index] })), notes, deepDives)}
          onDelivered={finalized ? undefined : () => completeExport({
            destination: "Maxi Brain",
            exportStatus: "Reçu par l'inbox",
            receiptId: `${playlist.id}-maxi-brain`,
            exportedAt: new Date().toISOString(),
            format: "maxi-brain",
          })}
          onWorkflowChange={finalized ? undefined : ({ status, message, retry = null }) => setExportState({
            status,
            format: "maxi-brain",
            fileName: "",
            progress: null,
            message,
            retry,
          })}
        />
      )
      : maxiBrainAvailable ? <LocalMaxiBrainAction exporting={exportIsBusy(exportState.status)} onExport={exportSelection} /> : null
    : null;
  const archivedJobId = REMOTE_ANALYSIS && selectedHistory && !selectedHistory.active && selectedHistory.keptCount > 0
    ? historyJobId(selectedHistory) : null;
  const archivedMaxiBrainAction = selectedHistory && archivedJobId && /^job_[a-f0-9]{24}$/.test(archivedJobId) ? (
    <RemoteMaxiBrainAction
      key={archivedJobId}
      jobId={archivedJobId}
      getReview={() => {
        const keys = storageKeysFor(archivedJobId);
        return reviewForMaxiBrain(selectedHistory.decisions, readStoredValue(keys.notes, {}), readStoredValue(keys.deepDives, {}));
      }}
    />
  ) : null;
  return (
    <div className="app-shell" data-section={section} data-export-preview={EXPORT_WORKFLOW_PREVIEW ? "true" : undefined}>
      <div ref={ambientBackgroundRef} className="ambient-background" data-light-ribbon={lightRibbon} aria-hidden="true">
        <img className="ambient-ribbon ambient-ribbon-primary" src={backgroundRibbon} alt="" decoding="async" fetchPriority="low" draggable="false" />
        <img className="ambient-ribbon ambient-ribbon-secondary" src={backgroundRibbon} alt="" decoding="async" fetchPriority="low" draggable="false" />
      </div>
      <aside className="sidebar" aria-label={text.navigationPrincipale}>
        <HomeBrand onClick={openHome} current={section === "home"} />
        <nav className="sidebar-nav">
          {navigation.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" aria-label={label} aria-current={section === id ? "page" : undefined} data-active={section === id} onClick={() => navigateTo(id)}>
              <Icon width="20" height="20" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </nav>
        {!REMOTE_PREVIEW ? <button className="sidebar-settings" type="button" aria-label={text.clesApi} onClick={() => setApiKeySettings({ open: true, reason: "settings" })}>
          <GearIcon width="20" height="20" aria-hidden="true" />
          <span>{text.clesApi}</span>
        </button> : null}
      </aside>

      <header className="compact-header">
        <HomeBrand onClick={openHome} current={section === "home"} />
        {!REMOTE_PREVIEW ? <button className="icon-button" type="button" aria-label={text.clesApi} onClick={() => setApiKeySettings({ open: true, reason: "settings" })}>
          <GearIcon width="21" height="21" />
        </button> : null}
      </header>

      <main className="workspace">
        {EXPORT_WORKFLOW_PREVIEW ? <ExportWorkflowPreview /> : section === "review" ? (
          finalized ? (
            <FinalizedWorkspace onHistory={() => navigateTo("history")} onHome={openHome} maxiBrainAction={currentMaxiBrainAction} />
          ) : reviewComplete ? (
            <CompletionWorkspace
              keptCount={keptCount}
              discardedCount={discardedCount}
              totalVideos={totalVideos}
              maxiBrainAction={currentMaxiBrainAction}
              exportState={exportState}
              onExport={exportSelection}
              onUndo={undo}
            />
          ) : waitingForCards || !activeVideo ? (
            <WaitingWorkspace
              playlist={playlist}
              readyCount={videos.length}
              decidedCount={decidedCount}
              sourceError={sourceError}
              onHome={openHome}
              onOpenApiKeys={() => setApiKeySettings({ open: true, reason: "quota" })}
              onReadCards={() => { setVideoIndex(0); setReviewingSavedCards(true); }}
            />
          ) : (
            <ReviewWorkspace
              video={activeVideo}
              playlist={playlist}
              position={videoIndex + 1}
              totalVideos={totalVideos}
              progressPercent={progressPercent}
              memory={{
                activeDecision: decisions[videoIndex],
                hasSavedNote: Boolean(notes[activeVideo.id]?.trim()),
                hasSavedDeepDive: Boolean(deepDives[activeVideo.id]?.length),
              }}
              cardMotion={{ x, rotate, scale, keepTintOpacity, discardTintOpacity, reducedMotion }}
              isDeciding={isDeciding || !sessionHydrated}
              canUndo={Boolean(lastDecision)}
              onDragEnd={handleDragEnd}
              onDecide={decide}
              onUndo={undo}
              onOpenDetail={() => { setDetailTab("summary"); setDetailOpen(true); }}
            />
          )
        ) : section === "home" ? (
          <HomeWorkspace
            sourceUrl={sourceUrl}
            onSourceChange={(url) => {
              setSourceUrl(url);
              if (sourceState === "error") {
                setSourceState("idle");
                setSourceError("");
              }
            }}
            sourceState={sourceState}
            sourceJob={sourceJob}
            sourceError={sourceError}
            onSubmit={submitSource}
            importAvailable={videoImportAvailable}
            onReview={() => {
              if (sourceJob?.id === playlist.id) navigateTo("review");
              else if (sourceJob) activateJob(sourceJob);
            }}
            onOpenApiKeys={() => setApiKeySettings({ open: true, reason: "quota" })}
          />
        ) : (
          <HistoryWorkspace
            activeEntry={activeHistoryEntry}
            entries={historyEntries}
            onOpen={setSelectedHistoryId}
            onReview={() => navigateTo("review")}
            onClearHistory={clearHistory}
            onRemoveEntries={deleteHistoryEntries}
          />
        )}
      </main>

      <nav className="bottom-nav" aria-label={text.navigationPrincipaleMobile}>
        {navigation.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" aria-label={label} aria-current={section === id ? "page" : undefined} data-active={section === id} onClick={() => navigateTo(id)}>
            <Icon width="22" height="22" aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <AppDialogs session={historySession} archivedMaxiBrainAction={archivedMaxiBrainAction} />

      <p className="sr-only" aria-live="polite">{announcement}</p>
    </div>
  );
}
