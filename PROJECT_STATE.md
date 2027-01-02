

## Vellum Google sign-in branding, 10 December 2026

The Vellum Google Auth project has its app name, book logo, homepage and privacy page configured. The vellum-google-brand-ownership branch adds Google’s verification file under /vellum/ against 512875f. Keep that file available for ongoing ownership checks. After Pages publishes, verify the Vellum URL-prefix property in Search Console. Google asks for 24 hours after ownership verification before resubmitting the branding check.
# Study in Madinah project state

Website: https://studyinmadinah.uk/
Source: https://github.com/TeoPoulter/study
Published homepage source: index.html

On 6 December 2026 the public homepage matched index.html on main byte for byte. GitHub reported a successful Pages deployment for commit c37020e89545. The addition of these instructions is a documentation change.

## Continuing work

At the start of a task, fetch the latest branch and compare it with the live deployment. When passing work on, record the following.

- Task and intended result
- Branch and latest pushed application commit
- Changes made and checks run
- Preview or live URL and what was verified
- Next concrete step or open question

## Faculty study guides, 8 December 2026

The unlisted directory at /faculties/ groups the four dedicated Islamic sciences first and the other eight faculties below. All cards open three linked views. Keep faculty pages out of global navigation and the sitemap. The approved Sharīʿah pages follow the 1447 AH programme guide. Preserve their existing subjects, Books and Summary when updating the other faculties.

The other eleven guides use individual programme plans. The checked source records, including original titles, roles and links, are in _faculty-programmes.json. Run python3 _render-faculties.py from the repository to rebuild their 33 static HTML pages and the directory. Subjects and reading lists remain readable without JavaScript. The enhanced interface remembers the selected degree across tabs and searches in both languages. Dated and historical plans are identified on the page. Summary deduplicates main titles within a degree and leaves consultation-only works in Books.

The 1448 AH admissions guide places Economics under Business. The active Data Science page repeats the Computer Science module table. No independently verified semester sequence is available for Data Science, Industrial Engineering, Chemical Engineering or Media. The university confirms four Media tracks. Languages and Translation and the Applied College have official faculty pages but no verified public undergraduate degree plan. The Applied College announcement concerns a standalone training course. Revisit these gaps when the faculty or academic portal publishes further material.

Prepared on main against d741d0a. Prepublication checks covered mobile and desktop layouts, both languages, themes, programme selection and deep links, search, source icons, return navigation, real static content and noindex on the directory and all 36 guide pages. The maintainer's release notes record the deployed commit and live checks.

The directory has a page-specific WhatsApp sharing image, faculty-guides-preview-v1.jpg. Its twelve cards use the directory’s English and Arabic labels and CSS colours beside the university emblem. Use a new image filename when revising this artwork. Prepared on main against 1bae5d6. Checked all twelve labels for fit and the 1080 × 1080 JPEG against WhatsApp’s image size limit. Release verification covers the published directory metadata and image response.

## Vellum

Vellum is hosted at /vellum/ using production release 96925ea45a16 and its existing Supabase project. Its offline worker is scoped to /vellum/. Named screens use Jekyll permalinks. The root 404 handles Vellum set and session links before they reach the app. Preserve the route bootstrap when updating the release. Guest progress is local to each origin and can be moved through Settings using full backup export and restore.

The owner sign-up directory update uses Vellum release 7fa29e5b1c8d. Prepared against main at 1cb9684 with passing application, React interaction and PostgreSQL permission tests. The production database migration was applied on 10 December 2026. A read-only check on production verified that the proper owner could load sign-ups, an ordinary authenticated identity was denied, and anonymous execution was blocked. Verify the deployment revision and the owner view after publishing the Pages assets.

Release 60951668f724 adds Google sign-in to the account forms, Settings and admin entry. The app checks whether Supabase has enabled Google before showing the button. The current domain is configured for account callbacks and password recovery. Prepared on the vellum-google-signin branch against c4b7735, with TypeScript, 169 application tests and the account interaction checks passing. Complete the provider configuration in Google Cloud and Supabase, then verify the account chooser and the return to Vellum.

## Vellum account menu and Settings, 10 December 2026

Prepared release 13a5c14edc1e on vellum-account-menu from 7c403d6. The signed-in account menu provides Settings, role-appropriate administration and guarded logout. Settings groups theme previews, study and audio preferences, account actions, and data management. Section links support browser history. The production build, TypeScript checks, all 169 regression tests and focused guest, learner and administrator interaction checks passed. After publishing, check /vellum/settings and confirm the same revision in /vellum/config.json.

## Vellum owner dashboard, 10 December 2026

Release 4a332cb02269, prepared on vellum-owner-dashboard from 62e01f6. The admin sidebar entry opens the user directory. Each profile provides paginated lists of synced sets, study sessions and recorded account sign-ins. Production database migration 010 added two read-only owner-checked functions and timestamps for new auth sessions. Existing retained session starts were backfilled. The Privacy page explains these fields. TypeScript, all 169 regression tests, UI drill-down and PostgreSQL permission checks passed. Verify the published revision and /vellum/admin/ after Pages deploys.


## Vellum friends beta, 10 December 2026

The vellum-friends-beta branch was prepared against 08ed110. Release af068042c3b1 adds five-card French and Arabic invitations, short targeted practice, AQA translations, AMAR lessons, learner reports, owner previews and invitation counts. The private database migration is applied. TypeScript, 176 application tests and PostgreSQL role and moderation checks passed. Verify the live Pages release and the French and Arabic invitations after merging.



Live acceptance verified Pages run 31 at be6a606, both invitation previews, the guest admin access guard and all five Arabic answers at phone width, including number-key input and the Google save prompt. The vellum-beta-review branch builds e6c0187fc6e6 with clearer completion wording, access to offline shared sets and reporting from completed tests. Local React interactions and the production moderation transaction passed with disposable fixtures.


Pages run 32 succeeded at b3f35ba and the production config returned e6c0187fc6e6. The French starter resumed and showed the corrected five-card finish. An offline reload opened the saved 23-card Arabic set. The vellum-offline-entry branch validates the HTML against both hashed entry assets before activating or confirming an offline download. Isolated worker tests cover stale caches, disconnected deep links and a mismatch during deployment. Keep the release identifier when publishing this worker-only change.

## Book plan page, 11 December 2026

Unlisted page /reason-to-believe/ (reason-to-believe.html) records the level-by-level plan for Teo's book *A Reason to Believe*. It is noindex, excluded from the sitemap and not linked from navigation. Add each new level as its own section only after Teo confirms it. Level 1 confirmed 11 December 2026 (branch reason-to-believe-plan, merged as b67fd5f). Level 2 confirmed 11 December 2026 (branch reason-to-believe-level-2). Next: add Level 3 once confirmed.

## Qur'an reader, 11 December 2026

Unlisted page /quran-reader/ (quran-reader/index.html, no Jekyll front matter, noindex, not linked from navigation). Built for reading with very large text on a MacBook and on a phone: auto-scroll measured in lines per minute with smooth sub-pixel motion, text size 20–260 px, tajweed colours, Light / Sepia / Dark / Black themes, flowing or āyah-per-line layout, alignment, line spacing, page width, sūrah and juzʾ picker with go-to-āyah, carry-on into the next sūrah, auto-hiding controls, screen wake lock while scrolling, full screen, keyboard shortcuts, remembered position and settings. Deep links: /quran-reader/?s=18&a=10.

Data is self-hosted in quran-reader/data (one JSON per sūrah plus index.json). Text is Quran.com's Uthmani text; tajweed spans come from Quran.com's tajweed text, aligned onto the clean text and snapped so no coloured run starts on a combining mark (Safari mis-shapes those). One source defect at 32:3 was repaired. Font is Scheherazade New (OFL) in quran-reader/fonts; Amiri Qur'an was tried and dropped because Safari mis-places its marks when coloured. The build scripts live outside the repository.

Checked in Chromium and WebKit at 1440 × 900 and iPhone 13 size: loading, tajweed, size and spacing changes keep the same āyah at the reading line, window resize, auto-scroll speed, tap to start and pause, sūrah and juzʾ jumps, reload restore, continuous reading from 111 to the end of the Qur'an, no console errors.

## Qur'an reader: follow my recitation, 11 December 2026

The microphone button on /quran-reader/ (or the L key) listens continuously and keeps the reader's place word by word: no start/stop per passage. Recognition runs on the device in a worker (quran-reader/listen-worker.js) with Tarteel's open-source whisper-base-ar-quran, converted to ONNX in quran-reader/model/whisper-base-ar-quran (see its README), on a small ONNX Runtime pipeline (self-hosted in quran-reader/vendor): Whisper log-mel computed in JS, an encoder exported for variable length so only the real seconds are encoded, and greedy decoding with a key/value cache. Devices with WebGPU and shader-f16 run the fp16 encoder on the GPU; the 8-bit decoder runs on the CPU. On Teo's MacBook (built-in browser, WebGPU) a 4-second window takes about 0.3 s; the model (about 95 MB) downloads once and loads from the browser cache in under a second afterwards. quran-reader/follow.js holds the microphone capture, a voice detector with a rolling noise floor, and the matcher: each transcribed window of the last 4 s (8 s while searching) is aligned against the next few hundred words; if that fails it is searched against the whole Qur'an (data/words.json, normalised spellings, built from the sūrah files) and a jump needs a strong match or two agreeing windows. Basmalahs are part of the word list so sūrah boundaries do not lose the place.

