# Kkuk for CHI

**Your AI already knows you. Let it introduce you, plan your CHI, and meet other people's AIs before you do.**

Kkuk (꾹, the sound of pressing a stamp firmly) started as a Korean web service that turns a trip plan made with *your own* AI into a phone-friendly page. This is its conference edition, built for the CHI 2027 Digital Experience Competition.

> **Judges and curious people:** tap **“See it in 10 seconds: try an example attendee”** on the first screen. It fills in a clearly labelled example (card, plan, stamp, two received cards) so you can see every feature without pasting into an AI. “Leave example” restores your own data.

## The idea: bring your own AI

A conference app can't run a personal AI for every attendee, and it shouldn't hold what that AI would need to know about you. But most attendees already talk to an AI every day that *does* know them: ChatGPT, Claude, Gemini, with memory and months of conversations.

So Kkuk never calls an AI. It writes prompts you paste into yours, and turns the answers into things you can use and show:

1. **Your AI introduces you.** It writes your attendee card in your voice: a tagline, interest tags, "ask me about", "I'd love to meet". Your card is how you show up at CHI.
2. **Your AI plans your week.** Up to 27 sessions run at once. Kkuk shortlists ~90 of ~450 sessions *on your phone*, your AI picks one per slot with a reason for each, plus one deliberate wildcard outside your bubble.
3. **AI Hi! Your AIs say hi first.** Swap cards by QR or link. Kkuk builds a prompt from their card (written by their AI) and yours; your AI tells you where you genuinely connect, three openers in your voice, and where to catch them.
4. **Kkuk what you make it to.** Stamp the sessions you actually attend. Afterwards, your AI turns your stamps into a recap and next steps.

Two small instruments, both computed on your phone, make the psychology visible:

- **Hi check.** Before you say hi you guess how it will go (1 to 5); afterwards you say how it went. People usually guess too low. Seeing your own numbers is gentler proof than being told.
- **Bubble meter.** Shows how much of your plan is close to your interests, a stretch, or outside your bubble, so the wildcard is a choice you can see.

## Designed from research

Each choice follows a finding from social psychology, HCI or data science. The app has a **Why it works** page (`#/why`) with the same content; the full rationale, hypotheses and an evaluation plan are in [`docs/design-rationale.md`](docs/design-rationale.md).

| Design choice | Finding | Source |
| --- | --- | --- |
| AI Hi helps *before* the conversation, then gets out of the way | People expect talking to strangers to go worse than it does, and underestimate how much they were liked (more so if shy) | Epley & Schroeder 2014; Boothby et al. 2018 |
| Hi check: guess, then see | Your own numbers correct the misprediction better than reassurance | Boothby et al. 2018 |
| Every card is AI-written and labelled so | AI-written profiles are trusted less only when mixed with human-written ones (the replicant effect) | Jakesch et al., CHI 2019 |
| Openers are things to say, not a script | AI-suggested replies warm a conversation, but suspected AI use is judged harshly | Hohenstein et al. 2023 |
| "What you share" first; every card has "Ask me about" | Perceived similarity attracts; asking questions increases liking | Montoya et al. 2008; Huang et al. 2017 |
| One per slot, 5 shown first, the regret question | Many options can make choosing harder; anticipated regret drives decisions | Iyengar & Lepper 2000; Zeelenberg 1999 |
| Wildcard and bubble meter | New information arrives through weak ties; matching-only recommenders narrow what you see | Granovetter 1973; Kotkov et al. 2016 |
| Badge test and receipts | Privacy is appropriate flow for a context, not secrecy | Nissenbaum 2004 |

Kkuk itself has not been evaluated in a study yet. The open question it was built to ask: *when two people's own AIs introduce them, does the first conversation get easier, and for whom?*

## Features

- Browse by day and time slot, with search across the whole week (titles, authors, affiliations, rooms) and type filter.
- Choice-overload aware: each slot shows 5 sessions first (your matches on top), the rest one tap away; clashes in your plan are shown as one decision ("which would you regret missing more?").
- Session pages with talks, authors, abstracts, award badges, ACM DL links, "from your people" (who you know plans to be there).
- Attendee card with QR code; People: cards you collected, shared interests, sessions in common, and a private Hi check for each person.
- Bubble meter on your plan: close to your interests, a stretch, outside your bubble.
- Share your plan + card as a link; copy someone else's sessions into your plan.
- **What left this phone:** every prompt copied and link shared is listed on the About page, on this device only.
- **Example attendee mode** for a 10-second tour, with your own data set aside and restored.
- One tap opens ChatGPT or Claude with the prompt already typed in (and copies it too); long prompts are copied for pasting.
- Calendar export (.ics, one session or the whole plan, UTC times).
- Works offline once opened (service worker), installable (PWA), light and dark mode.
- **Live programme updates:** polls the organisers' `version.json` once a minute (cache-busted), fetches the immutable revision file when it moves, slims it on the phone, and tells you if a session in *your* plan changed room or time.

