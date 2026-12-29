# Question bank

## Process
1. List the topics of the subject from a real syllabus. I approve the list.
2. Draft in batches of 20, in our own words.
3. Verify every fact against a textbook or official documentation. Flag anything unsure.
4. I review. Only `"status": "approved"` questions are imported as visible.

## Format (content/dbms/normalization.json)
```json
[
  {
    "id": "dbms-norm-001",
    "subject": "DBMS",
    "topic": "Normalization",
    "difficulty": "easy",
    "important": true,
    "question": "What makes a table satisfy second normal form?",
    "modelAnswer": "It is in first normal form, and no non-prime attribute depends on only part of any candidate key.",
    "keyPoints": [
      {"id": "k1", "text": "Table is already in 1NF"},
      {"id": "k2", "text": "No partial dependency of non-prime attributes on a candidate key"}
    ],
    "followUps": [
      {"keyPoint": "k2", "question": "Can a table with a single-column candidate key have a partial dependency?", "answer": "No. A single column has no proper part to depend on."}
    ],
    "source": "original",
    "status": "draft"
  }
]
```

## Rules
- `style` (optional): "recall" (default), "scenario", "tricky" or "code". `code` holds a snippet shown on screen (at most 1000 characters) and is required for "code". The question text must not rely on the snippet being read aloud. Run SQL snippets before trusting the answer.
- Unique, stable ids. 2 to 5 key points per question.
- No copying from websites, books or "frequently asked" lists without a licence that allows it.
- Never claim a company asked a question without evidence.
