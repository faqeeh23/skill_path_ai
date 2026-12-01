import { useRef } from "react";

export default function useAdminPanelFocus() {
  const opener = useRef(null);

  function remember(element) {
    opener.current = element;
  }

  function restore() {
    const element = opener.current;
    requestAnimationFrame(() => {
      if (element?.isConnected && !element.disabled) element.focus();
      else document.getElementById("workspace-main")?.focus({ preventScroll: true });
    });
  }

  return { remember, restore };
}
