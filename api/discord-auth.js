// POST /api/discord-auth — Đăng nhập & Liên kết Discord chính chủ qua OAuth2 (scope: identify email)
// Lấy toàn bộ thông tin Discord: Avatar (hỗ trợ GIF Nitro), Banner, Khung trang trí (avatar_decoration_data),
// email, Nitro, locale, 2FA, flags, clan... và tự tạo hồ sơ tạm với username Discord khi đăng nhập lần đầu.
//
// Env cần cấu hình trên Vercel:
//   DISCORD_CLIENT_ID             — Client ID trong Discord Developer Portal
//   DISCORD_CLIENT_SECRET         — Client Secret trong Discord Developer Portal
//   DISCORD_REDIRECT_URI          — (Tùy chọn) URL callback liên kết hồ sơ, mặc định ${origin}/edit-profile
//   DISCORD_LOGIN_REDIRECT_URI    — (Tùy chọn) URL callback đăng nhập, mặc định ${origin}/login
const crypto = require('crypto');
const { adminAuth, adminDb, requireUser } = require('./_lib/common');

const STATE_COLLECTION = 'discordOAuthStates';
const STATE_TTL_MS = 10 * 60 * 1000; // 10 phút

function fail(res, status, error, code) {
  return res.status(status).json({ error, code });
}

function getDiscordConfig() {
  const clientId = String(process.env.DISCORD_CLIENT_ID || '').trim();
  const clientSecret = String(process.env.DISCORD_CLIENT_SECRET || '').trim();
  const fixedLinkRedirect = String(process.env.DISCORD_REDIRECT_URI || '').trim();
  const fixedLoginRedirect = String(process.env.DISCORD_LOGIN_REDIRECT_URI || '').trim();
  return { clientId, clientSecret, fixedLinkRedirect, fixedLoginRedirect };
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

function pickDiscordClan(u) {
  const list = [u.primary_guild, u.clan].filter((c) => c && typeof c === 'object');
  const withBadge = list.find((c) => c.identity_guild_id && c.badge);
  if (withBadge) return withBadge;
  const withTag = list.find((c) => c.tag && String(c.tag).trim());
  return withTag || list[0] || null;
}

function buildDiscordClanBadgeUrl(clan) {
  if (!clan || !clan.identity_guild_id || !clan.badge) return '';
  return `https://cdn.discordapp.com/guild-tag-badges/${clan.identity_guild_id}/${clan.badge}.png?size=64`;
}

function isDiscordCdnUrl(url) {
  return typeof url === 'string' && /^https:\/\/cdn\.discordapp\.com\//i.test(url);
}

// Chuyển toàn bộ dữ liệu /users/@me sang đối tượng sạch để lưu vào Firestore & hiển thị trong Admin
function buildFullDiscordProfile(me, nowIso) {
  return {
    id: String(me.id),
    username: String(me.username || ''),
    globalName: String(me.global_name || me.username || ''),
    discriminator: String(me.discriminator || '0'),
    email: me.email ? String(me.email) : null,
    verified: Boolean(me.verified),
    locale: me.locale ? String(me.locale) : null,
    mfaEnabled: Boolean(me.mfa_enabled),
    premiumType: Number(me.premium_type) || 0, // 0: Không, 1: Nitro Classic, 2: Nitro, 3: Nitro Basic
    flags: Number(me.flags) || 0,
    publicFlags: Number(me.public_flags) || 0,
    accentColor: me.accent_color != null ? Number(me.accent_color) : null,
    bannerColor: me.banner_color ? String(me.banner_color) : null,
    avatar: me.avatar ? String(me.avatar) : null,
    banner: me.banner ? String(me.banner) : null,
    avatarUrl: buildDiscordAvatarUrl(me),
    bannerUrl: buildDiscordBannerUrl(me),
    avatarDecorationData: me.avatar_decoration_data || null,
    decorationUrl: buildDiscordDecorationUrl(me),
    clan: pickDiscordClan(me),
    primaryGuild: me.primary_guild || null,
    clanBadgeUrl: buildDiscordClanBadgeUrl(pickDiscordClan(me)),
    raw: me,
    linkedAt: nowIso,
    lastSyncedAt: nowIso
  };
}

// Đổi authorization code lấy thông tin Discord @me
async function fetchDiscordMe({ clientId, clientSecret, code, redirectUri }) {
  const tokenBody = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri
  });

  const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: tokenBody.toString()
  });
  const tokenData = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !tokenData.access_token) {
    console.error('Discord token exchange failed:', tokenRes.status, tokenData);
    const err = new Error('Không thể xác thực với Discord. Kiểm tra lại Redirect URI trong Discord Developer Portal.');
    err.status = 400;
    err.dcCode = 'discord/token-failed';
    throw err;
  }

  const meRes = await fetch('https://discord.com/api/users/@me', {
    headers: { Authorization: `Bearer ${tokenData.access_token}` }
  });
  const me = await meRes.json().catch(() => ({}));
  if (!meRes.ok || !me.id) {
    console.error('Discord /users/@me failed:', meRes.status, me);
    const err = new Error('Không thể tải thông tin từ Discord.');
    err.status = 502;
    err.dcCode = 'discord/fetch-failed';
    throw err;
  }
  return me;
}