Checks: JS and Python normalisation agree on all 77,433 words; rendered word spans match the word list with tajweed on and off; the text is unchanged by the word spans; reader regression tests pass in Chromium and WebKit; a simulated 2-minute recitation (fast al-Maʿārij 1–10, 5 s pause, 11–16 with a dropped word, then al-Mulk 1–4) starting from al-Baqarah tracked throughout and found al-Mulk within about 6 s; the real microphone path was exercised with Chromium's fake audio device; on Teo's MacBook a real-time feed of al-Maʿārij 1–4 starting from al-Baqarah found the place within about 2 s and then stayed within a word. quran-reader/selftest/ times the model on a device. Not yet tried with Teo's own voice and microphone, or on his iPhone.

## Qur'an reader: Tarteel-style redesign, 12 December 2026

Text is now the KFGQPC Hafs edition (Quran.com text_qpc_hafs) in the KFGQPC HAFS Uthmanic Script font (quran-reader/fonts/kfgqpc-hafs.woff2, used unmodified under its licence, which allows free use, copying and distribution); the font draws the ornate āyah numbers. "Simple" script (Scheherazade New) remains as an option. Tajweed follows Tarteel's published colour meanings (madd ṭabīʿī yellow, ʿāriḍ light orange, wājib orange-red, lāzim dark red, ghunnah green, qalqalah light blue, tafkhīm dark blue, silent grey): spans are projected from the Tanzil-based Quran.com tajweed data onto the KFGQPC text, ghunnah/silent narrowed to the single nasal or swallowed letter, and tafkhīm is computed (isti'lāʾ letters, rāʾ rules, lām of the Name). Dark theme, centred flowing text, and a simple dock: Aa (text), Auto-scroll (speed presets sheet) and Recite. Recitation following is quicker: 3 s windows with 0.5 s padding, 20 ms audio chunks, runs back to back, a repetition guard in the decoder, and the highlight shows the word being said (one ahead of a fully heard word).

Checks: words and DOM spans agree for the new text; regression and simulated recitation runs pass in Chromium. Playwright's Linux WebKit mis-shapes the KFGQPC font (marks missing); real Safari is expected to be fine (Quran.com serves this font to Safari), but this still needs checking on Teo's iPhone and Mac. If it is broken there, make "Simple" the default for Safari.

## Khatm / juzʾ tracker, 12 December 2026

Go to → Juzʾ shows the khatm (ajzāʾ read out of 30, share of the Qur'an), a panel for the chosen juzʾ (percentage, Carry on reading, From the start, Mark as read / not read) and a 30-cell grid with fills and ticks; "Start a new khatm" clears all (two taps). Progress only grows by reading on from the furthest point (more than 160 words ahead counts as a jump, not reading): by scrolling or auto-scroll (āyāt fully above the middle of the screen) or by Recite (the word being said). data/index.json now carries word counts per āyah ("wc"). A thin bar at the top and the top-bar label show the current juzʾ's progress; "Juzʾ n" dividers mark where each starts, ticked when read. Stored in localStorage (qr.khatm.v1), so per device. Tested in Chromium and WebKit at phone size: counting, jump ignored, carry on, completion toast.

## Page dividers, 12 December 2026

Tarteel-style full-width bands where each page of the Madinah muṣḥaf begins, carrying the number of the page just ended (as in the printed muṣḥaf and Tarteel) and the juzʾ when one starts there. Page starts (604) come from the Tanzil/alquran.cloud page numbers and live in data/index.json ("pages"). The top bar shows the page; Aa → Page dividers turns the bands off.

## Hidden text, juzʾ view, tidy controls, accuracy, 13 December 2026

- Accuracy: on 35 whole-āyah clips from six reciters the model gets about 97% of words (fuzzy, spelling-tolerant) once one failure is removed: at a pause it sometimes repeats what it heard ("ومزاجه من تسنيم ومزاجه من تسنيم"). follow.js now drops a repeated trailing block of two or more words (dropRepeat), and trailing extrapolation is at most one word. Encoder precision barely matters (fp16 ≈ q8 ≈ fp32 on this set). Test set and scripts are in the owner's workspace (build/acc_eval.py).
- Hidden text (dock eye button or H): words show as blank bars and appear as Recite hears them (revealed from the recognised word, never the one-word lead); tap a blank to peek (brown, like Tarteel). Turning it on starts Recite. Reveals are global word ranges re-applied after re-renders.
- Juzʾ view: starting or carrying on a juzʾ from Go to → Juzʾ opens a juzʾ card under the top bar (percentage, pages read, one segment per muṣḥaf page, current page outlined; × closes it). Tapping it opens the juzʾ sheet: big percentage, page grid (read, part-read, current), carry on / mark as read / close, and a completion card with "Start Juzʾ n+1". State in qr.khatm.v1 (active).
- Tidier controls: top bar shows sūrah on one line and "s:a · Page · Juzʾ" under it with a chevron (tap for Go to); full-screen button only on devices with a pointer; recitation status lives in the Recite button (Loading n% / Listening… / Following); dock is Aa · Auto-scroll · Recite · Hide.
Checks: regression, khatm and simulated-recitation tests in Chromium and WebKit at phone and desktop size; hidden mode with Chromium's fake microphone.

## Microphone choice and instant Recite, 13 December 2026

Teo's Mac offered his iPhone (Continuity) as the default input, and Recite hung on "Starting…" when the phone was away. Recite now picks the microphone itself: the one chosen in Aa → Microphone, else the computer's own (labels matching built-in/MacBook, avoiding iPhone/iPad/virtual devices), else the default; each attempt gives up after 3.5 s and tries the next; a disconnected mic switches automatically. The model and word list load while the mic opens, and once Recite has been used on a device (qr.recite.used) the cached model is prepared in the background when the page opens, so Recite starts at once (0.06 s in tests after a reload).

## Auto-scroll with Recite; quicker lock-on mid-āyah, 13 December 2026

Auto-scroll and Recite now run together: auto-scroll moves the page and Recite highlights; Recite only scrolls if the reader gets well ahead of (below 72%) or behind (above 10%) the auto-scroll. Tapping the text pauses/resumes auto-scroll while reciting. Matching now tries the āyāt visible on screen before the whole-Qur'an search, with the normal local threshold, so starting part-way into an āyah or elsewhere on the page locks on from the first two or three words (simulated: 70:4 from its fifth word and 2:255 from "lā taʾkhudhuhu" both located in about 2.5 s of audio at 3x slowed processing; on the Mac this is roughly 1–1.5 s).

## Muṣḥaf page view, 13 December 2026

Branch `quran-reader-mushaf-view`. Aa → View: Flowing / Muṣḥaf pages (setting `view`, stored in qr.settings.v2). Page view shows the 604 printed pages of the Madinah muṣḥaf, 15 lines each, line for line as in the 1405H (KFGQPC V1) print, with the sūrah header and basmalah lines, a page card per page and the page number (and juzʾ where one starts) at its foot. Layout data: quran-reader/data/mushaf.json (175 KB, 45 KB gzipped), built by build/build_mushaf.py in the owner's workspace from zonetecde/mushaf-layout (QPC1 = Quran.com v1_page/line_v1); its page starts match data/index.json exactly, and every word of words.json appears once, in order (seven āyāt where Quran.com splits words differently, e.g. "بعد ما", "لوما", "مالي", are mapped). Each line is justified; lines wider than the page shrink slightly and short lines are centred (fit measured once per rendered sūrah). An āyah running over lines is one .ayah span per line, so Recite, hidden text, peek and the khatm use the same word spans as the flowing view (word lookups now search all of an āyah's spans; hidden-text rules apply to `.ayah .w`). Size in page view (setting `psize`): 0 = the whole page fits the screen; A−/A+ change it; "Fit page to screen" resets. Auto-scroll uses the page's line height. Also fixed: with short sūrahs the reader no longer drops the sūrah being read when it pre-loads the next ones (a sūrah is only removed once it is two screens above).

Checks: words, āyah markers and no overflowing lines for sūrahs 1, 2, 9, 15, 27, 36, 37, 55, 78, 103, 110, 112–114 at Mac (1440×900) and phone (393×852) sizes; Recite from mid-āyah in page view (70:4 locked at about 3 s of audio and 2:255 at about 2.8 s at 3x slowed processing; highlighted word scrolled to 30% of the screen); hidden text and tap-to-peek in page view; switching views and size keeps the place (Chromium and WebKit); auto-scroll speed in page view; flowing-view regression, khatm and hidden-text tests pass in Chromium. Not yet checked on Teo's iPhone/Mac Safari.

Next step: Teo's feedback on the page view on his MacBook and iPhone (look of the pages, default size).

