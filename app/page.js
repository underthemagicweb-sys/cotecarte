import { resolveLang } from '../lib/lang-server.js';
import { requireUserPage } from '../lib/session.js';
import { onboardingStats } from '../lib/collection.js';
import Search from '../components/Search.js';
import Movers from '../components/Movers.js';
import Onboarding from '../components/Onboarding.js';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const user = await requireUserPage();
  const lang = resolveLang();
  const stats = await onboardingStats(user.id);
  return (
    <>
      <section className="heroband">
        <div className="heroinner">
          <h1 className="hero">Combien vaut <em>vraiment</em> cette carte&nbsp;?</h1>
          <p className="lead">Prix en euros, verdict d’achat, et vos albums qui se rangent tout seuls. Choisissez la langue de vos cartes avec les drapeaux en haut de la page.</p>
        </div>
      </section>
      <Search lang={lang} />
      <div className="homewrap">
        <Onboarding verified={user.verified} stats={stats} />
        <Movers lang={lang} />
      </div>
    </>
  );
}
