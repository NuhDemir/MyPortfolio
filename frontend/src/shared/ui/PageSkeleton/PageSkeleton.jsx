import "./PageSkeleton.css";

const PageSkeleton = () => {
  return (
    <div className="page-skeleton" aria-hidden="true">
      <div className="page-skeleton__hero">
        <div className="page-skeleton__pulse page-skeleton__title" />
        <div className="page-skeleton__pulse page-skeleton__subtitle" />
      </div>
      
      <div className="page-skeleton__grid">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={`skeleton-card-${i}`} className="page-skeleton__card">
            <div className="page-skeleton__pulse page-skeleton__card-image" />
            <div className="page-skeleton__card-body">
              <div className="page-skeleton__pulse page-skeleton__card-text" />
              <div className="page-skeleton__pulse page-skeleton__card-text page-skeleton__card-text--short" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default PageSkeleton;
