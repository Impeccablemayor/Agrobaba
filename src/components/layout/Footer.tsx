import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useCategories } from '../../hooks/queries/useCategories';
import { getSectionIdByCode, getSectionNameByCode } from '../../lib/categories';

export function Footer() {
  const { user } = useAuth();
  const { data: categories = [] } = useCategories();

  const name = (code: string, fallback: string) => getSectionNameByCode(categories, code, fallback);
  const sectionHref = (code: string) => {
    const id = getSectionIdByCode(categories, code);
    return id ? `/shop?categoryId=${encodeURIComponent(id)}` : '/shop';
  };

  return (
    <footer id="footer" className="site-footer">
      <div className="container">
        <div className="footer-grid">
          {/* Brand & Mission */}
          <div className="footer-brand-col">
            <Link to="/" className="footer-brand-logo" aria-label="AgroBaba home">
              <span className="footer-logo-badge">
                <img src="/agrobaba-logo.png" alt="AgroBaba" className="footer-brand-logo-img" width={586} height={336} />
              </span>
            </Link>
            <p className="footer-tagline">
              Connecting farmers, agro-dealers, agricultural service providers and buyers across Nigeria. Direct agricultural trade with clear prices and quantities.
            </p>
            <div className="footer-trust-pill">
              <i className="fa-solid fa-lock"></i> Payment is processed securely
            </div>
            <div className="footer-social-links">
              <a href="https://www.facebook.com/share/1HLf2Y46kc/" target="_blank" rel="noopener noreferrer" title="Facebook" aria-label="Facebook">
                <i className="fa-brands fa-facebook-f"></i>
              </a>
              <a href="https://x.com/agrobaba001" target="_blank" rel="noopener noreferrer" title="X" aria-label="X">
                <i className="fa-brands fa-x-twitter"></i>
              </a>
              <a href="https://www.instagram.com/agrobaba_ng?cnvx=Z2gzZGMwOHo5aGtl" target="_blank" rel="noopener noreferrer" title="Instagram" aria-label="Instagram">
                <i className="fa-brands fa-instagram"></i>
              </a>
              <a href="https://www.tiktok.com/@agrobaba6?_r=1&_t=ZS-9CRVDsRhDV6" target="_blank" rel="noopener noreferrer" title="TikTok" aria-label="TikTok">
                <i className="fa-brands fa-tiktok"></i>
              </a>
              <a href="https://wa.me/2349112144007" target="_blank" rel="noopener noreferrer" title="WhatsApp" aria-label="WhatsApp">
                <i className="fa-brands fa-whatsapp"></i>
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div className="footer-col">
            <h4>Explore</h4>
            <ul>
              <li><Link to="/"><i className="fa-solid fa-angle-right"></i> Home</Link></li>
              <li><Link to="/shop"><i className="fa-solid fa-angle-right"></i> Marketplace</Link></li>
              <li><Link to="/demands"><i className="fa-solid fa-angle-right"></i> Demand Board</Link></li>
              <li><Link to="/services"><i className="fa-solid fa-angle-right"></i> Agricultural services</Link></li>
              <li><Link to="/brands"><i className="fa-solid fa-angle-right"></i> Brands</Link></li>
              <li><Link to="/corporate"><i className="fa-solid fa-angle-right"></i> For companies</Link></li>
              {/* Only buyers can switch their account to a seller role. */}
              {user?.role === 'buyer' && (
                <li><Link to="/account/become-seller"><i className="fa-solid fa-angle-right"></i> Start selling</Link></li>
              )}
            </ul>
          </div>

          {/* Categories */}
          <div className="footer-col">
            <h4>Categories</h4>
            <ul>
              <li><Link to={sectionHref('produce')}><i className="fa-solid fa-angle-right"></i> {name('produce', 'Farm Produce')}</Link></li>
              <li><Link to={sectionHref('inputs')}><i className="fa-solid fa-angle-right"></i> {name('inputs', 'Agro Inputs')}</Link></li>
              <li><Link to={sectionHref('livestock')}><i className="fa-solid fa-angle-right"></i> {name('livestock', 'Livestock & Aquaculture')}</Link></li>
              <li><Link to={sectionHref('equipment')}><i className="fa-solid fa-angle-right"></i> {name('equipment', 'Farm Equipment & Machinery')}</Link></li>
              <li><Link to={sectionHref('services')}><i className="fa-solid fa-angle-right"></i> {name('services', 'Services')}</Link></li>
            </ul>
          </div>

          {/* Contact & Location */}
          <div className="footer-col">
            <h4>Contact</h4>
            <ul className="footer-contact-list">
              <li>
                <i className="fa-solid fa-location-dot"></i>
                <span>Adegbayi, Ibadan, Oyo State, Nigeria</span>
              </li>
              <li>
                <i className="fa-solid fa-envelope"></i>
                <a href="mailto:info@agro-baba.com">info@agro-baba.com</a>
              </li>
              <li>
                <i className="fa-solid fa-phone"></i>
                <a href="tel:+2349112144007">0911 214 4007</a>
              </li>
              <li>
                <i className="fa-brands fa-whatsapp"></i>
                <a href="https://wa.me/2349112144007" target="_blank" rel="noopener noreferrer">Chat on WhatsApp</a>
              </li>
            </ul>
          </div>
        </div>

        {/* Footer bottom copyright and credits */}
        <div className="footer-bottom-bar">
          <p>&copy; {new Date().getFullYear()} AgroBaba. All rights reserved.</p>
          <div className="footer-bottom-links">
            <Link to="/about">About us</Link>
            <span className="dot-divider">&middot;</span>
            <Link to="/contact">Help and support</Link>
            <span className="dot-divider">&middot;</span>
            <span>Empowering Nigerian agriculture</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