## Smooth Recite highlight, 13 December 2026

Branch `quran-reader-smooth-highlight`. The Recite highlight is now one rounded marker (#hlPill, absolutely positioned in #reader behind the text; text blocks are raised with z-index 1 so the marker shows above the muṣḥaf page background) that glides to the next word on the same line (0.22 s ease) and fades in when the word is on another line, as in Tarteel. Recognition results arrive a few words at a time, so when the place moves 2–6 words ahead the marker now steps through the words in between (130 ms for two, 90 ms each for more) instead of jumping. A ResizeObserver keeps the marker on its word when the page re-flows. `.w.cur` stays as a class (no styling of its own).
Checks: simulated recitation of 70:1–10 in flowing and page view (Chromium): marker aligned on the word (8 px / 3 px either side, centred vertically), steps every ~130 ms when several words arrive, no errors; flowing-view regression, hidden-text and mid-āyah tests pass. Not yet seen on Teo's Mac.
Next step: Teo's feedback on how the motion feels.

## Link preview and icons, 13 December 2026

Branch `quran-reader-link-preview`. quran-reader/index.html now has a description, Open Graph and Twitter tags (title "Qur'an Reader", site "Study in Madinah", 1200×630 image quran-reader/og.jpg, versioned as og.jpg?v=1 — bump the number when the image changes so WhatsApp fetches it again) and its own icons (icon-48.png, icon-512.png, apple-touch-icon.png). Image and icon sources: build/og/gen.py + render.py in the owner's workspace (KFGQPC Hafs text of 73:4 with tajweed colours, Inter). The page stays unlisted: robots noindex is unchanged and nothing links to it.

## Feedback from Nooh (WhatsApp, Safari on Mac), 13 December 2026

Branch `quran-reader-feedback-nooh`.
- Script in Safari: WebKit shapes each tajweed colour span separately, so a letter at a colour edge inside a word lost its joining (عِلِّيِّينَ drew as علي ىن, للمطففين as للمطفف ى ن; final-form yāʾ in this font is dotless, so it looked like alif maqṣūrah). ayahHTML now puts a zero-width joiner (U+200D) on both sides of a colour edge when the letters join (joinsAcross: dual-joining letter before, dual- or right-joining after, marks skipped). In Chromium the shapes are unchanged, and colours that Chromium used to drop inside ligatures (lām of ٱللَّه, madd on ٱلرَّحۡمَٰن) now show. e2e_v2's text check strips U+200D.
- No jump on a mistake: when the place was confirmed by recognition in the last 9 s, a match more than 12 words away must beat the "still here" alignment (pos−8 … pos+26) by 1.3, and a jump found among the āyāt on screen must be heard twice (or match 5+ words). Replay (build/jump_test.py, follower._hear test hook): 83:1–6 then "كلا ان كتاب الفجار لفي عليين" — old version jumped to 83:18, new stays on 83:7 (highlight on سجين); reading 83:18–21 on purpose still moves there.
- Liquid Glass look: dock, top bar, round buttons, sheets and toast are frosted, see-through glass (backdrop blur + saturation, bright top edge, soft shadow) in light, sepia and dark.
Checks: word/tajweed DOM check, e2e_v2 Chromium Mac+phone, mid-āyah lock-on (2.8 s / 2.5 s audio at 3x), highlight motion, screenshots light/dark/phone. Safari check on Teo's Mac after release.

## Overnight work for Teo, 13–14 December 2026

Branch `quran-reader-mistakes` (one release with three features).
- Mistake detection (hidden mode): align() now returns `hits`, the written words on its best path that were clearly heard (path kept in a step array). The follower notes hits from every placement; once the furthest heard word is two past a run of 1–3 never-heard words, with a heard word before the run and at least 2 of the next 4 heard, those words are reported through api.mistake (disjoined letters at the start of a sūrah are excluded; longer runs count as a deliberate move; a move of more than 40 words ahead or 6 back starts afresh). In hidden mode the page shows them in red with a count on the eye button; cleared when hidden mode is switched. Checks (build/miss_test.py): ʿilliyyīn-for-sijjīn at 83:7 marks سِجِّين, skipped عَلَى at 83:2 marks it, clean reading marks nothing; real recitations test.wav (2 min), mid1, mid2: no false alarms at 3x and 1x processing speed.
- Khatm planner (Juzʾ pane, #planBox): finish date from quick choices (the next ends of Rajab, Shaʿbān and Ramaḍān from the Umm al-Qurā calendar via Intl, or in 30 days) or any date; shows pages a day (from what was left when today began), pages left and days left, today's progress bar, on track / ahead / behind against a straight-line plan from the day it was set, and a streak (days with at least half a page). Words read per day are logged in K.days (kept 120 days); K.plan = {end, from, w0}. A toast when today's pages are done. The Juzʾ tab now opens at the top. Checks: build/plan_test.py in Chromium and WebKit, Mac and phone.
- Offline and home-screen app: manifest.webmanifest (standalone, icons 192/512/maskable), apple-mobile-web-app-capable, and sw.js (cache qr-app-v1): pages and code network first with a 4 s fallback to the saved copy, data saved-then-refreshed, fonts/icons/vendor saved first, model/ and selftest/ untouched (the model has its own cache). After load the page asks the worker to save all 114 sūrahs. Check: build/offline_test.py in Chromium — 114 sūrahs saved, offline open of 55:13 in flowing and page view. (Playwright's WebKit cannot test offline service workers.)
Regression checks: e2e_v2 Chromium and WebKit, mid-āyah lock-on, jump replay, khatm and hidden-text tests.
Next step: Teo's feedback; real Safari check of the letter-joining fix.

## Listen mode and faster muṣḥaf pages, 14 December 2026

Branch `quran-reader-listen-fast-pages`.
- Listen (listen.js, loaded on first use): the dock's Auto-scroll sheet is now "Play" with two tabs, Auto-scroll and Listen. Listen plays a reciter from the āyah at the top of the screen and lights up each word (reusing the gliding highlight), carries on into the next sūrah, repeats each āyah once/3×/5×/10× (for memorising), speed 0.75–1.5×, lock-screen controls (Media Session). Reciters: al-ʿAfasy (7), ʿAbd al-Bāsiṭ (2), al-Ḥuṣarī (6), al-Minshāwī (9), as-Sudays (3), ash-Shuraym (10), ash-Shāṭirī (4), ar-Rifāʿī (5), ad-Dawsarī (97). Audio and word timings: api.qurancdn.com/api/qdc/audio/reciters/{id}/audio_files?chapter=N&segments=true (CORS open), audio from download.quranicaudio.com; QMAP maps Quran.com word numbers to the reader's for the seven āyāt split differently. One <audio> element, woken with a silent MP3 in the tap (iPhone). While listening: the dock button pauses / carries on, a stop button appears, Space and a tap on the text pause; Auto-scroll and Recite stop Listen and the other way round; listening does not count towards the khatm; hidden text is revealed as it is recited. Settings: reciter, rep, rate, playMode. Checks (build/listen_test.py, listen_test2.py): highlight matched Quran.com's timings in 30 of 30 samples on 112; repeat 3× jumps back as expected; 112:3 → 113 continues; start at 2:255 seeks correctly; phone dock fits.
- Faster page view: data/mushaf-fit.json holds every page line's natural width in em for both scripts (build/measure_fit.py, measured in Chromium; WebKit widths agree within 0.05%), so lines are fitted without measuring; Al-Baqarah in page view now opens in 0.29 s (Chromium) / 0.60 s (WebKit) on the test machine, from 0.67 / 1.32 s. Lines carry data-l. Without the file the old measuring is used. sw.js cache is qr-app-v2 and saves mushaf-fit.json.
Regression checks: e2e_v2 Chromium and WebKit, offline, mid-āyah lock-on, jump replay, mistakes, planner, UI sweep Mac+iPhone dark+light both engines (0 problems), page-view overflow check on 14 sūrahs × 2 sizes.

## Fewer false mistakes; P shortcut, 14 December 2026

Branch `quran-reader-polish`.
- Mistake detection is stricter: a word is only marked once two separate results went over it without hearing it (heard words on both sides within the same result; OVER counts per word). A word cut off at the edge of the listening window, or once blended into its neighbour by the model (فبأي آلاء heard as بالاء), is no longer marked.
- Long real-recitation checks (build/long_test.py, hidden text on, 2x processing): as-Sudays An-Nabaʾ (3.5 min): 173/173 words revealed, ended on 78:40, 0 false; al-Ḥuṣarī Al-Mulk (11 min): 333/333, ended on 67:30, 0 false (1 before this change); al-ʿAfasy Ar-Raḥmān (11.5 min, 31 refrains): 350/351, ended on 55:78, never off the sūrah, 1 false before this change (on the refrain). With two words cut out of An-Nabaʾ: the cut ٱلَّيۡلَ (78:10) was marked, the 0.3 s لا (78:27) was missed, nothing else marked. Recordings in the owner's workspace (harness/long).
- P switches between flowing text and muṣḥaf pages; keyboard help updated.
- All nine Listen reciters have word timings for every āyah checked (sūrahs 1, 2, 18, 36, 67, 114).

## Full re-test and Listen seek fix, 14 December 2026

Branch `quran-reader-listen-seek`. Listen no longer updates the highlight while a sūrah is loading or seeking (it flashed 2:1 before 2:255). Full re-test of the live site this morning (build/all_tests.sh): e2e Chromium+WebKit, UI sweep 32 runs (Mac, MacBook Air, iPad, iPhone × flowing/page × dark/light × both engines) 0 problems, Listen live 30/30 in sync, planner, page-view overflow, mid-āyah Recite, jump replay, mistakes (real caught, 0 false on 3 recordings), hidden text, khatm, highlight motion — all pass. Real Safari still not seen: Teo's Mac has Safari open but browsers are view-only for Claude and the reader is not saved as a web app there.

## Lām-alif kept joined, 14 December 2026

Branch `quran-reader-lam-alif`. Teo's screenshot: أَلَآ (2:12, 2:13) drew as a separate lām and alif, because the madd colour starts on the alif and the Safari joiner fix put a zero-width joiner inside the لا ligature. ayahHTML now gives a lām and the alif after it one colour (the alif's tajweed colour if it has one, else the lām's), so لا is never split. Checks: 2:12 shows the joined لآ in the madd colour; tajweed DOM check, e2e Chromium + WebKit, page-view overflow (2, 55, 112).

## Listen is Ahmed al-Nufais only, 14 December 2026

Branch `quran-reader-nufais`. Teo asked for Listen to use only Ahmed al-Nufais, and only the recordings on the WMC Hifdh page (wycombedawah.com/hifz/catalogue.json, reciter "ahmed": 112 sūrahs, all but 96 and 97, ~30 hours, audio in TeoPoulter/wycombedawah branch hifdh-prayer-audio, streamed from raw.githubusercontent.com). Word timings did not exist, so they are computed in the owner's workspace (build/batch.py → fw.py → align.py):
- fw.py: faster-whisper (CTranslate2 int8) with tarteel-ai/whisper-base-ar-quran converted, generation config and alignment heads from openai/whisper-base; word timestamps; about 0.07–0.1× real time on 2 cores.
- align.py: recognised words aligned to the sūrah's words.json (exact runs of 3+ as anchors, shorter runs only in order and at the expected pace, fuzzy DP in the gaps), so the takbīr, al-Fātiḥah, āmīn and du'ā' of a prayer recording are skipped; unheard words are spread by length between heard neighbours. Output data/nufais/NNN.json = {n, url, d, heard, v: [[āyah, from_ms, to_ms, [[word (0-based), start_ms, end_ms], …]], …]}.
- Accuracy check against Quran.com's word timings for al-ʿAfasy Al-Mulk: all 333 words, median start error 0.08 s, 80% within 0.26 s, 95% within 0.82 s; 6 words over 1.5 s (late words where a phrase was held). Pause splitting (VAD) and a stretched-word rule were tried and made it worse.
- Heard rates on al-Nufais: most sūrahs 98–100%; maqām-style short ones lower (91 57%, 98 71%, 104/105/111 74–76%), timings there are spread between heard words.
listen.js now reads these files (no Quran.com API, no reciter list): starts at the chosen āyah (skipping the takbīr and al-Fātiḥah), moves to the next sūrah when the last āyah ends, skips sūrahs without a recording with a toast, repeat and speed as before; Media Session artist "Ahmed al-Nufais". The Play sheet's Listen tab shows the one reciter. First release has 55 sūrahs; the rest are added as the batch finishes.
- 14 Dec, afternoon: all 112 al-Nufais sūrahs now have timings (Al-Baqarah, 2 h, was done in 20-minute pieces with a 10 s overlap by build/fw_chunks.py after the whole file ran out of memory; 99% heard, āyah 1 at 62.9 s). Heard rate below 95% only for 1 (86%), 85, 88, 91 (57%), 98–100, 102–108, 111 (71–94%): short maqām-style recordings, times there partly spread between heard words. Listen no longer lights the previous āyah's last word for a moment when it starts (playback begins 0.15 s before the āyah). Checked on the live site: 2:255, 67:1, 18:10 start on the right word and move word by word.

## Named مراجعة (Murājaʿah), 14 December 2026

Branch `quran-reader-murajaah`. Teo named the reader مراجعة. Logo: the word in Aref Ruqaa Bold (OFL), letters in ink, dots in teal (#2fb894; in the page the dots use var(--accent)), with a faint ۞ (two overlapping squares) behind it in the app icon and link preview. Tagline "Read. Recite. Revise." Description: "Read, recite and revise the Qur'an: muṣḥaf pages with tajweed colours, hands-free Recite that follows you word by word, and Ahmed al-Nufais to listen along."
- Changed: title, meta description, Open Graph/Twitter tags (og.jpg?v=2, new 1200×630 card), apple-mobile-web-app-title and application-name "مراجعة", manifest name "مراجعة · Murājaʿah" / short_name "مراجعة", all icons (icon-48, 192, 512, maskable 512, apple-touch-icon; links ?v=2), Media Session album, sw.js cache qr-app-v3 (saves mark.png, mark-dots.png).
- In the page: a wordmark at the left of the top bar, the loading screen (logo + tagline), and an about block at the top of the credits in the Aa sheet. The wordmark is two alpha masks (mark.png = dotless skeleton مراحعه, mark-dots.png = full word) so it follows the theme colours.
- Sources for the artwork are in the owner's workspace (build/brand: final.py, icon.html, mask.html, fav.html, og.html, mark.html).
- Checks: brand_test.py (top bar layout and no overflow, iPhone + Mac, dark + light, Chromium + WebKit; loading screen; about block), e2e_v2 Chromium + WebKit, offline_test Chromium (114 sūrahs saved, opens offline in both views), UI sweep.
Next step: Teo's choice between the hifẓ listen-then-recite loop and sharper timings for 91, 98, 104, 105, 111.

## Hold an āyah to hear it (al-Nufais), 14 December 2026

Branch `quran-reader-ayah-menu`. Teo expected Tarteel's behaviour: hold an āyah and get a play button. New āyah menu (#ayMenu): opens on a touch hold of 0.45 s (cancelled by a 10 px move), a right-click on a Mac (the normal menu is kept when text is selected), or a tap on the āyah number. Items: Play āyah (al-Nufais, that āyah alone, repeated by the Repeat setting), Play from here (carries on as Listen does), Copy āyah (text with ﴿n﴾ and the reference). Sūrahs 96 and 97 show "No al-Nufais recording of this sūrah". The chosen āyah is tinted while the menu is open; the menu closes on Escape, a tap outside (that tap does nothing else) or a scroll by the user (wheel or finger), not when the page scrolls itself. On touch screens the reader no longer starts text selection or the iOS callout.
- listen.js: start(s, a, {only: true}) plays one āyah and stops 0.12 s after its last word (the next āyah's first moment keeps this one lit), repeating it if Repeat is above once; skipping from the lock screen ends single-āyah mode. index.html: listenFrom(s, a, only) is shared by the Play sheet and the menu.
- Checks (build/aymenu_test.py): Chromium phone with real touch events: hold opens after 0.45 s, not before; a drag does not open it; tap outside closes; Copy gives "قُلۡ هُوَ ٱللَّهُ أَحَدٌ ﴿١﴾ / Al-Ikhlas 112:1"; Play āyah 112:2 lights only 112:2 and stops at 43.87 s (last word ends 43.74 s); Play from here 112:3 carries into 113. Mac: right-click, Escape, tap on the number, page view (all 3 fragments tinted), 97 shows no recording. WebKit phone dark + light: opens inside the screen. Repeat 3×: loops back twice then stops. Regression: e2e_v2 Chromium + WebKit, hidden text, Listen carry-on and 2:255 start.
Next step: Teo to try the hold on his iPhone; then his choice between the hifẓ listen-then-recite loop and sharper timings for 91, 98, 104, 105, 111.

## Listen gets its own button in the dock, 14 December 2026

Branch `quran-reader-listen-button`. Teo could not find Listen (it was a tab inside the Auto-scroll sheet). Now:
- Dock: Aa · Auto-scroll · **Listen** (play icon) · Recite · hide. Listen opens its own sheet (#listenSheet): Ahmed al-Nufais, Repeat each āyah, Speed, a big "Play from <sūrah> s:a" button, and a tip box ("Just one āyah? Hold it on your phone, right-click it on a Mac, or tap its number"). While playing the Listen button turns teal and reads Pause / Carry on, with the stop button beside it.
- The Auto-scroll sheet is back to auto-scroll only (no tabs); S.playMode is no longer used. The Auto-scroll button's short label ("Scroll") now comes back after a pause on phones.
- Phones (≤640 px): while Listen runs, Auto-scroll and Recite show only their icons; while auto-scroll runs, Listen is hidden until it pauses and Recite shows only its icon. Checked with build/dock_test.py at 375, 390, 430 and 1440 px in Chromium and WebKit: no button clipped and nothing past the dock edge in idle, listening and scrolling states.
- Tests updated for the new button: listen_live.py, listen_test2.py, nufais_test.py, sweep.py (now also opens the Listen sheet).
Regression: e2e_v2 Chromium + WebKit, aymenu_test, UI sweep.
Next step: Teo to try Listen and the āyah hold on his iPhone.

## Listen, then recite (hifẓ loop), 15 December 2026

Branch `quran-reader-hifz-loop`. al-Nufais recites an āyah (words light up as he says them), the āyah hides again, Recite listens while Teo recites it from memory (words appear as heard, mistakes in red), then the next āyah. At the end of the sūrah: a toast with the number of mistakes.
- Start: Listen sheet → "Listen, then recite" (from the āyah at the top), or the āyah menu → "Listen, then recite".
- Turns hidden text on without starting Recite; the dock shows Pause during his turn and "Again" (hear it once more) during yours; ■ ends the test; the Recite button or L also ends it. On phones the Auto-scroll button is hidden during a test.
- An āyah counts as done when Recite reaches its last word, or after 2.2 s of quiet once the second-to-last word was heard, or when Recite is already in the next āyah. The microphone is closed while he recites (so the phone plays through the speaker) and opened again for your turn.
- follow.js: start({at: {s, a}}) starts from a given āyah; a stop while the microphone is still opening no longer shows "Could not start the microphone".
- Known limit: a mistake on the last one or two words of an āyah may not be marked, because Recite stops at the end of the āyah before it can confirm them.
- Checks: build/drill_test.py (Chromium phone, fake microphone, recognised text fed in): 112:1 listen → hidden → recited → ✓ → 112:2 → Again → listen again → recite → 112:3, 112:4 → "Al-Ikhlas done · no mistakes"; dock fits at 375/390/1440 in both test states (Chromium + WebKit); e2e_v2 Chromium + WebKit; aymenu_test.
Not yet tried on Teo's iPhone with his voice.

## Sharper al-Nufais timings on weak sūrahs, 15 December 2026

Branch `quran-reader-nufais-sharper`. Words the base Qur'an Whisper model (tarteel whisper-base, faster-whisper) did not hear used to be spread by letter count. Now, for 12 sūrahs, a second pass with faster-whisper large-v3-turbo (deepdml/faster-whisper-large-v3-turbo-ct2, int8) supplies times for those words when they fall between the base model's neighbours; every word the base model heard keeps its time. Changed files: data/nufais 085, 088, 089, 091, 098, 100, 102, 103, 104, 105, 107, 108 (1 and 110 came out identical). Heard now: 91 57→87%, 105 74→100%, 104 76→94%, 98 71→87%, 108 80→100%, 88 82→95%.
- How it was chosen (owner's workspace, fa/): the large model alone times words less precisely than the base model (median 0.10–0.33 s vs 0.04 s on Quran.com references), so it is used only for gaps. Check on al-Nufais's own audio (hide 30% of the base model's words, 4 seeds, fill them, compare with the base times): letter count median 0.28 s / 80% 1.08 s / 220 words over 1 s; large model median 0.16 s / 0.66 s / 131 over 1 s, better on 14 of 17 sūrahs. 99, 106 and 111 were worse and stay as they were.
- Tried and not used: CTC forced alignment with HamzaSidhu786/wav2vec2-base-word-by-word-quran-asr (own Viterbi in fa/fa.py, no torchaudio). Very good on studio murattal (gap median ~0.12 s) but no better than letter count on al-Nufais's masjid recordings, so not shipped.
- Checks: every file keeps the same āyāt and word counts and strictly ordered times; Listen on 105 and 91 locally moves forward only.

## Mistake marking switch; ‹ next word and « next āyah hints, 15 December 2026

Branch `quran-reader-hints`. From Teo's Tarteel screenshot.
- Aa sheet: "Mark mistakes" switch (S.marks, default on, saved). Off clears the red marks and stops new ones; the hidden-text toast and the Listen-then-recite summaries leave out mistakes when it is off.
- With the text hidden, two buttons beside the eye (#hintGrp): ‹ shows the next hidden word, « shows the rest of that āyah (or the whole next āyah when the current one is complete). Keys: N and Shift+N. Hinted words use the brown "peek" style, so help stands out from what was recited. The next word is counted from Recite's place when Recite is on, otherwise from the last word shown or hinted, and from the āyah at the top of the screen when those are not on screen. The eye gets a teal ring while the text is hidden.
- Phones: with the text hidden, Auto-scroll is hidden and Listen and Recite show only icons; at 400 px and below the dock buttons are a little narrower. Checked fit at 375, 390 and 1440 px in hidden, hidden + Recite and hidden + Listen (with ■) states, Chromium and WebKit.
- Checks: build/hint_test.py (‹ twice, « twice, N, Shift+N on 67:1–4; with Recite having heard four words of 67:5, ‹ shows the fifth; switch off clears and blocks marks and is saved), e2e_v2 Chromium + WebKit, drill_test, miss_test.

## Pure sūrah: no al-Fātiḥah, āmīn, takbīr or duʿāʾ in Listen, 15 December 2026

Branch `quran-reader-pure-surah`. Teo: the al-Nufais prayer recordings must play only the sūrah. All 112 files in data/nufais were rebuilt (work in the owner's workspace, fa/: realign.py, fix_all.py, segs.py, apply_open.py, final_check.py, end_check.py).
- What was wrong: 53 recordings open with the whole al-Fātiḥah + āmīn (often a spoken basmala too). Whisper's word starts run on from the previous word, so āyah 1 often began inside the āmīn; in some (5, 20, 41, 68) the aligner had timed whole āyāt onto al-Fātiḥah (shared words such as al-raḥmān); in others the start was late and cut disjoined letters (2, 7, 12–15, 26–28, 31, 40, 44, 50, 68). Sūrah 82 has a full rakʿah break (takbīr + al-Fātiḥah) after āyah 12; 35 has an 57 s silent break after āyah 33; 4:57, 13:24 and 35:35 are followed by duʿāʾ.
- Fix: al-Fātiḥah found (≥ 10 of its words in order ending in an exact ḍ-ḍāllīn), recordings re-aligned without it; each opening split into sound bursts (10 ms loudness) and each burst transcribed with faster-whisper large-v3-turbo; the sūrah starts at the first burst that is not ḍ-ḍāllīn / āmīn / basmala / noise (3 set by hand: 27, 92, 93; 7 set to 2.62 s). Unheard opening words spread between that start and the first heard word (spoken letters weighted ×5). Starts after pauses over 6 s chosen from candidates by transcription. Each āyah's last word ends where its sound fades. New file fields: end (ms, where the sūrah stops, before any takbīr), skip ([[from, to]] prayer audio or silence inside the sūrah, jumped over), fatiha/open (ms, informational).
- listen.js: honours end and skip; never starts before the āyah; stays muted after a source change until the playhead is really at the āyah (a phone that ignores the first seek would otherwise start at 0 = al-Fātiḥah).
- Checks: independent transcription of every sūrah's first 2.8 s: 111 of 111 begin on the sūrah (7 fixed after this check); last 2.5 s before every end: no takbīr/āmīn (23's flag is ar-rāḥimīn); build/pure_test.py: first audible moment of 2:1, 5:1, 7:1, 13:1, 20:1, 41:1, 67:1, 68:1, 112:1 is 0.1 s before the sūrah's first sound and after al-Fātiḥah; Play from 82:12 never plays inside the break and reaches 82:13; 112 ends at its end and goes to 113:1. drill_test and aymenu_test pass.
- Not checked by ear: Teo should listen to a few openings on his phone.

## Bookmarks, weak spots, al-Nufais timing repairs, 15–16 December 2026 (overnight)

Branch `quran-reader-weak-bookmarks`.
- Go-to sheet has a third tab, **Saved**: Bookmarks (from the āyah menu's new Bookmark / Remove bookmark item; bookmarked āyah numbers are tinted teal through a generated <style id="bmStyle">; × removes) and Weak spots (every word Recite marks wrong, and every word shown with ‹, « or a tap while the text is hidden; one row per āyah with the words, counts and when; tap goes there, the mic button starts Listen-then-recite from it, ✓ clears it). Stored on the device only: localStorage qr.bm.v1 = [{s, a, t}], qr.weak.v1 = {"s:a": {w: {index: [mistakes, hints]}, t}}. Weak spots are not recorded while "Mark mistakes" is off.
- al-Nufais timings (owner's workspace fa/: ascore.py, local_fix.py, region_fix.py, setstarts.py): each āyah scored by how many of its words the transcript heard inside its time span; 44 weak + 5 squashed āyāt re-checked with faster-whisper large-v3-turbo word times, a new timing kept only when transcribing its span alone matched the āyah's text better. Changed: 3 (3:1 Alif-Lām-Mīm now 42.6–52.7 s), 20:2–6, 37:138–140, 38:55, 55:45–50, 77:40, 85:4, 88:11–14, 91 (all starts set from its pauses; the recording is too echoey to transcribe), 111:4. 1:1 stays zero-length: the basmala of al-Fātiḥah is silent in prayer.
- Checks: build/saved_test.py (phone, Chromium: bookmark from the menu, tint, survives reload, tap goes there, weak spots from two hints and one mistake with snippets, ✓ clears, mic starts a test), e2e_v2 Chromium + WebKit, drill_test, hint_test, pure_test, UI sweep (only the known WebKit sūrah-sheet slide-timing flag).
Still waiting on Teo: real Safari check (needs the reader open in Safari on the Mac), iPhone checks.

## B to bookmark; keyboard help, 16 December 2026 (overnight)

Branch `quran-reader-overnight-polish`.
- Key B bookmarks (or un-bookmarks) the āyah at the top of the screen, with a toast. The ? keyboard help now lists N / ⇧N (next word / next āyah while hidden) and B.
- Checks: B on 67:1 bookmarks with toast "Bookmarked Al-Mulk 67:1"; B again removes it; no console errors. e2e_v2 and saved_test re-run before merge.
- Running in the owner's workspace: fa/turbo3.py (large-v3-turbo word times for 23 sūrahs), then fa/fill_final.py to fill words the base model missed. Earlier runs changed 0–1 words per sūrah, so only changed files will be shipped in a follow-up.
Next step: ship any changed timing files; Safari and iPhone checks still need Teo.

## al-Nufais missed-word fill, 16 December 2026 (overnight)

Branch `quran-reader-nufais-fill`. PR #46 (B to bookmark) is merged and live (deployment b41c94b, success).
- Owner's workspace fa/: turbo3.py (large-v3-turbo word times; sūrah 4 done in 10-minute chunks by turbo4.py because the whole recording ran out of memory), then fill_final.py. 16 files changed: 4, 5, 13, 14, 17, 20, 31, 33, 38, 47, 50, 55, 67, 68, 75, 92. Only word times inside āyāt moved (1–18 words per sūrah); āyah bounds, end, skip and pure-sūrah cuts are unchanged.
- Checks: every changed gap was transcribed on its own; it held the previous word (e.g. 13:1 الكتاب, 38:1 long Ṣād, 68:1 والقلم) or breath, so the new times are right. 4:138 and 4:76 transcribed alone match the new times to the hundredth (old 4:138 times were up to 6.9 s late). pure_test passes locally (7:1 needed one re-run: a test flake).
Next step: Safari and iPhone checks need Teo.

## Safari: tajweed colour edges drawn whole, 18 December 2026

Branch `quran-reader-safari-tajweed-edges`. PR #47 (al-Nufais word times) is merged and live.
- Teo's Safari screenshot of ٱلۡأَرۡضِ: ر (heavy, blue) was partly white and the edge looked broken. Safari paints a word's colour runs by clipping, so a letter whose ink reaches under its neighbour (ر under أ) took both colours, and a vowel over the edge could vanish. Reproduced in Playwright WebKit (white strip on ر, fatḥa on أ missing); Chromium was fine.
- Fix (index.html): html.wk is set for Safari and every iPhone/iPad browser (WebKit UA without Chrome/Edge/Android). There, each run of a word split by tajweed colour is its own inline-block (plain runs wrapped in span.r), and .w/.nw are nowrap so a word never breaks. Chromium/Firefox render as before.
- Checks: Chromium with html.wk forced draws words, vowels and line breaks correctly; e2e_v2 Chromium + WebKit (intact_bad 0), hint_test, saved_test, drill_test. Headless Linux WebKit already misplaces this font's lines before and after the change, so it can't judge layout: a real Safari look is still needed.
Next step: Teo reloads in Safari and checks ٱلۡأَرۡضِ (2:11) and a few coloured words.

## Hands-free revision companion, 21 December 2026

Unlisted page at /revise/ (noindex, not linked from navigation or the sitemap). Teo recites from memory; the page finds his place within a chosen range of sūrahs (default 58 to 114), follows word by word, and on a wrong, skipped or extra word plays a soft tone and the correct words cut from a reciter's own recording. Pauses never trigger anything. English voice commands, said on their own after a pause: "what's next" / "help", "more", "repeat", "where am I", "stop listening" (phrases editable on the page). The mistake and prompt list is only shown after Stop, by sūrah and āyah, and the last 20 sessions are kept in localStorage.

How it works. revise/core.js (no DOM, also runs in Node) holds the log-mel front end, the letter-class reduction, a Viterbi forced aligner and the Session tracker. Instead of transcribing freely, each look at the audio scores the expected next words against what fits best ("gap"); a word is flagged when its gap reaches 10, or when at least two extra letters were heard before it (an inserted word). Before a flag becomes a correction it is checked for a basmala at a sūrah start and for going back up to 14 words inside the sūrah (never a mistake); after one correction with no progress, clear recitation from elsewhere in the range is followed silently. revise/worker.js runs mrmuminov/quran-fastconformer-ctc-ar (CC BY 4.0; int8 ONNX, 174 MB) with the ONNX Runtime already vendored in quran-reader/vendor; the model is fetched from Hugging Face and kept in Cache Storage because it is over GitHub's 100 MB file limit. revise/english-worker.js runs whisper-tiny.en through transformers.js from jsDelivr, only on short stand-alone utterances. Corrections use Quran.com per-āyah audio with word timings (recitations/{id}/by_chapter?fields=segments), decoded with Web Audio; ten reciters are offered. Word data comes from quran-reader/data.

Checks on 21 December. Spliced-mistake clips made from al-Afasy and al-Husary (al-Mulk, al-Maʿārij), fed in real time through the Session in Node: 20 of 20 wrong words, 14 of 16 skipped words, 8 of 8 extra words caught; 0 corrections on 68 correct āyāt. Wrong words are flagged while they are being said or within about 0.6 s of ending; skipped and extra words take roughly 1 to 3 s on these slow recordings. Known miss: skipping one of two words that differ only by an alef (حميم حميما), because alef is ignored when matching. Teo's own Maghrib recording (al-Ḥashr 17 to 21): place found, 68 words followed, no correction during recitation, his repeat of the end of 21 treated as going back. Word counts match Quran.com timings for all 1,132 āyāt of sūrahs 58 to 114 (al-Husary and al-Afasy). In headless Chromium at phone size with a simulated microphone: place found, a wrong last word of 67:2 corrected with al-Husary's recording, recitation resumed, "what's next" recognised and the first three words of 67:4 played, summary correct; model inference about 0.37 s per look on two CPU cores. The test scripts and clips are in the owner's workspace, not in this repository.

Not yet checked: Teo's own voice with deliberate mistakes, a real iPhone, a car, Bluetooth or CarPlay audio. A web page cannot listen with the screen locked, so the page keeps the screen awake instead; a native iPhone app is the route to locked-screen and background use. Vowel-only (ḥarakāt) mistakes are not detected. Reciter audio is Quran.com's; confirm permission before any commercial use.

After a correction or a prompt, carrying straight on from anywhere within the words just played is accepted, so the corrected word does not have to be repeated (checked in the browser test, with and without the repeat). Merged as pull requests 50 and 51.

Update, 21 to 22 December (branch revise-offline-drift). Mutashabihat: after a correction, recitation that has drifted into a similar passage elsewhere (shares a three-word phrase with the expected place, more than 40 words away, not at an āyah start) is corrected again instead of being followed silently; going back now needs three whole matching words, and with two the decision waits for the third. Drift clips (al-Maʿārij 70:33 into al-Muʾminūn 23:9 to 10) are now corrected twice at 70:33 and never followed. Offline: revise/sw.js keeps the page, Qur'an data, ONNX Runtime files and every recitation file and timing it has fetched; "Save for offline" on the page saves a whole range for the chosen reciter. Re-checked: 50 of 52 spliced mistakes caught (misses: حميم حميما, both reciters), 0 corrections on 68 correct āyāt, Teo's al-Ḥashr recording followed with no correction. A native iPhone app built on the same core.js (JavaScriptCore) is kept outside this public repository, in the owner's workspace.

Update, night of 21 to 22 December (branch revise-natural-audio). Corrections: the reciter's own recording is now cut only at real pauses (revise/cuts/<reciter>/<sss>.json: per āyah, cut times in ms before each word and after the last, and a 0/1 string marking which cuts sit in a real pause of 60 ms or more, found near Quran.com's word boundaries in the per-āyah files). A correction plays the reciter's phrase when such cuts lie close around the words (up to 3 words back, 4 ahead, 10 words and 6.5 s at most); otherwise each word is played from Quran.com's word-by-word audio (audio.qurancdn.com/wbw), trimmed to the speech, loudness-matched, 70 ms apart. revise/wbwmap.json maps our words to Quran.com word positions for the seven āyāt split differently. Measured on al-Husary and al-Husary (teaching pace): with Quran.com timings as they were, 1 to 2% of correction clips started and ended in quiet; with the cut tables, 98 to 100%. Cut tables so far: reciters 6, 12, 9, 2, 5 (others fall back to word by word). Choice of what to revise: a sūrah range, one juz or the whole Qurʾān. A repeated slip at the same place within 90 s plays more words. Optional session recording (WAV plus a JSON log) for tuning. Engine: four agreeing words before a starting place is fixed (refrains such as ar-Raḥmān's no longer lock onto 53:55); old audio is trimmed before a confirmed word's first letter; a repeat may start on the tail of a word and still count as going back; right after a correction, carrying on up to 20 words ahead is accepted; the bar for a mistake rises in road noise. iPhone Safari: the audio context now starts straight from the tap, and a ScriptProcessor fallback covers browsers without AudioWorklet; checked in WebKit at phone size with a simulated microphone. Checks: 49 of 52 spliced mistakes, 0 corrections on 68 correct āyāt; passages from all 30 juz (two more reciters, place found in the whole Qurʾān): 39 of 39 placed correctly, 0 corrections on 20 clean passages, 18 of 19 slips caught; ar-Raḥmān and al-Qamar refrains (clean, refrain skipped, refrain added, starting on a refrain) behave; Teo's al-Ḥashr recording followed with no correction. Known weak spot: road noise at 10 dB below the recitation caused false corrections in about half the clean passages before the noise-aware bar; recheck it.

22 December: on Teo's iPhone "what's next" did nothing (tracking itself worked). Cause not yet known; whisper-tiny.en may not load or may be slow in iPhone Safari. Added: a line on the session screen showing whether voice commands are ready, loading or unavailable (with the error) and what was last heard; tapping anywhere on the session screen except Stop gives the next words; the English worker runs one thread; the downloadable session log now includes the command recogniser's state, utterance lengths and recognition times.

22 December, midday: Teo's iPhone kept showing the old page (the service worker served the saved copy first). sw.js now fetches the page fresh whenever online and uses the saved copy only offline (cache renamed revise-shell-v2; v1 deleted). The default is now the whole Qurʾān; when the chosen range is narrower and five words in a row match elsewhere, the tracker follows the recitation there (al-Qamar was being ignored with a sūrah 58 to 114 range). The page shows a version label (home screen and session status line) to confirm which version is running.

22 December, afternoon (Teo's first real use): a command now counts if any of its phrases appears as whole words anywhere in what was heard ("what's coming next", "I don't know" mean next). Help is now one word first (word-by-word audio), then on a second ask the chosen reciter reads the next few words, then it carries on. Tapping for help just after finishing an āyah used to play that āyah's last word (the phone had not yet looked at the last second of audio); help now first runs one fresh look and counts any word already said in full (Session.settle). Checked: ar-Raḥmān, five taps right after refrains with the last 1.2 s unseen, 5 of 5 now start at the next āyah (before: 3 of 5 played تكذبان).

Next: try it on Teo's iPhone, tune the two thresholds in core.js DEFAULTS from a real session, then decide on the native app.


## Page 320 listening page, 21 December 2026

Branch `hifz-page-320`. New unlisted page /page-320/ (page-320/index.html, noindex, sitemap false, not linked from anywhere).
- Ṭā Hā 114–125 text (from quran-reader/data/020.json, QR Hafs font) plus ten clips in page-320/audio: Yasser al-Dosari Ramadan 1425, 1426, 1428, 1431, 1432, 1433, 1434, 1435 (yaldosry.com) and Ahmad al-Nufais 1438 (mp3quran.net) and 1442 (his SoundCloud). Player loops one clip or plays all in order; speed and text size are remembered.
- Checks: clip starts and ends checked by transcript and forced alignment, not by ear. Page rendered in Chromium at 390 and 1280 wide; playback and loop work, no console errors.
Next step: Teo listens to the starts and ends; a third al-Nufais recording (Ramadan 1447) is only on YouTube and could not be downloaded.

## Ask the Footprint book site and e-reader, 23 December 2026

Branch `ask-the-footprint-site`, then `footprint-reader`. Unlisted at /ask-the-footprint/ (noindex on every page, not linked from navigation or any sitemap): home, behind/, get/, get/ebook/ (the questions before the ebook) and read/ (the e-reader). inside/ only redirects home. Static HTML with a/site.css and a/site.js; the reader has its own a/read.css and a/read.js. Follows the book's approved brand kit (Fraunces only, four colours, no small capitals, cards or side bars).
- The e-reader holds the whole book from the 23 Dec 10.23am version as real text. Page turns, swipes, contents, search, text size, three page colours, bookmarks, tap for notes, verses and hadith links, tap to enlarge drawings, place remembered on the device, PDF download from inside.
- This repository is public, so the book (a/book.bin) and its PDF (a/pdf.bin) are encrypted. The key is handed over at the end of the ebook screens and kept in the reader's browser. It sits in the page code, so this keeps the book out of plain sight and is not real protection. A proper shop needs a server.
- Preview only: Amazon buttons go to the amazon.co.uk front page and the £4.99 payment is simulated. Nothing is stored or sent.
- The pages and book.bin are generated by scripts in the owner's workspace (extract.py, assets2.py, gen.py). To move to its own domain, change the base path in gen.py.
- Checks: reader text compared with the PDF chapter by chapter; Chromium and WebKit; sizes 1440, 1920, 820, 390, 375 wide and phone landscape; mouse, wheel, keys and touch; every ebook route; download is 379 pages; no console errors. Not checked on a real iPhone.
- Phone home page (branch `footprint-mobile`): words sit on plain night with the picture below, the subtitle comes in after the title, and on touch screens one swipe moves one step through the opening and through the five questions (site.js, "On a touch screen"). Checked with emulated touch at 375, 393 and 430 wide.
- Smooth pass (branch `footprint-smooth`): down/up arrow, Page Down/Up, space, the small arrow button, mouse wheel, trackpad and swipes all move one step, using one motion (`go` in site.js). Reader: up/down arrows turn pages, quick presses queue, panels glide and can be dragged away on phones, size and colour changes fade. Home page has "Where are you starting from?"; the get page explains that answers aren't stored; share buttons added. Checks: Chrome and WebKit with keys; wheel, trackpad and touch simulated in Chrome at 375, 393 and 430 wide; both ebook routes; reduced motion; panels at 60 frames a second in Chrome; no page errors, apart from a harmless Chrome notice about a skipped page transition on phones. Not checked on a real iPhone or a real trackpad.
- Listening and print shape (branch `footprint-listen`): the opening no longer zooms into the footprint; "Where are you starting from?" shows one line from the book per answer. Reader pages are 170:240, the same as the PDF, and the smallest text size matches the printed type and margins. Listen button: "Before you begin" and Chapter 1 are recorded (ElevenLabs, voice Sterling, AI-made and said so on the page), encrypted as a/au1.bin and a/au2.bin, with sentence timings inside book.bin. The player follows the text, turns pages, and has 30-second skips, speed, sleep timer, chapter roll-on, lock-screen controls and one shared place. Workspace scripts: narr.py (script), au/build.py (joins and timings), assets3.py (packs; run it instead of the book.bin line in assets2.py). Checks: recordings compared with the text by a separate speech recogniser; Chrome and WebKit; phone and desktop; all earlier routes rerun. Not checked on a real iPhone. If the words of a recorded chapter change, record it again.
Next step: Teo's feedback; then the real Amazon link, a payment provider, the finished book and its own domain.

## Homepage phone width, 24 December 2026

Branch fix/homepage-phone-width. The five university figures were fixed in one row, which stretched the homepage to 580 px on phones: the opening logo was cut off and two figures were off screen. They now use two columns up to 760 px. Checked locally at 360, 390, 430, 768 and 1440 px. Not yet checked live.

## Homepage wording and numbers, 27 December 2026

Branch fix/homepage-phone-width (pull request #63). Four sentences that had lost their subject read properly again, with no facts changed. The university figures are now in the HTML, so they show before the counting animation starts and to readers without scripts. Checked index.html at 320, 390, 768 and 1440 px with no overflow or script errors. quran.html is an unlinked app mock-up and was not changed. Next step: merge, then check the live homepage on a phone.

## Folio study desk, 27 December 2026

Branch `folio-migration`. Unlisted at /folio/ (noindex, not linked from navigation or any sitemap). Moved from two ChatGPT Sites projects; the originals were not changed.
- Study desk pages (home, exam dates, papers, videos, technique, local Classroom archive, Classroom export) are plain static HTML. /folio/desk/ and /folio/classroom/ are the private pages.
- This repository is public, so the private data (folio/data/*.bin) is encrypted with AES-256-GCM. The code that opens it is held by the owner and must never be committed, nor may the unencrypted JSON. assets/vault.js asks for the code (or reads it from the link's # part and removes it from the address), decrypts in the browser and answers the pages' /api/ calls. Ticks, imports and backups stay in that browser; "Copy link with my ticks" carries ticks to another device.
- The folio directory is generated by build.py in the owner's workspace; edit there and rebuild.
- Checks: every internal link, all 13 exams and 14 guides, mock plan, EconplusDal, archive counts (555 posts, 1,735 Drive copies), search, import, backup and restore, wrong code, second device, 390 px phone width, no console errors, in Chromium. Not checked on a real iPhone.
- Update later on 27 December (branch `folio-december-posts`): 12 Classroom posts from 11 to 18 December added (567 in total), with links to the teachers' originals. School links now open in the right Google account through the account name held in the encrypted data. /folio/timetable/ shows the saved mock timetable, which used to be a ChatGPT library link. The original ChatGPT site's data files were compared by SHA-256 with the copies used here and matched.
Next step: Teo's feedback. Classroom posts run to 18 December 2026 and there is no automatic Classroom sync.

## Homepage facts check, 27 December 2026

Branch fix/homepage-facts-dec27. Compared index.html with the university's own pages.
- Confirmed: ages 17 to 25, certificate no more than five years old, living outside Saudi Arabia, good conduct, no other Saudi scholarship, medical fitness, tests, full Qur'an memorisation for the Qur'an college, security clearance and recommendation, application dates 19 April to 21 May 2026 (https://iu.edu.sa/%D8%A7%D9%84%D9%85%D9%88%D9%87%D9%84%D8%A7%D8%AA-%D8%A7%D9%84%D9%85%D8%B7%D9%84%D9%88%D8%A8%D8%A9-%D9%84%D9%84%D8%B7%D9%84%D8%A7%D8%A8-%D8%A7%D9%84%D8%AF%D9%88%D9%84%D9%8A%D9%8A%D9%86-0); 112,000 alumni (enweb.iu.edu.sa/en-us); 17,873 students (enweb.iu.edu.sa, search copy); 4 and 5 year degrees, up to two years of Arabic, two-month arrival and three-month graduation payments, books allowance, housing, reduced meals, free transport and medical care (minhatee2.iu.edu.sa/Docs/UserGuides/Guide_French.pdf, an older guide).
- Changed: 840 SAR is now described as reported by students (asmu.info), because no official page gives the amount; books allowance, application dates, and who the campus scholarship is for were added. Male applicants: enweb.iu.edu.sa/site_Page/31693. Distance learning for men and women: minhatee2.iu.edu.sa.
- Not confirmed from an official page: meal prices, 1,272 employees, 878 teachers, 12 colleges (an older copy of the university's site says more than 9), and whether the books allowance is paid once or every year. The 1448 admission guide PDF and the benefits page could not be opened.

## Folio username login, 29 December 2026

Branch `folio-login`, from main at 3bdfc5e. A Log in button (top right on every Folio page) takes a username only, no password. Ticks for lessons, topics and past papers then save to that username and merge across browsers, newest tick per item winning.
- Service: Cloudflare Worker `folio-sync` (folio-sync.teojop.workers.dev) with D1 database `folio`. Source: _folio-sync/worker.js (not published by Jekyll). Deploy by pasting it into the dashboard editor. Usernames are the USERS list in that file.
- Only ticks are sent. Room, seat and note entries stay in the browser. Anyone who types the username can see and change ticks, so nothing private may be added to this service.
- With a username but no private code, /folio/desk/ opens EconplusDal only, using the public lesson list from the service (/lessons, accepted only if it matches the SHA-256 in worker.js). Exams, guides, Classroom and the timetable still need the private code once per device.
- New files: folio/assets/sync.js and sync.css. vault.js, desk.js and the Folio HTML were edited here directly, so build.py in the owner's workspace must take these changes before it is run again.
- Checked in Chromium with two separate browsers, 1280 and 390 px: login, wrong username, ticks and unticks both ways, offline ticks, past papers, private pages, log out. Not checked on a real iPhone.
Next step: Teo's feedback.

## Small phones and very large text, 28 December 2026

Branch fix/large-text-small-phones, from main at 4805956. The homepage and faculty guides no longer run off the side at 200% text, guide fold-outs are taller to tap, and Ask the Footprint keeps its Menu button and both links on screen at 320 px (a line of animated letters was widening the page). faculty-guide.css is v=4 and the book's site.css is v=20261228a. Checked locally at 280, 320, 360, 390, sideways, 768 and 1440 px. No wording changed. Next step: owner review, then merge.

## EconplusDal transcript bank, 29 December 2026

Branch `folio-dal-bank`. Unlisted at /folio/dal-bank/ (noindex), linked from the EconplusDal pages in /folio/desk/.
- All 783 public videos on the channel: 780 with YouTube's own captions and two (Gu1iuKzXtF8, b3xFhPphQVA) with AI transcripts, all fetched through Supadata. fO_QkDjf9lY (testimonials) has none.
- Search across every transcript, a page for each of the 87 spec topics, and a player beside the transcript. Topic moments are matched automatically from a list of key terms; they have not been checked by a person.
- bank.bin is encrypted with AES-256-GCM because this repository is public. It has its own code, held by the owner in the link's # part. Never commit the code or the unencrypted transcripts.
- desk.js was edited here directly, so build.py in the owner's workspace must take these changes before it is run again.
- Checked in Chromium at 1280 and 390 px: wrong code, search, all 87 topics, jumping to a passage, back button, download, links from the desk. Not checked on a real iPhone.
Next step: Teo's feedback.

## Online Sharia degree, 31 December 2026

Branch fix/remote-sharia. The homepage answer on women studying now covers the online Bachelor's in Sharia, from the university's own 1448 guide (iu.edu.sa). The closing date, 8 August 2026, comes from Al-Madina and Okaz reports of the university's announcement; the guide gives no dates.
Next step: the owner's yes to publish.

## Hifz timer, 1 January 2027

Unlisted page /hifz/ (noindex, not linked), made as a Home Screen app: start/pause/finish timer, minutes and pages per session, daily goal, streak, last 7 days, backup and restore. Branch `hifz-timer`. Plain HTML and JS, no account or server; data is in localStorage (hifz.v1) on each device, and Safari and the Home Screen app keep separate data on iPhone. The running timer is a saved start time, so it survives the app closing. Days turn over at 4 am by default. When app.js changes, bump ?v= in index.html and sw.js, and the cache name in sw.js.
Checks: timer, pause, reload, late-night day rule, streak, undo, damaged data and restore in Chromium and WebKit at phone, small phone and Mac sizes; offline opening in Chromium. Not yet tried on a real iPhone.
Next step: owner's feedback; reminders and a friends' leaderboard would need a server.

Daily goal default is now 60 minutes (branch `hifz-goal`); saved data from the first version with the old default of 30 moves to 60 once.

### Hifz timer sync, button and reminders, 1 January 2027

Branch `hifz-sync`. This replaces the device-only storage described above.
- Service: Cloudflare Worker `hifz-sync` (hifz-sync.teojop.workers.dev), D1 database `hifz` bound as DB, cron `*/15 * * * *`. Source: _hifz-sync (not published). worker.js = head.js + hifz/core.js + body.js, joined by build.sh; deploy by pasting it into the dashboard editor. If hifz/core.js changes, rebuild and redeploy too.
- Each device makes a random private code; the server keeps only its hash. The app works offline: changes queue and sync later. A backup file holds the code.
- /tap/<key> starts or stops the timer and answers in plain text, for an iPhone Shortcut on the Action button or AssistiveTouch. The key can only start and stop. Starting within 5 minutes of a tap-stop carries on the same session.
- Reminders are our own Web Push at even hours, 6am to 10pm London time, until the daily goal is done, plus one nudge if a timer runs past 90 minutes. At most 40 people can be registered.
Checks: server tests in Node (push decrypted and signature verified, time zones, duplicates, clashing writes), app tests in Chromium and WebKit at three sizes against the real server code. Not yet tried on a real iPhone.
Next step: owner's feedback; a friends' leaderboard can use the same service.

## Zayd, Murājaʿah's revision companion (2 January 2027)

/zayd/ is hands-free revision (recite from memory, corrections in a reciter's voice, spoken commands, test me, take turns, daily plan) beside the reader at /quran-reader/, which has a "Zayd" button in its top bar. It is unlisted and noindex. It is a copy of the Āyah Captions revision tool with no server: nothing is recorded or uploaded. Do not edit zayd/ by hand. Change _zayd-sync/ and run `sh _zayd-sync/sync.sh <ayah-captions>`, which rebuilds, tests and records the source version. The Madrasa Desk 22:13 night run does this daily (madrasadesk-source, notes/autopilot/agents/builder.md).

The Madrasa Desk client portals open it inside their own page (madrasadesk-source, murajaah.php?zayd=1). zayd/portal.js sends that page the sūrah, āyāt, words, mistakes and seconds, only to https://portal.madrasadesk.co.uk.

## Urdu and Hindi (2 January 2027)
Screen words only. Zayd: `_zayd-sync/own/lang.js` (switch at the top of its first page). Murājaʿah: `quran-reader/lang.js` (switch under "Aa"). Both remember `qr.lang`; English is the default and the fallback for any sentence without a translation, so new wording from a Zayd sync stays English until added. The Qur'an text and recitation are Arabic. Spoken commands and spoken replies are English only. Urdu wording has not yet been checked by a speaker. Checked at 390px in a local browser; not on a real phone. The portal reader uses a copy of `quran-reader/lang.js` (madrasadesk-source `js/murajaah-lang.js`).
