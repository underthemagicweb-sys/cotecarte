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

      <h2>Données et vie privée</h2>
      <p>
        Ce site n’a pas de compte utilisateur, n’utilise aucun cookie de suivi et ne contient aucun outil de mesure d’audience.
        Votre liste de cartes suivies est stockée uniquement dans votre navigateur (stockage local) ; nous n’y avons pas accès
        et vous pouvez l’effacer à tout moment en retirant les cartes ou en vidant les données du site.
        L’hébergeur peut conserver des journaux techniques (adresse IP, date de requête) pour la sécurité du service.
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
