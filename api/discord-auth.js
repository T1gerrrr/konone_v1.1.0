// POST /api/discord-auth — Liên kết tài khoản Discord chính chủ qua OAuth2 (scope: identify)
// Lấy Avatar (hỗ trợ cả GIF Nitro), Khung trang trí Avatar (avatar_decoration_data) và Banner.
//
// Env cần cấu hình trên Vercel:
//   DISCORD_CLIENT_ID      — Client ID của ứng dụng trong Discord Developer Portal
//   DISCORD_CLIENT_SECRET  — Client Secret của ứng dụng trong Discord Developer Portal
//   DISCORD_REDIRECT_URI   — (Tùy chọn) URL callback cố định, ví dụ https://konone.online/edit-profile
//                            Nếu bỏ trống, tự lấy `${origin}/edit-profile` (cần thêm URL này trong Discord OAuth2 Redirects)
const crypto = require('crypto');
const { adminDb, requireUser } = require('./_lib/common');

const STATE_COLLECTION = 'discordOAuthStates';
const STATE_TTL_MS = 10 * 60 * 1000; // 10 phút

function fail(res, status, error, code) {
  return res.status(status).json({ error, code });
}

function getDiscordConfig() {
  const clientId = String(process.env.DISCORD_CLIENT_ID || '').trim();
  const clientSecret = String(process.env.DISCORD_CLIENT_SECRET || '').trim();
  const fixedRedirect = String(process.env.DISCORD_REDIRECT_URI || '').trim();
  return { clientId, clientSecret, fixedRedirect };
}

