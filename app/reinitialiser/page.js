import AuthForm from '../../components/AuthForm.js';
export default function Page({ searchParams }) { return <AuthForm mode="reset" token={typeof searchParams?.token === 'string' ? searchParams.token : ''} />; }
