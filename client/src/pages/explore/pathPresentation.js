export function rootSkills(path) {
  return (path.skill_tree ?? path.skills).filter((skill) => skill.parent_id === null);
}

export function pathIcon(path) {
  return rootSkills(path).find((skill) => skill.icon_url)?.icon_url
    ?? path.career_goal.library_icons?.[0]?.url
    ?? path.career_goal.icon_url;
}

function rootFor(skill, hierarchy) {
  let root = hierarchy.get(skill.id) ?? skill;
  const visited = new Set([root.id]);
  while (hierarchy.has(root.parent_id) && !visited.has(root.parent_id)) {
    root = hierarchy.get(root.parent_id);
    visited.add(root.id);
  }
  return root;
}

export function roadmapModules(path) {
  const curriculum = (path.curriculum ?? []).filter(({ skills }) => skills.length > 0);
  const scheduled = new Set(curriculum.flatMap(({ skills }) => skills.map(({ id }) => id)));
  const hierarchy = new Map((path.skill_tree ?? path.skills).map((skill) => [skill.id, skill]));
  const groups = new Map();

  for (const skill of path.skills) {
    if (scheduled.has(skill.id)) continue;

    const root = rootFor(skill, hierarchy);

    if (!groups.has(root.id)) groups.set(root.id, { title: root.name, skills: [] });
    groups.get(root.id).skills.push(skill);
  }

  return [...curriculum, ...groups.values()].map((module) => {
    const roots = new Map();
    for (const skill of module.skills) {
      const root = rootFor(skill, hierarchy);
      roots.set(root.id, root);
    }
    return { ...module, roots: [...roots.values()].slice(0, 3) };
  });
}
