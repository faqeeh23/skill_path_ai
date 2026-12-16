export const milestones = [
  { label: "Git", title: "Make the first commit", detail: "Create a repository for your lesson planner.", code: 'git commit -m "Start lesson planner"' },
  { label: "HTML", title: "Structure the lesson", detail: "Give the first lesson a title and a place on the page." },
  { label: "CSS", title: "Design the lesson view", detail: "Arrange the lesson and its progress into a card." },
  { label: "JavaScript", title: "Make the control respond", detail: "Mark the lesson complete and watch its status change." },
  { label: "React", title: "Reuse the lesson card", detail: "One component displays both lessons.", code: "<LessonCard /> × 2" },
  { label: "MySQL", title: "Store a lesson record", detail: "Save the lesson title with a stable ID.", code: "SELECT id, title FROM lessons;" },
  { label: "Laravel", title: "Connect route and response", detail: "The controller sends the stored lesson back to the planner.", code: "LessonController → 200 OK" },
];
