import { useDeepDive } from "./useDeepDive.ts";
import { useDetailSwipe } from "./useDetailSwipe.ts";
import type { CSSProperties, SyntheticEvent, UIEvent } from "react";
import type { DetailDialogProps } from "./detail.types.ts";
import { ChatBubbleIcon, Cross1Icon, ExternalLinkIcon } from "@radix-ui/react-icons";
import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { renderEvidenceImage } from "../../components/video/EvidenceImage.tsx";
import { remarkReadingSummary } from "../../reading-summary.mjs";
import { NoteAssistantPanel } from "./NoteAssistantPanel.tsx";
import labels from "./content/fr.json";

export function DetailDialog({
  video,
  tab,
  setTab,
  note,
  onNoteChange,
  savedDeepDives,
  onDeepDiveSaved,
  saveState,
  geminiAvailable,
  geminiConfigured,
  onOpenApiKeys,
  onQuotaReached,
  onAnnounce,
  onClose,
  onSwipeDecision,
  isDeciding,
  reducedMotion,
}: DetailDialogProps) {
  const [readingStarted, setReadingStarted] = useState(false);
  const [selectedExcerpt, setSelectedExcerpt] = useState("");
  const [mobileNoteOpen, setMobileNoteOpen] = useState(false);
  const { detailScrollRef, swipeOffset, swipeDirection, swipeDragging, swipeRotation, swipeTintOpacity, startDetailSwipe, moveDetailSwipe, finishDetailSwipe, cancelDetailSwipe, suppressClickAfterDetailSwipe } = useDetailSwipe({ video, isDeciding, onAnnounce, onSwipeDecision, reducedMotion });
  const { question, setQuestion, conversation, aiState, askGemini, openChatGpt, addAiToNote, copyAiAnswer } = useDeepDive({ video, selectedExcerpt, savedDeepDives, note, onNoteChange, onDeepDiveSaved, geminiAvailable, geminiConfigured, onOpenApiKeys, onQuotaReached, onAnnounce });

  useEffect(() => {
    setReadingStarted(false);
    setSelectedExcerpt("");
    setMobileNoteOpen(false);
  }, [video.id]);

  const startReading = (event: UIEvent<HTMLElement>) => {
    if (event.currentTarget.scrollTop > 0) setReadingStarted(true);
  };

  const captureSelection = (event: SyntheticEvent<HTMLElement>) => {
    const selection = window.getSelection();
    const text = selection?.toString().replace(/\s+/g, " ").trim() || "";
    if (!text || text.length < 8 || !selection?.anchorNode || !event.currentTarget.contains(selection.anchorNode)) return;
    setSelectedExcerpt(text.slice(0, 4_000));
    setMobileNoteOpen(true);
    onAnnounce("Passage sélectionné pour l'approfondissement.");
  };

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) onClose(); }}>
      <section
        className="detail-dialog reading-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-title"
        data-workspace-open={mobileNoteOpen}
        data-swiping={swipeDragging}
        data-swipe-direction={swipeDirection || undefined}
        style={{
          "--detail-swipe-x": `${swipeOffset}px`,
          "--detail-swipe-rotate": `${swipeRotation}deg`,
        } as CSSProperties}
        onPointerDown={startDetailSwipe}
        onPointerMove={moveDetailSwipe}
        onPointerUp={finishDetailSwipe}
        onPointerCancel={cancelDetailSwipe}
        onClickCapture={suppressClickAfterDetailSwipe}
      >
        <div
          className={`detail-swipe-layer${swipeDirection ? ` ${swipeDirection}` : ""}`}
          style={{ opacity: swipeTintOpacity }}
          aria-hidden="true"
        />
        <div
          className="reading-dialog-scroll"
          ref={detailScrollRef}
          onScroll={tab === "summary" && !readingStarted ? startReading : undefined}
        >
          <div className="reading-layout">
            <div className="reading-main">
              <header className="reading-header">
                <h1 id="detail-title">{video.title}</h1>
                <button className="reading-close" type="button" onClick={onClose} aria-label={labels.fermer}>
                  <Cross1Icon width="16" height="16" aria-hidden="true" />
                </button>
              </header>
              <div className="detail-tabs" role="tablist" aria-label={labels.contenuDeLaVideo}>
                {[{ id: "summary", label: "Résumé complet" }, { id: "transcript", label: "Transcript" }].map((item) => (
                  <button key={item.id} id={`reading-tab-${item.id}`} type="button" role="tab" aria-controls="reading-tabpanel" aria-selected={tab === item.id} onClick={() => setTab(item.id)}>{item.label}</button>
                ))}
              </div>
              <div className="detail-content" id="reading-tabpanel" role="tabpanel" aria-labelledby={`reading-tab-${tab}`}>
                {tab === "summary" ? (
                  <article
                    className="long-summary selectable-summary"
                    data-reading-started={readingStarted || undefined}
                    onMouseUp={captureSelection}
                    onKeyUp={captureSelection}
                  >
                    <ReactMarkdown remarkPlugins={[remarkGfm, remarkReadingSummary]} components={{ img: (image) => renderEvidenceImage(video, image) }}>{video.fullSummary}</ReactMarkdown>
                  </article>
                ) : null}
                {tab === "transcript" ? (
                  <>
                    <h3>{labels.transcript}</h3>
                    {video.local ? <p className="transcript-placeholder">{labels.laTranscriptionDeCetteVideo}</p> : (
                      <>
                        <p className="transcript-placeholder">{labels.extraitTextuelEstPasCharge}</p>
                        <a className="youtube-link" href={video.url} target="_blank" rel="noreferrer"><ExternalLinkIcon aria-hidden="true" /> {labels.ouvrirLaVideoSource}</a>
                      </>
                    )}
                  </>
                ) : null}
              </div>
            </div>

            <button className="mobile-note-toggle" type="button" aria-controls="reading-workspace" aria-expanded={mobileNoteOpen} onClick={() => setMobileNoteOpen(true)}><ChatBubbleIcon aria-hidden="true" /> Espace de travail{note.trim() ? <span /> : null}</button>
            <NoteAssistantPanel
              note={note}
              onNoteChange={onNoteChange}
              saveState={saveState}
              selectedExcerpt={selectedExcerpt}
              onClearSelection={() => setSelectedExcerpt("")}
              question={question}
              onQuestionChange={setQuestion}
              aiState={aiState}
              conversation={conversation}
              geminiAvailable={geminiAvailable}
              geminiConfigured={geminiConfigured}
              onAskGemini={askGemini}
              onOpenChatGpt={() => void openChatGpt()}
              onAddAiToNote={addAiToNote}
              onCopyAi={(answer) => void copyAiAnswer(answer)}
              onCloseReading={onClose}
              mobileOpen={mobileNoteOpen}
              onMobileClose={() => setMobileNoteOpen(false)}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
