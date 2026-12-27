import { requireUserPage } from '../../lib/session.js';
import AccountPanel from '../../components/AccountPanel.js';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Mon compte' };

export default async function Compte() {
  const user = await requireUserPage();
  return (
    <div className="wrap narrow">
      <h1>Mon compte</h1>
      <ul className="vlist">
        <li><span>Pseudo</span><strong>{user.displayName}</strong></li>
        <li><span>E-mail</span><strong>{user.email}</strong></li>
        <li><span>Confirmation de l’e-mail</span><strong>{user.verified ? 'Confirmée' : 'En attente'}</strong></li>
      </ul>
      <AccountPanel verified={user.verified} />
    </div>
  );
}