function resolveSafeOrigin(req, bodyOrigin) {
  const candidates = [
    bodyOrigin,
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

function buildDiscordAvatarUrl(u) {
  if (u.avatar) {
    const ext = String(u.avatar).startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.${ext}?size=512`;
  }
  // Avatar mặc định của Discord khi user chưa đặt ảnh
  let index = 0;
  if (u.discriminator && u.discriminator !== '0') {
    index = Number(u.discriminator) % 5;
  } else if (u.id) {
    try {
      index = Number((BigInt(u.id) >> BigInt(22)) % BigInt(6));
    } catch (_) {
      index = 0;
    }
  }
  return `https://cdn.discordapp.com/embed/avatars/${index}.png`;
}

function buildDiscordDecorationUrl(u) {
  const asset = u.avatar_decoration_data && u.avatar_decoration_data.asset;
  if (!asset) return '';
  return `https://cdn.discordapp.com/avatar-decoration-presets/${asset}.png?size=240`;
}

function buildDiscordBannerUrl(u) {
  if (!u.banner) return '';
  const ext = String(u.banner).startsWith('a_') ? 'gif' : 'png';
  return `https://cdn.discordapp.com/banners/${u.id}/${u.banner}.${ext}?size=1024`;
}

function isDiscordCdnUrl(url) {
  return typeof url === 'string' && /^https:\/\/cdn\.discordapp\.com\//i.test(url);
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return fail(res, 405, 'Method not allowed');
  }

  let decoded;
  try {
    decoded = await requireUser(req);
  } catch (_) {
    return fail(res, 401, 'Phiên đăng nhập không hợp lệ.', 'auth/invalid-token');
  }

  let body;
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  } catch (_) {
    return fail(res, 400, 'Dữ liệu không hợp lệ.', 'discord/bad-request');
  }

  const uid = decoded.uid;
  const db = adminDb();
  const action = body.action;

  try {
    if (action === 'start') {
      const { clientId, clientSecret, fixedRedirect } = getDiscordConfig();
      if (!clientId || !clientSecret) {
        return fail(
          res,
          503,
          'Chưa cấu hình DISCORD_CLIENT_ID và DISCORD_CLIENT_SECRET trên server (Vercel).',
          'discord/not-configured'
        );
      }

      const redirectUri = fixedRedirect || `${resolveSafeOrigin(req, body.origin)}/edit-profile`;
      const state = `dc_${crypto.randomBytes(24).toString('hex')}`;

      await db.collection(STATE_COLLECTION).doc(state).set({
        uid,
        redirectUri,
        createdAt: Date.now(),
        expiresAt: Date.now() + STATE_TTL_MS
      });

      const params = new URLSearchParams({
        client_id: clientId,
        response_type: 'code',
        redirect_uri: redirectUri,
        scope: 'identify',
        state,
        prompt: 'consent'
      });

      return res.status(200).json({
        ok: true,
        url: `https://discord.com/oauth2/authorize?${params.toString()}`
      });
    }

    if (action === 'exchange') {
      const { clientId, clientSecret } = getDiscordConfig();
      if (!clientId || !clientSecret) {
        return fail(
          res,
          503,
          'Chưa cấu hình DISCORD_CLIENT_ID và DISCORD_CLIENT_SECRET trên server.',
          'discord/not-configured'
        );
      }

      const code = String(body.code || '').trim();
      const state = String(body.state || '').trim();
      if (!code || !/^dc_[a-f0-9]{48}$/i.test(state)) {
        return fail(res, 400, 'Thiếu mã xác thực Discord hợp lệ.', 'discord/invalid-state');
      }

      // Xác thực CSRF state 1 lần duy nhất trong transaction
      const stateRef = db.collection(STATE_COLLECTION).doc(state);
      const stateCheck = await db.runTransaction(async (tx) => {
        const snap = await tx.get(stateRef);
        if (!snap.exists) return { error: 'Phiên liên kết Discord không tồn tại hoặc đã dùng.', code: 'discord/state-not-found' };
        const data = snap.data();
        tx.delete(stateRef);
        if (data.uid !== uid) return { error: 'Phiên liên kết không khớp với tài khoản hiện tại.', code: 'discord/state-mismatch' };
        if (Date.now() > data.expiresAt) return { error: 'Phiên liên kết Discord đã hết hạn. Hãy thử lại.', code: 'discord/state-expired' };
        return { ok: true, redirectUri: data.redirectUri };
      });

      if (stateCheck.error) {
        return fail(res, 400, stateCheck.error, stateCheck.code);
      }

      // Đổi authorization code lấy access_token từ Discord
      const tokenBody = new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'authorization_code',
        code,
        redirect_uri: stateCheck.redirectUri
      });

      const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: tokenBody.toString()
      });
      const tokenData = await tokenRes.json().catch(() => ({}));
      if (!tokenRes.ok || !tokenData.access_token) {
        console.error('Discord token exchange failed:', tokenRes.status, tokenData);
        return fail(
          res,
          400,
          'Không thể xác thực với Discord. Kiểm tra lại Redirect URI trong Discord Developer Portal.',
          'discord/token-failed'
        );
      }

      // Lấy thông tin hồ sơ Discord (@me)
      const meRes = await fetch('https://discord.com/api/users/@me', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` }
      });
      const me = await meRes.json().catch(() => ({}));
      if (!meRes.ok || !me.id) {
        console.error('Discord /users/@me failed:', meRes.status, me);
        return fail(res, 502, 'Không thể tải thông tin từ Discord.', 'discord/fetch-failed');
      }

      const discordProfile = {
        id: String(me.id),
        username: String(me.username || ''),
        globalName: String(me.global_name || me.username || ''),
        avatarUrl: buildDiscordAvatarUrl(me),
        decorationUrl: buildDiscordDecorationUrl(me),
        bannerUrl: buildDiscordBannerUrl(me),
        linkedAt: new Date().toISOString()
      };

      // Lưu vào users/{uid} (kể cả khi user chưa tạo hồ sơ) và đồng bộ lên hồ sơ thật nếu có
      await db.collection('users').doc(uid).set(
        { discord: discordProfile, updatedAt: new Date() },
        { merge: true }
      );

      const profilesSnap = await db.collection('profiles').where('userId', '==', uid).get();
      const realProfile = profilesSnap.docs.find((d) => !d.data().isStub);
      if (realProfile) {
        const p = realProfile.data();
        const prevCustomAvatar =
          p.customAvatar || (!isDiscordCdnUrl(p.avatar) ? String(p.avatar || '') : '');
        const nextOther = {
          ...(p.otherSettings || {}),
          useDiscordAvatar: true,
          ...(discordProfile.decorationUrl ? { discordAvatarDecoration: true } : {})
        };
        const patch = {
          discord: discordProfile,
          avatar: discordProfile.avatarUrl,
          customAvatar: prevCustomAvatar,
          otherSettings: nextOther,
          updatedAt: new Date()
        };
        if (discordProfile.decorationUrl) {
          patch.avatarFrame = discordProfile.decorationUrl;
        }
        await realProfile.ref.update(patch);
      }

      return res.status(200).json({ ok: true, discord: discordProfile });
    }

    if (action === 'unlink') {
      await db.collection('users').doc(uid).set(
        { discord: null, updatedAt: new Date() },
        { merge: true }
      );

      const profilesSnap = await db.collection('profiles').where('userId', '==', uid).get();
      let restoredAvatar = '';
      const batch = db.batch();
      profilesSnap.docs.forEach((docSnap) => {
        const p = docSnap.data();
        const fallbackAvatar = p.customAvatar || (!isDiscordCdnUrl(p.avatar) ? String(p.avatar || '') : '');
        if (!p.isStub) restoredAvatar = fallbackAvatar;
        const nextOther = { ...(p.otherSettings || {}), useDiscordAvatar: false };
        const patch = {
          discord: null,
          otherSettings: nextOther,
          updatedAt: new Date()
        };
        if (isDiscordCdnUrl(p.avatar)) {
          patch.avatar = fallbackAvatar;
        }
        if (isDiscordCdnUrl(p.avatarFrame)) {
          patch.avatarFrame = '';
        }
        batch.update(docSnap.ref, patch);
      });
      if (!profilesSnap.empty) await batch.commit();

      return res.status(200).json({ ok: true, restoredAvatar });
    }

    return fail(res, 400, 'Hành động không hợp lệ.', 'discord/invalid-action');
  } catch (err) {
    console.error('discord-auth error:', err);
    return fail(res, 500, err.message || 'Có lỗi xảy ra khi liên kết Discord.', 'discord/failed');
  }
};
