import { Link } from "react-router-dom";
import { useMissingPage } from "@shared/hooks/useMissingPage.js";
import "./NotFoundPage.css";

const NotFoundPage = () => {
  const confirmed = useMissingPage(true);
  return (
    <main className="nf">
      <title>Sayfa bulunamadı — Nuh Demir</title>
      <meta name="robots" content="noindex" />
      {confirmed ? (
        <>
          <p className="nf__code">404</p>
          <h1>Bu plak rafta yok.</h1>
          <p>Aradığınız sayfa taşınmış ya da hiç olmamış olabilir.</p>
          <nav aria-label="Öneriler">
            <Link to="/">Ana sayfa</Link>
            <Link to="/projects">Projeler</Link>
            <Link to="/blog">Blog</Link>
            <Link to="/kaynaklar">Kaynaklar</Link>
          </nav>
        </>
      ) : <p role="status">Sayfa aranıyor…</p>}
    </main>
  );
};

export default NotFoundPage;
