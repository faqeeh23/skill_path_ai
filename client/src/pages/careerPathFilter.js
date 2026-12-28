import { technologyIcon } from "../components/ui/technologyIcons";

export function filterCareerPaths(paths, goal, query) {
  const search = query.trim().toLowerCase();
  return paths.filter(path => {
    if (goal && String(path.career_goal?.id) !== goal) return false;
    const text = [path.title, path.description, path.career_goal?.name,
      ...(path.technology_keys ?? []), ...(path.technology_keys ?? []).map(key=>technologyIcon(key).name), ...(path.skill_tree ?? path.skills ?? []).map(skill=>skill.name)].join(" ").toLowerCase();
    return !search || text.includes(search);
  });
}

