import { CopyIcon, Cross1Icon, ExclamationTriangleIcon, OpenInNewWindowIcon, PlusIcon } from "@radix-ui/react-icons";
import { useEffect, useRef } from "react";
import { SiGooglegemini } from "react-icons/si";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export function NoteAssistantPanel({
  note,
  onNoteChange,
  saveState,
  selectedExcerpt,
  onClearSelection,
  question,
  onQuestionChange,
  aiState,
  conversation,
  geminiAvailable,
  geminiConfigured,
  onAskGemini,
  onOpenChatGpt,
  onAddAiToNote,
  onCopyAi,
  onCloseReading,
  mobileOpen,
  onMobileClose,
}) {
  const panelBodyRef = useRef(null);

  useEffect(() => {
    if (aiState.status === "loading" || aiState.status === "success") {
      const body = panelBodyRef.current;
      body.scrollTop = body.scrollHeight;
    }
  }, [aiState.status]);

  return (
    <aside className="note-assistant-panel" id="reading-workspace" data-mobile-open={mobileOpen} aria-labelledby="reading-workspace-title">
      <header className="note-panel-header">
        <h3 id="reading-workspace-title">Espace de travail</h3>
        <button className="reading-close" type="button" onClick={onCloseReading} aria-label="Fermer">
          <Cross1Icon width="16" height="16" aria-hidden="true" />
        </button>
        <button className="mobile-note-close" type="button" onClick={onMobileClose} aria-label="Fermer l’espace de travail"><Cross1Icon width="16" height="16" aria-hidden="true" /></button>
      </header>

      <div className="note-panel-body" ref={panelBodyRef} tabIndex={0} role="region" aria-label="Note et réponses">
        <div className="note-editor">
          <label className="note-field-label" htmlFor="video-note">Note personnelle</label>
          <textarea id="video-note" value={note} onChange={(event) => onNoteChange(event.target.value)} placeholder="Copie un passage, ajoute une idée ou prépare une question…" />
          {saveState === "local" && note.trim() ? <p className="note-save-status" role="status">Note enregistrée sur cet appareil.</p> : null}
        </div>

        {selectedExcerpt ? (
          <blockquote className="selected-excerpt"><button type="button" onClick={onClearSelection} aria-label="Effacer la sélection"><Cross1Icon aria-hidden="true" /></button>{selectedExcerpt}</blockquote>
        ) : null}

        <div className="ai-conversation" role="log" aria-label="Conversation avec Gemini" aria-live="polite">
          {!selectedExcerpt && conversation.length === 0 && aiState.status !== "loading" ? (
            <div className="conversation-empty">
              <SiGooglegemini className="gemini-brand-icon" aria-hidden="true" />
              <p>Pose une question sur le résumé ou sélectionne un passage à approfondir.</p>
            </div>
          ) : null}
          {conversation.map((entry, index) => (
            <div className="chat-turn" key={`${entry.createdAt || index}-${index}`}>
              <div className="chat-message user-message"><span>Vous</span><p>{entry.question}</p></div>
              <article className="chat-message assistant-message">
                <header><span><SiGooglegemini className="gemini-brand-icon" aria-hidden="true" /> Gemini</span><small>{entry.model || "Gemini"}</small></header>
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{entry.answer}</ReactMarkdown>
                <footer>
                  <button type="button" onClick={() => onAddAiToNote(entry)}><PlusIcon aria-hidden="true" /> Ajouter à la Note</button>
                  <button type="button" onClick={() => onCopyAi(entry.answer)}><CopyIcon aria-hidden="true" /> Copier</button>
                </footer>
              </article>
            </div>
          ))}
          {aiState.status === "loading" ? (
            <div className="chat-turn pending-turn">
              <div className="chat-message user-message"><span>Vous</span><p>{aiState.pendingQuestion}</p></div>
              <div className="chat-message assistant-message ai-typing" aria-label="Gemini rédige une réponse"><i /><i /><i /><span>Gemini analyse le contexte…</span></div>
            </div>
          ) : null}
        </div>
      </div>

      <form className="ai-composer" onSubmit={onAskGemini}>
        {aiState.status === "error" ? <p className="ai-error" role="alert"><ExclamationTriangleIcon aria-hidden="true" /> {aiState.error} Tu peux réessayer sans perdre la conversation.</p> : null}
        <label className="note-field-label" htmlFor="deep-dive-question">Question</label>
        <textarea
          id="deep-dive-question"
          value={question}
          onChange={(event) => onQuestionChange(event.target.value)}
          onKeyDown={(event) => {
            if ((event.metaKey || event.ctrlKey) && event.key === "Enter") event.currentTarget.form?.requestSubmit();
          }}
          placeholder={conversation.length ? "Pose une question complémentaire…" : "Ex. Quelles affirmations faut-il vérifier ?"}
        />
        <div className="ai-actions">
          {geminiAvailable ? <button className="gemini-action" type="submit" disabled={aiState.status === "loading"}><SiGooglegemini className="gemini-brand-icon" aria-hidden="true" /> {aiState.status === "loading" ? "Analyse…" : geminiConfigured ? aiState.status === "error" ? "Réessayer" : "Envoyer à Gemini" : "Configurer Gemini"}</button> : null}
          <button className="chatgpt-action" type="button" onClick={onOpenChatGpt}><OpenInNewWindowIcon aria-hidden="true" /> Copier et ouvrir ChatGPT</button>
        </div>
      </form>
    </aside>
  );
}
