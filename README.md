# RoughDraft

A Chrome extension that turns rough notes (Hindi, Marathi, Hinglish, or broken English) into a professional Gmail email using your own Gemini API key.

## Install

1. Download or clone this folder.
2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select this folder.
5. Pin **RoughDraft** from the extensions menu.
6. Open the RoughDraft popup, paste your Gemini API key, and click **Save**.
   - Get a free key at [Google AI Studio](https://aistudio.google.com/app/apikey).
   - The key is stored only in Chrome's local extension storage on this device.

## Demo

1. Open Gmail (`https://mail.google.com`) and click **Compose**.
2. Click the **RoughDraft** button in the compose toolbar.
3. In the panel, type your rough notes, for example:
   `kal meeting 3 baje hai, report ready nahi hui, thoda time chahiye`
4. Pick a tone: **Formal**, **Polite**, or **Short**.
5. Click **Generate**. RoughDraft sends the text to Gemini and shows a subject and body.
6. Click **Insert** to place the subject in the subject field and the body in the message body, or **Copy** to copy the draft.

Multiple compose windows work at once, and each error is shown in plain words (missing key, rejected key, or Gemini unreachable).

## Files

- `manifest.json` — extension manifest (Manifest V3)
- `background.js` — calls the Gemini API from the service worker
- `content.js` — finds Gmail compose windows and injects the RoughDraft panel
- `panel.css` — styles for the in-compose panel
- `popup.html` / `popup.css` / `popup.js` — API key settings
- `icons/` — extension icons
