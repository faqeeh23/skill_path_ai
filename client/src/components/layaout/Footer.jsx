import { useLanguage } from "../../hooks/useLanguage";
import BrandLogo from "../ui/BrandLogo";
import { Link } from "react-router";
import "../../styles/Footer.css";

const groups = [
  {
    title: "Explore",
    links: [
      ["Learning paths", "/paths"],
      ["Career goals", "/#goal-input"],
      ["Skill assessments", "/#features"],
      ["Learning tutor", "/#tutor"],
    ],
  },
  {
    title: "SkillPath AI",
    links: [
      ["How it works", "/#how-it-works"],
      ["Plans and availability", "/pricing"],
      ["Service information", "/service-information"],
      ["Privacy information", "/privacy-information"],
      ["Create an account", "/register"],
      ["Sign in", "/login"],
    ],
  },
  {
    title: "Your next step",
    links: [
      ["Your workspace", "/dashboard"],
      ["Find your path", "/paths"],
      ["Account recovery", "/forgot-password"],
    ],
  },
];
export default function Footer() {
  const { t } = useLanguage();
  const labels = {
    "Explore": "استكشف", "Learning paths": "المسارات التعليمية", "Career goals": "الأهداف المهنية",
    "Skill assessments": "تقييم المهارات", "Learning tutor": "المدرّس الذكي", "How it works": "كيف تعمل المنصة؟",
    "Plans and availability": "الخطط المتاحة", "Service information": "معلومات الخدمة", "Privacy information": "معلومات الخصوصية",
    "Create an account": "إنشاء حساب", "Sign in": "تسجيل الدخول", "Your next step": "خطوتك التالية",
    "Your workspace": "مساحة عملك", "Find your path": "اكتشف مسارك", "Account recovery": "استرداد الحساب",
  };
  return (
    <footer className="site-footer pf-footer">
      <div className="pf-inner">
        <div className="pf-main">
          <div className="pf-brand-block"><Link className="pf-brand" to="/" aria-label="SkillPath AI home"><BrandLogo /></Link><p>{t("Career-focused learning, shaped by your progress.", "تعلّم يخدم أهدافك المهنية ويتكيّف مع تقدّمك.")}</p></div>
          {groups.map((group) => (
            <section className="pf-link-group" key={group.title}>
              <h3>{t(group.title, labels[group.title])}</h3>
              <ul>
                {group.links.map(([label, to]) => (
                  <li key={label}>
                    <Link to={to}>{t(label, labels[label])}</Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <div className="pf-bottom">
          <p>
            © {new Date().getFullYear()} SkillPath AI. {t("All rights reserved.", "جميع الحقوق محفوظة.")}
          </p>
          <a href="#main-content">{t("Back to top ↑", "أعلى الصفحة ↑")}</a>
        </div>
      </div>
    </footer>
  );
}
