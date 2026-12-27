import AuthForm from '../../components/AuthForm.js';
export const metadata = { title: 'mot-de-passe-oublie' };
export default function Page({ searchParams }) { return <AuthForm mode="forgot" next={typeof searchParams?.next === 'string' ? searchParams.next : '/'} />; }
