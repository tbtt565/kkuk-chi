// "Make it work for me": optional needs that shape every prompt Kkuk writes.
// They stay on this phone and only travel inside prompts you choose to copy (the receipt says so).
// Your AI does the adapting; Kkuk just asks it to.

export const COMFORT = {
  smalltalk: {
    label: 'Small talk is hard for me',
    card: 'Small talk is hard for me: make "askMeAbout" an easy, specific question people can open with.',
    plan: 'Small talk is hard for me: prefer sessions with structured ways to meet people (meet-ups, panels with Q&A, posters) over open receptions.',
    meet: 'Small talk is hard for me. Give low-pressure openers anchored in their work or a session we share, and one graceful way to end the chat.',
  },
  english: {
    label: 'English isn’t my first language',
    card: 'English is not my first language: use short, simple English.',
    plan: 'English is not my first language: write every reason in short, simple English without idioms.',
    meet: 'English is not my first language. Keep the openers short and simple, with no idioms or slang.',
    recap: 'Write in short, simple English without idioms.',
  },
  breaks: {
    label: 'I need regular breaks',
    plan: 'I need regular breaks and quiet time: never plan more than two sessions back to back, and keep one slot free every half day.',
  },
  first: {
    label: 'It’s my first CHI',
    card: 'It is my first CHI: you may say so, so people feel free to approach me.',
    plan: 'This is my first CHI: include the opening keynote, at least one newcomer-friendly meet-up or mentoring session, and explain any jargon in the reasons.',
    meet: 'This is my first CHI, so help me sound natural rather than over-prepared.',
  },
};

// Your AI speaks your language even though Kkuk's screens are in English.
export const LANGUAGES = ['English', '한국어', '日本語', '中文', 'Español', 'Français', 'Deutsch', 'Português', 'Italiano', 'Nederlands', 'Polski', 'Türkçe', 'العربية', 'हिन्दी', 'বাংলা', 'Bahasa Indonesia', 'Tiếng Việt', 'ไทย', 'Русский', 'Українська', 'Svenska', 'Suomi', 'עברית', 'Ελληνικά'];

function langRules(lang, kind) {
  if (!lang || lang === 'English') return [];
  return (
    {
      card: [`Write the card itself in English (everyone at CHI reads it), and include ${lang} in "languages".`],
      plan: [`Write every "why" and the "note" in ${lang}. Keep session ids exactly as given.`],
      meet: [`Write your analysis in ${lang}. Write each opener in English, the way I would say it out loud, with a ${lang} translation and a one-line tip under it.`],
      recap: [`Write everything in ${lang}, then give the 5 recap lines again in English so I can post them.`],
    }[kind] || []
  );
}

export function comfortRules(keys = [], kind, lang = '') {
  return [...keys.map((k) => COMFORT[k]?.[kind]).filter(Boolean), ...langRules(lang, kind)];
}
