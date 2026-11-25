"use client";

import { useEffect } from "react";

/**
 * Records that the customer opened the link. Done from the browser (not the
 * server render) so WhatsApp's link-preview bot does not count as a view.
 */
export function ViewPing({ token }: { token: string }) {
  useEffect(() => {
    const key = `genius:viewed:${token}`;
    if (sessionStorage.getItem(key)) return;
    const t = setTimeout(() => {
      void fetch(`/api/q/${token}/view`, { method: "POST", keepalive: true }).then(() => sessionStorage.setItem(key, "1"));
    }, 1500);
    return () => clearTimeout(t);
  }, [token]);
  return null;
}
