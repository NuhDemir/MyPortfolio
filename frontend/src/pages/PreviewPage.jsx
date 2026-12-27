import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { axiosClient } from "@core";
import BlogContentRenderer from "@features/blog/components/Interactive/BlogContentRenderer.jsx";
import { sizedImage } from "@core/utils/imageUrl.js";
import "./NotFoundPage.css";

/** Taslak önizleme bağlantısı: giriş gerekmez, süreli imzalı adresle açılır. */
const PreviewPage = () => {
  const { token } = useParams();
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    let alive = true;
    axiosClient
      .get(`/site/preview/${encodeURIComponent(token)}`)
      .then(({ data }) => alive && setState({ data }))
      .catch((error) => alive && setState({ error: error.response?.data?.message ?? "Önizleme açılamadı." }));
    return () => {
      alive = false;
    };
  }, [token]);

  const item = state.data?.item;
  const cover = item?.thumbnail?.url ?? item?.thumbnail ?? item?.visuals?.thumbnailUrl ?? item?.imageUrl ?? item?.coverImage;
  return (
    <main className="nf">
      <title>{`Önizleme — ${item?.title ?? "Nuh Demir"}`}</title>
      <meta name="robots" content="noindex, nofollow" />
      <meta name="referrer" content="no-referrer" />
      {state.loading && <p role="status">Taslak yükleniyor…</p>}
      {state.error && <><h1>Önizleme açılamadı</h1><p role="alert">{state.error}</p></>}
      {item && (
        <>
          <p role="status">Taslak önizlemesi. Bağlantı {new Date(state.data.expiresAt).toLocaleString("tr-TR")} tarihine kadar geçerli.</p>
          <h1>{item.title}</h1>
          <p>{item.excerpt ?? item.tagline ?? item.description}</p>
          {typeof cover === "string" && cover && <img className="nf__cover" src={sizedImage(cover, 1200)} alt="" />}
          {state.data.type === "blog"
            ? <article className="nf__body blog-content"><BlogContentRenderer content={item.content ?? ""} /></article>
            : <p>{item.summary?.pitch ?? item.description}</p>}
        </>
      )}
    </main>
  );
};

export default PreviewPage;
