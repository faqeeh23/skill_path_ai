import { useLanguage } from "../hooks/useLanguage";
import { Link } from "react-router";
import TechnologyMark from "../components/ui/TechnologyMark";
import { technologyIcon } from "../components/ui/technologyIcons";
import { ArrowRight } from "lucide-react";

export default function TechnologyRibbon({ catalog }) {
  const { t } = useLanguage();
  const technologies = new Map();
  for (const path of catalog?.paths ?? []) {
    for (const key of [...(path.technology_keys ?? []), ...(path.skill_tree ?? path.skills ?? []).filter(skill=>skill.parent_id == null).map(skill=>skill.catalog_key ?? skill.slug ?? skill.name)]) {
      const brand = technologyIcon(key);
      if (brand.key !== "code" && !technologies.has(brand.key)) technologies.set(brand.key,brand);
    }
  }
  if (!technologies.size) return null;
  return <section className="wrap home-technology-section contentSection" aria-labelledby="technology-ribbon-title">
    <div className="home-section-heading">
      <div><h2 id="technology-ribbon-title">{t("Discover by technology", "استكشف حسب التقنية")}</h2><p>{t("Explore the languages and frameworks in our published learning paths.", "تعرّف إلى اللغات وأطر العمل في المسارات المنشورة.")}</p></div>
      <Link className="home-section-link" to="/paths">{t("Browse catalog", "تصفّح الدليل")} <ArrowRight size={17}/></Link>
    </div>
    <ul className="home-technology-grid">
      {[...technologies.values()].slice(0,12).map(({key,name})=><li key={key}><Link to={"/paths?q="+encodeURIComponent(name)}><TechnologyMark technology={key} size="md"/><span>{name}</span><ArrowRight size={15} aria-hidden="true"/></Link></li>)}
    </ul>
  </section>;
}
