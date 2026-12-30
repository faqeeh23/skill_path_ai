export function videoTime(seconds) {
  const total = Math.floor(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export function lessonReason(reason, t) {
  if (reason.startsWith("Build evidence for an unassessed")) return t(reason, "سيساعدك هذا الدرس على اكتساب مهارة مطلوبة لم تُقيّم بعد.");
  if (reason.startsWith("Practice a skill below")) return t(reason, "اخترنا درسًا يناسب مستواك الحالي لتتدرّب على مهارة لم تبلغ هدفها بعد.");
  if (reason.startsWith("Optional review")) return t(reason, "مراجعة اختيارية، فقد بلغت بالفعل المستوى المطلوب لهذه المهارة.");
  if (reason.startsWith("Practice this skill again")) return t(reason, "تدرّب مجددًا على هذه المهارة لأن مستواك الأخير دون الهدف المطلوب.");
  if (reason.startsWith("Try another explanation")) return t(reason, "جرّب شرحًا آخر بعد الاختبار.");
  if (reason.startsWith("Checkpoint evidence")) return t(reason, "تشير نتائج الاختبار إلى حاجتك لمزيد من التدريب.");
  return reason;
}

const steps = (t) => ({
  select_path: {
    title: t("Choose your learning path", "اختر مسارك التعليمي"),
    detail: t("Compare paths and choose the skills you want to learn.", "قارن المسارات واختر المهارات التي تريد تعلّمها."),
    action: t("Explore paths", "استكشاف المسارات"),
  },
  placement: {
    title: t("Find your starting point", "حدّد نقطة البداية"),
    detail: t("A placement quiz helps us choose your first lessons. You can check the time limit before you start.", "يساعدنا اختبار تحديد المستوى على اختيار دروسك الأولى. يمكنك الاطلاع على المدة قبل البدء."),
    action: t("View placement quiz", "عرض اختبار تحديد المستوى"),
  },
  missing_placement: {
    detail: t("Your path is saved. Check back here for the placement quiz.", "حفظنا مسارك. عد لاحقًا للاطلاع على اختبار تحديد المستوى."),
    action: t("View quizzes", "عرض الاختبارات"),
  },
  missing_curriculum: {
    detail: t("Your progress is saved. Check your path for new lessons as they become available.", "حفظنا تقدمك. راجع مسارك للاطلاع على الدروس الجديدة عند توفرها."),
    action: t("View roadmap", "عرض خريطة المسار"),
  },
  checkpoint: {
    title: t("Ready for a skill quiz?", "هل أنت مستعد لاختبار مهارة؟"),
    detail: t("You’ve finished your required lessons. Take a quiz to see which skills need more practice.", "أكملت الدروس المطلوبة. اختبر نفسك لتعرف المهارات التي تحتاج إلى مزيد من التدريب."),
    action: t("View skill quiz", "عرض اختبار المهارة"),
  },
  project: {
    detail: t("Your skills meet the targets for this path. Submit or revise your project idea for instructor review.", "بلغت المستوى المطلوب في هذا المسار. قدّم فكرة مشروعك أو عدّلها ليراجعها المدرّس."),
    action: t("Open project idea", "فتح فكرة المشروع"),
  },
  complete: {
    detail: t("You’ve met the requirements for this path. See your completed lessons and progress.", "استوفيت متطلبات هذا المسار. اطّلع على دروسك المكتملة وتقدّمك."),
    action: t("View progress", "عرض التقدم"),
  },
});

export function learningStep(journey, lesson, t = (english) => english) {
  if (journey.resume_href?.startsWith("/dashboard/assessment?attempt=")) {
    return {
      title: t("Your quiz is in progress", "لديك اختبار جارٍ"),
      detail: t("The timer is still running. Return to your saved answers before time runs out.", "ما زال المؤقت يعمل. عد إلى إجاباتك المحفوظة قبل انتهاء الوقت."),
      action: t("Resume quiz", "متابعة الاختبار"),
      href: journey.resume_href,
    };
  }
  if (journey.lesson_id) {
    const current = lesson?.id === journey.lesson_id ? lesson : null;
    const resume = current?.resume_at > 0 && (!current.duration_seconds || current.resume_at < current.duration_seconds);
    const duration = current?.duration_seconds > 0 ? ` · ${videoTime(current.duration_seconds)}` : "";
    const practice = (current?.source ?? journey.lesson_source) === "remedial";
    return {
      label: (practice ? t("Extra practice", "تدريب إضافي") : t("Next lesson", "الدرس التالي")) + duration,
      title: current?.title ?? journey.lesson_title ?? journey.title,
      detail: practice
        ? t("Practice the skills you missed on your last quiz.", "تدرّب على المهارات التي أخطأت فيها في اختبارك الأخير.")
        : t("Watch the video at your own pace. Your place is saved as you go.", "شاهد الفيديو بالسرعة التي تناسبك. نحفظ موضعك أثناء المشاهدة."),
      action: resume ? t(`Resume at ${videoTime(current.resume_at)}`, `متابعة من ${videoTime(current.resume_at)}`) : t("Open lesson", "فتح الدرس"),
      href: journey.href,
      isLesson: true,
    };
  }
  return {
    title: t(journey.title, {
      missing_placement: "اختبار تحديد المستوى غير متاح بعد",
      missing_curriculum: "دروس هذا المسار غير جاهزة بعد",
      project: "اقترح فكرة مشروع",
      complete: "اكتمل المسار التعليمي",
      learning: "راجع تقدّمك",
    }[journey.step]),
    detail: journey.step === "learning" ? t(journey.detail, "لا توجد دروس مطلوبة حاليًا. راجع المهارات والاختبارات أو فكرة مشروعك.") : journey.detail,
    action: t("View skills", "عرض المهارات"),
    href: journey.href,
    ...steps(t)[journey.step],
  };
}
