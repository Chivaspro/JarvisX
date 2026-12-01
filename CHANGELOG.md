# Changelog

## Language: dropdown with multiple languages (General → Language)
- Language is a dropdown on the General page: Automatic (answer in the language they speak), or one or more of 27 languages, picked in any order and applied with Apply. Picks stay a draft until Apply; Cancel discards them (showcase/panel/panel.js `languageGroup`, styles in panel.css).
- One language: answer only in it. Several: answer in whichever of them they speak, and in the first one picked when they speak another. Stored as `replyLangs`, a list; the earlier single `replyLang` setting still loads as a one-language list (showcase/tauri/sidecar/language.mjs `replyLangsOf`).
- The 27 languages are the ones Gemini Live 3.x hears and speaks (Google's Live API languages list): English, Filipino (Tagalog), Cebuano, Chinese (Mandarin), Spanish, French, German, Italian, Portuguese, Dutch, Polish, Romanian, Ukrainian, Russian, Japanese, Korean, Indonesian, Malay, Javanese, Vietnamese, Thai, Hindi, Bengali, Tamil, Telugu, Arabic, Turkish. The dropdown is built from the catalogue the sidecar sends, so the list and the prompt can't disagree.
- The prompt rules are generated from the chosen list and replace the "reply in the language they're speaking" line in Live calls; Automatic keeps the prompt exactly as before (sidecar/tauri/sidecar/livebrain.mjs, sidekick.mjs `system()`).
- Apply sends the list to the sidecar (`reply_langs` message); a change during an open Live call reconnects it with its resumption handle, after her current turn ends (live.mjs `refresh`, livecall.mjs `languageChanged`).
- Spoken requests work through set_jarvis_setting `reply_language` with a `languages` list (tools.mjs, sidekick.mjs `setJarvisSetting`), using the same path as Apply.
- Classic voice on Windows and Linux uses NVIDIA Parakeet TDT 0.6B v3, which covers 25 European languages. The General page names any saved languages Classic can't hear and points to Live voice mode.
- Not changed: the Mac "Speak in" recognition setting on the Listening page, and voice output for the new languages (untested).
- Tests: sidecar/test/language.test.mjs (dependency-free) and languagelive.test.mjs (Live prompt; needs npm install). Screenshots and interaction script: verification/language/.

## Live voice: repaired microphone visualization and progressive text
- The Live microphone meter moves with your voice: the sidecar computes each mic frame's level (Classic's scale) and sends it to the overlay, on macOS and Windows alike (showcase/tauri/sidecar/livecall.mjs, showcase/jarvis/host.js).
- Jarvis's reply is never cut off by a transcript: your words that arrive while she answers are held until her reply ends, and shown only if you're still talking (a cut-in). The overlay does the same (showcase/jarvis/host.js).
- Listening shows only once the microphone is open; the call shows Initializing, then Connecting, first. The notch no longer says Listening while connecting (showcase/jarvis/notch.js).
- A connection that doesn't come up in 15 s fails with the Classic card instead of staying on Connecting (showcase/tauri/sidecar/live.mjs).
- Transcript snapshots from Gemini replace what's heard instead of doubling it (joinTranscript in live.mjs).
- Reconnecting shows as its own state; a cut-in reopens the listening bubble; a mic that stops mid-call, or a mic switched in Settings during a call, is handled (livecall.mjs, sidekick.mjs).
- Fixed the mic-permission card to point to Privacy settings and offer Classic; widened a brittle source-grep check in the livecall test.
- New tests: sidecar/test/liverepair.test.mjs and hostlive-repair.test.mjs. Details and limitations: REPORT-LIVE-VOICE-REPAIR.md.

## Fixed
- Chat panel no longer shows "process is not defined": the React bundle now inlines process.env.NODE_ENV at build time (showcase/react-ui/vite.config.ts), with a regression test in showcase/react-ui/test/bundle-no-process.test.mjs.
- Chat user bubble rendered as a solid teal block: its tinted fill was translucent over the accent frame. The fill is now an opaque accent/panel mix (showcase/react-ui/src/chat.css).
- Chat shows your own turns as they are sent: typed in the ask bar, spoken (marked SPOKEN), or sent from the panel. The sidecar emits a user-message event from prompt() (showcase/tauri/sidecar/sidekick.mjs); the React panel renders it (showcase/react-ui/src/chat-panel.tsx).
- A fresh install defaults to Gemini 3.1 Flash Lite (gemini-3.1-flash-lite, from the gg-core registry) when a Gemini key is set; a saved choice is kept (ensureModel in sidekick.mjs).
- User bubble matches the code block style (showcase/react-ui/src/chat.css).
- whatsnew.json: three entries for this update.
- React component gallery (showcase/react-ui/index.html) rendered unstyled under Vite because its stylesheets were linked with paths outside the Vite root; the CSS is now imported in src/dev-preview.tsx, like the Chat preview.
