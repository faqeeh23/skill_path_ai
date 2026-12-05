import silhouette from "../../assets/skillPathAI_logo_dark_mode.png";
import "./BrandLogo.css";

export default function BrandLogo({ className = "", inverse = false }) {
  return <span role="img" aria-label="SkillPath AI" translate="no"
    className={`brand-logo${inverse ? " brand-logo--inverse" : ""}${className ? " " + className : ""}`}
    style={{ maskImage: `url(${silhouette})`, WebkitMaskImage: `url(${silhouette})` }} />;
}
