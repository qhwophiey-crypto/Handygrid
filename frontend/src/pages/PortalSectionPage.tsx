import { Link } from 'react-router-dom';

interface PortalSectionPageProps {
  title: string;
  description: string;
  icon: string;
}

const PortalSectionPage = ({
  title,
  description,
  icon,
}: PortalSectionPageProps) => {
  return (
    <div className="dashboard-content">
      <div className="welcome-section">
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>

        <Link to="/dashboard" className="btn btn-primary">
          <i className="bi bi-arrow-left me-2"></i>
          Back to Dashboard
        </Link>
      </div>

      <div className="content-card">
        <div className="empty-state">
          <i className={`bi ${icon}`}></i>
          <h6>{title}</h6>
          <p>Content for {title.toLowerCase()} will appear here once connected.</p>
        </div>
      </div>
    </div>
  );
};

export default PortalSectionPage;
