import Link from 'next/link';
export default function NotFound() {
  return (
    <div className="wrap">
      <h1>Carte introuvable</h1>
      <p className="lead">Cette carte n’existe pas dans la langue choisie, ou n’est plus référencée. Essayez un autre drapeau en haut de la page.</p>
      <p><Link href="/">Retour à la recherche</Link></p>
    </div>
  );
}
