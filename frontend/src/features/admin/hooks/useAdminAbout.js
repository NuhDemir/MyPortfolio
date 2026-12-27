import { useCallback, useEffect, useMemo, useState } from "react";
import {
  getAboutAdminContent,
  updateAboutAdminContent,
} from "../services/aboutService";
import { trackVersion, untrackVersion } from "@core";
import { showAdminToast } from "../utils/adminToast.js";
import { setDirty } from "../utils/dirtyState.js";
import { describeError } from "../utils/formErrors.js";

const toKeywordsString = (keywords) =>
  Array.isArray(keywords) ? keywords.join(", ") : "";

const createFormDataFromContent = (content) => ({
  badge: content?.header?.badge ?? "",
  title: content?.header?.title ?? "",
  subtitle: content?.header?.subtitle ?? "",
  githubUsername: content?.github?.username ?? "",
  githubProfileUrl: content?.github?.profileUrl ?? "",
  stats: Array.isArray(content?.stats) ? content.stats : [],
  services: Array.isArray(content?.services) ? content.services : [],
  seoTitle: content?.seo?.title ?? "",
  seoDescription: content?.seo?.description ?? "",
  seoKeywords: toKeywordsString(content?.seo?.keywords),
  isActive: Boolean(content?.isActive),
});

const serializeForm = (data) => JSON.stringify(data);

