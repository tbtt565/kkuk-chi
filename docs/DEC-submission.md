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

A conference app can't run a personal AI for every attendee, and shouldn't hold what that AI would need to know. But most CHI attendees already talk daily to an AI that knows them. Kkuk for CHI never calls an AI. It writes prompts you paste into yours, and turns the answers into things you can use and show. Your personal AI becomes a way to express who you are.

1. Your AI introduces you. It writes your attendee card in your voice: a tagline, interest tags, "ask me about", "I'd love to meet", shared by QR code.

2. Your AI plans your week. Up to 27 sessions run at once. Kkuk ranks all ~450 sessions on your phone and shortlists about 90. Your AI picks one session per slot, explains each pick, and adds one wildcard outside your bubble; a bubble meter shows how far your plan reaches. Clashes appear as one decision: "which would you regret missing more?"

3. AI Hi! Your AIs say hi first. Swap cards by QR and Kkuk shows what you share and where you'll both be. One tap sends your AI their card (written by their AI) and yours; your AI explains where your work genuinely connects and suggests openers in your voice. Two personal AIs broker an introduction with no server, directory or matching algorithm.

4. Guardrails: bring your own AI, keep your own data. Your AI knows more about you than belongs on a badge. A badge test checks your card, on your phone, for contact details, confidential work and sensitive personal details, and asks rather than blocks. Every prompt and link shows a receipt of what leaves your device. Consent travels with your card: your plan is off by default, you decide whether people may ask their AI about you, and when your card expires. Prompts about others tell the AI not to look them up or remember them.

5. Designed from research. Each choice follows a finding, shown on a "Why it works" page. Every card is AI-written and says so, because AI-written profiles lose trust only when mixed with human ones (Jakesch et al., CHI 2019). People underestimate how well a first conversation went (Boothby et al., 2018), so Hi check asks you to guess before saying hi and record how it went: you see your own gap.

Language: Kkuk's screens are in English, but your AI answers in your language and gives openers in English with a translation; cards point out shared languages.

6. Kkuk what you make it to. "Kkuk" (꾹) is the Korean sound of pressing a stamp. Stamp the sessions you attend; afterwards your AI turns them into a recap.

Also: search, calendar export, offline use, live room-change alerts.

No accounts, cookies, analytics, ads or backend: everything personal stays in your browser. Your AI does the knowing, Kkuk does the organising, and you do the meeting.

(단어 수 약 482개)

**Third-party libraries, APIs, models, AI tools:**
- CHI programme feed (chidigitalexperience.org), CC BY-NC-SA 4.0, attributed in the app
- QR Code Generator for JavaScript 1.4.4 (Kazuhiko Arase, MIT)
- Space Grotesk font (SIL OFL 1.1)
- No AI model or API is called by the app. Users paste prompts into an AI assistant of their own choice.
- Development: built with help from Claude (Anthropic) as a coding assistant.

**Personal data handling:** Privacy guardrails are a core feature ("bring your own AI, keep your own data"): an on-device badge test checks the AI-written card for contact details, confidential work and personal sensitive details before sharing; every prompt and link shows a receipt of what leaves the device; consent travels with each card (plan off by default, opt-out of AI intros, expiry); prompts that carry another attendee's card tell the AI not to look them up or save them to memory. Beyond that, nothing is collected. No accounts, cookies, analytics or server-side storage. Plan, stamps, card and collected cards are stored in the user's own browser (localStorage) and can be deleted with one button ("Forget everything on this device"). Shared links contain only the card fields the user chose and session ids. The app's only network requests are its own static files and the public CHI programme feed.

