import type { Caido } from "@caido/sdk-frontend";

export type FrontendSDK = Caido;

type ShortcutBinding = {
  meta: boolean;
  ctrl: boolean;
  alt: boolean;
  shift: boolean;
  code: string;
};

export type HighlightRule = {
  id: string;
  name: string;
  color: string | undefined; // undefined clears the highlight
  shortcut: ShortcutBinding;
};

export type PluginStorage = {
  rules: HighlightRule[];
};

export const DEFAULT_RULES: HighlightRule[] = [
  {
    id: "default-red",
    name: "Quick Red",
    color: "#ef4444",
    shortcut: {
      meta: true,
      ctrl: false,
      alt: false,
      shift: true,
      code: "KeyH",
    },
  },
  {
    id: "rule-1",
    name: "Red",
    color: "#ef4444",
    shortcut: {
      meta: true,
      ctrl: false,
      alt: false,
      shift: true,
      code: "Digit1",
    },
  },
  {
    id: "rule-2",
    name: "Blue",
    color: "#3b82f6",
    shortcut: {
      meta: true,
      ctrl: false,
      alt: false,
      shift: true,
      code: "Digit2",
    },
  },
  {
    id: "rule-3",
    name: "Green",
    color: "#22c55e",
    shortcut: {
      meta: true,
      ctrl: false,
      alt: false,
      shift: true,
      code: "Digit3",
    },
  },
  {
    id: "rule-4",
    name: "Yellow",
    color: "#eab308",
    shortcut: {
      meta: true,
      ctrl: false,
      alt: false,
      shift: true,
      code: "Digit4",
    },
  },
  {
    id: "rule-clear",
    name: "Clear Highlight",
    color: undefined,
    shortcut: {
      meta: true,
      ctrl: false,
      alt: false,
      shift: true,
      code: "Digit0",
    },
  },
];

export const formatShortcut = (s: ShortcutBinding): string => {
  const parts: string[] = [];
  if (s.ctrl) parts.push("Ctrl");
  if (s.alt) parts.push("⌥");
  if (s.shift) parts.push("⇧");
  if (s.meta) parts.push("⌘");

  const keyLabel = s.code.replace(/^Key/, "").replace(/^Digit/, "");
  parts.push(keyLabel);

  return parts.join(" + ");
};

export const matchesShortcut = (
  e: KeyboardEvent,
  s: ShortcutBinding,
): boolean =>
  e.metaKey === s.meta &&
  e.ctrlKey === s.ctrl &&
  e.altKey === s.alt &&
  e.shiftKey === s.shift &&
  e.code === s.code;
