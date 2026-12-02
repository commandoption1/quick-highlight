<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";

import { getRules, setRecordingShortcut } from "../index";
import { useSDK } from "../plugins/sdk";
import {
  DEFAULT_RULES,
  formatShortcut,
  type HighlightRule,
  type PluginStorage,
} from "../types";

const sdk = useSDK();
const rules = ref<HighlightRule[]>([]);
const recordingRuleId = ref<string | undefined>(undefined);

const MODIFIER_CODES = new Set([
  "MetaLeft",
  "MetaRight",
  "ControlLeft",
  "ControlRight",
  "AltLeft",
  "AltRight",
  "ShiftLeft",
  "ShiftRight",
]);

const saveRules = async () => {
  await sdk.storage.set({ rules: rules.value } satisfies PluginStorage);
};

const startRecording = (ruleId: string) => {
  recordingRuleId.value = ruleId;
  setRecordingShortcut(true);
};

const stopRecording = () => {
  recordingRuleId.value = undefined;
  setRecordingShortcut(false);
};

const handleRecordKeydown = async (e: KeyboardEvent) => {
  if (recordingRuleId.value === undefined) return;

  e.preventDefault();
  e.stopPropagation();

  if (e.code === "Escape") {
    stopRecording();
    return;
  }

  if (MODIFIER_CODES.has(e.code)) return;

  const rule = rules.value.find((r) => r.id === recordingRuleId.value);
  if (rule !== undefined) {
    rule.shortcut = {
      meta: e.metaKey,
      ctrl: e.ctrlKey,
      alt: e.altKey,
      shift: e.shiftKey,
      code: e.code,
    };
    await saveRules();
    sdk.window.showToast(
      `Bound "${rule.name}" to ${formatShortcut(rule.shortcut)}`,
      {
        variant: "info",
      },
    );
  }

  stopRecording();
};

const addRule = async () => {
  const nextNum = rules.value.length + 1;
  const newRule: HighlightRule = {
    id: `rule-${Date.now()}`,
    name: `Custom ${nextNum}`,
    color: "#a855f7",
    shortcut: {
      meta: true,
      ctrl: false,
      alt: false,
      shift: true,
      code: `Digit${Math.min(nextNum, 9)}`,
    },
  };
  rules.value.push(newRule);
  await saveRules();
  startRecording(newRule.id);
};

const deleteRule = async (id: string) => {
  rules.value = rules.value.filter((r) => r.id !== id);
  await saveRules();
};

const toggleClearColor = async (rule: HighlightRule) => {
  rule.color = rule.color === undefined ? "#ef4444" : undefined;
  await saveRules();
};

const resetDefaults = async () => {
  rules.value = JSON.parse(JSON.stringify(DEFAULT_RULES)) as HighlightRule[];
  await saveRules();
  sdk.window.showToast("Reset rules to defaults", { variant: "info" });
};

onMounted(() => {
  rules.value = JSON.parse(JSON.stringify(getRules(sdk))) as HighlightRule[];
  window.addEventListener("keydown", handleRecordKeydown, true);
});

onUnmounted(() => {
  stopRecording();
  window.removeEventListener("keydown", handleRecordKeydown, true);
});
</script>

<template>
  <div class="p-6 max-w-2xl space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-xl font-bold">Quick Highlight Rules</h1>
        <p class="text-sm opacity-75 mt-1">
          Click any shortcut button to rebind it. Press
          <kbd class="px-1 rounded bg-surface-700">Esc</kbd> to cancel.
        </p>
      </div>
      <div class="flex gap-2">
        <button
          class="px-3 py-1.5 rounded bg-primary-600 hover:bg-primary-500 text-white text-sm font-medium"
          @click="addRule"
        >
          + Add Rule
        </button>
        <button
          class="px-3 py-1.5 rounded border border-surface-600 hover:bg-surface-700 text-sm"
          @click="resetDefaults"
        >
          Reset
        </button>
      </div>
    </div>

    <div class="space-y-2">
      <div
        v-for="rule in rules"
        :key="rule.id"
        class="flex items-center gap-3 p-3 rounded border border-surface-700 bg-surface-800/50"
      >
        <div class="flex items-center gap-2">
          <input
            v-if="rule.color !== undefined"
            v-model="rule.color"
            type="color"
            class="w-8 h-8 rounded cursor-pointer bg-transparent border-0"
            @change="saveRules"
          />
          <button
            class="text-xs px-2 py-1 rounded border border-surface-600 hover:bg-surface-700"
            :title="
              rule.color === undefined
                ? 'Switch to color'
                : 'Switch to clear highlight'
            "
            @click="toggleClearColor(rule)"
          >
            {{ rule.color === undefined ? "Clear" : "Color" }}
          </button>
        </div>

        <input
          v-model="rule.name"
          class="flex-1 bg-transparent border border-surface-700 focus:border-primary-500 rounded px-2 py-1 text-sm outline-none"
          placeholder="Rule name"
          @blur="saveRules"
        />

        <button
          class="min-w-[140px] px-3 py-1.5 rounded font-mono text-xs border transition text-center"
          :class="
            recordingRuleId === rule.id
              ? 'border-amber-400 bg-amber-500/20 text-amber-300 animate-pulse'
              : 'border-surface-600 bg-surface-900 hover:border-surface-400'
          "
          @click="startRecording(rule.id)"
        >
          {{
            recordingRuleId === rule.id
              ? "Press keys..."
              : formatShortcut(rule.shortcut)
          }}
        </button>

        <button
          class="px-2 py-1 text-xs text-red-400 hover:bg-red-500/10 rounded"
          title="Delete rule"
          @click="deleteRule(rule.id)"
        >
          ✕
        </button>
      </div>
    </div>
  </div>
</template>
