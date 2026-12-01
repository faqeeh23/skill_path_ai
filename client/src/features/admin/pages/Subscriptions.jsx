import { faCreditCard } from "@fortawesome/free-solid-svg-icons";
import { Header, Icon } from "../../../components/ui/SharedUi";

export default function Subscriptions() {
  return <>
    <Header title={<><Icon icon={faCreditCard} /> Subscriptions</>} />
    <section className="admin-overview-panel">
      <h2>Billing is unavailable</h2>
      <p>SkillPath AI has no configured payment provider or subscription records.</p>
    </section>
  </>;
}
