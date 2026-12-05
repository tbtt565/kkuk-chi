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

**Target attendees:** First-time and early-career attendees overwhelmed by 25+ parallel sessions; students and researchers who want to meet people in their niche; anyone who already uses an AI assistant daily. Kkuk comes from the maker's own conference experience: too many parallel sessions, asking an AI from scratch each time to find relevant ones, finding networking hard, and working in a second language.

**Full description (max 500 words):**

A conference app can't run a personal AI for every attendee, and it shouldn't hold what that AI would need to know about you. But most CHI attendees already talk to an AI every day that does know them: ChatGPT, Claude or Gemini, with months of memory. Kkuk for CHI never calls an AI itself. It writes prompts you paste into yours and turns the answers into things you can use. Your personal AI becomes a way to express who you are.

1. Your AI introduces you. The AI that knows you writes your attendee card in your voice: a tagline, interest tags, "ask me about", "I'd love to meet". It becomes a shareable card with a QR code.

2. Your AI plans your week. Up to 27 sessions run at once; Kkuk ranks all ~450 sessions on your phone and shortlists about 90, so the prompt fits any AI. Your AI picks one session per slot, explains each pick, and adds one deliberate wildcard outside your bubble. Clashes appear as one decision: "which would you regret missing more?"

3. AI Hi! Your AIs say hi first. Swap cards by QR or link and Kkuk shows what you share and where you'll both be. One tap copies a prompt with their card (written by their AI) and yours; your AI, which knows you, explains where your work genuinely connects and suggests openers in your voice. Two personal AIs broker an introduction with no server, directory or matching algorithm.

4. Guardrails: bring your own AI, keep your own data. Your AI knows more about you than belongs on a badge. Kkuk runs a badge test on your card, on your phone, for contact details, confidential work and personal sensitive details, and asks rather than blocks. Every prompt and link shows a receipt of exactly what leaves your device. Consent travels with your card: your plan is off by default, you decide whether people may ask their AI about you, and your card expires when you say. Prompts about other people tell the AI not to look them up or remember them.

Language: pick one of 24 languages at the top of any screen. Screens switch, and your AI answers in it too, with English openers plus a translation. Cards stay in English for everyone, show "happy to chat in" and highlight shared languages.

5. Kkuk what you make it to. "Kkuk" (꾹) is the Korean sound of pressing a stamp. Stamp the sessions you attend; afterwards your AI turns them into a recap.

Also: a Today screen (what's on now, your next room, open slots, who you'll see), search, calendar export, offline use, dark mode, and live alerts when a session in your plan changes room or time.

No accounts, cookies, analytics, ads or backend: it is a static site, and everything personal stays in your browser. Your AI does the knowing, Kkuk does the organising, and you do the meeting.

(단어 수 약 490개)

**Third-party libraries, APIs, models, AI tools:**
- CHI programme feed (chidigitalexperience.org), CC BY-NC-SA 4.0, attributed in the app
- QR Code Generator for JavaScript 1.4.4 (Kazuhiko Arase, MIT)
- Space Grotesk font (SIL OFL 1.1)
- No AI model or API is called by the app. Users paste prompts into an AI assistant of their own choice.
- Development: built with help from Claude (Anthropic) as a coding assistant.

**Personal data handling:** Privacy guardrails are a core feature ("bring your own AI, keep your own data"): an on-device badge test checks the AI-written card for contact details, confidential work and personal sensitive details before sharing; every prompt and link shows a receipt of what leaves the device; consent travels with each card (plan off by default, opt-out of AI intros, expiry); prompts that carry another attendee's card tell the AI not to look them up or save them to memory. Beyond that, nothing is collected. No accounts, cookies, analytics or server-side storage. Plan, stamps, card and collected cards are stored in the user's own browser (localStorage) and can be deleted with one button ("Forget everything on this device"). Shared links contain only the card fields the user chose and session ids. The app's only network requests are its own static files (including translations) and the public CHI programme feed.

