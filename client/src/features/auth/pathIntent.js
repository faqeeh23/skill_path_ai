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
