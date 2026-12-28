// The assigned plan is the only source of lesson order. Do not infer it from IDs
// or the catalog. Optional review remains discoverable but is skipped by Next.
export function lessonPlaylist(plan, lessonId, currentCompleted = false) {
  const enrollment = plan?.enrollments?.find(
    (item) => String(item.id) === String(plan.focus_enrollment_id) && item.status === "active",
  );
  const empty = { items: [], currentIndex: -1, previous: null, next: null, completed: 0, title: "" };
  if (!enrollment || !Array.isArray(plan.lessons)) return empty;

  const info = new Map();
  for (const outcome of plan.roadmap ?? []) {
    for (const lesson of outcome.lessons ?? []) {
      info.set(String(lesson.id), { skill: outcome.name, ...lesson });
    }
  }
  const seen = new Set();
  const items = [...plan.lessons]
    .filter((item) => item.lesson && /^[1-9]\d*$/.test(String(item.lesson_id)) &&
      String(item.lesson.id) === String(item.lesson_id))
    .sort((a,b) => (Number(a.sequence) - Number(b.sequence)) || (Number(a.id) - Number(b.id)))
    .filter((item) => {
      const id = String(item.lesson_id);
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    })
    .map((item) => {
      const extra = info.get(String(item.lesson_id));
      return {
        id: item.lesson_id,
        title: item.lesson.title,
        duration: item.lesson.duration_seconds,
        skill: extra?.skill,
        completed: Boolean(item.completed_at || (String(item.lesson_id) === String(lessonId) && currentCompleted)),
        optionalReview: Boolean(extra?.optional_review),
        access: extra?.access,
      };
    });
  const currentIndex = items.findIndex((item) => String(item.id) === String(lessonId));
  const previous = currentIndex >= 0 ? items.slice(0, currentIndex).reverse().find(item => !item.optionalReview) ?? null : null;
  const next = currentIndex >= 0 ? items.slice(currentIndex + 1).find(item => !item.optionalReview) ?? null : null;
  return { items, currentIndex, previous, next, completed: items.filter(item => item.completed).length, title: enrollment.path?.title ?? "" };
}
export function lessonHref(item) {
  return "/dashboard/lessons/" + encodeURIComponent(item.id);
}
