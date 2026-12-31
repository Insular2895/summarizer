import type { FormEvent } from "react";
import type { AiState, DetailDialogProps } from "./detail.types.ts";
import type { DeepDive } from "../session/session.types.ts";
import { useEffect, useState } from "react";

export function useDeepDive({ video, selectedExcerpt, savedDeepDives, note, onNoteChange, onDeepDiveSaved, geminiAvailable, geminiConfigured, onOpenApiKeys, onQuotaReached, onAnnounce }: Pick<DetailDialogProps, "video" | "savedDeepDives" | "note" | "onNoteChange" | "onDeepDiveSaved" | "geminiAvailable" | "geminiConfigured" | "onOpenApiKeys" | "onQuotaReached" | "onAnnounce"> & { selectedExcerpt: string }) {
  const [question, setQuestion] = useState("");
  const [conversation, setConversation] = useState<DeepDive[]>(savedDeepDives);
  const [aiState, setAiState] = useState<AiState>({ status: "idle", error: "", pendingQuestion: "" });
  useEffect(() => {
    setQuestion("");
    setAiState({ status: "idle", error: "", pendingQuestion: "" });
  }, [video.id]);

  useEffect(() => {
    setConversation(savedDeepDives);
  }, [savedDeepDives]);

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

  const askGemini = async (event?: FormEvent) => {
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

  const addAiToNote = (entry: DeepDive) => {
    if (!entry?.answer) return;
    const quote = entry.excerpt ? `> ${entry.excerpt.replace(/\n/g, "\n> ")}\n\n` : "";
    const block = `## Approfondissement IA\n\n**Question :** ${entry.question}\n\n${quote}${entry.answer}\n\n_Source : ${entry.model || "Gemini"} · à vérifier avant usage._`;
    onNoteChange([note.trim(), block].filter(Boolean).join("\n\n"));
    onAnnounce("Réponse IA ajoutée à la Note.");
  };

  const copyAiAnswer = async (answer: string) => {
    try {
      await navigator.clipboard.writeText(answer);
      onAnnounce("Réponse IA copiée.");
    } catch {
      onAnnounce("La copie de la réponse IA a échoué.");
    }
  };

  return { question, setQuestion, conversation, aiState, askGemini, openChatGpt, addAiToNote, copyAiAnswer };
}
