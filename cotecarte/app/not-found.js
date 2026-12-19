import Link from 'next/link';
export default function NotFound() {
  return (
    <div className="wrap">
      <h1>Carte introuvable</h1>
      <p className="lead">Cette carte n’existe pas ou n’est plus référencée.</p>
      <p><Link href="/">Retour à la recherche</Link></p>
    </div>
  );
}
