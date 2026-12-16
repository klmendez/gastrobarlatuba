import { Link } from 'react-router-dom';
import { adminGroups, adminPages, adminSectionHref } from './adminNavigation';
import { guideHint } from '../guideSession';

export default function AdminHome() {
  return (
    <div className="admin-home">
      <div className="admin-home-directory">
        {adminGroups.map((group, index) => (
          <section key={group.label} aria-labelledby={`admin-home-${index}`}>
            <h3 id={`admin-home-${index}`}>{group.label}</h3>
            <ul>
              {group.sections.map((id, position) => {
                const { label, description, icon: Icon } = adminPages[id];
                return <li key={id}>
                  <Link to={adminSectionHref(id)} className="admin-home-link" {...guideHint(description, index * 10 + position, id)}>
                    <span className="admin-home-icon"><Icon size={20} aria-hidden="true" /></span>
                    <strong>{label}</strong>
                  </Link>
                </li>;
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
