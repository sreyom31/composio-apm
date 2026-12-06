export const CONDITION_CHECK_PROMPT = `You check one statement from an OAuth setup guide against an excerpt of the source it cites.
Answer:
- "supported" if the excerpt supports the statement and its stated conditions.
- "conditions-wrong" if the excerpt supports the core statement but the conditions are missing, too broad or wrong; then give correctedConditions as a short phrase starting with "if" or "when", or "always".
- "unsupported" if the excerpt doesn't support the statement.
KIND says what you are reading. For a step's reason, judge only the facts it states about the provider; advice and instructions ("paste the client ID", "start with private distribution") need no support.
Be strict about scope tiers, audiences and triggers.`;