// Tạo username tạm hợp lệ [a-z0-9] từ username Discord và đảm bảo không trùng trong collection profiles
async function pickUniqueDiscordUsername(db, discordUsername, discordId) {
  let base = String(discordUsername || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 22);
  if (base.length < 3) {
    base = `dc${String(discordId || '').slice(-6)}`;
  }

  const candidates = [
    base,
    `${base}${String(discordId || '').slice(-3)}`,
    `${base}${String(discordId || '').slice(-4)}`,
    `${base}${crypto.randomInt(100, 999)}`,
    `dc${String(discordId || '').slice(-8)}`
  ];

  for (const cand of candidates) {
    const snap = await db.collection('profiles').where('username', '==', cand).limit(1).get();
    if (snap.empty) return cand;
  }
  return `${base.slice(0, 14)}${Date.now().toString(36).slice(-5)}`;
}

// Tìm hoặc tạo Firebase Auth user tương ứng với tài khoản Discord
async function resolveOrCreateAuthUser(db, me, discordProfile) {
  const auth = adminAuth();

  // 1. Ưu tiên tìm theo discordId đã lưu trong Firestore users/{uid}
  const byDiscord = await db.collection('users').where('discordId', '==', discordProfile.id).limit(1).get();
  if (!byDiscord.empty) {
    const existingUid = byDiscord.docs[0].id;
    try {
      let record = await auth.getUser(existingUid);
      const patch = {};
      if (!record.emailVerified) patch.emailVerified = true;
      if (!record.photoURL && discordProfile.avatarUrl) patch.photoURL = discordProfile.avatarUrl;
      if (!record.displayName && discordProfile.globalName) patch.displayName = discordProfile.globalName;
      if (Object.keys(patch).length) record = await auth.updateUser(record.uid, patch);
      return record;
    } catch (_) {
      // Nếu Auth user cũ đã bị xóa, tiếp tục tìm theo email hoặc tạo mới
    }
  }

  // 2. Nếu Discord trả email, kiểm tra xem đã có tài khoản Firebase dùng email này chưa
  if (discordProfile.email) {
    try {
      let record = await auth.getUserByEmail(discordProfile.email);
      const patch = {};
      if (!record.emailVerified) patch.emailVerified = true;
      if (!record.photoURL && discordProfile.avatarUrl) patch.photoURL = discordProfile.avatarUrl;
      if (!record.displayName && discordProfile.globalName) patch.displayName = discordProfile.globalName;
      if (Object.keys(patch).length) record = await auth.updateUser(record.uid, patch);
      return record;
    } catch (err) {
      if (err.code !== 'auth/user-not-found') throw err;
    }
  }

  // 3. Tạo tài khoản Firebase Auth mới (đánh dấu emailVerified = true để vào thẳng Dashboard)
  const createPayload = {
    emailVerified: true,
    displayName: discordProfile.globalName || discordProfile.username || 'Discord User',
    photoURL: discordProfile.avatarUrl
  };
  if (discordProfile.email) {
    createPayload.email = discordProfile.email;
  } else {
    createPayload.uid = `discord_${discordProfile.id}`;
  }
  return auth.createUser(createPayload);
}

