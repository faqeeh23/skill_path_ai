import { Link } from "react-router";
import { Header } from "../../components/ui/SharedUi";
export default function Checkout() {
  return <div className="sp-public sp-narrow"><Header title="Subscriptions">Paid subscriptions are not available yet.</Header>
    <section className="sp-panel"><p>Checkout will be available when billing is connected.</p><Link className="btn btn-primary" to="/paths">Explore learning paths</Link></section>
  </div>;
}
