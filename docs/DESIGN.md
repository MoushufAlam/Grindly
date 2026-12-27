# Design guide

- Phone first: design at 360px width, then scale up.
- One main action per screen. Practice and viva screens show only the question, answer box and that action.
- Colours, spacing, radius and fonts are CSS variables. Pages are light by default, with Light, Dark and Device in Settings, in four colours: grey (default), blue, green, amber. With grey, the call is always dark. A new colour must keep AA contrast.
- Base text 16px or more, touch targets 44px or more, WCAG AA contrast, full keyboard use, visible focus.
- Every screen has loading, empty, error and offline states.
- Never lose a typed answer on refresh or failed request.
- Feedback is encouraging and plain. Never shame a wrong answer.
- Screens: landing, sign up, log in, home (continue, revision due, weak topics), topic picker, practice, feedback, viva, viva summary, history, settings, privacy, terms, admin.
- Before building a screen, show me a short text outline and wait for approval.

## Real websites to study
Study how they solve a problem. Never copy logos, text, images, illustrations, questions, code or a distinctive look.

| Site | Study |
|---|---|
| duolingo.com | Short sessions, progress, coming back daily (avoid pressuring children) |
| leetcode.com | Topic and difficulty filters, progress view |
| brilliant.org | One idea per screen, feedback after answering |
| khanacademy.org | Mastery levels and topic maps |
| apps.ankiweb.net | Spaced revision and self-rating |

Before designing a screen: look at two or three of these (ask me for screenshots if you cannot open them), say what you will borrow as an idea and why, then give your own text outline and wait for approval.
