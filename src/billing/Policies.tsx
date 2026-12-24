import { Link, useLocation } from 'react-router-dom';
import { Instagram } from '../seo/Answers';
export default function Policies() {
  const contact = useLocation().pathname.replace(/\/+$/, '') === '/contact';
  return (
    <main className="lb-pay max-w-3xl mx-auto py-10 space-y-5">
      <span className="lb-eyebrow">Learnbit · Learner support</span>
      <h1>{contact ? 'Contact Learnbit' : 'Payments, refunds & delivery'}</h1>
      {contact && (
        <section className="lb-card">
          <h2>How can we help?</h2>
          <p>
            For assessment access, certificate corrections and payment issues, send a private ticket
            from your Learnbit account. Follow replies in Support.
          </p>
          <div>
            <Link className="lb-cta" to="/support/new">
              Open a support ticket →
            </Link>
          </div>
          <p>
            Email <a href="mailto:learnbit0@gmail.com">learnbit0@gmail.com</a> for account and payment
            help.
          </p>
          <p>
            Locked out? Use account recovery on the <Link to="/login">sign-in page</Link>.
          </p>
          <Instagram />
        </section>
      )}
      <section className="lb-card">
        <h2>What does the fee cover?</h2>
        <p>
          Learning materials are free. Where a fee applies, you pay once for assessment access on this
          account, including retakes subject to exam limits. Check the amount shown in Learnbit before
          completing payment on Razorpay. Purchase does not guarantee a pass.
        </p>
        <p>
          During the launch offer, starting an exam reserves a free place. An unsuccessful attempt
          releases it. An issued certificate uses one place. The offer has no fixed end date.
        </p>
        <h2>Digital delivery</h2>
        <p>
          Access updates after payment confirmation. After passing with at least 80%, claim your digital
          certificate from the result page. Download PDF or PNG copies from{' '}
          <Link to="/certificates/my-certificates">My Certificates</Link>. No physical shipping applies.
        </p>
        <h2>Cancellations & refunds</h2>
        <p>
          You can leave checkout before paying. If you were charged twice, paid an incorrect amount,
          want to cancel a purchase or did not receive access, check{' '}
          <Link to="/payments">My payments</Link> and <Link to="/support/new">request a review</Link>.
          Please avoid paying again while a payment is pending.
        </p>
        <p>
          Include the payment ID, date, amount and Learnbit reference. Never share your PIN, password,
          OTP or card details. Learnbit reviews requests individually and replies in Support. Approved
          refunds are processed through the payment provider. A full refund removes purchased access for
          new attempts.
        </p>
        <div>
          <Link to="/terms">Terms</Link> · <Link to="/privacy">Privacy</Link> ·{' '}
          <Link to={contact ? '/refunds' : '/contact'}>{contact ? 'Refunds' : 'Contact us'}</Link>
        </div>
      </section>
    </main>
  );
}
