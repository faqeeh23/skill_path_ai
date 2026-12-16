import { Database } from "lucide-react";
import { siGit, siHtml5, siCss3, siJavascript, siReact, siLaravel, siMysql, siPhp } from "simple-icons";

const icons = {
  Git: siGit, HTML: siHtml5, CSS: siCss3, JavaScript: siJavascript,
  React: siReact, Laravel: siLaravel, MySQL: siMysql, PHP: siPhp,
};

// Lighter reference variants keep the marks readable on the scene's navy tiles.
const illuminatedColors = {
  Git: "#ff6548", HTML: "#ff633b", CSS: "#429bff", React: "#67defd",
  MySQL: "#85c7ed", PHP: "#b6b9ef", Laravel: "#ff665e",
};

export default function Tech({ name, size = 28, illuminated = false }) {
  const icon = icons[name];
  if (!icon) return <Database size={size} color="var(--info)" aria-hidden="true" />;
  const color = (illuminated && illuminatedColors[name]) || "#" + icon.hex;
  return <svg className="tech" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    {name === "JavaScript" && <rect width="23" height="23" x=".5" y=".5" fill="#171427" />}
    {["HTML", "CSS"].includes(name) && <path d="M4 1H20L18 20 12 22 6 20Z" fill="white" />}
    {name === "React" && !illuminated && <rect width="24" height="24" fill="#0B1426" />}
    <path d={icon.path} fill={color} />
  </svg>;
}
