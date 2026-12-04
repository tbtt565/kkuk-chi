# CHI 2027 DEC 제출 준비물 (Kkuk for CHI)

마감: **2026년 12월 5일(토) 오후 8시 59분 (한국 시간)** = 12월 4일 23:59 UTC−12
제출 폼: https://forms.cloud.microsoft/e/8SBbmYZuRa (중간 저장이 안 되니 아래 답을 미리 복사해 두세요)

## 남은 일 (직접 해야 하는 것)

1. GitHub에 빈 저장소 `kkuk-chi` 만들기 (처음엔 비공개도 괜찮아요)
2. 제가 코드를 올린 뒤: 저장소를 **Public**으로 전환
3. Settings → Pages → Branch `main` / `/ (root)` → Save. 1~2분 뒤 `https://tbtt565.github.io/kkuk-chi/` 에서 열리는지 확인
4. 시연 영상 녹화 (아래 대본, 5분 이내) → YouTube "일부 공개(Unlisted)"로 올려 링크 받기
5. 폼 작성 및 제출

---

## 폼 답변 (영어, 그대로 붙여넣기)

**App name:** Kkuk for CHI

**Tagline (max 80):** Your AI already knows you. Let it introduce you at CHI.

**One-line description (max 150):** Bring your own AI: it writes your attendee card, plans one session per slot with reasons, and briefs you on people you meet. No accounts, no server.

**Icon:** `icons/icon-512.png` (in the repository)

**Demo URL:** https://tbtt565.github.io/kkuk-chi/

**Repository:** https://github.com/tbtt565/kkuk-chi (MIT)

**Target attendees:** First-time and early-career attendees overwhelmed by 25+ parallel sessions; students and researchers who want to meet people in their niche; anyone who already uses an AI assistant daily.

**Full description (max 500 words):**

A conference app can't run a personal AI for every attendee, and it shouldn't hold what that AI would need to know about you. But most CHI attendees already talk to an AI every day that does know them: ChatGPT, Claude or Gemini, with memory and months of conversations. Kkuk for CHI never calls an AI itself. It writes prompts you paste into yours, and turns the answers into things you can use and show. Your personal AI becomes a way to express who you are.

1. Your AI introduces you. The AI that knows you writes your attendee card in your voice: a tagline, interest tags, "ask me about", "I'd love to meet". It becomes a shareable card with a QR code.

2. Your AI plans your week. Up to 27 sessions run at once. Kkuk ranks all ~450 sessions on your phone and shortlists about 90, so the prompt fits any AI. Your AI picks one session per slot, explains each pick, and adds one deliberate wildcard outside your bubble. Clashes appear as one decision: "which would you regret missing more?"

3. AI Hi! Your AIs say hi first. Swap cards by QR or link and Kkuk shows what you share and where you'll both be. One tap copies a prompt with their card (written by their AI) and yours; your AI, which knows you, explains where your work genuinely connects and suggests openers in your voice. Two personal AIs broker an introduction with no server, directory or matching algorithm.

4. Guardrails: bring your own AI, keep your own data. Your AI knows more about you than belongs on a badge. Kkuk runs a badge test on your card, on your phone, for contact details, confidential work and personal sensitive details, and asks rather than blocks. Every prompt and link shows a receipt of exactly what leaves your device. Consent travels with your card: your plan is off by default, you decide whether people may ask their AI about you, and your card expires when you say. Prompts about other people tell the AI not to look them up or remember them.

Language: Kkuk's screens are in English, but your AI speaks yours. It answers in your language and gives openers in English with a translation; cards show "happy to chat in" and point out shared languages.

5. Kkuk what you make it to. "Kkuk" (꾹) is the Korean sound of pressing a stamp. Stamp the sessions you attend; afterwards your AI turns them into a recap.

Also: a Today screen (what's on now, your next room, open slots, who you'll see), search, calendar export, offline use, dark mode, and live updates that warn you when a session in your plan changes room or time.

No accounts, cookies, analytics, ads or backend: it is a static site, and everything personal stays in your browser. Your AI does the knowing, Kkuk does the organising, and you do the meeting.

(단어 수 약 490개)

**Third-party libraries, APIs, models, AI tools:**
- CHI programme feed (chidigitalexperience.org), CC BY-NC-SA 4.0, attributed in the app
- QR Code Generator for JavaScript 1.4.4 (Kazuhiko Arase, MIT)
- Space Grotesk font (SIL OFL 1.1)
- No AI model or API is called by the app. Users paste prompts into an AI assistant of their own choice.
- Development: built with help from Claude (Anthropic) as a coding assistant.