export const useAdminAbout = () => {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [formData, setFormData] = useState(() =>
    createFormDataFromContent({}),
  );
  const [baselineData, setBaselineData] = useState(() =>
    createFormDataFromContent({}),
  );
  const [meta, setMeta] = useState({ updatedAt: null, version: null });
  const [activeTab, setActiveTab] = useState("general");

  const isDirty = useMemo(
    () => serializeForm(formData) !== serializeForm(baselineData),
    [formData, baselineData],
  );

  const fetchAbout = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const content = await getAboutAdminContent();
      const next = createFormDataFromContent(content);
      setFormData(next);
      setBaselineData(next);
      trackVersion("about", content?.updatedAt);
      setMeta({
        updatedAt: content?.updatedAt ?? null,
        version: content?.version ?? content?.revision ?? null,
      });
    } catch (err) {
      setError(err?.message || "Hakkımda içeriği getirilirken bir hata oluştu.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAbout(); }, [fetchAbout]);
  useEffect(() => () => untrackVersion("about"), []);
  useEffect(() => {
    setDirty("about", isDirty);
    return () => setDirty("about", false);
  }, [isDirty]);

  // Auto-dismiss inline success banner gently
  useEffect(() => {
    if (!successMessage) return undefined;
    const id = window.setTimeout(() => setSuccessMessage(""), 3600);
    return () => window.clearTimeout(id);
  }, [successMessage]);

  const resetChanges = useCallback(() => {
    setFormData(baselineData);
    setError("");
    setSuccessMessage("");
    showAdminToast("Değişiklikler geri alındı.", "info");
  }, [baselineData]);

  const handleInputChange = useCallback((event) => {
    const { name, type, checked, value } = event.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  }, []);

  const setFieldValue = useCallback((name, value) => {
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  }, []);

  const updateService = useCallback((index, field, value) => {
    setFormData((prev) => {
      const updated = [...prev.services];
      updated[index] = { ...updated[index], [field]: value };
      return { ...prev, services: updated };
    });
  }, []);

  const addService = useCallback(() => {
    setFormData((prev) => ({
      ...prev,
      services: [
        ...prev.services,
        { id: `service-${Date.now().toString(36)}`, title: "", problem: "", solution: "", tech: [], links: [] },
      ],
    }));
  }, []);

  const removeService = useCallback((index) => {
    setFormData((prev) => ({
      ...prev,
      services: prev.services.filter((_, i) => i !== index),
    }));
  }, []);

  const moveService = useCallback((fromIndex, toIndex) => {
    setFormData((prev) => {
      if (toIndex < 0 || toIndex >= prev.services.length) return prev;
      const updated = [...prev.services];
      const [moved] = updated.splice(fromIndex, 1);
      updated.splice(toIndex, 0, moved);
      return { ...prev, services: updated };
    });
  }, []);

  const addServiceTech = useCallback((serviceIndex, tech) => {
    if (!tech.trim()) return;
    setFormData((prev) => {
      const updated = [...prev.services];
      const current = updated[serviceIndex]?.tech || [];
      if (current.includes(tech.trim())) return prev;
      updated[serviceIndex] = {
        ...updated[serviceIndex],
        tech: [...current, tech.trim()],
      };
      return { ...prev, services: updated };
    });
  }, []);

  const removeServiceTech = useCallback((serviceIndex, techIndex) => {
    setFormData((prev) => {
      const updated = [...prev.services];
      updated[serviceIndex] = {
        ...updated[serviceIndex],
        tech: updated[serviceIndex].tech.filter((_, i) => i !== techIndex),
      };
      return { ...prev, services: updated };
    });
  }, []);

  const addServiceLink = useCallback((serviceIndex, link) => {
    if (!link.label.trim() || !link.url.trim()) return;
    setFormData((prev) => {
      const updated = [...prev.services];
      updated[serviceIndex] = {
        ...updated[serviceIndex],
        links: [...(updated[serviceIndex].links || []), { label: link.label.trim(), url: link.url.trim() }],
      };
      return { ...prev, services: updated };
    });
  }, []);

  const removeServiceLink = useCallback((serviceIndex, linkIndex) => {
    setFormData((prev) => {
      const updated = [...prev.services];
      updated[serviceIndex] = {
        ...updated[serviceIndex],
        links: updated[serviceIndex].links.filter((_, i) => i !== linkIndex),
      };
      return { ...prev, services: updated };
    });
  }, []);

  const updateStat = useCallback((index, field, value) => {
    setFormData((prev) => {
      const updated = [...prev.stats];
      updated[index] = { ...updated[index], [field]: value };
      return { ...prev, stats: updated };
    });
  }, []);

  const addStat = useCallback(() => {
    setFormData((prev) => ({
      ...prev,
      stats: [...prev.stats, { key: "", label: "", valueSource: "static", staticValue: "" }],
    }));
  }, []);

  const removeStat = useCallback((index) => {
    setFormData((prev) => ({
      ...prev,
      stats: prev.stats.filter((_, i) => i !== index),
    }));
  }, []);

  const moveStat = useCallback((fromIndex, toIndex) => {
    setFormData((prev) => {
      if (toIndex < 0 || toIndex >= prev.stats.length) return prev;
      const updated = [...prev.stats];
      const [moved] = updated.splice(fromIndex, 1);
      updated.splice(toIndex, 0, moved);
      return { ...prev, stats: updated };
    });
  }, []);

  const saveContent = useCallback(async () => {
    setSaving(true);
    setError("");
    setSuccessMessage("");

    try {
      const payload = {
        header: { badge: formData.badge, title: formData.title, subtitle: formData.subtitle },
        github: { username: formData.githubUsername, profileUrl: formData.githubProfileUrl },
        stats: formData.stats,
        services: formData.services,
        seo: {
          title: formData.seoTitle,
          description: formData.seoDescription,
          keywords: formData.seoKeywords.split(",").map((k) => k.trim()).filter(Boolean),
        },
        isActive: Boolean(formData.isActive),
      };
      const updated = await updateAboutAdminContent(payload);
      const next = createFormDataFromContent(updated);
      setFormData(next);
      setBaselineData(next);
      setMeta({
        updatedAt: updated?.updatedAt ?? new Date().toISOString(),
        version: updated?.version ?? updated?.revision ?? null,
      });
      setSuccessMessage("Hakkımda künyesi başarıyla güncellendi.");
      showAdminToast("Hakkımda künyesi kaydedildi.", "success");
    } catch (err) {
      const msg = describeError(err, "Hakkımda içeriği güncellenirken bir hata oluştu.");
      setError(msg);
      showAdminToast(msg, "error");
    } finally {
      setSaving(false);
    }
  }, [formData]);

  const handleSubmit = useCallback(
    async (event) => {
      event?.preventDefault?.();
      await saveContent();
    },
    [saveContent],
  );

  return {
    loading, saving, error, successMessage, formData, activeTab, setActiveTab,
    isDirty, meta, resetChanges, setFieldValue, saveContent,
    handleInputChange, handleSubmit, refresh: fetchAbout,
    updateService, addService, removeService, moveService,
    addServiceTech, removeServiceTech,
    addServiceLink, removeServiceLink,
    updateStat, addStat, removeStat, moveStat,
  };
};

export default useAdminAbout;
