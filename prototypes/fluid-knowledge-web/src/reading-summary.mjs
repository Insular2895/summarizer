import { isHiddenSummarySection, isInternalSourceField, normalizeSummaryLabel } from "./summary-card.mjs";

const QUALITY_HEADING = /^verdict de qualite\b/;

export function remarkReadingSummary() {
  return (tree) => {
    let hiddenDepth = null;
    let qualityDepth = null;
    tree.children = tree.children.flatMap((node) => {
      if (node.type === "heading") {
        if (hiddenDepth !== null && node.depth > hiddenDepth) return [];
        hiddenDepth = null;
        if (qualityDepth !== null && node.depth <= qualityDepth) qualityDepth = null;
        const title = inlineText(node);
        if (isHiddenSummarySection(title)) {
          hiddenDepth = node.depth;
          return [];
        }
        if (QUALITY_HEADING.test(normalizeSummaryLabel(title))) qualityDepth = node.depth;
      }
      if (hiddenDepth !== null) return [];
      if (node.type === "paragraph" && isInternalSourceField(inlineText(node))) return [];
      if (node.type !== "list") return [node];
      const children = node.children.filter((item) => !isInternalSourceField(inlineText(item)));
      if (children.length === 0) return [];
      const list = { ...node, children };
      return [qualityDepth !== null ? qualityRows(list) : list];
    });
  };
}

function qualityRows(list) {
  const rows = list.children.map((item) => {
    const value = item.children.map(inlineText).join(" ").trim();
    const parts = /^([^:]{1,68}):\s*(\S[\s\S]*)$/.exec(value);
    return parts
      ? element("dl", [element("dt", [text(parts[1].trim())]), element("dd", [text(parts[2])])])
      : element("p", [text(value)]);
  });
  return {
    type: "paragraph",
    data: { hName: "div", hProperties: { className: ["quality-verdict"] }, hChildren: rows },
  };
}

function inlineText(node) {
  if (node.type === "break") return " ";
  return node.children ? node.children.map(inlineText).join("") : node.value ?? node.alt ?? "";
}

function element(tagName, children) {
  return { type: "element", tagName, properties: {}, children };
}

function text(value) {
  return { type: "text", value };
}
