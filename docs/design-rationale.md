# Design rationale: the research behind Kkuk for CHI

Kkuk for CHI is a design argument as much as an app: **a person's own AI can be a medium for self-presentation and first contact, without any server knowing who they are.** This note records the reasoning, so the design can be criticised and tested.

## 1. The problem, in psychological terms

A large conference asks two hard things of an attendee.

1. **Choose** among up to 27 parallel sessions, several times a day. Large option sets can make choosing harder and less satisfying (Iyengar & Lepper, 2000), and what people fear is the regret of a wrong pick (Zeelenberg, 1999).
2. **Approach strangers.** People expect conversations with strangers to go worse than they do (Epley & Schroeder, 2014). After a conversation they underestimate how much the other person liked them, and the gap is wider for shy people (Boothby et al., 2018). The barrier is the moment before, not the conversation.

Both are prediction errors. Kkuk's features are small interventions on those predictions.

## 2. From finding to feature

| Feature | Mechanism it relies on | Source |
| --- | --- | --- |
| **AI Hi**: your AI reads their card and briefs you before you meet | Reducing uncertainty before first contact makes approach easier and liking more likely | Berger & Calabrese 1975; Epley & Schroeder 2014 |
| **Hi check**: guess (1 to 5), meet, record how it went | Personal feedback on one's own misprediction; makes the liking gap visible to its owner | Boothby et al. 2018 |
| **All cards AI-written, and labelled** | The replicant effect: distrust of AI-written profiles appears only when AI and human profiles are believed to be mixed | Jakesch et al. 2019 |
| **Openers to say, not messages to send** | AI suggestions improve tone and closeness, but suspected AI use is penalised. The AI's part ends before the conversation starts | Hohenstein et al. 2023; Hancock et al. 2020 |
| **"What you share" before anything else; "Ask me about"** | Perceived similarity attracts; question-asking increases liking | Montoya et al. 2008; Huang et al. 2017 |
| **One session per slot; five shown first; the regret question** | Smaller choice sets; anticipated regret as the decision cue | Iyengar & Lepper 2000; Zeelenberg 1999 |
| **Wildcard and bubble meter** | Novel information arrives through weak ties; accuracy-only recommenders narrow exposure, so serendipity must be designed in and shown | Granovetter 1973; Kotkov et al. 2016 |
| **Badge test, receipts, consent that travels with the card** | Contextual integrity: what you told your AI in private should not flow onto a badge unexamined | Nissenbaum 2004 |
| **"Make it work for me" and My language** | The approach barrier is highest for shy, new and second-language attendees, so prompts adapt for them first | Boothby et al. 2018 (shyness moderates the gap) |

## 3. The data science, all on the phone

- **Ranking.** TF-IDF with a light stemmer over session titles, talk titles, keywords and abstracts (`js/search.js`). The top ~12% become "Matches you".
- **Shortlisting.** About 450 sessions are cut to about 90, at most three per time slot, so the schedule prompt fits a free-tier context window and every slot keeps alternatives (`js/ai.js`).
- **Bubble meter.** Each planned session is classed by its match score: at or above the "Matches you" cut (close), below it (a stretch), or zero overlap or flagged by the AI as the wildcard (outside) (`js/insight.js`).
- **In common.** Token overlap between two cards' tags, the intersection of two plans, and shared languages beyond English (`js/card.js`).
- **Badge test.** Pattern rules for contact details, identifiers, confidential work and sensitive personal categories, graded high or check. Advisory only (`js/guard.js`).
- **No central model.** Matching between two people is done one side at a time, by each person's own AI. There is no dataset of attendees to train on, leak or bias.

## 4. What would count as evidence

Nothing above has been tested on Kkuk itself. A first study could be run at a conference or a departmental mixer.

**Question.** When two people's own AIs introduce them, does the first conversation get easier, and for whom?

**Design.** Pairs of strangers, randomly assigned:

| Condition | What each person gets |
| --- | --- |
| A. Badge | Name only |
| B. Cards | Each other's cards and "what you share" |
| C. AI Hi | Cards, plus a brief and openers from their own AI |
| D. AI Hi, undisclosed | As C, but the partner is not told an AI helped (tests the replicant effect in person) |

