import AuthForm from '../../components/AuthForm.js';
export const metadata = { title: 'connexion' };
export default function Page({ searchParams }) { return <AuthForm mode="login" next={typeof searchParams?.next === 'string' ? searchParams.next : '/'} />; }
