import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useState } from "react";
import { siTypescript, siMysql, siHtml5, siCss3 } from "simple-icons";
import { technologyIcon } from "./technologyIcons";

const vectorFallbacks = { typescript: siTypescript, mysql: siMysql, html: siHtml5, css: siCss3 };

function TechnologyImage({ url, fallback }) {
  const [failed, setFailed] = useState(false);
  return failed ? fallback : <img className="technology-logo" src={url} alt="" loading="lazy" width="24" height="24" onError={() => setFailed(true)} />;
}

export default function TechnologyMark({ technology, iconUrl, name, size = "md" }) {
  const matched = technologyIcon(technology);
  const brand = matched.key === "code" && name ? technologyIcon(name) : matched;
  const vector = vectorFallbacks[brand.key];
  const fallback = vector
    ? <svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true">
        <path d={vector.path} fill={"#" + vector.hex} />
      </svg>
    : <FontAwesomeIcon icon={brand.icon} />;
  const automatic = brand.url && !vector ? <TechnologyImage key={brand.url} url={brand.url} fallback={fallback} /> : fallback;
  const custom = /^https:\/\//i.test(iconUrl ?? "") && iconUrl !== brand.url;

  return (
    <span className={`sp-tech-mark tech-${brand.key} size-${size}`} title={name ?? brand.name} aria-hidden="true">
      {custom ? <TechnologyImage key={iconUrl} url={iconUrl} fallback={automatic} /> : automatic}
    </span>
  );
}

export function TechnologyStrip({ technologies: values }) {
  const unique = new Map();
  for (const value of values) {
    if (typeof value === "string") {
      const { key, name } = technologyIcon(value);
      unique.set(key, { technology: key, name });
    } else {
      unique.set(value.id, { technology: value.catalog_key ?? value.slug, name: value.name, iconUrl: value.icon_url });
    }
  }

  return (
    <div className="sp-technology-strip" aria-label="Technologies in this curriculum">
      {Array.from(unique, ([key, props]) => (
        <span className="sp-technology-item" key={key}>
          <TechnologyMark {...props} size="sm" />
          <span>{props.name}</span>
        </span>
      ))}
    </div>
  );
}
