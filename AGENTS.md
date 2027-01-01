# RoughDraft
Chrome extension (Manifest V3, vanilla JS, no frameworks, no build step)
that injects a button into Gmail compose. User types rough text in
Hindi/Marathi/Hinglish/broken English, picks tone (Formal/Polite/Short),
gets professional email subject+body via Gemini API with user's own key.

Rules:
- Vanilla JS only. No React, no bundler, no npm packages.
- API key stored only in chrome.storage.local, never hardcoded,
  never logged.
- Gemini call goes through background.js service worker, not content.js.
- Output format from Gemini: JSON {subject, body}. Prompt must say:
  keep all facts, invent nothing, use [Your Name] type placeholders
  for missing info, output professional English only.
- Gmail DOM selectors: keep minimal, use MutationObserver to detect
  compose windows, handle multiple compose windows.
- Every error shown to user in plain words (no key, bad key, API fail).
- Do not add features not asked. One file at a time when instructed.