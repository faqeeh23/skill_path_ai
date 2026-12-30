import { useLanguage } from "../../../hooks/useLanguage";
import { useEffect, useRef } from "react";
import { faXmark } from "@fortawesome/free-solid-svg-icons";
import { Icon } from "../../../components/ui/SharedUi";

export default function AdminPanelHeading({ id, title, children, onClose }) {
  const { t } = useLanguage();
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, []);
  return (
    <header className="admin-panel-heading">
      <div>
        <h2 ref={heading} id={id} tabIndex={-1}>{title}</h2>
        {children && <p>{children}</p>}
      </div>
      {onClose && <button type="button" className="btn btn-outline" onClick={onClose}>
        <Icon icon={faXmark} /> {t("Close", "إغلاق")}
      </button>}
    </header>
  );
}
