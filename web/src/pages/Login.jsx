import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { post } from '../api.js';
import { useApp } from '../App.jsx';
import { TruckIcon } from '../components/icons.jsx';

export default function Login() {
  const { appName, refreshMe } = useApp();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  async function sendCode() {
    setErr(''); setInfo('');
    if (!email.trim()) return setErr('请先输入校园邮箱');
    setBusy(true);
    try {
      const d = await post('/auth/send-code', { email: email.trim() });
      setInfo('验证码已发送到邮箱，请查收');
      setCooldown(60);
    } catch (e) { setErr(e.message); }
    finally { setBusy(false); }
  }

  async function submit(e) {
    e.preventDefault();
    setErr(''); setBusy(true);
    try {
      await post('/auth/login', { email: email.trim(), code: code.trim() });
      await refreshMe();
      nav('/');
    } catch (e2) { setErr(e2.message); }
    finally { setBusy(false); }
  }

  return (
    <div className="page center">
      <div className="auth-card">
        <div className="logo"><TruckIcon size={44} /></div>
        <h1>{appName}</h1>
        <p className="muted small center-text">用学校邮箱登录，进入你的学校</p>
        <form onSubmit={submit}>
          <input placeholder="邮箱（如 123456@xxx.edu.cn）" value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="username" />
          <div className="code-row">
            <input placeholder="验证码" value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" maxLength={6} />
            <button type="button" className="btn ghost sm" disabled={busy || cooldown > 0} onClick={sendCode}>
              {cooldown > 0 ? `${cooldown}s` : '获取验证码'}
            </button>
          </div>
          {err && <div className="error">{err}</div>}
          {info && <div className="notice success small">{info}</div>}
          <button className="btn primary block" disabled={busy}>{busy ? '登录中…' : '登录'}</button>
        </form>
        <p className="muted small center-text">仅限本校校园邮箱</p>
      </div>
    </div>
  );
}
