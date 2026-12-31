import { ChatBubbleIcon, Cross1Icon, ExternalLinkIcon } from "@radix-ui/react-icons";
import { useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { renderEvidenceImage } from "../../components/video/EvidenceImage.tsx";
import { remarkReadingSummary } from "../../reading-summary.mjs";
import { NoteAssistantPanel } from "./NoteAssistantPanel.tsx";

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
}) {
  const detailSwipe = useRef(null);
  const detailSwipeTimer = useRef(null);
  const detailScrollRef = useRef(null);
  const suppressDetailClick = useRef(false);
  const [readingStarted, setReadingStarted] = useState(false);
  const [selectedExcerpt, setSelectedExcerpt] = useState("");
  const [question, setQuestion] = useState("");
  const [mobileNoteOpen, setMobileNoteOpen] = useState(false);
  const [conversation, setConversation] = useState(savedDeepDives);
  const [aiState, setAiState] = useState({ status: "idle", error: "", pendingQuestion: "" });
  const [swipeOffset, setSwipeOffset] = useState(0);
  const [swipeDirection, setSwipeDirection] = useState(null);
  const [swipeDragging, setSwipeDragging] = useState(false);

  useEffect(() => {
    setReadingStarted(false);
    setSelectedExcerpt("");
    setQuestion("");
    setMobileNoteOpen(false);
    setAiState({ status: "idle", error: "", pendingQuestion: "" });
    detailSwipe.current = null;
    suppressDetailClick.current = false;
    setSwipeOffset(0);
    setSwipeDirection(null);
    setSwipeDragging(false);
  }, [video.id]);

  useEffect(() => () => window.clearTimeout(detailSwipeTimer.current), []);

  useEffect(() => {
    setConversation(savedDeepDives);
  }, [savedDeepDives]);

  const startReading = (event) => {
    if (event.currentTarget.scrollTop > 0) setReadingStarted(true);
  };

  const captureSelection = (event) => {
    const selection = window.getSelection();
    const text = selection?.toString().replace(/\s+/g, " ").trim() || "";
    if (!text || text.length < 8 || !selection?.anchorNode || !event.currentTarget.contains(selection.anchorNode)) return;
    setSelectedExcerpt(text.slice(0, 4_000));
    setMobileNoteOpen(true);
    onAnnounce("Passage sélectionné pour l'approfondissement.");
  };

  const promptForExternalChat = () => {
    const context = selectedExcerpt || conversation.at(-1)?.excerpt || video.summary;
    const userQuestion = question.trim() || (conversation.length
      ? "Poursuis cette conversation et indique ce qui mérite une vérification supplémentaire."
      : "Approfondis ce passage, explique les mécanismes et indique ce qui doit être vérifié.");
    const existingConversation = conversation
      .slice(-8)
      .map((entry, index) => `Tour ${index + 1}\nUtilisateur : ${entry.question}\n${entry.model || "Gemini"} : ${entry.answer}`)
      .join("\n\n")
      .slice(0, 12_000);
    const conversationContext = existingConversation
      ? `\n\nConversation déjà menée avec Gemini :\n${existingConversation}\n\nReprends cette conversation, vérifie sa logique, complète ce qui manque et signale clairement tout désaccord.`
      : "";
    return `Je travaille sur cette vidéo : ${video.title}\nSource : ${video.url}\n\nPassage de référence :\n${context}\n\nNouvelle question :\n${userQuestion}${conversationContext}\n\nRéponds en séparant les faits présents dans la source, les éléments issus de la conversation IA, tes propres inférences et les points qui nécessitent une vérification externe.`;
  };

  const askGemini = async (event) => {
    event?.preventDefault();
    if (!geminiAvailable || aiState.status === "loading") return;
    if (!geminiConfigured) {
      onOpenApiKeys("first-use");
      return;
    }
    const nextQuestion = question.trim() || (conversation.length
      ? "Peux-tu préciser le point précédent et indiquer comment le vérifier ?"
      : "Approfondis ce passage, explique les mécanismes et indique ce qui doit être vérifié.");
    const excerpt = selectedExcerpt || conversation.at(-1)?.excerpt || video.summary;
    const history = conversation.slice(-10).flatMap((entry) => [
      { role: "user", content: entry.question },
      { role: "assistant", content: entry.answer },
    ]);
    setAiState({ status: "loading", error: "", pendingQuestion: nextQuestion });
    try {
      const response = await fetch("/api/ai/deep-dive", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({
          title: video.title,
          url: video.url,
          excerpt,
          summary: conversation.length ? video.summary.slice(0, 6_000) : video.fullSummary.slice(0, 40_000),
          question: nextQuestion,
          history,
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (payload.code === "GEMINI_KEY_REQUIRED") {
        onOpenApiKeys("first-use");
        setAiState({ status: "idle", error: "", pendingQuestion: "" });
        return;
      }
      if (payload.code === "GEMINI_QUOTA_EXHAUSTED") {
        onQuotaReached();
        setAiState({ status: "idle", error: "", pendingQuestion: "" });
        return;
      }
      if (!response.ok) throw new Error(payload.error || "Gemini n'a pas pu répondre.");
      const savedEntry = {
        answer: payload.answer,
        model: payload.model || "Gemini",
        question: nextQuestion,
        excerpt,
        createdAt: new Date().toISOString(),
        turn: conversation.length + 1,
      };
      setConversation((current) => [...current, savedEntry].slice(-50));
      onDeepDiveSaved(savedEntry);
      setQuestion("");
      setAiState({ status: "success", error: "", pendingQuestion: "" });
      onAnnounce("Réponse Gemini ajoutée à la conversation et sauvegardée automatiquement.");
    } catch (error) {
      setAiState({
        status: "error",
        error: error instanceof Error ? error.message : "Gemini est indisponible.",
        pendingQuestion: nextQuestion,
      });
    }
  };

  const openChatGpt = async () => {
    const prompt = promptForExternalChat();
    window.open("https://chatgpt.com/", "_blank", "noopener,noreferrer");
    try {
      await navigator.clipboard.writeText(prompt);
      onAnnounce("Prompt copié. Colle-le dans ChatGPT.");
    } catch {
      onAnnounce("ChatGPT est ouvert. La copie automatique du prompt a échoué.");
    }
  };

  const addAiToNote = (entry) => {
    if (!entry?.answer) return;
    const quote = entry.excerpt ? `> ${entry.excerpt.replace(/\n/g, "\n> ")}\n\n` : "";
    const block = `## Approfondissement IA\n\n**Question :** ${entry.question}\n\n${quote}${entry.answer}\n\n_Source : ${entry.model || "Gemini"} · à vérifier avant usage._`;
    onNoteChange([note.trim(), block].filter(Boolean).join("\n\n"));
    onAnnounce("Réponse IA ajoutée à la Note.");
  };

  const copyAiAnswer = async (answer) => {
    try {
      await navigator.clipboard.writeText(answer);
      onAnnounce("Réponse IA copiée.");
    } catch {
      onAnnounce("La copie de la réponse IA a échoué.");
    }
  };

  const commitDetailDecision = useCallback((decision) => {
    if (isDeciding || detailSwipeTimer.current) return;
    detailSwipe.current = null;
    setSwipeDragging(false);
    setSwipeDirection(decision);
    setSwipeOffset((decision === "keep" ? 1 : -1) * Math.min(window.innerWidth * 0.72, 760));
    onAnnounce(`${video.title} — ${decision === "keep" ? "gardée" : "écartée"} depuis la fiche.`);
    detailSwipeTimer.current = window.setTimeout(() => {
      detailSwipeTimer.current = null;
      onSwipeDecision(decision);
      setSwipeOffset(0);
      setSwipeDirection(null);
    }, reducedMotion ? 0 : 300);
  }, [isDeciding, onAnnounce, onSwipeDecision, reducedMotion, video.title]);

  useEffect(() => {
    const handleDetailKeyDown = (event) => {
      if (isDeciding || detailSwipeTimer.current || event.altKey || event.metaKey || event.ctrlKey) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("button, a, input, textarea, select, [contenteditable='true']")) return;
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const scrollArea = target?.closest(".note-panel-body") ?? detailScrollRef.current;
        scrollArea?.scrollBy({
          top: event.key === "ArrowDown" ? 72 : -72,
          behavior: reducedMotion ? "auto" : "smooth",
        });
        return;
      }
      if (event.repeat) return;
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        commitDetailDecision(event.key === "ArrowRight" ? "keep" : "discard");
      }
    };
    window.addEventListener("keydown", handleDetailKeyDown);
    return () => window.removeEventListener("keydown", handleDetailKeyDown);
  }, [commitDetailDecision, isDeciding, reducedMotion]);

  const startDetailSwipe = (event) => {
    if (isDeciding || detailSwipeTimer.current || !event.isPrimary || event.button > 0) return;
    const selection = window.getSelection();
    const pointerTarget = event.target instanceof Element ? event.target : null;
    const selectionTarget = pointerTarget && !pointerTarget.closest(".reading-header")
      ? pointerTarget.closest("input, textarea, [contenteditable='true'], .selectable-summary, .transcript-placeholder, .chat-message, .selected-excerpt, p, li, blockquote, pre, code, h1, h2, h3, h4, td, th")
      : null;
    suppressDetailClick.current = false;
    detailSwipe.current = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      startX: event.clientX,
      startY: event.clientY,
      startedAt: performance.now(),
      selectionTarget,
      initialSelection: selection?.toString() || "",
      initialInputSelection: selectionTarget instanceof HTMLInputElement || selectionTarget instanceof HTMLTextAreaElement
        ? `${selectionTarget.selectionStart}:${selectionTarget.selectionEnd}`
        : null,
      lock: "pending",
    };
  };

  const selectionChangedDuringGesture = (swipe, root) => {
    const target = swipe.selectionTarget;
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
      return `${target.selectionStart}:${target.selectionEnd}` !== swipe.initialInputSelection
        && target.selectionStart !== target.selectionEnd;
    }
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.anchorNode) return false;
    const selectionInsideDialog = root.contains(selection.anchorNode)
      || (selection.focusNode ? root.contains(selection.focusNode) : false);
    return selectionInsideDialog && selection.toString() !== swipe.initialSelection;
  };

  const lockDetailSelection = () => {
    const swipe = detailSwipe.current;
    if (!swipe || swipe.lock === "horizontal") return;
    swipe.lock = "selection";
    suppressDetailClick.current = false;
    setSwipeOffset(0);
    setSwipeDirection(null);
    setSwipeDragging(false);
  };

  const moveDetailSwipe = (event) => {
    const swipe = detailSwipe.current;
    if (!swipe || swipe.pointerId !== event.pointerId || swipe.lock === "vertical" || swipe.lock === "selection") return;
    const deltaX = event.clientX - swipe.startX;
    const deltaY = event.clientY - swipe.startY;
    if (swipe.lock === "pending") {
      if (Math.max(Math.abs(deltaX), Math.abs(deltaY)) < 10) return;
      const absoluteX = Math.abs(deltaX);
      const absoluteY = Math.abs(deltaY);
      if (absoluteY >= absoluteX * 1.12) {
        swipe.lock = "vertical";
        return;
      }

      const elapsed = Math.max(performance.now() - swipe.startedAt, 1);
      const horizontalIntent = absoluteX > absoluteY * 1.35;
      const averageVelocity = absoluteX / elapsed;
      const fastTextFlick = swipe.pointerType === "touch"
        ? horizontalIntent && absoluteX >= 18 && elapsed <= 260
        : horizontalIntent && absoluteX >= 34 && elapsed <= 180 && averageVelocity >= 0.62;

      if (swipe.selectionTarget && !fastTextFlick) {
        if (selectionChangedDuringGesture(swipe, event.currentTarget)) {
          lockDetailSelection();
          return;
        }
        if (elapsed < 180 || absoluteX < 52) return;
        if (!horizontalIntent) return;
      }

      swipe.lock = "horizontal";
      suppressDetailClick.current = true;
      window.getSelection()?.removeAllRanges();
      setSwipeDragging(true);
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    event.preventDefault();
    const maximum = Math.min(window.innerWidth * 0.42, 320);
    setSwipeOffset(Math.max(-maximum, Math.min(maximum, deltaX)));
    setSwipeDirection(deltaX > 0 ? "keep" : "discard");
  };

  const finishDetailSwipe = (event) => {
    const swipe = detailSwipe.current;
    if (!swipe || swipe.pointerId !== event.pointerId) return;
    detailSwipe.current = null;
    const deltaX = event.clientX - swipe.startX;
    const deltaY = event.clientY - swipe.startY;
    const threshold = Math.min(120, window.innerWidth * 0.22);
    const shouldDecide = swipe.lock === "horizontal"
      && Math.abs(deltaX) >= threshold
      && Math.abs(deltaX) > Math.abs(deltaY) * 1.25;
    setSwipeDragging(false);

    if (!shouldDecide) {
      setSwipeOffset(0);
      setSwipeDirection(null);
      return;
    }

    commitDetailDecision(deltaX > 0 ? "keep" : "discard");
  };

  const cancelDetailSwipe = () => {
    detailSwipe.current = null;
    suppressDetailClick.current = false;
    setSwipeOffset(0);
    setSwipeDirection(null);
    setSwipeDragging(false);
  };

  const suppressClickAfterDetailSwipe = (event) => {
    if (!suppressDetailClick.current) return;
    suppressDetailClick.current = false;
    event.preventDefault();
    event.stopPropagation();
  };

  const swipeRotation = Math.max(-7, Math.min(7, swipeOffset / 20));
  const swipeTintOpacity = Math.min(0.72, Math.abs(swipeOffset) / 320 * 0.72);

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
        }}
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
                <button className="reading-close" type="button" onClick={onClose} aria-label="Fermer">
                  <Cross1Icon width="16" height="16" aria-hidden="true" />
                </button>
              </header>
              <div className="detail-tabs" role="tablist" aria-label="Contenu de la vidéo">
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
                    <h3>Transcript</h3>
                    {video.local ? <p className="transcript-placeholder">La transcription de cette vidéo importée reste accessible depuis ton fichier source.</p> : (
                      <>
                        <p className="transcript-placeholder">L'extrait textuel n'est pas chargé dans ce prototype visuel. La version finale reprendra le transcript canonique local quand il est disponible.</p>
                        <a className="youtube-link" href={video.url} target="_blank" rel="noreferrer"><ExternalLinkIcon aria-hidden="true" /> Ouvrir la vidéo source</a>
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
