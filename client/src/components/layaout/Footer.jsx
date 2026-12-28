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
  return (
    <footer className="site-footer pf-footer">
      <div className="pf-inner">
        <div className="pf-main">
          <div className="pf-brand-block"><Link className="pf-brand" to="/" aria-label="SkillPath AI home"><BrandLogo /></Link><p>Career-focused learning, shaped by your progress.</p></div>
          {groups.map((group) => (
            <section className="pf-link-group" key={group.title}>
              <h3>{group.title}</h3>
              <ul>
                {group.links.map(([label, to]) => (
                  <li key={label}>
                    <Link to={to}>{label}</Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <div className="pf-bottom">
          <p>
            © {new Date().getFullYear()} SkillPath AI. All rights reserved.
          </p>
          <a href="#main-content">Back to top ↑</a>
        </div>
      </div>
    </footer>
  );
}
