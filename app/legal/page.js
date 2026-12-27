import { SITE_NAME } from '../../lib/config.js';

export const metadata = { title: 'Mentions légales et confidentialité' };

export default function Legal() {
  return (
    <div className="wrap prose">
      <h1>Mentions légales et confidentialité</h1>

      <h2>Éditeur</h2>
      <p>
        {SITE_NAME} est édité par [À COMPLÉTER : nom ou raison sociale, adresse, e-mail de contact].
        Directeur de la publication : [À COMPLÉTER].
      </p>

      <h2>Hébergement</h2>
      <p>[À COMPLÉTER : nom et adresse de l’hébergeur, par exemple Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis].</p>

      <h2>Compte et données personnelles</h2>
      <p>
        Un compte est nécessaire pour utiliser le service. Nous enregistrons votre adresse e-mail, votre pseudo (visible des autres membres),
        un mot de passe protégé par un algorithme de hachage (jamais stocké en clair), votre collection, vos albums, vos annonces, vos offres et vos messages.
        Ces données servent uniquement à faire fonctionner le service (base légale : exécution du contrat). Elles sont conservées tant que le compte existe.
        Vous pouvez supprimer votre compte à tout moment depuis la page « Mon compte » : tout est alors effacé définitivement.
        Pour exercer vos droits (accès, rectification, effacement, portabilité), écrivez à [À COMPLÉTER : e-mail de contact].
        Un cookie strictement nécessaire (« sid ») maintient votre connexion et un cookie fonctionnel (« lang ») mémorise votre langue de cartes.
        Il n’y a ni publicité, ni mesure d’audience. L’hébergeur et le prestataire d’e-mail peuvent conserver des journaux techniques.
      </p>

      <h2>Marché entre membres</h2>
      <p>
        Les annonces, ventes et échanges sont conclus directement entre membres. {SITE_NAME} met les personnes en relation, ne détient aucun fonds,
        n’est pas partie aux transactions et ne garantit ni l’état des cartes, ni leur authenticité, ni l’exécution des engagements. Les prix « Cardmarket » affichés sont des repères.
        Les membres s’engagent à décrire honnêtement leurs cartes, à ne proposer que des cartes authentiques et à respecter la loi, notamment fiscale, applicable à leurs ventes.
        {' '}[À COMPLÉTER : conditions générales d’utilisation et procédure de signalement des contenus et abus, à faire valider par un juriste avant ouverture au public.]
      </p>

      <h2>Sources et marques</h2>
      <p>
        Les informations sur les cartes et les prix proviennent de l’API ouverte TCGdex, qui relaie des données Cardmarket.
        {' '}{SITE_NAME} n’est affilié ni à Nintendo, Creatures, GAME FREAK, The Pokémon Company, Cardmarket ni TCGdex.
        Pokémon et les noms de cartes sont des marques de leurs propriétaires respectifs.
      </p>

      <h2>Avertissement</h2>
      <p>
        Les prix sont indicatifs, issus du marché de la revente, et peuvent différer de la valeur réelle d’une carte selon son état,
        sa langue et son édition. Rien sur ce site ne constitue un conseil en investissement.
      </p>
    </div>
  );
}
