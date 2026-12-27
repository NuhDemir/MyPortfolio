import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { axiosClient } from "@core";
import { trackEvent } from "@core/analytics/analyticsClient.js";

/** Bulunamayan adres için taşınma kaydına bakar; yoksa 404 olarak raporlar. */
export const useMissingPage = (missing) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [checked, setChecked] = useState("");

  useEffect(() => {
    if (!missing) return undefined;
    let alive = true;
    axiosClient
      .get("/site/redirect", { params: { path: pathname } })
      .then(({ data }) => {
        if (!alive || !data.to) return;
        if (data.to.startsWith("/")) navigate(data.to, { replace: true });
        else window.location.replace(data.to);
      })
      .catch(() => {
        if (!alive) return;
        setChecked(pathname);
        trackEvent("not_found", { path: pathname });
      });
    return () => {
      alive = false;
    };
  }, [missing, pathname, navigate]);

  return missing && checked === pathname;
};
