import TechnologyMark from "./TechnologyMark";

export default function CareerGoalLabel({ goal, className, size = "xs", fallback = null }) {
  const library = goal.library_icons?.filter(({ url }) => url) ?? [];
  const icons = library.length ? library : goal.icon_url
    ? [{ key: goal.slug ?? goal.name, url: goal.icon_url }]
    : [];

  return <span className={className ? `career-goal-label ${className}` : "career-goal-label"}>
    {icons.length ? icons.map(({ key, url }) =>
      <TechnologyMark key={key} technology={key} iconUrl={url} size={size} />,
    ) : fallback}
    <span>{goal.name}</span>
  </span>;
}
