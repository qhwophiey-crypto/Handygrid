interface DashboardCardProps {
  title: string;
  icon: string;
  color: string;
  value?: number | string;
  subtitle?: string;
}

const DashboardCard = ({
  title,
  icon,
  color,
  value,
  subtitle,
}: DashboardCardProps) => {
  const displayValue = value !== undefined && value !== null ? value : 'N/A';
  const displaySubtitle =
    subtitle ??
    (value !== undefined && value !== null
      ? 'Updated from server'
      : 'No data available yet');

  return (
    <div className="dashboard-card">
      <div className="card-top">
        <div>
          <p className="stat-title">{title}</p>
          <h3 className="empty-value">{displayValue}</h3>
          <small>{displaySubtitle}</small>
        </div>

        <div className={`stat-icon ${color}`}>
          <i className={`bi ${icon}`}></i>
        </div>
      </div>
    </div>
  );
};

export default DashboardCard;