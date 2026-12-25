import { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { get, post } from '../api.js';
import { useApp } from '../App.jsx';

const QUICK_PHRASES = ['我接了', '到了', '放门口了', '取到了'];

export default function OrderDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { refreshMe } = useApp();
  const [order, setOrder] = useState(null);
  const [messages, setMessages] = useState([]);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [showComplaint, setShowComplaint] = useState(false);
  const [complaintReason, setComplaintReason] = useState('');

  const load = useCallback(async () => {
    try {
      const d = await get(`/orders/${id}`);
      setOrder(d.order);
      setMessages(d.messages || []);
    } catch (e) { setErr(e.message); }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  async function act(path) {
    setErr(''); setBusy(true);
    try {
      await post(`/orders/${id}/${path}`);
      await load();
      await refreshMe();
    } catch (e) { setErr(e.message); }
    finally { setBusy(false); }
  }

  async function sendMessage(e) {
    e.preventDefault();
    if (!msg.trim()) return;
    setBusy(true);
    try {
      await post(`/messages/${id}`, { body: msg });
      setMsg('');
      await load();
    } catch (e2) { setErr(e2.message); }
    finally { setBusy(false); }
  }

  async function submitComplaint() {
    if (!complaintReason.trim()) return;
    setBusy(true);
    try {
      await post('/complaints', { orderId: Number(id), reason: complaintReason });
      setShowComplaint(false);
      setComplaintReason('');
      await load();
    } catch (e2) { setErr(e2.message); }
    finally { setBusy(false); }
  }

  if (!order) return <div className="page center muted">{err || '加载中…'}</div>;

  const role = order.myRole;
  const s = order.status;
  const isParty = order.isParty;
  const ended = ['confirmed', 'cancelled', 'disputed'].includes(s);

  return (
    <div className="page">
      <header className="topbar">
        <button className="back" onClick={() => nav(-1)}>←</button>
        <div className="brand">订单 #{order.id}</div>
        <span className="status">{order.statusLabel}</span>
      </header>

      <div className="card">
        <div className="order-row">
          <span className="tag pickup">代取</span>
          <span className="fee">¥{order.fee}</span>
        </div>
        <div className="order-title">{order.title}</div>
        <div className="muted small">{order.detail}</div>
        <hr className="sep" />
        <div className="kv"><span>取货地点</span><span>{order.pickup}</span></div>
        <div className="kv"><span>送货地址</span><span>{order.addrPublic}</span></div>
        <div className="kv">
          <span>详细地址</span>
          <span>{isParty ? order.addrPrivate : <span className="muted">（接单后可见）</span>}</span>
        </div>
        {isParty && order.contact && (
          <div className="kv"><span>联系方式</span><span>{order.contact}</span></div>
        )}
        <div className="kv"><span>发单人</span><span>{order.creatorName}</span></div>
        {order.runnerName && <div className="kv"><span>接单人</span><span>{order.runnerName}</span></div>}
      </div>

      {s === 'open' && role !== 'creator' && (
        <button className="btn primary block" disabled={busy} onClick={() => act('accept')}>接单</button>
      )}
      {s === 'accepted' && role === 'runner' && (
        <button className="btn primary block" disabled={busy} onClick={() => act('deliver')}>我已送达</button>
      )}
      {s === 'delivered' && role === 'creator' && (
        <button className="btn primary block" disabled={busy} onClick={() => act('confirm')}>确认收到</button>
      )}
      {s === 'confirmed' && <div className="notice success">订单已完成</div>}
      {s === 'cancelled' && <div className="notice muted">订单已取消</div>}
      {s === 'disputed' && <div className="notice warn">订单有争议，等待管理员裁定</div>}

      {role === 'creator' && ['open', 'accepted'].includes(s) && (
        <button className="btn ghost block" disabled={busy} onClick={() => act('cancel')}>取消订单</button>
      )}

      {isParty && !ended && order.runnerId && !showComplaint && (
        <button className="btn ghost block" onClick={() => setShowComplaint(true)}>投诉</button>
      )}
      {showComplaint && (
        <div className="card">
          <label>投诉原因<textarea rows={2} value={complaintReason} onChange={(e) => setComplaintReason(e.target.value)} placeholder="一句话说明问题" /></label>
          <div className="row">
            <button className="btn primary sm" disabled={busy} onClick={submitComplaint}>提交投诉</button>
            <button className="btn ghost sm" onClick={() => setShowComplaint(false)}>取消</button>
          </div>
        </div>
      )}

      {isParty && (
        <>
          <h3 className="section-title">站内信</h3>
          <div className="chat">
            {messages.length === 0 && <div className="muted small">还没有消息</div>}
            {messages.map((m) => (
              <div key={m.id} className="bubble">
                <div className="bubble-name">{m.sender_name}</div>
                <div>{m.body}</div>
              </div>
            ))}
          </div>
          {!ended && (
            <>
              <div className="chips">
                {QUICK_PHRASES.map((p) => (
                  <button key={p} type="button" className="chip" onClick={() => setMsg(p)}>{p}</button>
                ))}
              </div>
              <form className="chat-input" onSubmit={sendMessage}>
                <input placeholder="发消息…" value={msg} onChange={(e) => setMsg(e.target.value)} />
                <button className="btn primary sm" disabled={busy || !msg.trim()}>发送</button>
              </form>
            </>
          )}
        </>
      )}

      {err && <div className="error">{err}</div>}
    </div>
  );
}
