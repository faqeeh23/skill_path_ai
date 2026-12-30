import { useLanguage } from "../../../hooks/useLanguage.js";
import { Link } from "react-router";

export default function PathActivationFeedback({ error, className, billingPath = "/dashboard/billing" }) {
  const { t } = useLanguage();
  if (!error) return null;

  return <>
    <p className={className} role="alert">{error.message}</p>
    {error.selected && <Link to="/dashboard/path">{t("Open my learning path", "فتح مساري التعليمي")}</Link>}
    {error.requiresAccess && <Link to={billingPath}>{t("Review learning access", "مراجعة صلاحيات التعلّم")}</Link>}
  </>;
}
