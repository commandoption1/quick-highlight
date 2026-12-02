# Quick Highlight

A lightweight, frontend-only [Caido](https://caido.io/) plugin that lets you highlight and toggle HTTP requests using customizable keyboard shortcuts.

![Quick Highlight Plugin Page](./assets/screenshot.webp)

## Features

* **Instant Highlighting:** Highlight selected requests in **HTTP History** and **Search** without touching the mouse.
* **Smart Toggle:** Pressing the same shortcut on a request that already has that color removes the highlight. Pressing a different color's shortcut switches straight to it.
* **Live Shortcut Rebinding:** Click any rule's shortcut button on the **Quick Highlight** page to record a new key combination (press `Esc` to cancel).
* **Custom Rules:** Add unlimited custom highlight rules with any hex color, rename them, switch any rule to "Clear" mode, or reset to defaults anytime.
* **Input-Safe:** Automatically ignores shortcuts while you are typing in search bars, text inputs, or request editors.
* **Frontend-Only:** Zero backend overhead—settings persist locally via Caido's frontend storage.

## Default Shortcuts

| Rule | Color | Default Shortcut (macOS) |
| :--- | :--- | :--- |
| **Quick Red** | `#ef4444` (Red) | `⌘ + ⇧ + H` |
| **Red** | `#ef4444` (Red) | `⌘ + ⇧ + 1` |
| **Blue** | `#3b82f6` (Blue) | `⌘ + ⇧ + 2` |
| **Green** | `#22c55e` (Green) | `⌘ + ⇧ + 3` |
| **Yellow** | `#eab308` (Yellow) | `⌘ + ⇧ + 4` |
| **Clear Highlight** | None | `⌘ + ⇧ + 0` |

> **Windows / Linux:** Open the **Quick Highlight** tab in the left sidebar and rebind any rule to use `Ctrl` or `Alt` instead of `⌘`.

## Installation

### Option 1: From a Release (Recommended)
1. Download the latest `plugin_package.zip` from the [Releases](../../releases) page.
2. In Caido, go to **Settings → Plugins → Install Package**.
3. Select the downloaded `plugin_package.zip`.

### Option 2: Build from Source
Requires Node.js and `pnpm`.

```bash
git clone [https://github.com/commandoption1/quick-highlight.git](https://github.com/commandoption1/quick-highlight.git)
cd quick-highlight
pnpm install
pnpm build
```


Install the generated dist/plugin_package.zip in Caido via Settings → Plugins → Install Package.

## Development

```bash
# Type-check the frontend
pnpm typecheck

# Watch mode for active development
pnpm watch

# Lint and auto-fix
pnpm lint

```


### Author

Built by sam, blueteamjobs.com

### License
MIT
