import { faCreditCard } from "@fortawesome/free-solid-svg-icons";
import { Header, Icon } from "../../../components/ui/SharedUi";
import { AdminFeedback } from "../components/AdminData";

export default function Subscriptions() {
  return <>
    <Header title={<><Icon icon={faCreditCard} /> Subscriptions</>}>
      Review subscription and billing availability.
    </Header>
    <AdminFeedback title="Billing is unavailable" icon={faCreditCard}>
      A payment provider hasn’t been configured for SkillPath AI.
    </AdminFeedback>
  </>;
}
