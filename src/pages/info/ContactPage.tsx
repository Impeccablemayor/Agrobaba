import { useId, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Breadcrumb } from '../../components/Breadcrumb';
import { saveTicket } from '../../lib/tickets';

/**
 * Contact (Batch 8). Same ticket form as before (saveTicket); subject values sent to support are
 * unchanged, only their visible text is sentence-cased. FAQ answers match how the platform works today.
 */
const SUBJECTS: Array<[value: string, label: string]> = [
  ['General Inquiry', 'General enquiry'],
  ['Order Issue', 'A problem with an order'],
  ['Payment Problem', 'A payment problem'],
  ['Account Help', 'Help with my account'],
  ['Report a User', 'Report a user'],
  ['Partnership', 'Partnership'],
  ['Other', 'Something else'],
];

const FAQS: Array<[question: string, answer: string]> = [
  [
    'How does AgroBaba protect my payment?',
    'When you pay for a product order, the money goes to AgroBaba through Flutterwave, not straight to the seller. We pay the seller after you confirm you’ve received your order, or automatically if no problem is reported during the inspection period. If something is wrong, report it from your order and our team reviews it. Services are paid directly to the provider, so this doesn’t apply to them.',
  ],
  [
    'How do I become a verified seller?',
    'Sign in, open Account, then Verification, and upload your ID (and your CAC certificate if you have a registered business). Our team reviews it. Approved sellers get a badge on their listings. Verification is also needed before we can pay out your earnings.',
  ],
  [
    'Can anyone post a demand?',
    'Yes. Anyone with an AgroBaba account can post a demand on the Demand Board, whether you’re a restaurant, a supermarket, a processor or an individual buyer. Describe what you need and sellers respond with quotes.',
  ],
  [
    'Is registration free? What does AgroBaba charge?',
    'Registration is free for everyone: farmers, buyers, agro-dealers and service providers. Sellers pay a 3% commission on completed sales. The commission is never charged on delivery fees.',
  ],
  [
    'How do I pay?',
    'You pay online on Flutterwave’s secure checkout page, which shows the payment options available to you. For delivery, you can add the fee to your online payment or pay it when your order arrives.',
  ],
];

export default function ContactPage() {
  const formId = useId();
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('General Inquiry');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (sending) return;
    setSending(true);
    try {
      const ticket = await saveTicket({ name, email, subject, message });
      if (ticket) {
        setName('');
        setEmail('');
        setSubject('General Inquiry');
        setMessage('');
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="ip">
      <div className="ip-wrap">
        <div className="ip-crumbs">
          <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Contact us' }]} />
        </div>

        <header className="ip-head">
          <h1>Get in touch</h1>
          <p>Questions about an order, a payment or selling on AgroBaba? Send us a message, call, or chat on WhatsApp.</p>
        </header>

        <ul className="ip-channels" aria-label="Ways to reach AgroBaba">
          <li>
            <i className="fa-solid fa-phone" aria-hidden="true"></i>
            <div>
              <h2>Call or WhatsApp</h2>
              <p><a href="tel:+2347041512742">+234 704 151 2742</a><br />Monday to Saturday, 8am to 8pm</p>
            </div>
          </li>
          <li>
            <i className="fa-solid fa-envelope" aria-hidden="true"></i>
            <div>
              <h2>Email</h2>
              <p><a href="mailto:Rsdofollybeefarms@gmail.com">Rsdofollybeefarms@gmail.com</a><br />We reply within 24 hours</p>
            </div>
          </li>
          <li>
            <i className="fa-solid fa-location-dot" aria-hidden="true"></i>
            <div>
              <h2>Visit</h2>
              <p>AgroBaba, Adegbayi, Ibadan<br />Oyo State, Nigeria</p>
            </div>
          </li>
        </ul>

        <div className="ip-section ip-split">
          <section className="ip-form-card" aria-labelledby={`${formId}-title`}>
            <h2 id={`${formId}-title`}>Send us a message</h2>
            <p>All fields are required. We’ll reply by email.</p>
            <form onSubmit={handleSubmit}>
              <div className="ip-field">
                <label htmlFor={`${formId}-name`}>Your name</label>
                <input id={`${formId}-name`} type="text" autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="ip-field">
                <label htmlFor={`${formId}-email`}>Email address</label>
                <input id={`${formId}-email`} type="email" autoComplete="email" inputMode="email" placeholder="you@example.com" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="ip-field">
                <label htmlFor={`${formId}-subject`}>What is it about?</label>
                <select id={`${formId}-subject`} value={subject} onChange={(e) => setSubject(e.target.value)}>
                  {SUBJECTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
              <div className="ip-field">
                <label htmlFor={`${formId}-message`}>Message</label>
                <textarea id={`${formId}-message`} rows={5} placeholder="Tell us what happened, with an order number if you have one." required value={message} onChange={(e) => setMessage(e.target.value)} />
              </div>
              <button type="submit" className="hp-btn hp-btn-primary" disabled={sending} aria-busy={sending}>
                <i className={`fa-solid ${sending ? 'fa-spinner fa-spin' : 'fa-paper-plane'}`} aria-hidden="true"></i>
                {sending ? 'Sending…' : 'Send message'}
              </button>
            </form>
          </section>

          <section aria-labelledby="contact-faq">
            <h2 id="contact-faq" className="ip-section-title">Common questions</h2>
            <div className="ip-faq">
              {FAQS.map(([q, a], i) => {
                const open = openFaq === i;
                return (
                  <div className="ip-faq-item" key={q}>
                    <h3>
                      <button
                        type="button"
                        className="ip-faq-q"
                        aria-expanded={open}
                        aria-controls={`${formId}-faq-${i}`}
                        onClick={() => setOpenFaq(open ? null : i)}
                      >
                        {q}
                        <i className="fa-solid fa-chevron-down" aria-hidden="true"></i>
                      </button>
                    </h3>
                    <div id={`${formId}-faq-${i}`} className="ip-faq-a" hidden={!open}>
                      <p>{a}</p>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="ip-whatsapp">
              <a className="hp-btn hp-btn-secondary" href="https://wa.me/2347041512742" target="_blank" rel="noopener noreferrer">
                <i className="fa-brands fa-whatsapp" aria-hidden="true"></i> Chat with us on WhatsApp
              </a>
            </div>
            <p className="ip-section-lede" style={{ marginTop: 16 }}>
              Want to sell on AgroBaba? <Link to="/register">Create a free account</Link>.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
