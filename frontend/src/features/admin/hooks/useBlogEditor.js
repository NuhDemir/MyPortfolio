import { showAdminToast } from "../utils/adminToast.js";
import { useCallback, useMemo, useRef, useState } from "react";
import { trackVersion, untrackVersion } from "@core";
import { useDraftAutosave } from "./useDraftAutosave.js";
import { describeError, showFieldErrors } from "../utils/formErrors.js";
import { optimizeImage } from "../utils/imageTools.js";
import { confirmLeave } from "../utils/dirtyState.js";
import { createBlog, updateBlog } from "../services/blogService";
import {
  blogCategories,
  initialBlogFormState,
  resolveBlogId,
  resolveThumbnailUrl,
  toTagsArray,
  toTagsText,
} from "../utils/blogManagement";

export const useBlogEditor = ({ fetchBlogs, setError, setLoading }) => {
  const [isFormVisible, setIsFormVisible] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(initialBlogFormState);
  const [coverMode, setCoverMode] = useState("file");
  const [coverUrl, setCoverUrl] = useState("");
  const [coverFile, setCoverFile] = useState(null);
  const [coverPreview, setCoverPreview] = useState(null);
  const trackedId = useRef(null);
  const autosave = useDraftAutosave({ key: `blog:${editingId ?? "yeni"}`, active: isFormVisible, data: formData, onRestore: setFormData });

  const categories = useMemo(() => blogCategories, []);

  const cleanupPreview = useCallback(() => {
    if (coverPreview && coverPreview.startsWith("blob:")) {
      URL.revokeObjectURL(coverPreview);
    }
  }, [coverPreview]);

  const resetForm = useCallback(() => {
    if (trackedId.current) untrackVersion(trackedId.current);
    trackedId.current = null;
    setIsFormVisible(false);
    setEditingId(null);
    setFormData(initialBlogFormState);
    setCoverMode("file");
    setCoverUrl("");
    setCoverFile(null);
    cleanupPreview();
    setCoverPreview(null);
    setError(null);
  }, [cleanupPreview, setError]);

  const handleInputChange = useCallback((event) => {
    const { name, value, type, checked } = event.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  }, []);

  const handleCoverFileChange = useCallback(
    async (event) => {
      const picked = event.target.files?.[0];
      if (picked) {
        const file = await optimizeImage(picked);
        setCoverFile(file);
        cleanupPreview();
        setCoverPreview(URL.createObjectURL(file));
      }
    },
    [cleanupPreview],
  );

  const handleCoverUrlChange = useCallback((event) => {
    const url = event.target.value;
    setCoverUrl(url);
    if (url) setCoverPreview(url);
  }, []);

  const handleCoverModeChange = useCallback((mode) => {
    setCoverMode(mode);
    setCoverFile(null);
    if (mode === "url") {
      setCoverUrl("");
      setCoverPreview(null);
    }
  }, []);

  const handleClearCover = useCallback(() => {
    setCoverFile(null);
    setCoverUrl("");
    cleanupPreview();
    setCoverPreview(null);
  }, [cleanupPreview]);

  const startNew = useCallback(() => {
    resetForm();
    setIsFormVisible(true);
  }, [resetForm]);

  const startEdit = useCallback(
    (blog) => {
      const blogId = resolveBlogId(blog);
      if (!blogId) {
        setError("Seçili blog yazısının kimliği bulunamadı.");
        return;
      }

      resetForm();
      setEditingId(blogId);
      trackedId.current = blogId;
      trackVersion(blogId, blog.updatedAt);
      setFormData({
        slug: blog.slug || "",
        title: blog.title || "",
        excerpt: blog.excerpt || "",
        content: blog.content || "",
        category: blog.category || "",
        tags: toTagsText(blog.tags),
        contentType: blog.contentType || "markdown",
        language: blog.language || "tr",
        status: blog.status || (blog.isPublished ? "published" : "draft"),
        isPublished: Boolean(blog.isPublished),
        publishedAt: blog.publishedAt || null,
        scheduledFor: blog.scheduledFor || null,
        featured: Boolean(blog.featured),
        priority: blog.priority ?? 5,
        allowComments: blog.allowComments !== false,
        readingTime: blog.readingTime || 0,
        thumbnail: resolveThumbnailUrl(blog) || "",
        galleryImages: Array.isArray(blog.galleryImages) ? blog.galleryImages : [],
        tableOfContents: Array.isArray(blog.tableOfContents) ? blog.tableOfContents : [],
        seo: blog.seo || {
          title: "",
          description: "",
          keywords: [],
          ogImage: "",
          canonicalUrl: "",
          focusKeyword: "",
          metaRobots: "index,follow",
        },
      });

      const existingUrl = resolveThumbnailUrl(blog);
      if (existingUrl) {
        setCoverMode("url");
        setCoverUrl(existingUrl);
        setCoverPreview(existingUrl);
      }

      setIsFormVisible(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [resetForm, setError],
  );

  const handleSubmit = useCallback(
    async (event) => {
      event.preventDefault();

      const effectiveCoverUrl = coverUrl || (typeof formData.thumbnail === "string" ? formData.thumbnail.trim() : "");

      const goesLive = formData.status === "published" || formData.status === "scheduled";
      if (!editingId && goesLive && !coverFile && !effectiveCoverUrl) {
        setError("Yayınlamak için kapak görseli ekleyin ya da yazıyı taslak olarak kaydedin.");
        return;
      }

      if (formData.status === "scheduled" && !(new Date(formData.scheduledFor) > new Date())) {
        setError("Zamanlanmış yazı için ileri bir yayın tarihi seçin.");
        return;
      }

      setLoading(true);
      setError(null);

      const submission = {
        ...formData,
        title: String(formData.title ?? "").trim(),
        content: String(formData.content ?? "").trim(),
        category: String(formData.category ?? "").trim(),
        tags: toTagsArray(formData.tags),
        isPublished: Boolean(formData.isPublished),
      };

      if (!submission.slug) delete submission.slug;
      if (!submission.excerpt) delete submission.excerpt;
      if (!submission.category) delete submission.category;

      if (!Array.isArray(submission.tags) || submission.tags.length === 0) {
        delete submission.tags;
      }

      if (coverMode === "file" && coverFile) {
        submission.thumbnail = coverFile;
        delete submission.thumbnailUrl;
      } else if (effectiveCoverUrl) {
        submission.thumbnailUrl = effectiveCoverUrl;
        delete submission.thumbnail;
      } else {
        delete submission.thumbnail;
        delete submission.thumbnailUrl;
      }

      try {
        if (editingId) {
          await updateBlog(editingId, submission);
        } else {
          await createBlog(submission);
        }

        showAdminToast(editingId ? "Yazı güncellendi." : "Yazı kaydedildi.", { type: "success" });
        autosave.clear();
        resetForm();
        await fetchBlogs();
      } catch (err) {
        setError(describeError(err, "Blog yazısı kaydedilirken bir hata oluştu."));
        showFieldErrors(err.issues);
      } finally {
        setLoading(false);
      }
    },
    [autosave, editingId, fetchBlogs, formData, resetForm, setError, setLoading, coverMode, coverFile, coverUrl],
  );

  const cancelForm = useCallback(() => confirmLeave() && resetForm(), [resetForm]);

  return {
    autosave,
    cancelForm,
    categories,
    isFormVisible,
    editingId,
    formData,
    coverMode,
    coverUrl,
    coverFile,
    coverPreview,
    startNew,
    startEdit,
    handleInputChange,
    handleCoverFileChange,
    handleCoverUrlChange,
    handleCoverModeChange,
    handleClearCover,
    handleSubmit,
    resetForm,
    setFormData,
  };
};
