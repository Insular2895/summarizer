const HIDDEN_SECTIONS = /^(?:classement propose|opinions contradictions(?: et)? promotion)\b/;
const INTERNAL_SOURCE_FIELDS = /^(?:tags?|statu[ts] (?:de (?:la )?)?source(?: froide)?|raison du statu[ts])$/;
const SUBCATEGORY_FIELDS = /^(?:sous categories?|sous domaines?|domaines? secondaires?)$/;
const MARKDOWN_HEADING = /^(#{1,6})\s+(.+?)\s*$/;

export function normalizeSummaryLabel(label) {
  return label.normalize("NFD").replace(/\p{M}/gu, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function isHiddenSummarySection(label) {
  const heading = normalizeSummaryLabel(label);
  return HIDDEN_SECTIONS.test(heading) || INTERNAL_SOURCE_FIELDS.test(heading);
}

export function isInternalSourceField(line) {
  const separator = line.indexOf(":");
  return separator >= 0 && INTERNAL_SOURCE_FIELDS.test(normalizeSummaryLabel(line.slice(0, separator)));
}

function extractSection(markdown, headingPattern) {
  const lines = markdown.split("\n");
  const start = lines.findIndex((line) => {
    const heading = line.match(MARKDOWN_HEADING)?.[2];
    return heading ? headingPattern.test(heading) : false;
  });
  if (start < 0) return "";

  const depth = lines[start].match(MARKDOWN_HEADING)[1].length;
  let end = lines.length;
  for (let index = start + 1; index < lines.length; index += 1) {
    const nextHeading = lines[index].match(MARKDOWN_HEADING);
    if (nextHeading && nextHeading[1].length <= depth) {
      end = index;
      break;
    }
  }
  return lines.slice(start + 1, end).join("\n").trim();
}

function cleanInlineMarkdown(value) {
  return value
    .replace(/==/g, "")
    .replace(/\*\*/g, "")
    .replace(/\*/g, "")
    .replace(/`/g, "")
    .replace(/^[-*]\s*/gm, "")
    .replace(/\[(.*?)\]\((.*?)\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export function extractSubcategories(markdown) {
  const classification = extractSection(markdown ?? "", /^Classement propos[ée](?:$|\s)/i);
  const categories = classification.split("\n").map(cleanInlineMarkdown).flatMap((line) => {
    const separator = line.indexOf(":");
    if (separator < 0 || !SUBCATEGORY_FIELDS.test(normalizeSummaryLabel(line.slice(0, separator)))) return [];
    return line.slice(separator + 1).replace(/\.$/, "").split(/[,;]/).map((value) => value.trim()).filter(Boolean);
  });
  return [...new Set(categories)];
}

function visiblePreviewMarkdown(body) {
  let hiddenDepth = 0;
  return body.split("\n").filter((line) => {
    const heading = line.match(MARKDOWN_HEADING);
    if (heading && (!hiddenDepth || heading[1].length <= hiddenDepth)) {
      hiddenDepth = isHiddenSummarySection(heading[2]) ? heading[1].length : 0;
    }
    return !hiddenDepth && !isInternalSourceField(line);
  }).join("\n");
}

function truncateAtWord(value, maxLength) {
  if (value.length <= maxLength) return value;
  const candidate = value.slice(0, maxLength + 1);
  const lastSpace = candidate.lastIndexOf(" ");
  return `${candidate.slice(0, lastSpace > 0 ? lastSpace : maxLength).trim()}…`;
}

function extractCardSummary(body) {
  const directSection = extractSection(body, /^R[ée]ponse directe(?: au titre)?$/i);
  const responseLine = directSection
    .split("\n")
    .find((line) => /R[ée]ponse fournie par la vid[ée]o\s*:/i.test(line));
  if (responseLine) {
    return truncateAtWord(
      cleanInlineMarkdown(responseLine.replace(/^.*?R[ée]ponse fournie par la vid[ée]o\s*:\s*/i, "")),
      360,
    );
  }

  const paragraph = directSection
    .split(/\n\s*\n/)
    .map(cleanInlineMarkdown)
    .find((value) => value && !value.startsWith("Promesse du titre :"));
  if (paragraph) return truncateAtWord(paragraph, 360);

  const firstUsefulLine = body
    .split("\n")
    .map(cleanInlineMarkdown)
    .find((line) => line.length > 60 && !line.startsWith("Analyse de la video"));
  return truncateAtWord(firstUsefulLine ?? "Résumé local disponible dans la fiche complète.", 360);
}

function extractKeyPoints(body) {
  const retained = extractSection(body, /^(?:A|À) retenir$/i)
    .split("\n")
    .filter((line) => /^[-*]\s+/.test(line))
    .map(cleanInlineMarkdown)
    .filter(Boolean);
  if (retained.length) return retained.slice(0, 3);

  return body
    .split("\n")
    .filter((line) => /^###\s+/.test(line))
    .map((line) => cleanInlineMarkdown(line.replace(/^###\s+/, "")))
    .filter(Boolean)
    .slice(0, 3);
}

export function extractActions(body) {
  const section = extractSection(body, /^Actions possibles$/i);
  if (!section) return [];

  const lines = section
    .split("\n")
    .map((line) => cleanInlineMarkdown(line))
    .filter(Boolean);
  const explicitActions = lines
    .map((line) => line.match(/^Action\s*:\s*(.+)$/i)?.[1]?.trim() ?? "")
    .filter(Boolean)
    .map((action) => truncateAtWord(action, 180));
  if (explicitActions.length) return explicitActions.slice(0, 3);

  const genericActions = section
    .split("\n")
    .filter((line) => /^[-*]\s+/.test(line))
    .map((line) => cleanInlineMarkdown(line))
    .filter((line) => line && !/^(?:Quand|Comment|Indicateur de r[ée]sultat|Risque ou limite|V[ée]rification avant action)\s*:/i.test(line))
    .map((action) => truncateAtWord(action, 180));
  if (genericActions.length) return genericActions.slice(0, 3);

  const paragraph = section
    .split(/\n\s*\n/)
    .map((value) => cleanInlineMarkdown(value))
    .find((value) => value && !value.startsWith("|"));
  return paragraph ? [truncateAtWord(paragraph, 180)] : [];
}

function normalizeMarkdown(body) {
  return body
    .replace(/^#\s+[^\n]+\n+/, "")
    .replace(/==([^=]+)==/g, "**$1**")
    .replace(/^-==\s*/gm, "- ")
    .trim();
}

export function summaryCardFields(body) {
  const visibleBody = visiblePreviewMarkdown(body);
  return {
    summary: extractCardSummary(visibleBody),
    points: extractKeyPoints(visibleBody),
    actions: extractActions(visibleBody),
    fullSummary: normalizeMarkdown(body),
  };
}