## Privacy guardrails: bring your own AI, keep your own data

Your AI knows more about you than belongs on a conference badge. Kkuk adds guardrails around every hand-off between you, your AI, and other people:

- **Badge test.** The card your AI writes is checked on your phone for contact details, ID numbers, addresses, confidential or unpublished work, and personal sensitive details (health, beliefs, identity, family, immigration, money). Research topics are legitimate, so it asks "your research, or you?" and never blocks: it's your card.
- **Privacy rules inside the prompts.** The intro prompt tells your AI to write only what belongs on a name badge. Any prompt that carries someone else's card tells your AI not to look them up online and not to save them to memory.
- **Receipts.** Every copy button and share link shows what leaves your device, and what does not.
- **Consent travels with the card.** Your plan (where and when you'll be) is off by default on your card. You choose whether people may ask their AI about you, and when your card expires. Cards that disallow AI intros hide that feature; expired cards stop opening and fade from People.

## Privacy and data protection

- No account, no cookies, no analytics, no ads, no backend. It is a static site.
- Nothing you write leaves your device unless you paste it into your own AI yourself. You can read every prompt before copying it.
- Your plan, stamps, card and collected cards live in `localStorage` on your device. "Forget everything on this device" deletes them.
- A shared card link carries only the card fields and session ids. Long free-text interests never go into links.
- The only network requests are the app's own files and the public CHI programme feed.

## Inclusion and accessibility

Conferences are hardest for the people who find small talk hard, are new, speak English as a second language, or need quiet. Kkuk's **"Make it work for me"** options (small talk is hard for me · English isn't my first language · I need regular breaks · it's my first CHI) flow into every prompt, so your AI plans gentler days, writes low-pressure openers in simple English, and explains jargon. They stay on your phone and only travel inside prompts you copy.

**Language barriers come down too.** Kkuk's screens are in English, but your AI speaks your language: pick *My language* and it writes plans, reasons and recaps in it, and gives each opener in English (to say out loud) with a translation and a tip. Your card stays in English so everyone can read it, with a *Happy to chat in* line; when two cards share a language beyond English, Kkuk says “you both speak 한국어”. The badge test protects people from exposing sensitive identity details, Kkuk is free (works with any AI's free tier), needs no account, works offline, and links the venue's accessibility information.

Automated audit (axe-core 4, WCAG 2.1 AA + best practices): 0 violations on all screens in light and dark mode. Semantic landmarks and headings, skip link, focus management on navigation, visible focus rings, `aria-pressed` toggles, live-region toasts, 44px+ tap targets, respects `prefers-reduced-motion` and `prefers-color-scheme`. Every AI step can be done by typing instead (the "write it yourself" path).

## What is functional vs mocked

Everything listed above is functional against the real CHI 2026 programme (and the organisers' sandbox feed, selectable on the About page). Nothing is mocked. The CHI 2027 feed plugs in by changing `DEFAULT_EDITION` in `js/data.js` once it is published (April 2027); the live-update path is already exercised against the 2026 and sandbox feeds.

## Run it

No build step. Any static server:

```sh
python3 -m http.server 8080      # then open http://localhost:8080
npm test                          # unit tests (Node 20+)
npm run data                      # re-download and slim the CHI 2026 programme
```

## How it is built

| File | What |
| --- | --- |
| `js/slim.js` | Turns the official feed (12 MB) into the app's shape (0.9 MB, ~300 KB gzipped). Shared by the build script and the browser. |
| `js/data.js` | Loading, offline cache, live `version.json` polling, "your session moved" diff. |
| `js/search.js` | On-device TF-IDF ranking over sessions, talks, keywords and abstracts. |
| `js/ai.js` | Shortlist + schedule prompt; forgiving parser for the AI's reply (JSON, smart quotes, plain lists). |
| `js/card.js` | Attendee card: intro prompt, parser, link encoding, "in common", the AI Hi and recap prompts. |
| `js/guard.js`, `js/comfort.js` | Badge test, consent and expiry, privacy rules for prompts; "Make it work for me" and language rules. |
| `js/insight.js` | Bubble meter and Hi check summaries. |
| `js/main.js` | The app: hash routes, views, actions. Plain ES modules, no framework. |
| `js/share.js`, `js/ics.js`, `js/store.js` | Share links, calendar files, local storage. |

## Who made this

Designed and built by [@tbtt565](https://github.com/tbtt565), who works where psychology meets data science: how people decide, and how to design persuasion that respects them.

## Licences

- Code: MIT (see `LICENSE`).
- Programme data in `data/`: © ACM CHI, licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). See `data/LICENCE.md`. Kkuk for CHI is non-commercial.
- Space Grotesk font: SIL Open Font License 1.1. QR code generator (`vendor/qrcode.js`): MIT, © Kazuhiko Arase.