**Accessibility (optional):** Language: every screen is available in 24 languages (picker at the top, right-to-left layout for Arabic and Hebrew, dates and plurals localised), and your AI answers in the same language, while cards stay readable in English with shared languages highlighted. "Make it work for me" options (small talk is hard for me, English isn't my first language, I need regular breaks, first CHI) shape every prompt: gentler days, low-pressure openers, simple English, jargon explained. Venue accessibility info is linked on every page. The badge test protects attendees from exposing sensitive identity details. Free with any AI's free tier, no account, works offline. Automated audit with axe-core (WCAG 2.1 AA + best practices): 0 violations on every screen, light and dark. Also: semantic landmarks and headings, skip link, focus moved to the page heading on navigation, visible focus rings, aria-pressed toggles, live-region announcements, 44px+ tap targets, prefers-reduced-motion and dark mode supported. Every AI step has a manual alternative (type your interests yourself, browse and kkuk sessions directly).

**LLM / AI components (optional):** Bring-your-own-AI by design: Kkuk generates three kinds of prompts (attendee card, schedule from an on-device shortlist, "AI Hi" introduction (your AIs say hi first), plus a post-conference recap) and parses the replies with a forgiving parser (JSON with smart quotes/trailing commas, or plain lists). No AI runs on our side, so there is no AI cost, no API key, and no attendee data sent to any model by us.

**Functional vs mocked (optional):** For judging: the first screen has "See it in 10 seconds: try an example attendee", a clearly labelled example (card, plan, stamp, two received cards, one of which opts out of AI intros) so every feature can be explored without pasting into an AI. Leaving the example restores the user's own data. Everything is functional against the real CHI 2026 programme and the organisers' sandbox feed (selectable on the About page). Nothing is mocked. Switching to the CHI 2027 feed is a one-line change once it is published; the live-update path already runs against the 2026 and sandbox feeds.

---

## 시연 영상 대본 (약 4분, 얼굴 + 시연 클립, 영어 내레이션)

**이야기의 축: 실화.** 학회에서 직접 겪은 네 가지 어려움(일정 고르기, 매번 AI에게 처음부터 관심 세션 찾게 하기, 네트워킹, 언어 장벽)이 Kkuk의 기능 하나하나가 됐다는 흐름이에요. 사업 데모가 아니라 "내가 필요해서 만든 것"을 보여주는 영상이에요.

노리는 상: **Best for Inclusion & Accessibility.** 그래서 "말 걸기 어려운 사람, 영어가 모국어가 아닌 사람"이 계속 등장해요. 바로 본인이에요.

화면 표기: 🙂 = 얼굴, 📱 = 시연 클립(파일 번호), 🤖 = 직접 찍는 내 AI 답변 화면, 🏷 = 자막(킥 이름표만)

---

### 0:00–0:15 콜드 오픈: 결과부터
🤖 내 AI의 AI Hi 답변(한국어 설명 + 영어 첫마디) → 📱 04 앞부분(Alex 카드)
🏷 **AI Hi! Your AIs say hi first.**

> "Before I met Alex, my AI had already read Alex's card, written by Alex's AI. It told me, in Korean, where our work connects, and gave me one easy sentence to say in English. This is Kkuk for CHI."

(알렉스를 만나기 전에, 내 AI가 알렉스의 AI가 쓴 카드를 이미 읽었어요. 우리 연구가 어디서 만나는지 한국어로 알려주고, 영어로 말할 쉬운 첫마디를 줬어요.)

### 0:15–0:50 실화: 왜 만들었나
🙂 얼굴 (마지막 문장에서 📱 01로 넘어가도 좋아요)

> "Hi, I'm [이름]. I study psychology and data science. Kkuk comes from my own conference trips. Dozens of sessions ran at once, and I kept asking an AI to find the ones that matched my interests, starting from scratch every time. Meeting people was even harder. I didn't know who to talk to or how to start, and doing it all in English made it harder still."

(심리학과 데이터사이언스를 공부해요. Kkuk은 제가 학회에서 겪은 일에서 나왔어요. 수십 개 세션이 동시에 열렸고, 관심 있는 걸 찾으려고 매번 AI에게 처음부터 다시 물어봤어요. 사람을 만나는 건 더 어려웠어요. 누구에게 어떻게 말을 걸지 몰랐고, 그걸 전부 영어로 해야 해서 더 힘들었어요.)

> "Then I realised: the AI I talk to every day already knows my interests. A conference app can't run a personal AI for each of us, and it doesn't need to. Kkuk never calls an AI. It writes the prompts, and my own AI does the knowing."

(그러다 깨달았어요. 매일 대화하는 내 AI는 이미 내 관심사를 알아요. 학회 앱이 모두에게 개인 AI를 돌려줄 순 없지만, 그럴 필요도 없어요. Kkuk은 AI를 직접 부르지 않아요. 프롬프트를 쓰고, 아는 건 내 AI가 해요.)

### 0:50–1:02 내 언어로 (새로 추가, 약 12초)
📱 09 앞 12초 (🌐 → 한국어 → 아랍어)
🏷 **Kkuk speaks your language**

> "So Kkuk speaks my language too. Every screen comes in 24 languages, and my AI answers in mine. Only the cards stay in English, so everyone at CHI can read them."

(그래서 Kkuk도 내 언어로 말해요. 모든 화면이 24개 언어로 나오고, 내 AI도 내 언어로 답해요. 카드만 학회의 모두가 읽을 수 있게 영어로 둬요.)

(이 장면이 들어가서 뒤 시간이 약 12초씩 밀려요. 전체 약 4분 10초, 5분 제한 안이에요.)

### 0:50–1:15 킥 ① 내 AI가 나를 소개
📱 02 → 03 앞부분(배지 테스트 경고 → 이메일 지우고 통과)
🏷 **① Your AI introduces you**

> "First, I tell Kkuk what makes conferences hard for me: small talk, and English as a second language. Every prompt adapts. My AI writes my attendee card in my voice. But it knows more about me than belongs on a badge, so Kkuk's badge test checks the card on my phone and asks before anything personal goes public. It never blocks me: it's my card."

(먼저 나에게 뭐가 어려운지 알려줘요: 스몰토크, 그리고 제2언어인 영어. 모든 프롬프트가 거기에 맞춰져요. 내 AI가 내 목소리로 참석자 카드를 써요. 그런데 AI는 배지에 들어가면 안 될 것까지 알아서, 배지 테스트가 공개 전에 폰에서 확인하고 물어봐요. 막지는 않아요. 내 카드니까요.)

### 1:15–2:15 킥 ② AI Hi (가장 길게)
📱 03 뒷부분(공유 설정, 영수증, QR) → 📱 04 → 🤖 내 AI의 AI Hi 답변
🏷 **② AI Hi! Your AIs say hi first**

> "This is the part I needed most. Sharing is my choice: my plan is off by default, I decide whether people may ask their AI about me, and every share shows a receipt of exactly what leaves my phone."

(제가 가장 필요했던 부분이에요. 공유는 내가 정해요. 일정 공유는 기본으로 꺼져 있고, 내 카드로 AI에게 물어봐도 되는지도 내가 정하고, 공유할 때마다 무엇이 폰을 떠나는지 영수증이 보여요.)

> "We swap cards by QR. Kkuk shows what we share, the sessions we'll both be at, and that we both speak Korean. One tap sends both cards to my AI. The AIs never talk to each other directly: each speaks through the card it wrote. And my AI is told not to look Alex up or remember them."

(QR로 카드를 교환해요. 공통 관심사, 함께 갈 세션, 둘 다 한국어를 한다는 걸 보여줘요. 한 번 누르면 두 카드가 내 AI로 가요. AI끼리 직접 대화하진 않아요. 각자 자기가 쓴 카드로 말해요. 그리고 내 AI는 알렉스를 검색하거나 기억하지 말라는 지시를 받아요.)

> "My AI explains Alex to me in Korean, gives me openers in simple English to say out loud, and even a graceful way to end the chat. For someone like me, that turns 'I can't do this' into 'I can say this one sentence.'"

(내 AI가 한국어로 알렉스를 설명해 주고, 소리 내어 말할 쉬운 영어 첫마디와 자연스럽게 대화를 마무리하는 법까지 줘요. 저 같은 사람에게는 '못 하겠다'가 '이 한 문장은 말할 수 있겠다'로 바뀌어요.)

### 2:15–2:45 킥 ③ 일정
📱 05 (1.2~1.3배속)
🏷 **③ Your AI plans your week**

> "No more starting from scratch. Kkuk ranks all 450 sessions on my phone and hands my AI a shortlist of about 90. It picks one per slot, with a reason, plus one wildcard outside my bubble. When two picks clash, Kkuk asks one question: which would I regret missing more?"

(이제 매번 처음부터 시작하지 않아요. Kkuk이 폰에서 450개 세션을 순위 매기고 90개 정도로 추려 내 AI에게 줘요. AI는 시간대마다 하나씩, 이유와 함께 고르고, 내 관심 밖의 와일드카드 하나도 넣어요. 둘이 겹치면 Kkuk이 하나만 물어요. 어느 쪽을 놓치면 더 후회할까?)

### 2:45–3:15 학회 당일: Today
📱 06
🏷 **On the day**

> "On the day, Kkuk is one screen: what's on now and where, with a stamp when I make it, 꾹. My next room and how long I have. My best match for an open slot. And who I'll run into today, so AI Hi is ready before the coffee break."

(학회 당일엔 화면 하나예요. 지금 무엇이 어디서 열리는지, 도착하면 꾹 도장. 다음 방과 남은 시간. 빈 시간대에 가장 맞는 세션. 그리고 오늘 마주칠 사람. 커피 브레이크 전에 AI Hi가 준비돼 있어요.)

### 3:15–3:30 도장과 회고
📱 08

> "After CHI, my AI turns my stamps into a recap and the threads worth following up."

(학회가 끝나면 내 AI가 도장들을 회고와 후속 연구 거리로 바꿔줘요.)

### 3:30–4:00 마무리
📱 07 → 🙂 얼굴
🏷 **④ Keep your own data**

> "Nothing leaves my phone without a receipt. No account, no tracking, free with any AI, and zero automated accessibility violations in light and dark mode."

(영수증 없이 폰을 떠나는 건 없어요. 계정도 추적도 없고, 어떤 AI의 무료 버전으로도 쓸 수 있고, 자동 접근성 검사에서 라이트·다크 모두 위반 0개예요.)

> "I built the app I wish I'd had at my first conference. It hasn't been tested in a study yet, and I'd love to find out at CHI whether it helps people like me. Your AI does the knowing, Kkuk does the organising, and you do the meeting."

(제가 첫 학회 때 있었으면 했던 앱을 만들었어요. 아직 연구로 검증하진 않았고, 저 같은 사람들에게 도움이 되는지 CHI에서 확인해 보고 싶어요. 아는 건 AI가, 정리는 Kkuk이, 만남은 당신이 해요.)

---

### 찍어야 할 것 체크리스트
- [ ] 🙂 얼굴 A: 0:15–0:50 실화 (약 35초)
- [ ] 🙂 얼굴 B: 마무리 (약 20초)
- [ ] 🤖 내 AI의 AI Hi 답변 화면 녹화 (필수, 10~20초). Alex 예시 링크를 열어 AI Hi 프롬프트를 내 ChatGPT나 Claude에 넣고, 답변이 나오는 걸 녹화해요. 한국어 설명과 영어 첫마디가 한 화면에 보이게 스크롤해 두세요.
- [ ] 📱 01~08 클립: 받은 파일 그대로 쓰면 돼요.

### 녹화와 편집 팁
- "first conference"는 실제로 첫 학회가 아니었다면 "a big conference"로 바꿔 말하세요. 실화 그대로가 가장 좋아요.
- 내레이션은 천천히 읽으면 약 4분이에요. 5분을 넘기면 회고(3:15–3:30)를 빼세요.
- 얼굴 장면은 자연광 있는 책상 앞, 평소 차림이면 충분해요. 휴대폰 세로로 찍어도 되고, 가로로 찍으면 한쪽에 폰 화면 클립을 나란히 두기 좋아요.
- 자막은 킥 이름표 4개와 "On the day"만 넣으세요. 나머지는 말로 충분해요.
- 배경음악은 없거나 아주 작게.

### 그 밖의 팁
- 미리 한 번 돌려서 AI 답변을 받아 두면, 녹화 때 기다리는 시간을 편집으로 자를 수 있어요.
- Today 장면은 예시 참석자(Mina)로 찍으면 바로 "지금 세션"이 보여요. 첫 화면에서 "See it in 10 seconds"를 누르세요.
- 상대 카드는 제가 만든 예시 링크(아래)를 쓰면 돼요. 실제 친구가 있으면 더 좋고요.
- 예시 상대 카드 (Alex, 다크패턴 연구자, 관련 세션 3개, 한국어 가능). 다른 브라우저나 시크릿 창에서 여세요:
  https://tbtt565.github.io/kkuk-chi/#/c/eyJ2IjoxLCJlIjoiY2hpMjAyNiIsIm4iOiJBbGV4IiwibCI6IkkgZGVzaWduIGNoZWNrb3V0IGZsb3dzIHRoYXQgZG9uJ3QgdHJpY2sgcGVvcGxlIiwiZyI6WyJkYXJrIHBhdHRlcm5zIiwiZS1jb21tZXJjZSIsImRlc2lnbiBldGhpY3MiXSwiYSI6Im15IGF1ZGl0IG9mIDIwMCBzaG9wcGluZyBhcHBzIiwiayI6InBzeWNob2xvZ2lzdHMgd2hvIG1vZGVsIGhvdyBwZW9wbGUgY2hvb3NlIiwieiI6WyJFbmdsaXNoIiwi7ZWc6rWt7Ja0IiwiRGV1dHNjaCJdLCJpIjoiNGx2bS5iOC43ZW8ifQ
