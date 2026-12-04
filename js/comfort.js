// "Make it work for me": optional needs that shape every prompt Kkuk writes.
// They stay on this phone and only travel inside prompts you choose to copy (the receipt says so).
// Your AI does the adapting; Kkuk just asks it to.

export const COMFORT = {
  smalltalk: {
    label: 'Small talk is hard for me',
    plan: 'Small talk is hard for me: prefer sessions with structured ways to meet people (meet-ups, panels with Q&A, posters) over open receptions.',
    meet: 'Small talk is hard for me. Give low-pressure openers anchored in their work or a session we share, and one graceful way to end the chat.',
  },
  english: {
    label: 'English isn’t my first language',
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
    plan: 'This is my first CHI: include the opening keynote, at least one newcomer-friendly meet-up or mentoring session, and explain any jargon in the reasons.',
    meet: 'This is my first CHI, so help me sound natural rather than over-prepared.',
  },
};

export function comfortRules(keys = [], kind) {
  return keys.map((k) => COMFORT[k]?.[kind]).filter(Boolean);
}
