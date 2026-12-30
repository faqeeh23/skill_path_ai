import { useLanguage } from "../../hooks/useLanguage";
import { useId, useState } from "react";
import { motion } from "motion/react";
import useReducedMotion from "../../hooks/useReducedMotion";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCheck } from "@fortawesome/free-solid-svg-icons";

function PricingCard({ plan, animate }) {
  return (
    <motion.article
      className={`price-plan${plan.featured ? " price-plan--pro" : ""}`}
      aria-labelledby={`price-${plan.id}`}
      initial={animate ? { opacity: 0, y: 12 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: animate ? 0.22 : 0, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="price-plan-heading">
        <h2 id={`price-${plan.id}`}>{plan.name}</h2>
        <p className="price-plan-amount">{plan.price}<span>{plan.period}</span></p>
        <p className="price-plan-description">{plan.description}</p>
      </div>
      <div className="price-plan-content">
        <ul>{plan.features.map((feature) => (
          <li key={feature}><FontAwesomeIcon icon={faCheck} aria-hidden="true" /><span>{feature}</span></li>
        ))}</ul>
        <div className="price-plan-action">{plan.action}<p>{plan.note}</p></div>
      </div>
    </motion.article>
  );
}

export function PricingSection({ plans }) {
  const { t } = useLanguage();
  const [selection, setSelection] = useState("all");
  const name = useId();
  const reduced = useReducedMotion();
  const options = [{ id: "all", name: t("Both plans", "الخطتان") }, ...plans];
  const visible = selection === "all" ? plans : plans.filter(({ id }) => id === selection);

  return (
    <section className="price-showcase" id="compare-plans" aria-label={t("Compare plans", "مقارنة الخطط")}>
      <fieldset className="price-plan-switch">
        <legend className="price-sr-only">{t("Plans to display", "الخطط المعروضة")}</legend>
        {options.map(({ id, name: label }) => (
          <label key={id}>
            <input className="price-sr-only" type="radio" name={name} checked={id === selection} onChange={() => setSelection(id)} />
            <span>{label}</span>
          </label>
        ))}
      </fieldset>
      <div className="price-plans" data-single={visible.length === 1}>
        {visible.map((plan) => <PricingCard key={plan.id} plan={plan} animate={!reduced} />)}
      </div>
    </section>
  );
}