**Accessibility (optional):** Language: your AI answers in any of 24 languages while cards stay readable in English, with shared languages highlighted. "Make it work for me" options (small talk is hard for me, English isn't my first language, I need regular breaks, first CHI) shape every prompt: gentler days, low-pressure openers, simple English, jargon explained. Hi check (guess how a conversation will go, then record how it went) is built for the people for whom approaching strangers is hardest: research shows shy people underestimate most how well conversations go. Venue accessibility info is linked on every page. The badge test protects attendees from exposing sensitive identity details. Free with any AI's free tier, no account, works offline. Automated audit with axe-core (WCAG 2.1 AA + best practices): 0 violations on every screen, light and dark. Also: semantic landmarks and headings, skip link, focus moved to the page heading on navigation, visible focus rings, aria-pressed toggles, live-region announcements, 44px+ tap targets, prefers-reduced-motion and dark mode supported. Every AI step has a manual alternative (type your interests yourself, browse and kkuk sessions directly).

**LLM / AI components (optional):** Bring-your-own-AI by design: Kkuk generates three kinds of prompts (attendee card, schedule from an on-device shortlist, "AI Hi" introduction (your AIs say hi first), plus a post-conference recap) and parses the replies with a forgiving parser (JSON with smart quotes/trailing commas, or plain lists). No AI runs on our side, so there is no AI cost, no API key, and no attendee data sent to any model by us.

**Functional vs mocked (optional):** For judging: the first screen has "See it in 10 seconds: try an example attendee", a clearly labelled example (card, plan, stamp, two received cards, one of which opts out of AI intros) so every feature can be explored without pasting into an AI. Leaving the example restores the user's own data. Everything is functional against the real CHI 2026 programme and the organisers' sandbox feed (selectable on the About page). Nothing is mocked. Switching to the CHI 2027 feed is a one-line change once it is published; the live-update path already runs against the 2026 and sandbox feeds.

---

## 시연 영상 대본 (약 4분, 영어 내레이션)

노리는 상: **Best for Inclusion & Accessibility** (참신성 점수는 덤으로). 그래서 영상의 무게중심을 "누구나 편하게"와 "개인정보 가드레일"에 둬요.
폰 화면 녹화(아이폰: 제어센터 → 화면 기록)로 찍고, 화면은 실제 앱과 ChatGPT(또는 Claude) 앱을 오가요.

**0:00–0:25 문제 제기** (홈 화면)
"At CHI, up to 27 sessions run at once, and the people who struggle most are the ones who find small talk hard, are new, or work in a second language. A conference app can't run a personal AI for each of us. But most of us already talk to one every day that knows us. Kkuk for CHI is built on that."

**0:25–1:05 1단계: 내 AI가 나를 소개 + 배지 테스트** (Your AI → Claude ↗ 버튼, 프롬프트가 미리 채워진 채 열림 → 답 복사 → Make my card → 배지 테스트 경고 보여주기)
"One tap opens my own AI with the prompt already in. It knows me, so it writes my attendee card in my voice. But my AI knows more about me than belongs on a badge. Kkuk's badge test checks the card on my phone and asks before anything personal goes public. It never blocks me: it's my card."

**1:05–1:50 2단계: 나에게 맞는 일정** (Make it work for me 체크: Small talk is hard / English isn't my first language → 프롬프트 → AI → 붙여넣기 → My plan)
"I tell Kkuk what I need: small talk is hard for me, English isn't my first language, and my language is Korean. My AI plans gentler days, with reasons in simple English, and one wildcard outside my bubble. Where two picks clash, Kkuk asks one question: which would I regret missing more? And the bubble meter shows how much of my week is outside my bubble."

**1:50–3:00 킥: AI Hi + Hi check** (My card의 공유 설정과 영수증 → QR → 상대 카드 열기 → AI Hi → ChatGPT ↗ → 답변: 부담 없는 첫마디 → People 탭에서 Hi check 숫자 누르기)
"Sharing is my choice: my plan is off by default, I decide whether people may ask their AI about me, and my card expires when I say. Every share shows a receipt of exactly what leaves my phone. We swap cards. Then my AI reads their card, written by their AI, and explains it to me in Korean, with low-pressure openers in simple English to say out loud, and a graceful way to end the chat. And Kkuk notices we both speak Korean. It's told not to look them up or remember them. Two personal AIs broker an introduction, with no server and no matching algorithm. Before I say hi, Hi check asks me to guess how it will go. I say two out of five. Afterwards: four. Psychologists call this the liking gap, and shy people have the widest one. Kkuk shows me my own."

**3:00–3:25 도장과 회고** (세션 페이지 → I was here → Plan의 recap)
"When I make it to a session, I press 꾹, a stamp. After CHI, my AI turns my stamps into a recap."

**3:25–3:55 마무리** (Why it works 페이지 스크롤 → About 페이지, 다크 모드)
"Every choice in Kkuk follows a finding from psychology and HCI research, and the app says which. Free with any AI, no account, no tracking, no backend. Works offline, follows live room changes, zero automated accessibility violations in light and dark mode. Your AI does the knowing, Kkuk does the organising, and you do the meeting."

### 녹화 팁
- 미리 한 번 돌려서 AI 답변을 받아 두면, 녹화 때 기다리는 시간을 편집으로 자를 수 있어요.
- 상대 카드는 제가 만든 예시 링크(아래)를 쓰면 돼요. 실제 친구가 있으면 더 좋고요.
- 예시 상대 카드 (Alex, 다크패턴 연구자, 관련 세션 3개 포함). 다른 브라우저나 시크릿 창에서 여세요:
  https://tbtt565.github.io/kkuk-chi/#/c/eyJ2IjoxLCJlIjoiY2hpMjAyNiIsIm4iOiJBbGV4IiwibCI6IkkgZGVzaWduIGNoZWNrb3V0IGZsb3dzIHRoYXQgZG9uJ3QgdHJpY2sgcGVvcGxlIiwiZyI6WyJkYXJrIHBhdHRlcm5zIiwiZS1jb21tZXJjZSIsImRlc2lnbiBldGhpY3MiXSwiYSI6Im15IGF1ZGl0IG9mIDIwMCBzaG9wcGluZyBhcHBzIiwiayI6InBzeWNob2xvZ2lzdHMgd2hvIG1vZGVsIGhvdyBwZW9wbGUgY2hvb3NlIiwiaSI6IjRsdm0uYjguN2VvIn0