// Đồng bộ hoặc tự tạo hồ sơ KonOne từ thông tin Discord (avatar, banner, khung, username tạm)
async function syncProfileWithDiscord(db, uid, discordProfile, { createIfMissing = false } = {}) {
  const now = new Date();
  const profilesSnap = await db.collection('profiles').where('userId', '==', uid).get();
  const realProfile = profilesSnap.docs.find((d) => !d.data().isStub);
  const stubProfile = profilesSnap.docs.find((d) => d.data().isStub);

  if (realProfile) {
    const p = realProfile.data();
    const prevCustomAvatar =
      p.customAvatar || (!isDiscordCdnUrl(p.avatar) ? String(p.avatar || '') : '');
    const useAvatar = !p.avatar || Boolean(p.otherSettings && p.otherSettings.useDiscordAvatar) || !createIfMissing;
    const clanTag = discordProfile.clan && discordProfile.clan.tag ? String(discordProfile.clan.tag).trim().slice(0, 8) : '';
    const nextOther = {
      ...(p.otherSettings || {}),
      ...(useAvatar ? { useDiscordAvatar: true } : {}),
      ...(discordProfile.decorationUrl ? { discordAvatarDecoration: true } : {}),
      ...(clanTag && !p.discordTag ? { showDiscordTag: true } : {})
    };
    const patch = {
      discord: discordProfile,
      customAvatar: prevCustomAvatar,
      otherSettings: nextOther,
      updatedAt: now
    };
    if (clanTag && !p.discordTag) {
      patch.discordTag = clanTag;
    }
    if (useAvatar && discordProfile.avatarUrl) {
      patch.avatar = discordProfile.avatarUrl;
    }
    if (discordProfile.decorationUrl && (!p.avatarFrame || isDiscordCdnUrl(p.avatarFrame) || !createIfMissing)) {
      patch.avatarFrame = discordProfile.decorationUrl;
    }
    if (discordProfile.bannerUrl) {
      if (!p.coverImage || isDiscordCdnUrl(p.coverImage)) patch.coverImage = discordProfile.bannerUrl;
      if (!p.backgroundImage || isDiscordCdnUrl(p.backgroundImage)) patch.backgroundImage = discordProfile.bannerUrl;
    }
    await realProfile.ref.update(patch);
    return { isNewProfile: false, username: p.username || '' };
  }

  if (!createIfMissing) {
    return { isNewProfile: false, username: '' };
  }

  // Tạo hồ sơ mới tự động với username tạm từ Discord, avatar, banner và khung trang trí Discord
  const tempUsername = await pickUniqueDiscordUsername(db, discordProfile.username, discordProfile.id);
  const clanTag = discordProfile.clan && discordProfile.clan.tag ? String(discordProfile.clan.tag).trim().slice(0, 8) : '';
  const newProfileData = {
    username: tempUsername,
    userId: uid,
    displayName: discordProfile.globalName || discordProfile.username || tempUsername,
    bio: '',
    email: discordProfile.email || '',
    phone: '',
    location: '',
    website: '',
    avatar: discordProfile.avatarUrl || '',
    customAvatar: '',
    avatarFrame: discordProfile.decorationUrl || '',
    discordTag: clanTag,
    coverImage: discordProfile.bannerUrl || '',
    backgroundImage: discordProfile.bannerUrl || '',
    backgroundVideo: '',
    musicUrl: '',
    effect: 'none',
    layout: 'card',
    lanyardStrapColor: '#f65c5c',
    lanyardCardColor: '#18161c',
    lanyardBadgeLabel: 'KONONE PASS',
    cardColor: '#1b1b1b',
    textColor: '#ffffff',
    bgColor: discordProfile.bannerColor || '#000000',
    iconColor: '#ffffff',
    profileOpacity: 0,
    profileBlur: 0,
    profileGradient: false,
    socialPosition: 'inside',
    socialLinks: {},
    hashtags: [],
    otherSettings: {
      monochromeIcons: true,
      animatedTitle: false,
      swapBoxColors: false,
      volumeControl: true,
      useDiscordAvatar: true,
      discordAvatarDecoration: Boolean(discordProfile.decorationUrl),
      showDiscordTag: Boolean(clanTag),
      avatarBorder: false,
      showLinks: true
    },
    discord: discordProfile,
    viewCount: 0,
    isPremium: false,
    isHidden: false,
    isStub: false,
    createdFrom: 'discord',
    createdAt: now,
    updatedAt: now
  };

  if (stubProfile) {
    await stubProfile.ref.set({ ...stubProfile.data(), ...newProfileData }, { merge: true });
  } else {
    await db.collection('profiles').add(newProfileData);
  }
  return { isNewProfile: true, username: tempUsername };
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return fail(res, 405, 'Method not allowed');
  }

  let body;
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  } catch (_) {
    return fail(res, 400, 'Dữ liệu không hợp lệ.', 'discord/bad-request');
  }

  const db = adminDb();
  const action = body.action;

  try {
    // ===== 1. ĐĂNG NHẬP / ĐĂNG KÝ BẰNG DISCORD (không cần đăng nhập trước) =====
    if (action === 'login-start') {
      const { clientId, clientSecret, fixedLoginRedirect } = getDiscordConfig();
      if (!clientId || !clientSecret) {
        return fail(
          res,
          503,
          'Chưa cấu hình DISCORD_CLIENT_ID và DISCORD_CLIENT_SECRET trên server (Vercel).',
          'discord/not-configured'
        );
      }

      const redirectUri = fixedLoginRedirect || `${resolveSafeOrigin(req, body.origin)}/login`;
      const state = `dclogin_${crypto.randomBytes(24).toString('hex')}`;

      await db.collection(STATE_COLLECTION).doc(state).set({
        mode: 'login',
        redirectUri,
        createdAt: Date.now(),
        expiresAt: Date.now() + STATE_TTL_MS
      });

      const params = new URLSearchParams({
        client_id: clientId,
        response_type: 'code',
        redirect_uri: redirectUri,
        scope: 'identify email',
        state,
        prompt: 'consent'
      });

      return res.status(200).json({
        ok: true,
        url: `https://discord.com/oauth2/authorize?${params.toString()}`
      });
    }

    if (action === 'login-exchange') {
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
      if (!code || !/^dclogin_[a-f0-9]{48}$/i.test(state)) {
        return fail(res, 400, 'Thiếu mã xác thực đăng nhập Discord hợp lệ.', 'discord/invalid-state');
      }

      const stateRef = db.collection(STATE_COLLECTION).doc(state);
      const stateCheck = await db.runTransaction(async (tx) => {
        const snap = await tx.get(stateRef);
        if (!snap.exists) return { error: 'Phiên đăng nhập Discord không tồn tại hoặc đã sử dụng.', code: 'discord/state-not-found' };
        const data = snap.data();
        tx.delete(stateRef);
        if (data.mode !== 'login') return { error: 'Trạng thái xác thực không hợp lệ.', code: 'discord/state-mismatch' };
        if (Date.now() > data.expiresAt) return { error: 'Phiên đăng nhập Discord đã hết hạn. Hãy thử lại.', code: 'discord/state-expired' };
        return { ok: true, redirectUri: data.redirectUri };
      });
      if (stateCheck.error) return fail(res, 400, stateCheck.error, stateCheck.code);

      const me = await fetchDiscordMe({
        clientId,
        clientSecret,
        code,
        redirectUri: stateCheck.redirectUri
      });
      const nowIso = new Date().toISOString();
      const discordProfile = { ...buildFullDiscordProfile(me, nowIso), lastLoginAt: nowIso };

      const userRecord = await resolveOrCreateAuthUser(db, me, discordProfile);

      // Lưu toàn bộ thông tin Discord vào users/{uid} (hiển thị đầy đủ trong Admin Web)
      await db.collection('users').doc(userRecord.uid).set(
        {
          discordId: discordProfile.id,
          discord: discordProfile,
          authProvider: 'discord',
          email: userRecord.email || discordProfile.email || null,
          updatedAt: new Date()
        },
        { merge: true }
      );

      // Tự tạo hồ sơ tạm với username Discord + avatar + banner + khung (hoặc đồng bộ nếu đã có)
      const syncResult = await syncProfileWithDiscord(db, userRecord.uid, discordProfile, {
        createIfMissing: true
      });

      const customToken = await adminAuth().createCustomToken(userRecord.uid, {
        provider: 'discord',
        discordId: discordProfile.id
      });

      return res.status(200).json({
        ok: true,
        customToken,
        discord: discordProfile,
        isNewProfile: syncResult.isNewProfile,
        username: syncResult.username
      });
    }

    // ===== 2. LIÊN KẾT / HỦY LIÊN KẾT DISCORD CHO TÀI KHOẢN ĐANG ĐĂNG NHẬP =====
    let decoded;
    try {
      decoded = await requireUser(req);
    } catch (_) {
      return fail(res, 401, 'Phiên đăng nhập không hợp lệ.', 'auth/invalid-token');
    }
    const uid = decoded.uid;

    if (action === 'start') {
      const { clientId, clientSecret, fixedLinkRedirect } = getDiscordConfig();
      if (!clientId || !clientSecret) {
        return fail(
          res,
          503,
          'Chưa cấu hình DISCORD_CLIENT_ID và DISCORD_CLIENT_SECRET trên server (Vercel).',
          'discord/not-configured'
        );
      }

      const redirectUri = fixedLinkRedirect || `${resolveSafeOrigin(req, body.origin)}/edit-profile`;
      const state = `dc_${crypto.randomBytes(24).toString('hex')}`;

      await db.collection(STATE_COLLECTION).doc(state).set({
        mode: 'link',
        uid,
        redirectUri,
        createdAt: Date.now(),
        expiresAt: Date.now() + STATE_TTL_MS
      });

      const params = new URLSearchParams({
        client_id: clientId,
        response_type: 'code',
        redirect_uri: redirectUri,
        scope: 'identify email',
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
      if (stateCheck.error) return fail(res, 400, stateCheck.error, stateCheck.code);

      const me = await fetchDiscordMe({
        clientId,
        clientSecret,
        code,
        redirectUri: stateCheck.redirectUri
      });
      const discordProfile = buildFullDiscordProfile(me, new Date().toISOString());

      await db.collection('users').doc(uid).set(
        { discordId: discordProfile.id, discord: discordProfile, updatedAt: new Date() },
        { merge: true }
      );
      await syncProfileWithDiscord(db, uid, discordProfile, { createIfMissing: false });

      return res.status(200).json({ ok: true, discord: discordProfile });
    }

    if (action === 'unlink') {
      await db.collection('users').doc(uid).set(
        { discordId: null, discord: null, updatedAt: new Date() },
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
        if (isDiscordCdnUrl(p.avatar)) patch.avatar = fallbackAvatar;
        if (isDiscordCdnUrl(p.avatarFrame)) patch.avatarFrame = '';
        if (isDiscordCdnUrl(p.coverImage)) patch.coverImage = '';
        if (isDiscordCdnUrl(p.backgroundImage)) patch.backgroundImage = '';
        batch.update(docSnap.ref, patch);
      });
      if (!profilesSnap.empty) await batch.commit();

      return res.status(200).json({ ok: true, restoredAvatar });
    }

    return fail(res, 400, 'Hành động không hợp lệ.', 'discord/invalid-action');
  } catch (err) {
    if (!err.dcCode) console.error('discord-auth error:', err);
    return fail(res, err.status || 500, err.message || 'Có lỗi xảy ra khi kết nối Discord.', err.dcCode || 'discord/failed');
  }
};