**Personal data handling:** Privacy guardrails are a core feature ("bring your own AI, keep your own data"): an on-device badge test checks the AI-written card for contact details, confidential work and personal sensitive details before sharing; every prompt and link shows a receipt of what leaves the device; consent travels with each card (plan off by default, opt-out of AI intros, expiry); prompts that carry another attendee's card tell the AI not to look them up or save them to memory. Beyond that, nothing is collected. No accounts, cookies, analytics or server-side storage. Plan, stamps, card and collected cards are stored in the user's own browser (localStorage) and can be deleted with one button ("Forget everything on this device"). Shared links contain only the card fields the user chose and session ids. The app's only network requests are its own static files and the public CHI programme feed.

**Accessibility (optional):** Language: your AI answers in any of 24 languages while cards stay readable in English, with shared languages highlighted. "Make it work for me" options (small talk is hard for me, English isn't my first language, I need regular breaks, first CHI) shape every prompt: gentler days, low-pressure openers, simple English, jargon explained. Venue accessibility info is linked on every page. The badge test protects attendees from exposing sensitive identity details. Free with any AI's free tier, no account, works offline. Automated audit with axe-core (WCAG 2.1 AA + best practices): 0 violations on every screen, light and dark. Also: semantic landmarks and headings, skip link, focus moved to the page heading on navigation, visible focus rings, aria-pressed toggles, live-region announcements, 44px+ tap targets, prefers-reduced-motion and dark mode supported. Every AI step has a manual alternative (type your interests yourself, browse and kkuk sessions directly).

**LLM / AI components (optional):** Bring-your-own-AI by design: Kkuk generates three kinds of prompts (attendee card, schedule from an on-device shortlist, "AI Hi" introduction (your AIs say hi first), plus a post-conference recap) and parses the replies with a forgiving parser (JSON with smart quotes/trailing commas, or plain lists). No AI runs on our side, so there is no AI cost, no API key, and no attendee data sent to any model by us.

**Functional vs mocked (optional):** For judging: the first screen has "See it in 10 seconds: try an example attendee", a clearly labelled example (card, plan, stamp, two received cards, one of which opts out of AI intros) so every feature can be explored without pasting into an AI. Leaving the example restores the user's own data. Everything is functional against the real CHI 2026 programme and the organisers' sandbox feed (selectable on the About page). Nothing is mocked. Switching to the CHI 2027 feed is a one-line change once it is published; the live-update path already runs against the 2026 and sandbox feeds.

---

## 시연 영상 대본 (약 4분, 영어 내레이션)

노리는 상: **Best for Inclusion & Accessibility**. 구성의 원칙은 세 가지예요.
- **첫 15초 안에 킥(AI Hi)을 결과부터 보여준다.** 설명은 그다음에.
- **킥마다 한 문장 이름표를 붙인다.** 화면 아래에 자막으로 크게: ① Your AI introduces you ② AI Hi! Your AIs say hi first ③ Your AI plans your week ④ Keep your own data
- **"누가 편해지는가"를 계속 말한다.** 말 걸기가 어려운 사람, 처음 온 사람, 영어가 모국어가 아닌 사람.

폰 화면 녹화(아이폰: 제어센터 → 화면 기록)로 찍고, 앱과 ChatGPT(또는 Claude) 앱을 오가요.

**0:00–0:15 콜드 오픈: 결과부터** (AI 답변 화면: 한국어 설명 + 영어 첫마디 → 앱의 Alex 카드로 컷)
자막: **AI Hi! Your AIs say hi first.**
"Before I met Alex, my AI had already read Alex's card, written by Alex's AI. It told me, in Korean, where our work connects, and gave me one easy sentence to say in English. This is Kkuk for CHI."

**0:15–0:35 문제와 아이디어** (첫 화면: Your AI already knows you)
"At CHI, up to 27 sessions run at once, and meeting people is hardest for those who find small talk hard, are new, or work in a second language. A conference app can't run a personal AI for each of us. But most of us already talk to one every day that knows us. Kkuk never calls an AI. It writes the prompts, and your own AI does the knowing."

**0:35–1:05 킥 ① 내 AI가 나를 소개 + 배지 테스트** (Your AI → Claude ↗ 버튼, 프롬프트가 채워진 채 열림 → 답 복사 → Make my card → 배지 테스트 경고)
자막: **① Your AI introduces you**
"One tap opens my AI with the prompt already in. It knows me, so it writes my attendee card in my voice. But my AI knows more about me than belongs on a badge. Kkuk's badge test checks the card on my phone and asks before anything personal goes public. It never blocks me: it's my card."

**1:05–2:05 킥 ② AI Hi (가장 길게)** (My card의 공유 설정과 영수증 → QR → 상대 카드 열기 → AI Hi → ChatGPT ↗ → 답변)
자막: **② AI Hi! Your AIs say hi first**
"Sharing is my choice. My plan is off by default, I decide whether people may ask their AI about me, and my card expires when I say. Every share shows a receipt of exactly what leaves my phone.
We swap cards by QR. Kkuk shows what we share, the sessions we'll both be at, and that we both speak Korean. Then one tap sends both cards to my AI. The AIs never talk to each other directly: each speaks through the card it wrote. My AI is told not to look Alex up and not to remember them.
My AI explains Alex to me in Korean, gives me low-pressure openers in simple English to say out loud, and even a graceful way to end the chat. Two personal AIs broker an introduction, with no server and no matching algorithm."

**2:05–2:40 킥 ③ 나에게 맞는 일정** (Make it work for me 체크: Small talk is hard / English isn't my first language, My language: 한국어 → 일정 프롬프트 → 답 붙여넣기 → My plan의 겹침 질문)
자막: **③ Your AI plans your week**
"I tell Kkuk what I need: small talk is hard for me, English isn't my first language. Every prompt adapts. My AI picks one session per slot, with a reason, plus one wildcard outside my bubble. Where two picks clash, Kkuk asks one question: which would I regret missing more?"

**2:40–3:20 학회 당일: Today 화면** (Today 탭 → 지금 세션 카드에서 "꾹 I'm here" → 다음 방과 남은 시간 → 타임라인의 빈 시간대 추천을 꾹 → Say hi today의 AI Hi)
자막: **On the day**
"On the day, Kkuk is one screen. What's on now and where, with a stamp when I make it: 꾹. My next room and how long I have. An open slot gets my best match, one tap to add. And it tells me who I'll run into today, so AI Hi is ready before the coffee break."

**3:20–3:35 도장과 회고** (Plan의 recap 카드 → AI 답변)
"After CHI, my AI turns my stamps into a recap and the threads worth following up."

**3:35–4:00 마무리** (How it works 화면의 네 타일 → About의 What left this phone → 다크 모드)
자막: **④ Keep your own data**
"Your AI introduces you. Your AIs say hi first. Your AI plans your week. And nothing leaves your phone without a receipt. Free with any AI, no account, no tracking, works offline, and zero automated accessibility violations in light and dark mode. Your AI does the knowing, Kkuk does the organising, and you do the meeting."

### 녹화 팁
- 미리 한 번 돌려서 AI 답변을 받아 두면, 녹화 때 기다리는 시간을 편집으로 자를 수 있어요.
- **콜드 오픈용 AI Hi 답변을 먼저 받아 두세요.** 영상의 첫 장면이에요. 답변에서 한국어 설명과 영어 첫마디가 한 화면에 보이게 스크롤해 두면 좋아요.
- Today 장면은 예시 참석자(Mina)로 찍으면 바로 "지금 세션"이 보여요. 첫 화면에서 "See it in 10 seconds"를 누르세요.
- 자막(킥 이름표)은 영상 편집 앱(예: CapCut, iMovie)에서 넣으면 돼요. 나머지 문장은 자막 없이 내레이션만으로 충분해요.
- 내레이션은 천천히 읽으면 약 4분이에요. 5분을 넘기면 콜드 오픈과 Today 장면은 살리고 회고(3:20–3:35)를 줄이세요.
- 상대 카드는 제가 만든 예시 링크(아래)를 쓰면 돼요. 실제 친구가 있으면 더 좋고요.
- 예시 상대 카드 (Alex, 다크패턴 연구자, 관련 세션 3개, 한국어 가능). 다른 브라우저나 시크릿 창에서 여세요:
  https://tbtt565.github.io/kkuk-chi/#/c/eyJ2IjoxLCJlIjoiY2hpMjAyNiIsIm4iOiJBbGV4IiwibCI6IkkgZGVzaWduIGNoZWNrb3V0IGZsb3dzIHRoYXQgZG9uJ3QgdHJpY2sgcGVvcGxlIiwiZyI6WyJkYXJrIHBhdHRlcm5zIiwiZS1jb21tZXJjZSIsImRlc2lnbiBldGhpY3MiXSwiYSI6Im15IGF1ZGl0IG9mIDIwMCBzaG9wcGluZyBhcHBzIiwiayI6InBzeWNob2xvZ2lzdHMgd2hvIG1vZGVsIGhvdyBwZW9wbGUgY2hvb3NlIiwieiI6WyJFbmdsaXNoIiwi7ZWc6rWt7Ja0IiwiRGV1dHNjaCJdLCJpIjoiNGx2bS5iOC43ZW8ifQ
