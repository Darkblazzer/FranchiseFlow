import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Building2,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  CreditCard,
  Mail,
  MapPin,
  Package,
  Phone,
  ShieldCheck,
  ShoppingCart,
  Store,
  TrendingUp,
  Users,
  Menu,
  X,
} from 'lucide-react';
import { BrandLogo } from '../../components/common/BrandLogo';

const FEATURES = [
  { icon: Building2, title: 'Centralized Franchise Management', desc: 'Approve applicants, configure custom royalty rates, manage territories, and monitor every franchisee from one command center.' },
  { icon: Store, title: 'Multi-Store Management', desc: 'Switch effortlessly between consolidated brand/franchise insights and outlet-level inventory, teams, and daily revenue.' },
  { icon: Package, title: 'Inventory Management', desc: 'Central warehouse stock reservations, purchase order approvals, dispatch tracking, partial receiving, and immutable movement ledgers.' },
  { icon: ShoppingCart, title: 'Point of Sale', desc: 'Fast billing portal with cart controls, category filters, authorized discounts, automatic GST computation, and instant invoices.' },
  { icon: Users, title: 'Employee Management', desc: 'Create store-scoped employee accounts, assign roles and shifts, track performance, and review leave applications securely.' },
  { icon: CreditCard, title: 'Automated Royalty Tracking', desc: 'GST-excluded net sales engine with immutable historical rate snapshots, refund adjustments, statements, and manual settlement tracking.' },
  { icon: BarChart3, title: 'Sales Analytics', desc: 'Interactive Recharts revenue curves, franchise comparisons, store rankings, top-selling SKUs, and CSV report exports.' },
  { icon: ClipboardCheck, title: 'Task & Attendance Management', desc: 'Assign prioritized tasks with deadlines, prevent duplicate clock-ins, monitor attendance calendars, and manage approvals.' },
];

const STEPS = [
  { num: '01', title: 'Apply & Onboard', desc: 'Prospective franchisees apply online. The brand owner reviews, configures royalty rate, and activates the franchise and flagship store.' },
  { num: '02', title: 'Stock via Central Warehouse', desc: 'Stores submit purchase orders. Warehouse approves & reserves stock, dispatches with tracking, and store inventory updates only on confirmed receipt.' },
  { num: '03', title: 'Sell via Store POS', desc: 'Cashiers complete GST-compliant bills. Server transactions atomically deduct inventory, generate invoices, and accrue accurate royalties.' },
  { num: '04', title: 'Analyze & Settle', desc: 'Consolidated dashboards track sales, royalties, attendance, and staff KPIs in real time with full financial audit trails.' },
];

const PLANS = [
  { name: 'Starter', price: '₹4,999', period: '/mo', desc: 'Ideal for emerging franchise brands scaling their first outlets.', perks: ['Up to 5 franchise outlets', 'Central catalog & PO workflow', 'Store POS & GST invoicing', 'Automated royalty statements', 'Email support'] },
  { name: 'Growth', price: '₹12,999', period: '/mo', featured: true, desc: 'Full multi-tenant ERP suite for rapidly growing regional networks.', perks: ['Up to 30 franchise outlets', 'Multi-store switcher & warehouse hub', 'Employee tasks, shifts & attendance', 'Real-time Socket.IO alerts', 'CSV exports & audit logs'] },
  { name: 'Enterprise', price: 'Custom', period: '', desc: 'Tailored SLA, custom integrations, and dedicated onboarding.', perks: ['Unlimited franchisees & stores', 'Dedicated deployment & backups', 'Custom royalty & tax structures', 'Role-specific training', '24/7 priority engineering support'] },
];

const FAQS = [
  { q: 'How does multi-tenant data isolation work?', a: 'Every store, sale, inventory movement, employee, task, and royalty record is strictly tagged with franchiseeId and storeId and verified server-side on every API request.' },
  { q: 'How are royalties calculated?', a: 'Eligible Net Sales = Completed Sales (excluding GST) minus Discounts minus Refunds. The exact royalty rate active at the time of sale is snapshotted permanently so future rate changes never alter historical statements.' },
  { q: 'When does store inventory increase for purchase orders?', a: 'Never prematurely. Warehouse stock is reserved on approval, deducted on dispatch, and store inventory increases strictly by accepted quantities only after the franchisee confirms goods receipt.' },
  { q: 'Can employees access other stores or approve their own leave?', a: 'No. Employees are isolated to their assigned store and own records. Self-approval of leave applications is blocked at the backend authorization layer.' },
];

