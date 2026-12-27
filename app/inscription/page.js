import AuthForm from '../../components/AuthForm.js';
export const metadata = { title: 'inscription' };
export default function Page({ searchParams }) { return <AuthForm mode="register" next={typeof searchParams?.next === 'string' ? searchParams.next : '/'} />; }
