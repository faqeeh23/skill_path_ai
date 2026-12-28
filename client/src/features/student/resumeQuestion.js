export function resumeQuestion(initial, saved) {
  const index = initial.questions.findIndex((question) => String(question.id) === saved);
  if (index >= 0) return index;
  const unanswered = initial.questions.findIndex((question) => initial.draft_answers?.[question.id] == null);
  return unanswered < 0 ? Math.max(0, initial.questions.length - 1) : unanswered;
}