export const LandingPage = () => {
  const [openFaq, setOpenFaq] = useState(0);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [contactSent, setContactSent] = useState(false);

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/">
            <BrandLogo />
          </Link>
          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 lg:flex">
            <a href="#home" className="hover:text-slate-900">Home</a>
            <a href="#features" className="hover:text-slate-900">Features</a>
            <a href="#solutions" className="hover:text-slate-900">Solutions</a>
            <a href="#pricing" className="hover:text-slate-900">Pricing</a>
            <a href="#about" className="hover:text-slate-900">About Us</a>
            <a href="#contact" className="hover:text-slate-900">Contact</a>
          </nav>
          <div className="hidden items-center gap-3 lg:flex">
            <Link to="/login" className="btn-secondary !py-2">Login</Link>
            <Link to="/register" className="btn-primary !py-2">
              Get Started <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <button
            onClick={() => setMobileMenu((v) => !v)}
            className="rounded-lg border border-slate-200 p-2 lg:hidden"
          >
            {mobileMenu ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
        {mobileMenu && (
          <div className="space-y-2 border-t border-slate-100 bg-white px-4 py-4 lg:hidden">
            {['home', 'features', 'solutions', 'pricing', 'about', 'contact'].map((id) => (
              <a
                key={id}
                href={`#${id}`}
                onClick={() => setMobileMenu(false)}
                className="block rounded-lg px-3 py-2 text-sm font-medium capitalize text-slate-700 hover:bg-slate-50"
              >
                {id === 'about' ? 'About Us' : id}
              </a>
            ))}
            <div className="flex gap-2 pt-2">
              <Link to="/login" className="btn-secondary flex-1">Login</Link>
              <Link to="/register" className="btn-primary flex-1">Get Started</Link>
            </div>
          </div>
        )}
      </header>

      {/* Hero */}
      <section id="home" className="relative overflow-hidden bg-gradient-to-b from-slate-50 via-white to-white pt-16 pb-20 lg:pt-24 lg:pb-28">
        <div className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[520px] bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.12),transparent_65%)]" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-700">
              <ShieldCheck className="h-3.5 w-3.5" /> Multi-Tenant SaaS ERP · Built for Modern Franchise Networks
            </span>
            <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl lg:text-[56px] lg:leading-[1.08]">
              Manage Your Entire Franchise Network From One Platform.
            </h1>
            <p className="mt-6 text-lg leading-relaxed text-slate-600">
              An intelligent franchise management platform that simplifies store operations, inventory, sales, employee management and royalty tracking.
            </p>
            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link to="/register" className="btn-primary w-full px-6 py-3 text-base sm:w-auto">
                Get Started <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="#features" className="btn-secondary w-full px-6 py-3 text-base sm:w-auto">
                Explore Features
              </a>
            </div>
          </div>

          {/* Interactive ERP Dashboard Preview */}
          <div className="mx-auto mt-14 max-w-5xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2.5">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              </div>
              <span className="text-[11px] font-medium text-slate-400">app.franchiseflow.erp/brand</span>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">Live ERP Preview</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-12">
              <div className="hidden bg-navy-900 p-4 text-xs text-slate-300 md:col-span-3 md:block">
                <BrandLogo dark />
                <div className="mt-6 space-y-1.5">
                  {['Overview', 'Franchisees', 'Store Outlets', 'Central Warehouse', 'Purchase Orders', 'Royalty Ledger', 'Employees & Tasks'].map((item, i) => (
                    <div key={item} className={`rounded-lg px-3 py-2 font-medium ${i === 0 ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}>
                      {item}
                    </div>
                  ))}
                </div>
              </div>
              <div className="space-y-4 bg-slate-50/70 p-5 md:col-span-9">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    { l: 'Network Sales', v: '₹48.2L', c: '+18.4%' },
                    { l: 'Royalty Accrued', v: '₹3.86L', c: '8.7% avg' },
                    { l: 'Active Stores', v: '24', c: '100% online' },
                    { l: 'Warehouse Stock', v: '18,450', c: 'Units ready' },
                  ].map((s) => (
                    <div key={s.l} className="rounded-xl border border-slate-200 bg-white p-3.5">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{s.l}</p>
                      <p className="mt-1 text-lg font-bold text-slate-900">{s.v}</p>
                      <p className="text-[10px] font-semibold text-emerald-600">{s.c}</p>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-slate-800">Monthly Consolidated Revenue & Royalty Trend</p>
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-600">
                      <TrendingUp className="h-3 w-3" /> Real-time MongoDB Aggregations
                    </span>
                  </div>
                  <div className="mt-4 flex h-32 items-end gap-2">
                    {[38, 52, 46, 65, 58, 74, 82, 71, 88, 95, 86, 100].map((h, i) => (
                      <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                        <div className="w-full rounded-t-md bg-gradient-to-t from-indigo-600 to-indigo-400" style={{ height: `${h}%` }} />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-t border-slate-100 bg-slate-50/60 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">Platform Capabilities</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Everything your franchise network needs</h2>
            <p className="mt-3 text-slate-600">Eight tightly integrated operational modules built for strict multi-tenant security and commercial reliability.</p>
          </div>
          <div className="mt-14 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f) => (
              <div key={f.title} className="card p-6 transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-soft">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <f.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-900">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works / Solutions */}
      <section id="solutions" className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">How It Works</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">End-to-end franchise workflow</h2>
          </div>
          <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s) => (
              <div key={s.num} className="relative rounded-2xl border border-slate-200 bg-white p-6">
                <span className="text-3xl font-black text-indigo-100">{s.num}</span>
                <h3 className="mt-2 text-base font-bold text-slate-900">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="border-y border-slate-100 bg-slate-50/70 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">Transparent Pricing</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Plans that scale with your outlets</h2>
          </div>
          <div className="mt-14 grid grid-cols-1 gap-6 lg:grid-cols-3">
            {PLANS.map((plan) => (
              <div
                key={plan.name}
                className={`rounded-2xl p-8 ${
                  plan.featured
                    ? 'bg-navy-900 text-white shadow-2xl ring-2 ring-indigo-500'
                    : 'border border-slate-200 bg-white shadow-card'
                }`}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold">{plan.name}</h3>
                  {plan.featured && (
                    <span className="rounded-full bg-indigo-500 px-2.5 py-0.5 text-[11px] font-semibold text-white">Popular</span>
                  )}
                </div>
                <p className={`mt-2 text-sm ${plan.featured ? 'text-slate-300' : 'text-slate-500'}`}>{plan.desc}</p>
                <div className="mt-6 flex items-baseline gap-1">
                  <span className="text-4xl font-extrabold tracking-tight">{plan.price}</span>
                  <span className={`text-sm ${plan.featured ? 'text-slate-400' : 'text-slate-500'}`}>{plan.period}</span>
                </div>
                <ul className="mt-6 space-y-3 text-sm">
                  {plan.perks.map((perk) => (
                    <li key={perk} className="flex items-center gap-2.5">
                      <CheckCircle2 className={`h-4 w-4 shrink-0 ${plan.featured ? 'text-indigo-400' : 'text-indigo-600'}`} />
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  to="/register"
                  className={`mt-8 flex w-full items-center justify-center rounded-xl py-2.5 text-sm font-semibold transition ${
                    plan.featured
                      ? 'bg-indigo-500 text-white hover:bg-indigo-400'
                      : 'border border-slate-200 bg-slate-50 text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  Apply as Franchisee
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials & About */}
      <section id="about" className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="rounded-full bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-700">
              Demonstration Testimonials
            </span>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-950">Trusted by multi-outlet operators</h2>
          </div>
          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              { quote: 'Centralized PO reservations eliminated stockouts and double-counted deliveries across our Mumbai and Thane outlets.', author: 'Priya Nair', role: 'Horizon Retail West (Demo Profile)' },
              { quote: 'Royalty reconciliation dropped from four days of spreadsheets to instant GST-excluded monthly statements with audit history.', author: 'Arjun Mehta', role: 'FranchiseFlow Brand HQ (Demo Profile)' },
              { quote: 'The employee portal keeps daily tasks, attendance, and leave requests effortless from any mobile screen.', author: 'Kavya Sharma', role: 'Shift Lead, Bandra Outlet (Demo Profile)' },
            ].map((t) => (
              <div key={t.author} className="card p-6">
                <p className="text-sm leading-relaxed text-slate-600">“{t.quote}”</p>
                <div className="mt-5 border-t border-slate-100 pt-4">
                  <p className="text-sm font-bold text-slate-900">{t.author}</p>
                  <p className="text-xs text-slate-500">{t.role}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-slate-100 bg-slate-50/60 py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <h2 className="text-center text-3xl font-bold tracking-tight text-slate-950">Frequently Asked Questions</h2>
          <div className="mt-10 space-y-3">
            {FAQS.map((item, idx) => (
              <div key={item.q} className="card overflow-hidden">
                <button
                  onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                  className="flex w-full items-center justify-between px-6 py-4 text-left text-sm font-semibold text-slate-900"
                >
                  <span>{item.q}</span>
                  <ChevronDown className={`h-4 w-4 text-slate-400 transition ${openFaq === idx ? 'rotate-180' : ''}`} />
                </button>
                {openFaq === idx && <p className="border-t border-slate-100 px-6 py-4 text-sm text-slate-600">{item.a}</p>}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact */}
      <section id="contact" className="py-20">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">Contact Us</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Ready to unify your franchise operations?</h2>
            <p className="mt-3 text-slate-600">Have questions about multi-store onboarding, custom royalty rules, or enterprise deployment? Reach out to our team.</p>
            <div className="mt-8 space-y-4 text-sm text-slate-600">
              <p className="flex items-center gap-3"><Mail className="h-4 w-4 text-indigo-600" /> hello@franchiseflow.erp</p>
              <p className="flex items-center gap-3"><Phone className="h-4 w-4 text-indigo-600" /> +91 22 6100 9000</p>
              <p className="flex items-center gap-3"><MapPin className="h-4 w-4 text-indigo-600" /> Bandra Kurla Complex, Mumbai, India</p>
            </div>
          </div>
          <div className="card p-6 sm:p-8">
            {contactSent ? (
              <div className="py-10 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
                <h3 className="mt-3 text-lg font-bold text-slate-900">Inquiry received</h3>
                <p className="mt-1 text-sm text-slate-500">Thanks for reaching out. Our onboarding team will follow up shortly.</p>
                <button onClick={() => setContactSent(false)} className="btn-secondary mt-5">Send another message</button>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setContactSent(true);
                }}
                className="space-y-4"
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="contact-name" className="label">Full Name</label>
                    <input id="contact-name" name="name" required className="input-field" placeholder="Your name" />
                  </div>
                  <div>
                    <label htmlFor="contact-email" className="label">Work Email</label>
                    <input id="contact-email" name="email" type="email" required className="input-field" placeholder="you@company.com" />
                  </div>
                </div>
                <div>
                  <label htmlFor="contact-stores" className="label">Number of Stores</label>
                  <input id="contact-stores" name="stores" type="number" min="1" className="input-field" placeholder="e.g. 12" />
                </div>
                <div>
                  <label htmlFor="contact-message" className="label">Message</label>
                  <textarea id="contact-message" name="message" rows={3} required className="input-field" placeholder="Tell us about your franchise network..." />
                </div>
                <button type="submit" className="btn-primary w-full">Send Inquiry</button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-navy-950 py-12 text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-4 sm:flex-row sm:px-6 lg:px-8">
          <BrandLogo dark />
          <div className="flex flex-wrap justify-center gap-6 text-xs">
            <a href="#features" className="hover:text-white">Features</a>
            <a href="#pricing" className="hover:text-white">Pricing</a>
            <Link to="/login" className="hover:text-white">Login</Link>
            <Link to="/register" className="hover:text-white">Apply for Franchise</Link>
          </div>
          <p className="text-xs">© {new Date().getFullYear()} FranchiseFlow ERP. Built on the MERN stack.</p>
        </div>
      </footer>
    </div>
  );
};
