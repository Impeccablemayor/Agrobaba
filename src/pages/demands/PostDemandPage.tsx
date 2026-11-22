import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { addDemand } from '../../lib/demands';
import { findCategory, hasChildren } from '../../lib/categories';
import { useCategories } from '../../hooks/queries/useCategories';
import { showToast } from '../../lib/toastBus';
import { CategoryPicker } from '../../components/CategoryPicker';
import { Breadcrumb } from '../../components/Breadcrumb';
import { PageHeader } from '../../components/ui/PageHeader';

export default function PostDemandPage() {
  const { user } = useAuth();
  const { data: categories = [] } = useCategories();
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState('');
  const [budget, setBudget] = useState('');
  const [location, setLocation] = useState(user ? [user.city, user.country].filter(Boolean).join(', ') : '');
  const [deadline, setDeadline] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    if (parseFloat(budget) <= 0 || !budget) {
      showToast('Please enter a valid budget.', 'error');
      return;
    }
    if (!categoryId) {
      showToast('Please select a category.', 'error');
      return;
    }
    const selected = findCategory(categories, categoryId);
    if (!selected || hasChildren(categories, categoryId)) {
      showToast('Please pick a specific subcategory, not a broader category.', 'error');
      return;
    }

    setSubmitting(true);
    const result = await addDemand({
      title, categoryId, requestedListingKind: selected.allowedListingKinds[0],
      quantity, budget, location, deadline, description,
    });
    setSubmitting(false);
    if (result) {
      setTitle('');
      setCategoryId(null);
      setQuantity('');
      setBudget('');
      setLocation(user ? [user.city, user.country].filter(Boolean).join(', ') : '');
      setDeadline('');
      setDescription('');
    }
  }

  return (
    <div className="section dm-page">
      <div className="container dm-narrow">
        <PageHeader
          breadcrumb={<Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Demand Board', href: '/demands' }, { label: 'Post a demand' }]} />}
          title="Post a demand"
          description="Tell sellers exactly what you need. Farmers, agro-dealers and service providers can respond with their listings."
        />

        <form onSubmit={handleSubmit} className="acct-form">
          <h2>What you need</h2>
          <p>A clear title and the most specific category help the right sellers find you.</p>
          <div className="form-group">
            <label htmlFor="pd-title">What do you need?</label>
            <input id="pd-title" type="text" placeholder="e.g. 50 bags of dried maize" required value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <CategoryPicker value={categoryId} onChange={setCategoryId} />

          <hr className="acct-divider" />
          <h2>Quantity, budget and place</h2>
          <p>Sellers see these on the Demand Board.</p>
          <div className="acct-grid-2">
            <div className="form-group">
              <label htmlFor="pd-qty">How much <span className="label-optional">(optional)</span></label>
              <input id="pd-qty" type="text" placeholder="e.g. 50 bags, 2 tonnes" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </div>
            <div className="form-group">
              <label htmlFor="pd-budget">Your total budget (₦)</label>
              <input id="pd-budget" type="number" inputMode="numeric" min="0" required aria-describedby="pd-budget-help" value={budget} onChange={(e) => setBudget(e.target.value)} />
              <p className="form-help" id="pd-budget-help">For the whole quantity.</p>
            </div>
            <div className="form-group">
              <label htmlFor="pd-location">Delivery location</label>
              <input id="pd-location" type="text" placeholder="e.g. Ikeja, Lagos" required value={location} onChange={(e) => setLocation(e.target.value)} />
            </div>
            <div className="form-group">
              <label htmlFor="pd-deadline">Needed by <span className="label-optional">(optional)</span></label>
              <input id="pd-deadline" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </div>
          </div>
          <div className="form-group">
            <label htmlFor="pd-details">Details</label>
            <textarea
              id="pd-details" rows={5} required
              placeholder="Quality or grade, packaging, delivery timing and anything else sellers should know"
              value={description} onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="acct-form-actions">
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? <><i className="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Posting…</> : 'Post demand'}
            </button>
            <Link to="/demands" className="btn-outline">Cancel</Link>
          </div>
        </form>

        <section className="ds-notice is-info dm-how" aria-labelledby="dm-how-title">
          <i className="fa-solid fa-lightbulb ds-notice-icon" aria-hidden="true"></i>
          <div className="ds-notice-body">
            <h2 className="ds-notice-title" id="dm-how-title">What happens next</h2>
            <ol>
              <li>Your demand appears on the public Demand Board.</li>
              <li>Sellers respond with one of their listings and a message. You’ll see responses on your demand and in Messages.</li>
              <li>Accept the response you like. It becomes an order you pay for through Flutterwave, and AgroBaba holds the payment until you confirm your order.</li>
            </ol>
          </div>
        </section>
      </div>
    </div>
  );
}