**Hypotheses.**

- H1. Approach anxiety before the conversation is lower in C than in A and B.
- H2. The liking gap (partner's actual liking minus one's own estimate) is smaller in C.
- H3. The benefit in H1 and H2 is larger for people high in social anxiety, first-time attendees and second-language speakers.
- H4. Perceived authenticity of the partner is lower in D than in C once AI use is revealed.

**Measures.** Pre-conversation approach anxiety; post-conversation liking and estimated liking; conversation depth; perceived authenticity; whether the pair contacts each other within two weeks.

**Analysis.** Dyadic data, so actor-partner interdependence models or mixed models with pair as a random effect. Text measures: embedding similarity between two cards, and between the AI's brief and what the pair report talking about, as predictors of conversation quality.

## 5. Limits and risks

- **Idealised self-presentation.** AI-written cards may flatter (Walther, 1996). The intro prompt forbids invented achievements and the card is short, but this is not verified.
- **Homophily.** Showing similarity first may steer people toward people like them. The wildcard exists for sessions; there is no wildcard for people yet.
- **Scripted openers.** Even "things to say" can sound rehearsed. Whether partners notice is an empirical question (H4).
- **Persuasion.** Finding common ground is also a compliance technique (Burger et al., 2004). In a conference the stakes are low. In sales they are not, and any use there would need rules against manufactured similarity and pressure.
- **Self-report.** The Hi check is one person's private rating, not a measure of the partner's liking. It shows a misprediction of experience, which is related to, but not the same as, the liking gap.

## References

- Berger, C. R., & Calabrese, R. J. (1975). Some explorations in initial interaction and beyond. *Human Communication Research, 1*(2).
- Boothby, E. J., Cooney, G., Sandstrom, G. M., & Clark, M. S. (2018). The liking gap in conversations: Do people like us more than we think? *Psychological Science, 29*(11).
- Burger, J. M., Messian, N., Patel, S., del Prado, A., & Anderson, C. (2004). What a coincidence! The effects of incidental similarity on compliance. *Personality and Social Psychology Bulletin, 30*(1).
- Epley, N., & Schroeder, J. (2014). Mistakenly seeking solitude. *Journal of Experimental Psychology: General, 143*(5).
- Granovetter, M. S. (1973). The strength of weak ties. *American Journal of Sociology, 78*(6).
- Hancock, J. T., Naaman, M., & Levy, K. (2020). AI-mediated communication: Definition, research agenda, and ethical considerations. *Journal of Computer-Mediated Communication, 25*(1).
- Hohenstein, J., et al. (2023). Artificial intelligence in communication impacts language and social relationships. *Scientific Reports, 13*.
- Huang, K., Yeomans, M., Brooks, A. W., Minson, J., & Gino, F. (2017). It doesn't hurt to ask: Question-asking increases liking. *Journal of Personality and Social Psychology, 113*(3).
- Iyengar, S. S., & Lepper, M. R. (2000). When choice is demotivating. *Journal of Personality and Social Psychology, 79*(6).
- Jakesch, M., French, M., Ma, X., Hancock, J. T., & Naaman, M. (2019). AI-mediated communication: How the perception that profile text was written by AI affects trustworthiness. *CHI '19*.
- Kotkov, D., Wang, S., & Veijalainen, J. (2016). A survey of serendipity in recommender systems. *Knowledge-Based Systems, 111*.
- Montoya, R. M., Horton, R. S., & Kirchner, J. (2008). Is actual similarity necessary for attraction? A meta-analysis of actual and perceived similarity. *Journal of Social and Personal Relationships, 25*(6).
- Nissenbaum, H. (2004). Privacy as contextual integrity. *Washington Law Review, 79*(1).
- Walther, J. B. (1996). Computer-mediated communication: Impersonal, interpersonal, and hyperpersonal interaction. *Communication Research, 23*(1).
- Zeelenberg, M. (1999). Anticipated regret, expected feedback and behavioral decision making. *Journal of Behavioral Decision Making, 12*(2).
