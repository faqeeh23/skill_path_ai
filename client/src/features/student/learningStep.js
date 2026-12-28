export function videoTime(seconds) {
  const total = Math.floor(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

const steps = {
  select_path: {
    title: "Choose your learning path",
    detail: "Compare paths and choose the skills you want to learn.",
    action: "Explore paths",
  },
  placement: {
    title: "Find your starting point",
    detail: "A placement quiz helps us choose your first lessons. You can check the time limit before you start.",
    action: "View placement quiz",
  },
  missing_placement: {
    detail: "Your path is saved. Check back here for the placement quiz.",
    action: "View quizzes",
  },
  missing_curriculum: {
    detail: "Your progress is saved. Check your path for new lessons as they become available.",
    action: "View roadmap",
  },
  checkpoint: {
    title: "Ready for a skill quiz?",
    detail: "You’ve finished your required lessons. Take a quiz to see which skills need more practice.",
    action: "View skill quiz",
  },
  project: {
    detail: "Your skills meet the targets for this path. Submit or revise your project idea for instructor review.",
    action: "Open project idea",
  },
  complete: {
    detail: "You’ve met the requirements for this path. See your completed lessons and progress.",
    action: "View progress",
  },
};

export function learningStep(journey, lesson) {
  if (journey.resume_href?.startsWith("/dashboard/assessment?attempt=")) {
    return {
      title: "Your quiz is in progress",
      detail: "The timer is still running. Return to your saved answers before time runs out.",
      action: "Resume quiz",
      href: journey.resume_href,
    };
  }
  if (journey.lesson_id) {
    const current = lesson?.id === journey.lesson_id ? lesson : null;
    const resume = current?.resume_at > 0 && (!current.duration_seconds || current.resume_at < current.duration_seconds);
    const duration = current?.duration_seconds > 0 ? ` · ${videoTime(current.duration_seconds)}` : "";
    const practice = (current?.source ?? journey.lesson_source) === "remedial";
    return {
      label: (practice ? "Extra practice" : "Next lesson") + duration,
      title: current?.title ?? journey.lesson_title ?? journey.title,
      detail: practice
        ? "Practice the skills you missed on your last quiz."
        : "Watch the video at your own pace. Your place is saved as you go.",
      action: resume ? `Resume at ${videoTime(current.resume_at)}` : "Open lesson",
      href: journey.href,
      isLesson: true,
    };
  }
  return {
    title: journey.title,
    detail: journey.detail,
    action: "View skills",
    href: journey.href,
    ...steps[journey.step],
  };
}
