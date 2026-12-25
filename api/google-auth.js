// Đăng nhập / đăng ký bằng Google (Gmail): gửi đồng thời mã OTP 6 số và đường dẫn đăng nhập 1 chạm (Magic Link) qua Gmail SMTP.
// Env (dùng chung với send-otp.js): GMAIL_USER, GMAIL_APP_PASSWORD, FIREBASE_SERVICE_ACCOUNT
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const { adminAuth, adminDb } = require('./_lib/common');

const COLLECTION = 'googleLoginTokens';
const TOKEN_TTL_MS = 10 * 60 * 1000; // 10 phút
const RESEND_COOLDOWN_MS = 60 * 1000; // 60 giây
const MAX_ATTEMPTS = 5;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(raw) {
  return String(raw || '').trim().toLowerCase();
}

function docKeyForEmail(email) {
  return crypto.createHash('sha256').update(email).digest('hex');
}

function hashSecret(email, secret) {
  return crypto.createHash('sha256').update(`${email}:${secret}`).digest('hex');
}

function safeEqualHex(aHex, bHex) {
  if (!aHex || !bHex) return false;
  const a = Buffer.from(aHex, 'utf8');
  const b = Buffer.from(bHex, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function resolveSafeOrigin(req) {
  const candidates = [
    req.body && req.body.origin,
    req.headers && req.headers.origin,
    req.headers && req.headers.host ? `https://${req.headers.host}` : ''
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

function buildEmailHtml({ code, magicLink }) {
  return `
  <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:500px;margin:0 auto;padding:28px 24px;background:#0f0f13;color:#f4f4f5;border-radius:16px;border:1px solid #26262e">
    <div style="margin-bottom:18px;font-size:18px;font-weight:700;letter-spacing:-0.2px;color:#ffffff">
      KonOne <span style="color:#f65c5c">•</span> Đăng nhập bằng Google
    </div>
    <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#d4d4d8">
      Bạn vừa yêu cầu đăng nhập nhanh vào KonOne qua Gmail. Bạn có thể chọn <strong>1 trong 2 cách</strong> bên dưới:
    </p>

    <div style="text-align:center;margin:22px 0">
      <a href="${magicLink}" style="display:inline-block;padding:13px 28px;border-radius:10px;background:#f65c5c;color:#ffffff;font-weight:700;font-size:14px;text-decoration:none">
        Đăng nhập ngay vào KonOne
      </a>
    </div>

    <div style="margin:20px 0;padding:18px;border-radius:12px;background:#18181f;border:1px solid #2b2b36;text-align:center">
      <div style="font-size:12px;color:#a1a1aa;margin-bottom:8px">Hoặc nhập mã xác thực 6 chữ số:</div>
      <div style="font-size:32px;font-weight:800;letter-spacing:10px;color:#ffffff;padding-left:10px">${code}</div>
    </div>

    <p style="margin:16px 0 8px;font-size:12px;line-height:1.55;color:#a1a1aa">
      Mã và đường dẫn có hiệu lực trong <strong>10 phút</strong> và chỉ dùng được 1 lần. Nếu nút bấm không hoạt động, hãy sao chép liên kết sau vào trình duyệt:
    </p>
    <p style="margin:0 0 14px;font-size:11px;word-break:break-all;color:#f87171">${magicLink}</p>
    <p style="margin:0;font-size:12px;color:#71717a">
      Nếu bạn không thực hiện yêu cầu này, hãy bỏ qua email này.
    </p>
  </div>`;
}

function fail(status, code, error) {
  const err = new Error(error);
  err.status = status;
  err.authCode = code;
  return err;
}

async function handleSend(req, res) {
  const email = normalizeEmail(req.body && req.body.email);
  if (!EMAIL_RE.test(email)) {
    throw fail(400, 'google-auth/invalid-email', 'Vui lòng nhập địa chỉ Gmail / email hợp lệ.');
  }

  const db = adminDb();
  const ref = db.collection(COLLECTION).doc(docKeyForEmail(email));
  const snap = await ref.get();
  const now = Date.now();

  if (snap.exists) {
    const wait = (snap.data().lastSentAt || 0) + RESEND_COOLDOWN_MS - now;
    if (wait > 0) {
      return res.status(429).json({
        error: `Vui lòng đợi ${Math.ceil(wait / 1000)} giây trước khi gửi lại.`,
        code: 'google-auth/cooldown',
        retryAfter: Math.ceil(wait / 1000),
      });
    }
  }

  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  const token = crypto.randomBytes(32).toString('hex');
  const origin = resolveSafeOrigin(req);
  const magicLink = `${origin}/login?g_email=${encodeURIComponent(email)}&g_token=${token}`;

  await ref.set({
    email,
    codeHash: hashSecret(email, code),
    tokenHash: hashSecret(email, token),
    expiresAt: now + TOKEN_TTL_MS,
    attempts: 0,
    lastSentAt: now,
  });

  try {
    await getTransporter().sendMail({
      from: `"KonOne" <${(process.env.GMAIL_USER || '').trim()}>`,
      to: email,
      subject: `${code} là mã & liên kết đăng nhập KonOne của bạn`,
      text: `Mã đăng nhập KonOne của bạn là: ${code}\nHoặc bấm vào liên kết sau để đăng nhập ngay (hiệu lực 10 phút): ${magicLink}`,
      html: buildEmailHtml({ code, magicLink }),
    });
  } catch (mailErr) {
    await ref.delete().catch(() => { });
    throw mailErr;
  }

  return res.status(200).json({ ok: true, cooldown: RESEND_COOLDOWN_MS / 1000 });
}

async function handleVerify(req, res) {
  const email = normalizeEmail(req.body && req.body.email);
  const code = String((req.body && req.body.code) || '').trim();
  const token = String((req.body && req.body.token) || '').trim();

  if (!EMAIL_RE.test(email)) {
    throw fail(400, 'google-auth/invalid-email', 'Địa chỉ email không hợp lệ.');
  }
  const hasCode = /^\d{6}$/.test(code);
  const hasToken = /^[a-f0-9]{64}$/i.test(token);
  if (!hasCode && !hasToken) {
    throw fail(400, 'google-auth/invalid-credential', 'Mã xác thực phải gồm 6 chữ số hoặc dùng liên kết hợp lệ.');
  }

  const db = adminDb();
  const ref = db.collection(COLLECTION).doc(docKeyForEmail(email));

  const failure = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) {
      return fail(400, 'google-auth/not-found', 'Liên kết hoặc mã không tồn tại hoặc đã được sử dụng. Hãy gửi mã mới.');
    }
    const data = snap.data();

    if (Date.now() > data.expiresAt) {
      tx.delete(ref);
      return fail(400, 'google-auth/expired', 'Mã và liên kết đã hết hạn. Hãy gửi mã mới.');
    }
    if (data.attempts >= MAX_ATTEMPTS) {
      tx.delete(ref);
      return fail(429, 'google-auth/too-many-attempts', 'Nhập sai quá nhiều lần. Hãy gửi mã mới.');
    }

    const valid = hasToken
      ? safeEqualHex(hashSecret(email, token), data.tokenHash)
      : safeEqualHex(hashSecret(email, code), data.codeHash);

    if (!valid) {
      tx.update(ref, { attempts: data.attempts + 1 });
      const left = MAX_ATTEMPTS - data.attempts - 1;
      return fail(
        400,
        'google-auth/wrong-code',
        hasToken
          ? 'Liên kết đăng nhập không hợp lệ. Hãy gửi lại.'
          : `Mã không đúng. Còn ${left} lần thử.`
      );
    }

    tx.delete(ref);
    return null;
  });

  if (failure) throw failure;

  // Tìm hoặc tự tạo tài khoản Firebase Auth và đánh dấu đã xác thực email
  const auth = adminAuth();
  let userRecord;
  try {
    userRecord = await auth.getUserByEmail(email);
    if (!userRecord.emailVerified) {
      userRecord = await auth.updateUser(userRecord.uid, { emailVerified: true });
    }
  } catch (err) {
    if (err.code === 'auth/user-not-found') {
      userRecord = await auth.createUser({
        email,
        emailVerified: true,
        displayName: email.split('@')[0],
      });
    } else {
      throw err;
    }
  }

  const customToken = await auth.createCustomToken(userRecord.uid);
  return res.status(200).json({ ok: true, customToken, email: userRecord.email });
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const action = req.body && req.body.action;
    if (action === 'send') return await handleSend(req, res);
    if (action === 'verify') return await handleVerify(req, res);
    return res.status(400).json({ error: 'Invalid action', code: 'google-auth/invalid-action' });
  } catch (err) {
    if (!err.authCode) console.error('google-auth error:', err);
    return res.status(err.status || 500).json({
      error: err.message || 'Đã có lỗi xảy ra',
      code: err.authCode || err.code,
    });
  }
};
