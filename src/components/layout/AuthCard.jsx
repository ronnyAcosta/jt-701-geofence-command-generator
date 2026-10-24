import PropTypes from 'prop-types';
import Title from './Title';
import GeofenceMark from '../icons/GeofenceMark';
import GeofencePreview from './GeofencePreview';

const AuthCard = ({ title, subtitle, children }) => (
  <>
    <Title />

    <div className="auth-split">
      <section className="auth-card auth-split-form" aria-labelledby="auth-heading">
        <GeofenceMark />
        <h2 id="auth-heading" className="auth-heading">{title}</h2>
        {subtitle && <p className="auth-subheading">{subtitle}</p>}
        {children}
      </section>
      <GeofencePreview />
    </div>
  </>
);

AuthCard.propTypes = {
  title: PropTypes.string.isRequired,
  subtitle: PropTypes.string,
  children: PropTypes.node.isRequired,
};

export default AuthCard;
