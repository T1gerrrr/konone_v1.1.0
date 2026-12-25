// Gửi email thông báo qua Gmail SMTP (dùng chung GMAIL_USER & GMAIL_APP_PASSWORD)
const nodemailer = require('nodemailer');

let transporter;
function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: (process.env.GMAIL_USER || '').trim(),
        pass: (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, ''),
      },
    });
  }
  return transporter;
}

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveOrigin(req) {
  const candidates = [
    req && req.headers && req.headers.origin,
    req && req.headers && req.headers.host ? `https://${req.headers.host}` : ''
  ];
  for (const raw of candidates) {
    if (!raw || typeof raw !== 'string') continue;
    try {
      const url = new URL(raw);
      const isHttps = url.protocol === 'https:';
      const isLocal = url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1');
      if (isHttps || isLocal) return url.origin;
    } catch (_) {
      // Bỏ qua URL không hợp lệ
    }
  }
  return 'https://konone.online';
}

function formatVietnamDate(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(date);
  } catch (_) {
    return date.toISOString().slice(0, 16).replace('T', ' ');
  }
}

function describeSource(source, code) {
  if (source === 'admin') return 'Quản trị viên KonOne nâng cấp trực tiếp';
  if (source === 'invite') return 'Phần thưởng sự kiện Mời bạn';
  if (code) return `Kích hoạt bằng mã ${code}`;
  return 'Kích hoạt gói KonOne Premium';
}

function buildPremiumEmailHtml({ displayName, username, days, expiresText, sourceText, dashboardUrl, profileUrl }) {
  const greetingName = escapeHtml(displayName || (username ? `@${username}` : 'bạn'));
  const safeUsername = username ? `@${escapeHtml(username)}` : '';
  const safeDays = Number(days) || 0;

  return `
  <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:520px;margin:0 auto;padding:28px 24px;background:#0f0f13;color:#f4f4f5;border-radius:16px;border:1px solid #26262e">
    <div style="display:inline-block;padding:4px 12px;border-radius:999px;background:rgba(246,92,92,0.16);border:1px solid rgba(246,92,92,0.35);color:#ff8080;font-size:11px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;margin-bottom:14px">
      KONONE PREMIUM
    </div>

    <h2 style="margin:0 0 10px;font-size:21px;line-height:1.35;color:#ffffff">
      Chúc mừng ${greetingName}, tài khoản của bạn đã lên Premium!
    </h2>

    <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#d4d4d8">
      Tài khoản KonOne${safeUsername ? ` (<strong>${safeUsername}</strong>)` : ''} vừa được nâng cấp thành công gói <strong>Premium</strong>. Tất cả đặc quyền nâng cao hiện đã sẵn sàng cho bạn sử dụng.
    </p>

    <div style="padding:16px 18px;border-radius:12px;background:#17171e;border:1px solid #2a2a35;margin-bottom:20px">
      <table style="width:100%;border-collapse:collapse;font-size:13.5px">
        <tr>
          <td style="padding:6px 0;color:#a1a1aa">Thời hạn cộng thêm</td>
          <td style="padding:6px 0;text-align:right;font-weight:700;color:#4ade80">+${safeDays.toLocaleString('vi-VN')} ngày</td>
        </tr>
        ${expiresText ? `
        <tr>
          <td style="padding:6px 0;color:#a1a1aa">Hiệu lực đến</td>
          <td style="padding:6px 0;text-align:right;font-weight:600;color:#ffffff">${escapeHtml(expiresText)}</td>
        </tr>` : ''}
        <tr>
          <td style="padding:6px 0;color:#a1a1aa">Hình thức nâng cấp</td>
          <td style="padding:6px 0;text-align:right;font-weight:500;color:#e4e4e7">${escapeHtml(sourceText)}</td>
        </tr>
      </table>
    </div>

    <div style="margin:0 0 22px;font-size:13px;line-height:1.7;color:#c4c4cc">
      <div style="font-weight:600;color:#ffffff;margin-bottom:6px">Đặc quyền Premium đã mở khóa:</div>
      • Huy hiệu Kim cương nổi bật trên hồ sơ cá nhân<br>
      • Mở khóa Bố cục Thẻ treo 3D &amp; Bố cục WEB<br>
      • Hiệu ứng chuột Splash / Blob, Video nền &amp; hiệu ứng cao cấp<br>
      • Thêm không giới hạn liên kết mạng xã hội &amp; mẫu hồ sơ Premium
    </div>

    <div style="text-align:center;margin:24px 0 18px">
      <a href="${escapeHtml(dashboardUrl)}" style="display:inline-block;padding:12px 26px;border-radius:10px;background:#f65c5c;color:#ffffff;font-weight:700;font-size:14px;text-decoration:none">
        Vào Dashboard tùy chỉnh ngay
      </a>
      ${profileUrl ? `
      <div style="margin-top:10px">
        <a href="${escapeHtml(profileUrl)}" style="font-size:12.5px;color:#f87171;text-decoration:underline">Xem trang hồ sơ của bạn</a>
      </div>` : ''}
    </div>

    <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid #24242d;font-size:12px;line-height:1.5;color:#71717a">
      Cảm ơn bạn đã đồng hành cùng KonOne. Email này được gửi tự động sau khi tài khoản được nâng cấp Premium.
    </p>
  </div>`;
}

// Gửi email thông báo nâng cấp Premium (không throw ra ngoài để không ảnh hưởng luồng nâng cấp chính)
async function sendPremiumUpgradedEmail({
  to,
  displayName = '',
  username = '',
  days,
  expiresAt,
  source = 'code',
  code = '',
  origin = 'https://konone.online'
}) {
  const recipient = String(to || '').trim();
  const sender = (process.env.GMAIL_USER || '').trim();
  const pass = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');

  if (!recipient) return { sent: false, reason: 'missing-recipient' };
  if (!sender || !pass) return { sent: false, reason: 'smtp-not-configured' };

  const expiresText = formatVietnamDate(expiresAt);
  const sourceText = describeSource(source, code);
  const dashboardUrl = `${origin}/dashboard`;
  const profileUrl = username ? `${origin}/${encodeURIComponent(username)}` : '';

  const text = [
    `Chúc mừng ${displayName || username || 'bạn'}!`,
    `Tài khoản KonOne của bạn đã được nâng cấp Premium thành công (+${days} ngày).`,
    expiresText ? `Hiệu lực đến: ${expiresText}.` : '',
    `Hình thức: ${sourceText}.`,
    `Truy cập ngay: ${dashboardUrl}`
  ].filter(Boolean).join('\n');

  try {
    await getTransporter().sendMail({
      from: `"KonOne" <${sender}>`,
      to: recipient,
      subject: `Tài khoản KonOne của bạn đã được nâng cấp Premium (+${days} ngày)`,
      text,
      html: buildPremiumEmailHtml({
        displayName,
        username,
        days,
        expiresText,
        sourceText,
        dashboardUrl,
        profileUrl
      })
    });
    return { sent: true };
  } catch (err) {
    console.error('sendPremiumUpgradedEmail error:', err);
    return { sent: false, reason: err.message };
  }
}

module.exports = { getTransporter, resolveOrigin, sendPremiumUpgradedEmail };
