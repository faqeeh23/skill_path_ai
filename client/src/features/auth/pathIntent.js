export function pathIntent(search) {
  const params = new URLSearchParams(search);
  const path = params.get("path");
  const goal = params.get("goal");
  return path && /^[a-z0-9][a-z0-9_-]{0,159}$/i.test(path) && goal && /^[1-9][0-9]{0,15}$/.test(goal)
    ? { path, goal }
    : null;
}

export function withPathIntent(destination, intent) {
  return intent ? `${destination}?${new URLSearchParams(intent)}` : destination;
}

const roleHome = { admin: "/admin", instructor: "/instructor", student: "/dashboard" };

export function afterSignIn(role, from, intent) {
  if (role !== "student") return roleHome[role] ?? "/";
  const path = typeof from?.pathname === "string" ? from.pathname : "";
  if (/^\/dashboard\/explore\/[\w-]+$/.test(path)) return path;
  const query = new URLSearchParams(from?.search);
  const lesson = path.match(/^\/(?:dashboard\/)?lessons\/([1-9]\d*)$/);
  if (lesson) {
    const resume = query.get("resume") === "1" ? "?resume=1" : "";
    const tutor = from.hash === "#lesson-tutor" ? from.hash : "";
    return `/dashboard/lessons/${lesson[1]}${resume}${tutor}`;
  }
  if (path === "/dashboard/assessment" || path === "/dashboard/path") {
    const allowed = path === "/dashboard/assessment" ? ["attempt", "quiz", "skill"] : ["enrollment", "skill"];
    const params = new URLSearchParams();
    for (const key of allowed) {
      if (/^[1-9]\d*$/.test(query.get(key))) {
        params.set(key, query.get(key));
        if (path === "/dashboard/assessment") break;
      }
    }
    return params.size ? `${path}?${params}` : path;
  }
  return intent ? withPathIntent("/dashboard/onboarding", intent) : roleHome.student;
}
