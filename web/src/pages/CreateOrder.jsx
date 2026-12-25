import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { post } from '../api.js';

export default function CreateOrder() {
  const nav = useNavigate();
  const [form, setForm] = useState({
    title: '', detail: '', pickup: '', addrPublic: '', addrPrivate: '', fee: '', contact: '',
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setErr(''); setBusy(true);
    try {
      const d = await post('/orders', { ...form, fee: Number(form.fee) });
      nav(`/orders/${d.order.id}`);
    } catch (e2) { setErr(e2.message); }
    finally { setBusy(false); }
  }

  return (
    <div className="page">
      <header className="topbar">
        <button className="back" onClick={() => nav(-1)}>←</button>
        <div className="brand">发单</div>
      </header>
      <form className="form" onSubmit={submit}>
        <label>订单内容 *<input placeholder="如：一份黄焖鸡" value={form.title} onChange={set('title')} maxLength={60} /></label>
        <label>订单信息 *（取件时怎么认）
          <input placeholder="如：外卖单写 张三 138****8842" value={form.detail} onChange={set('detail')} maxLength={300} />
        </label>
        <label>取货地点 *<input placeholder="如：东区外卖柜" value={form.pickup} onChange={set('pickup')} maxLength={100} /></label>
        <label>送货地址 *（对外，所有人可见）
          <input placeholder="如：3舍" value={form.addrPublic} onChange={set('addrPublic')} maxLength={100} />
        </label>
        <label>详细地址 *（接单后才可见）
          <input placeholder="如：3舍502，放门口" value={form.addrPrivate} onChange={set('addrPrivate')} maxLength={200} />
          <span className="field-hint">接单前别人只看到上面的送货地址</span>
        </label>
        <label>酬劳（元）*<input placeholder="3" type="number" min="1" step="0.5" value={form.fee} onChange={set('fee')} /></label>
        <label>联系方式（选填，接单后可见）
          <input placeholder="微信 xxx / 到了叫我" value={form.contact} onChange={set('contact')} maxLength={100} />
        </label>
        {err && <div className="error">{err}</div>}
        <button className="btn primary block" disabled={busy}>{busy ? '发布中…' : '发布'}</button>
        <p className="muted small">平台不代收、不抽成，线下自行结算</p>
      </form>
    </div>
  );
}
