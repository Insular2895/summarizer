import type { Section } from "../features/session/session.types.ts";
import { useCallback, useEffect } from "react";
import { REMOTE_PREVIEW } from "./config.ts";
import { sectionFromUrl } from "./navigation.ts";
import type { SessionState } from "./useSessionState.ts";

export function useNavigation(session: SessionState) {
  const {
    setDetailOpen,
    setSection,
    setSelectedHistoryId,
  } = session;

  const showSection = useCallback((nextSection: Section) => {
    setSection(nextSection);
    setDetailOpen(false);
    setSelectedHistoryId(null);
  }, []);

  const navigateTo = useCallback((nextSection: Section) => {
    if (nextSection === sectionFromUrl()) return;
    const url = new URL(window.location.href);
    if (nextSection === "review" && !REMOTE_PREVIEW) url.searchParams.delete("view");
    else url.searchParams.set("view", nextSection);
    window.history.pushState(null, "", url);
    showSection(nextSection);
  }, [showSection]);

  useEffect(() => {
    const restoreSection = () => showSection(sectionFromUrl());
    window.addEventListener("popstate", restoreSection);
    return () => window.removeEventListener("popstate", restoreSection);
  }, [showSection]);

  return {
    showSection,
    navigateTo,
  };
}

export type Navigation = ReturnType<typeof useNavigation>;
