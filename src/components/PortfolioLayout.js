import React, { useEffect, useMemo, useRef, useState } from 'react';
import { collection, doc, getDocs, query, updateDoc, where } from 'firebase/firestore';
import { db } from '../firebase';
import { uploadToCloudinary } from '../config/cloudinary';
import { PLATFORM_BY_KEY } from '../constants/socialPlatforms';
import { notifyError, notifySuccess } from '../notify/notify';
import './PortfolioLayout.css';

export const PORTFOLIO_PRESETS = {
  'studio-light': {
    id: 'studio-light',
    nameVi: 'Studio Sáng (Illustration)',
    nameEn: 'Studio Light',
    theme: {
      pageBg: '#e8f1f8',
      cardBg: '#ffffff',
      textColor: '#17192d',
      mutedColor: '#5c647a',
      accentColor: '#2b82c9',
      accentSecondary: '#ec4899',
      radius: 26,
      fontFamily: 'Plus Jakarta Sans'
    },
    defaultBlocks: ['hero', 'about', 'skills', 'gallery']
  },
  'editorial-dark': {
    id: 'editorial-dark',
    nameVi: 'Editorial Đỏ Đen (Tạp chí)',
    nameEn: 'Editorial Dark',
    theme: {
      pageBg: '#0b0608',
      cardBg: '#190b0f',
      textColor: '#f8fafc',
      mutedColor: '#d1b5bd',
      accentColor: '#e11d48',
      accentSecondary: '#fb7185',
      radius: 20,
      fontFamily: 'Space Grotesk'
    },
    defaultBlocks: ['hero', 'story', 'gallery', 'about']
  }
};

const BLOCK_CATALOG = [
  { type: 'hero', labelVi: 'Banner & Tiêu đề', labelEn: 'Hero Banner' },
  { type: 'about', labelVi: 'Giới thiệu (About Me)', labelEn: 'About Me' },
  { type: 'skills', labelVi: 'Học vấn · Kỹ năng · Phần mềm', labelEn: 'Education & Skills' },
  { type: 'story', labelVi: 'Câu chuyện & Ảnh nổi bật', labelEn: 'Editorial Story' },
  { type: 'gallery', labelVi: 'Thư viện Dự án / Ảnh', labelEn: 'Project Gallery' },
  { type: 'links', labelVi: 'Liên kết & Văn bản', labelEn: 'Links & Text Rows' }
];

const LINKS_STYLES = [
  { id: 'soft', labelVi: 'Mềm mại', labelEn: 'Soft' },
  { id: 'torn', labelVi: 'Giấy rách', labelEn: 'Torn Paper' },
  { id: 'cool', labelVi: 'Ngầu (Neon)', labelEn: 'Cool Neon' },
  { id: 'coder', labelVi: 'Coder', labelEn: 'Coder' },
  { id: 'minimal', labelVi: 'Tối giản', labelEn: 'Minimal' }
];

const PORTFOLIO_FONTS = [
  'Plus Jakarta Sans',
  'Space Grotesk',
  'Satoshi',
  'JetBrains Mono',
  'Georgia',
  'Arial'
];

export function createDefaultPortfolioData(profile = {}, presetId = 'studio-light') {
  const preset = PORTFOLIO_PRESETS[presetId] || PORTFOLIO_PRESETS['studio-light'];
  const name = profile.displayName || profile.username || 'Your Name';
  return {
    preset: preset.id,
    theme: { ...preset.theme },
    heroTitle: preset.id === 'editorial-dark' ? 'keep writing down your dream' : 'PORTFOLIO',
    heroSubtitle: preset.id === 'editorial-dark' ? 'Creative · Visual Storyteller' : 'Illustration & Creative',
    heroYear: '2025',
    bannerImage: profile.coverImage || profile.backgroundImage || '',
    aka: profile.username ? `A.K.A @${profile.username}` : '',
    aboutHeading: 'About Me!',
    educationTitle: 'Education',
    educationText: 'Đang học tập & sáng tạo thiết kế số, xây dựng dự án cá nhân.',
    skillsTitle: 'Skills',
    skills: [
      'Digital Illustration',
      'UI / Visual Design',
      'Character Design',
      'Layout & Branding'
    ],
    softwaresTitle: 'Softwares',
    softwares: [
      { name: 'Photoshop', abbr: 'Ps', color: '#001e36', textColor: '#31a8ff', level: 86 },
      { name: 'Illustrator', abbr: 'Ai', color: '#330000', textColor: '#ff9a00', level: 80 },
      { name: 'Figma', abbr: 'Fg', color: '#1e1e24', textColor: '#a259ff', level: 90 },
      { name: 'Premiere', abbr: 'Pr', color: '#00005b', textColor: '#9999ff', level: 72 }
    ],
    stats: [
      { label: 'Experience', value: '3+ years' },
      { label: 'Role', value: 'Creator' },
      { label: 'Status', value: 'Open to work' }
    ],
    storyHeading: 'keep moving forward on a stable journey',
    storyBody:
      'Ghi lại hành trình sáng tạo, các dự án đáng nhớ và câu chuyện đằng sau từng sản phẩm. Bạn có thể bấm trực tiếp vào đây để viết câu chuyện của riêng mình.',
    storyImage: profile.webPosterImage || '',
    galleryTitle: 'Selected Works',
    gallery: [],
    linksTitle: 'Liên kết nổi bật',
    linksStyle: 'soft',
    portfolioLinks: [
      {
        id: 'lnk-1',
        title: 'Ghé thăm trang cá nhân / Dự án của mình',
        subtitle: 'Bấm để mở liên kết hoặc chỉnh sửa trực tiếp văn bản này',
        url: 'https://konone.online'
      }
    ],
    blocks: preset.defaultBlocks.map((type, idx) => ({ id: `${type}-${idx + 1}`, type })),
    contactEmail: profile.email || '',
    contactHandle: profile.username ? `@${profile.username}` : name
  };
}

function mergePortfolioData(profile) {
  const existing = profile?.portfolioData && typeof profile.portfolioData === 'object' ? profile.portfolioData : null;
  const presetId = existing?.preset && PORTFOLIO_PRESETS[existing.preset] ? existing.preset : 'studio-light';
  const base = createDefaultPortfolioData(profile, presetId);
  if (!existing) return base;
  return {
    ...base,
    ...existing,
    theme: {
      ...base.theme,
      ...(existing.theme || {})
    },
    skills: Array.isArray(existing.skills) ? existing.skills : base.skills,
    softwares: Array.isArray(existing.softwares) ? existing.softwares : base.softwares,
    stats: Array.isArray(existing.stats) ? existing.stats : base.stats,
    gallery: Array.isArray(existing.gallery) ? existing.gallery : base.gallery,
    portfolioLinks: Array.isArray(existing.portfolioLinks) ? existing.portfolioLinks : base.portfolioLinks,
    blocks: Array.isArray(existing.blocks) && existing.blocks.length ? existing.blocks : base.blocks
  };
}

export default function PortfolioLayout({
  profile,
  isOwner = false,
  isPreview = false,
  L = (vi) => vi,
  onProfileUpdated
}) {
  const [data, setData] = useState(() => mergePortfolioData(profile));
  const [avatar, setAvatar] = useState(profile?.avatar || '');
  const [displayName, setDisplayName] = useState(profile?.displayName || profile?.username || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [editMode, setEditMode] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState('');
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [showStylePanel, setShowStylePanel] = useState(false);
  const [dragId, setDragId] = useState(null);
  const [dragOverId, setDragOverId] = useState(null);

  const fileInputRef = useRef(null);
  const uploadTargetRef = useRef(null);

  // Đồng bộ lại khi ở chế độ preview trong Editor (không ghi đè khi chủ đang chỉnh trực tiếp)
  useEffect(() => {
    if (isPreview || !dirty) {
      setData(mergePortfolioData(profile));
      setAvatar(profile?.avatar || '');
      setDisplayName(profile?.displayName || profile?.username || '');
      setBio(profile?.bio || '');
    }
  }, [profile, isPreview, dirty]);

  const canEdit = Boolean(isOwner && !isPreview);
  const isEditing = canEdit && editMode;

  const updateData = (updater) => {
    setData((prev) => (typeof updater === 'function' ? updater(prev) : { ...prev, ...updater }));
    setDirty(true);
  };

  const updateTheme = (patch) => {
    updateData((prev) => ({ ...prev, theme: { ...prev.theme, ...patch } }));
  };

  const applyPreset = (presetId) => {
    const preset = PORTFOLIO_PRESETS[presetId];
    if (!preset) return;
    updateData((prev) => ({
      ...prev,
      preset: preset.id,
      theme: { ...preset.theme },
      blocks: preset.defaultBlocks.map((type, idx) => ({ id: `${type}-${Date.now()}-${idx}`, type }))
    }));
  };

  const triggerUpload = (target) => {
    if (!canEdit) return;
    if (!editMode) setEditMode(true);
    uploadTargetRef.current = target;
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileSelected = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !uploadTargetRef.current) return;
    const target = uploadTargetRef.current;
    setUploadingKey(target.key);
    try {
      const url = await uploadToCloudinary(file);
      if (!url) return;
      if (target.kind === 'avatar') {
        setAvatar(url);
        setDirty(true);
      } else if (target.kind === 'banner') {
        updateData({ bannerImage: url });
      } else if (target.kind === 'story') {
        updateData({ storyImage: url });
      } else if (target.kind === 'gallery-add') {
        updateData((prev) => ({
          ...prev,
          gallery: [
            ...(prev.gallery || []),
            { id: `g-${Date.now()}`, image: url, title: L('Dự án mới', 'New Project'), tag: '2025' }
          ]
        }));
      } else if (target.kind === 'gallery-replace') {
        updateData((prev) => ({
          ...prev,
          gallery: (prev.gallery || []).map((item) => (item.id === target.itemId ? { ...item, image: url } : item))
        }));
      }
      notifySuccess(L('Đã tải ảnh lên! Nhớ bấm Lưu để cập nhật trang.', 'Image uploaded! Click Save to publish.'));
    } catch (err) {
      notifyError(L('Không tải được ảnh: ', 'Upload failed: ') + (err?.message || ''));
    } finally {
      setUploadingKey('');
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      let targetDocId = profile?.id || '';
      if (!targetDocId && profile?.userId) {
        const snap = await getDocs(query(collection(db, 'profiles'), where('userId', '==', profile.userId)));
        const match = snap.docs.find((d) => !d.data()?.isStub) || snap.docs[0];
        if (match) targetDocId = match.id;
      }
      if (!targetDocId) {
        notifyError(L('Không tìm thấy ID hồ sơ để lưu.', 'Missing profile ID.'));
        setSaving(false);
        return;
      }
      const patch = {
        avatar: String(avatar || ''),
        displayName: String(displayName || profile.username || '').trim(),
        bio: String(bio || ''),
        coverImage: String(data.bannerImage || profile.coverImage || ''),
        portfolioData: data,
        updatedAt: new Date()
      };
      await updateDoc(doc(db, 'profiles', targetDocId), patch);
      setDirty(false);
      onProfileUpdated?.({ id: targetDocId, ...patch });
      notifySuccess(L('Đã lưu Portfolio của bạn!', 'Portfolio saved!'));
    } catch (err) {
      notifyError(L('Lưu thất bại: ', 'Save failed: ') + (err?.message || ''));
    } finally {
      setSaving(false);
    }
  };

  // Kéo thả sắp xếp lại các khối
  const moveBlock = (fromIdx, toIdx) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return;
    updateData((prev) => {
      const next = [...prev.blocks];
      if (toIdx >= next.length) return prev;
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return { ...prev, blocks: next };
    });
  };

  const handleDropOn = (targetId) => {
    if (!dragId || dragId === targetId) {
      setDragId(null);
      setDragOverId(null);
      return;
    }
    const fromIdx = data.blocks.findIndex((b) => b.id === dragId);
    const toIdx = data.blocks.findIndex((b) => b.id === targetId);
    moveBlock(fromIdx, toIdx);
    setDragId(null);
    setDragOverId(null);
  };

  const addBlock = (type) => {
    updateData((prev) => ({
      ...prev,
      blocks: [...prev.blocks, { id: `${type}-${Date.now()}`, type }]
    }));
    setShowAddMenu(false);
  };

  const removeBlock = (id) => {
    if (data.blocks.length <= 1) {
      notifyError(L('Cần giữ lại ít nhất 1 khối trong Portfolio.', 'Keep at least 1 block.'));
      return;
    }
    updateData((prev) => ({
      ...prev,
      blocks: prev.blocks.filter((b) => b.id !== id)
    }));
  };

  const activeSocials = useMemo(() => {
    const entries = Object.entries(profile?.socialLinks || {}).filter(([, v]) => Boolean(v && String(v).trim()));
    return entries.map(([key, url]) => ({ key, url, meta: PLATFORM_BY_KEY[key] || { label: key } }));
  }, [profile?.socialLinks]);

  const theme = data.theme || PORTFOLIO_PRESETS['studio-light'].theme;
  const isDarkPreset = data.preset === 'editorial-dark';

  const cssVars = {
    '--pf-page-bg': theme.pageBg,
    '--pf-card-bg': theme.cardBg,
    '--pf-text': theme.textColor,
    '--pf-muted': theme.mutedColor,
    '--pf-accent': theme.accentColor,
    '--pf-accent-2': theme.accentSecondary || theme.accentColor,
    '--pf-radius': `${Number(theme.radius ?? 24)}px`,
    '--pf-font': `"${theme.fontFamily || 'Plus Jakarta Sans'}", system-ui, -apple-system, sans-serif`
  };

  const renderBlockContent = (block) => {
    switch (block.type) {
      case 'hero':
        return (
          <div className={`pf-hero ${isDarkPreset ? 'is-editorial' : 'is-studio'}`}>
            {data.bannerImage ? (
              <img src={data.bannerImage} alt="" className="pf-hero-bg" />
            ) : (
              <div className="pf-hero-bg-fallback" />
            )}
            <div className="pf-hero-scrim" />

            {/* Nút + đổi ảnh Banner trực tiếp */}
            {canEdit && (
              <button
                type="button"
                className="pf-plus-btn pf-plus-banner"
                onClick={() => triggerUpload({ kind: 'banner', key: 'banner' })}
                title={L('Tải ảnh bìa / banner mới', 'Upload new banner')}
                disabled={uploadingKey === 'banner'}
              >
                {uploadingKey === 'banner' ? '…' : '+'}
                <span>{L('Ảnh bìa', 'Banner')}</span>
              </button>
            )}

            {isDarkPreset ? (
              <div className="pf-hero-editorial-grid">
                <div className="pf-id-card">
                  <div className="pf-id-top">
                    <div className="pf-id-meta">
                      <span className="pf-id-dot" />
                      <strong>{displayName || 'Creator'}</strong>
                      <small>{data.heroSubtitle}</small>
                    </div>
                    <div className="pf-id-avatar-box">
                      {avatar ? (
                        <img src={avatar} alt="" />
                      ) : (
                        <div className="pf-avatar-placeholder">{(displayName || 'K').slice(0, 1).toUpperCase()}</div>
                      )}
                      {canEdit && (
                        <button
                          type="button"
                          className="pf-plus-circle"
                          onClick={() => triggerUpload({ kind: 'avatar', key: 'avatar' })}
                          title={L('Đổi ảnh đại diện', 'Change avatar')}
                        >
                          {uploadingKey === 'avatar' ? '…' : '+'}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="pf-id-stats">
                    {(data.stats || []).map((st, idx) => (
                      <div key={idx} className="pf-id-stat-row">
                        {isEditing ? (
                          <>
                            <input
                              className="pf-inline-input pf-inline-sm"
                              value={st.label}
                              onChange={(e) =>
                                updateData((prev) => ({
                                  ...prev,
                                  stats: prev.stats.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x))
                                }))
                              }
                            />
                            <input
                              className="pf-inline-input pf-inline-sm pf-align-right"
                              value={st.value}
                              onChange={(e) =>
                                updateData((prev) => ({
                                  ...prev,
                                  stats: prev.stats.map((x, i) => (i === idx ? { ...x, value: e.target.value } : x))
                                }))
                              }
                            />
                          </>
                        ) : (
                          <>
                            <span>{st.label}</span>
                            <strong>{st.value}</strong>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pf-hero-editorial-copy">
                  {isEditing ? (
                    <>
                      <input
                        className="pf-inline-input pf-inline-hero-title"
                        value={data.heroTitle}
                        onChange={(e) => updateData({ heroTitle: e.target.value })}
                        placeholder="Hero Title"
                      />
                      <input
                        className="pf-inline-input pf-inline-hero-sub"
                        value={data.heroSubtitle}
                        onChange={(e) => updateData({ heroSubtitle: e.target.value })}
                        placeholder="Subtitle"
                      />
                    </>
                  ) : (
                    <>
                      <h1 className="pf-hero-title">{data.heroTitle}</h1>
                      <p className="pf-hero-sub">{data.heroSubtitle}</p>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="pf-hero-studio-content">
                <div className="pf-hero-top-name">{displayName}</div>
                <div className="pf-hero-badge-box">
                  {isEditing ? (
                    <>
                      <input
                        className="pf-inline-input pf-inline-studio-title"
                        value={data.heroTitle}
                        onChange={(e) => updateData({ heroTitle: e.target.value })}
                        placeholder="PORTFOLIO"
                      />
                      <div className="pf-hero-studio-row">
                        <input
                          className="pf-inline-input pf-inline-sm"
                          value={data.heroSubtitle}
                          onChange={(e) => updateData({ heroSubtitle: e.target.value })}
                          placeholder="Illustration"
                        />
                        <input
                          className="pf-inline-input pf-inline-sm pf-inline-year"
                          value={data.heroYear}
                          onChange={(e) => updateData({ heroYear: e.target.value })}
                          placeholder="2025"
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      <h1 className="pf-studio-title">{data.heroTitle}</h1>
                      <div className="pf-hero-studio-row">
                        <span>{data.heroSubtitle}</span>
                        <strong>{data.heroYear}</strong>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        );

      case 'about':
        return (
          <div className="pf-card pf-about-card">
            {isEditing ? (
              <input
                className="pf-inline-input pf-inline-kicker"
                value={data.aboutHeading}
                onChange={(e) => updateData({ aboutHeading: e.target.value })}
              />
            ) : (
              <div className="pf-kicker">{data.aboutHeading}</div>
            )}

            <div className="pf-about-grid">
              <div className="pf-about-left">
                {isEditing ? (
                  <>
                    <input
                      className="pf-inline-input pf-inline-name"
                      value={displayName}
                      onChange={(e) => {
                        setDisplayName(e.target.value);
                        setDirty(true);
                      }}
                      placeholder={L('Tên hiển thị', 'Display name')}
                    />
                    <input
                      className="pf-inline-input pf-inline-aka"
                      value={data.aka}
                      onChange={(e) => updateData({ aka: e.target.value })}
                      placeholder="A.K.A ..."
                    />
                    <textarea
                      className="pf-inline-textarea"
                      rows={4}
                      value={bio}
                      onChange={(e) => {
                        setBio(e.target.value);
                        setDirty(true);
                      }}
                      placeholder={L('Viết giới thiệu ngắn về bản thân...', 'Write a short bio...')}
                    />
                  </>
                ) : (
                  <>
                    <h2 className="pf-display-name">{displayName || profile?.username}</h2>
                    {data.aka && <div className="pf-aka">{data.aka}</div>}
                    <p className="pf-bio">
                      {bio || L('Chào bạn! Mình là một nhà sáng tạo nội dung & thiết kế.', 'Hi! I am a digital creator.')}
                    </p>
                  </>
                )}

                <div className="pf-contact-list">
                  {isEditing ? (
                    <input
                      className="pf-inline-input pf-inline-sm"
                      value={data.contactEmail}
                      onChange={(e) => updateData({ contactEmail: e.target.value })}
                      placeholder="Email liên hệ (vd: you@gmail.com)"
                    />
                  ) : (
                    data.contactEmail && (
                      <a href={`mailto:${data.contactEmail}`} className="pf-contact-pill">
                        ✉ {data.contactEmail}
                      </a>
                    )
                  )}
                  {activeSocials.slice(0, 4).map((s) => (
                    <a
                      key={s.key}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="pf-contact-pill"
                    >
                      {s.meta.label || s.key}
                    </a>
                  ))}
                </div>
              </div>

              <div className="pf-about-right">
                <div className="pf-avatar-ring">
                  {avatar ? (
                    <img src={avatar} alt={displayName} className="pf-avatar-img" />
                  ) : (
                    <div className="pf-avatar-placeholder pf-avatar-lg">
                      {(displayName || 'K').slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  {canEdit && (
                    <button
                      type="button"
                      className="pf-plus-circle pf-plus-lg"
                      onClick={() => triggerUpload({ kind: 'avatar', key: 'avatar' })}
                      title={L('Tải ảnh đại diện mới', 'Upload new avatar')}
                      disabled={uploadingKey === 'avatar'}
                    >
                      {uploadingKey === 'avatar' ? '…' : '+'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        );

      case 'skills':
        return (
          <div className="pf-card pf-skills-card">
            <div className="pf-skills-grid">
              {/* Cột trái: Education + Skills */}
              <div className="pf-skills-col">
                <div className="pf-section-group">
                  {isEditing ? (
                    <>
                      <input
                        className="pf-inline-input pf-inline-h3"
                        value={data.educationTitle}
                        onChange={(e) => updateData({ educationTitle: e.target.value })}
                      />
                      <textarea
                        className="pf-inline-textarea"
                        rows={3}
                        value={data.educationText}
                        onChange={(e) => updateData({ educationText: e.target.value })}
                      />
                    </>
                  ) : (
                    <>
                      <h3 className="pf-h3">{data.educationTitle}</h3>
                      <p className="pf-body">{data.educationText}</p>
                    </>
                  )}
                </div>

                <div className="pf-section-group">
                  <div className="pf-row-head">
                    {isEditing ? (
                      <input
                        className="pf-inline-input pf-inline-h3"
                        value={data.skillsTitle}
                        onChange={(e) => updateData({ skillsTitle: e.target.value })}
                      />
                    ) : (
                      <h3 className="pf-h3">{data.skillsTitle}</h3>
                    )}
                    {isEditing && (
                      <button
                        type="button"
                        className="pf-mini-add"
                        onClick={() =>
                          updateData((prev) => ({
                            ...prev,
                            skills: [...(prev.skills || []), L('Kỹ năng mới', 'New skill')]
                          }))
                        }
                      >
                        + {L('Thêm', 'Add')}
                      </button>
                    )}
                  </div>
                  <ul className="pf-skill-list">
                    {(data.skills || []).map((sk, idx) => (
                      <li key={idx}>
                        {isEditing ? (
                          <div className="pf-edit-row">
                            <input
                              className="pf-inline-input pf-inline-sm"
                              value={sk}
                              onChange={(e) =>
                                updateData((prev) => ({
                                  ...prev,
                                  skills: prev.skills.map((x, i) => (i === idx ? e.target.value : x))
                                }))
                              }
                            />
                            <button
                              type="button"
                              className="pf-mini-del"
                              onClick={() =>
                                updateData((prev) => ({
                                  ...prev,
                                  skills: prev.skills.filter((_, i) => i !== idx)
                                }))
                              }
                            >
                              ×
                            </button>
                          </div>
                        ) : (
                          <span>{sk}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Cột phải: Softwares & Bars */}
              <div className="pf-skills-col">
                <div className="pf-row-head">
                  {isEditing ? (
                    <input
                      className="pf-inline-input pf-inline-h3"
                      value={data.softwaresTitle}
                      onChange={(e) => updateData({ softwaresTitle: e.target.value })}
                    />
                  ) : (
                    <h3 className="pf-h3">{data.softwaresTitle}</h3>
                  )}
                  {isEditing && (
                    <button
                      type="button"
                      className="pf-mini-add"
                      onClick={() =>
                        updateData((prev) => ({
                          ...prev,
                          softwares: [
                            ...(prev.softwares || []),
                            { name: 'Tool', abbr: 'Tl', color: '#1e293b', textColor: '#38bdf8', level: 75 }
                          ]
                        }))
                      }
                    >
                      + {L('Thêm', 'Add')}
                    </button>
                  )}
                </div>

                <div className="pf-sw-badges">
                  {(data.softwares || []).map((sw, idx) => (
                    <div
                      key={idx}
                      className="pf-sw-tile"
                      style={{ background: sw.color || '#18181b', color: sw.textColor || '#ffffff' }}
                      title={sw.name}
                    >
                      {sw.abbr || sw.name.slice(0, 2)}
                    </div>
                  ))}
                </div>

                <div className="pf-sw-bars">
                  {(data.softwares || []).map((sw, idx) => (
                    <div key={idx} className="pf-sw-bar-item">
                      <div className="pf-sw-bar-top">
                        {isEditing ? (
                          <div className="pf-edit-row">
                            <input
                              className="pf-inline-input pf-inline-sm"
                              value={sw.name}
                              onChange={(e) =>
                                updateData((prev) => ({
                                  ...prev,
                                  softwares: prev.softwares.map((x, i) =>
                                    i === idx ? { ...x, name: e.target.value, abbr: e.target.value.slice(0, 2) } : x
                                  )
                                }))
                              }
                            />
                            <button
                              type="button"
                              className="pf-mini-del"
                              onClick={() =>
                                updateData((prev) => ({
                                  ...prev,
                                  softwares: prev.softwares.filter((_, i) => i !== idx)
                                }))
                              }
                            >
                              ×
                            </button>
                          </div>
                        ) : (
                          <span>{sw.name}</span>
                        )}
                        <strong>{sw.level}%</strong>
                      </div>
                      {isEditing ? (
                        <input
                          type="range"
                          min="10"
                          max="100"
                          value={sw.level}
                          className="pf-level-slider"
                          onChange={(e) =>
                            updateData((prev) => ({
                              ...prev,
                              softwares: prev.softwares.map((x, i) =>
                                i === idx ? { ...x, level: Number(e.target.value) } : x
                              )
                            }))
                          }
                        />
                      ) : (
                        <div className="pf-bar-track">
                          <div
                            className="pf-bar-fill"
                            style={{ width: `${Math.min(100, Math.max(8, sw.level || 50))}%` }}
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );

      case 'story':
        return (
          <div className="pf-card pf-story-card">
            <div className="pf-story-grid">
              <div className="pf-story-text">
                {isEditing ? (
                  <>
                    <input
                      className="pf-inline-input pf-inline-h3"
                      value={data.storyHeading}
                      onChange={(e) => updateData({ storyHeading: e.target.value })}
                    />
                    <textarea
                      className="pf-inline-textarea"
                      rows={5}
                      value={data.storyBody}
                      onChange={(e) => updateData({ storyBody: e.target.value })}
                    />
                  </>
                ) : (
                  <>
                    <h3 className="pf-h3 pf-story-heading">{data.storyHeading}</h3>
                    <p className="pf-body">{data.storyBody}</p>
                  </>
                )}
              </div>

              <div className="pf-story-media">
                {data.storyImage || avatar ? (
                  <img src={data.storyImage || avatar} alt="" className="pf-story-img" />
                ) : (
                  <div className="pf-story-empty">{L('Chưa có ảnh', 'No photo yet')}</div>
                )}
                {canEdit && (
                  <button
                    type="button"
                    className="pf-plus-circle pf-plus-lg"
                    onClick={() => triggerUpload({ kind: 'story', key: 'story' })}
                    title={L('Tải ảnh nổi bật', 'Upload featured photo')}
                    disabled={uploadingKey === 'story'}
                  >
                    {uploadingKey === 'story' ? '…' : '+'}
                  </button>
                )}
              </div>
            </div>
          </div>
        );

      case 'gallery':
        return (
          <div className="pf-card pf-gallery-card">
            <div className="pf-row-head">
              {isEditing ? (
                <input
                  className="pf-inline-input pf-inline-h3"
                  value={data.galleryTitle}
                  onChange={(e) => updateData({ galleryTitle: e.target.value })}
                />
              ) : (
                <h3 className="pf-h3">{data.galleryTitle}</h3>
              )}
              {canEdit && (
                <button
                  type="button"
                  className="pf-mini-add"
                  onClick={() => triggerUpload({ kind: 'gallery-add', key: 'gallery-add' })}
                  disabled={uploadingKey === 'gallery-add'}
                >
                  {uploadingKey === 'gallery-add' ? '…' : `+ ${L('Thêm ảnh dự án', 'Add photo')}`}
                </button>
              )}
            </div>

            <div className="pf-gallery-grid">
              {(data.gallery || []).map((item) => (
                <div key={item.id} className="pf-gallery-item">
                  <div className="pf-gallery-thumb">
                    <img src={item.image} alt={item.title} />
                    {canEdit && (
                      <div className="pf-gallery-overlay-btns">
                        <button
                          type="button"
                          className="pf-plus-circle"
                          onClick={() =>
                            triggerUpload({ kind: 'gallery-replace', itemId: item.id, key: item.id })
                          }
                          title={L('Đổi ảnh', 'Replace photo')}
                        >
                          +
                        </button>
                        {isEditing && (
                          <button
                            type="button"
                            className="pf-plus-circle pf-danger"
                            onClick={() =>
                              updateData((prev) => ({
                                ...prev,
                                gallery: prev.gallery.filter((g) => g.id !== item.id)
                              }))
                            }
                            title={L('Xóa ảnh', 'Delete')}
                          >
                            ×
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  {isEditing ? (
                    <input
                      className="pf-inline-input pf-inline-sm"
                      value={item.title}
                      onChange={(e) =>
                        updateData((prev) => ({
                          ...prev,
                          gallery: prev.gallery.map((g) => (g.id === item.id ? { ...g, title: e.target.value } : g))
                        }))
                      }
                    />
                  ) : (
                    <div className="pf-gallery-caption">{item.title}</div>
                  )}
                </div>
              ))}

              {canEdit && (
                <button
                  type="button"
                  className="pf-gallery-add-tile"
                  onClick={() => triggerUpload({ kind: 'gallery-add', key: 'gallery-add' })}
                  disabled={uploadingKey === 'gallery-add'}
                >
                  <span className="pf-gallery-add-plus">+</span>
                  <span>{L('Thêm dự án / ảnh', 'Add project')}</span>
                </button>
              )}

              {!canEdit && !(data.gallery || []).length && (
                <p className="pf-body" style={{ opacity: 0.6 }}>
                  {L('Chưa có dự án nào được trưng bày.', 'No projects showcased yet.')}
                </p>
              )}
            </div>
          </div>
        );

      case 'links': {
        const linkStyle = LINKS_STYLES.some((s) => s.id === data.linksStyle) ? data.linksStyle : 'soft';
        const rows = Array.isArray(data.portfolioLinks) ? data.portfolioLinks : [];
        return (
          <div className="pf-card pf-links-card">
            <div className="pf-row-head">
              {isEditing ? (
                <input
                  className="pf-inline-input pf-inline-h3"
                  value={data.linksTitle || ''}
                  onChange={(e) => updateData({ linksTitle: e.target.value })}
                  placeholder={L('Tiêu đề mục Liên kết', 'Links heading')}
                />
              ) : (
                <h3 className="pf-h3">{data.linksTitle || L('Liên kết', 'Links')}</h3>
              )}
              {isEditing && (
                <button
                  type="button"
                  className="pf-mini-add"
                  onClick={() =>
                    updateData((prev) => ({
                      ...prev,
                      portfolioLinks: [
                        ...(prev.portfolioLinks || []),
                        {
                          id: `lnk-${Date.now()}`,
                          title: L('Tiêu đề liên kết / văn bản mới', 'New link or note'),
                          subtitle: '',
                          url: ''
                        }
                      ]
                    }))
                  }
                >
                  + {L('Thêm hàng', 'Add row')}
                </button>
              )}
            </div>

            {isEditing && (
              <div className="pf-links-style-bar">
                <span className="pf-links-style-label">{L('Phong cách hiển thị:', 'Row style:')}</span>
                <div className="pf-links-style-pills">
                  {LINKS_STYLES.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      className={`pf-links-style-pill ${linkStyle === st.id ? 'active' : ''}`}
                      onClick={() => updateData({ linksStyle: st.id })}
                    >
                      {L(st.labelVi, st.labelEn)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className={`pf-links-rows is-style-${linkStyle}`}>
              {rows.map((row, idx) => {
                const rawUrl = String(row.url || '').trim();
                const safeHref = rawUrl
                  ? /^https?:\/\//i.test(rawUrl) || /^mailto:/i.test(rawUrl)
                    ? rawUrl
                    : `https://${rawUrl}`
                  : '';

                if (isEditing) {
                  return (
                    <div key={row.id || idx} className={`pf-link-row is-editing style-${linkStyle}`}>
                      <div className="pf-link-row-inputs">
                        <input
                          className="pf-inline-input pf-inline-sm"
                          value={row.title || ''}
                          onChange={(e) =>
                            updateData((prev) => ({
                              ...prev,
                              portfolioLinks: prev.portfolioLinks.map((x, i) =>
                                i === idx ? { ...x, title: e.target.value } : x
                              )
                            }))
                          }
                          placeholder={L('Văn bản / tên liên kết...', 'Title or text...')}
                        />
                        <input
                          className="pf-inline-input pf-inline-sm"
                          value={row.subtitle || ''}
                          onChange={(e) =>
                            updateData((prev) => ({
                              ...prev,
                              portfolioLinks: prev.portfolioLinks.map((x, i) =>
                                i === idx ? { ...x, subtitle: e.target.value } : x
                              )
                            }))
                          }
                          placeholder={L('Mô tả ngắn (không bắt buộc)...', 'Short note (optional)...')}
                        />
                        <input
                          className="pf-inline-input pf-inline-sm"
                          value={row.url || ''}
                          onChange={(e) =>
                            updateData((prev) => ({
                              ...prev,
                              portfolioLinks: prev.portfolioLinks.map((x, i) =>
                                i === idx ? { ...x, url: e.target.value } : x
                              )
                            }))
                          }
                          placeholder={L('Đường dẫn https://... (để trống nếu chỉ hiện văn bản)', 'URL https://... (leave empty for text only)')}
                        />
                      </div>
                      <div className="pf-link-row-tools">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() =>
                            updateData((prev) => {
                              const arr = [...prev.portfolioLinks];
                              const [m] = arr.splice(idx, 1);
                              arr.splice(idx - 1, 0, m);
                              return { ...prev, portfolioLinks: arr };
                            })
                          }
                          title={L('Lên', 'Up')}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={idx === rows.length - 1}
                          onClick={() =>
                            updateData((prev) => {
                              const arr = [...prev.portfolioLinks];
                              const [m] = arr.splice(idx, 1);
                              arr.splice(idx + 1, 0, m);
                              return { ...prev, portfolioLinks: arr };
                            })
                          }
                          title={L('Xuống', 'Down')}
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          className="pf-mini-del"
                          onClick={() =>
                            updateData((prev) => ({
                              ...prev,
                              portfolioLinks: prev.portfolioLinks.filter((_, i) => i !== idx)
                            }))
                          }
                          title={L('Xóa', 'Delete')}
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  );
                }

                const content = (
                  <>
                    {linkStyle === 'coder' && <span className="pf-coder-prefix">&gt;_</span>}
                    <div className="pf-link-row-copy">
                      <span className="pf-link-row-title">{row.title || rawUrl}</span>
                      {row.subtitle && <span className="pf-link-row-sub">{row.subtitle}</span>}
                    </div>
                    {safeHref && <span className="pf-link-row-arrow" aria-hidden="true">↗</span>}
                  </>
                );

                return safeHref ? (
                  <a
                    key={row.id || idx}
                    href={safeHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`pf-link-row style-${linkStyle} is-clickable`}
                  >
                    {content}
                  </a>
                ) : (
                  <div key={row.id || idx} className={`pf-link-row style-${linkStyle} is-text-only`}>
                    {content}
                  </div>
                );
              })}

              {!rows.length && !activeSocials.length && (
                <p className="pf-body" style={{ opacity: 0.65 }}>
                  {L('Chưa có liên kết hay văn bản nào. Bật Chỉnh sửa trực tiếp rồi bấm "+ Thêm hàng".', 'No links or text yet. Enable inline edit and click "+ Add row".')}
                </p>
              )}
            </div>

            {activeSocials.length > 0 && (
              <div className="pf-links-wrap pf-links-social-foot">
                {activeSocials.map((s) => (
                  <a
                    key={s.key}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="pf-link-chip"
                  >
                    <span>{s.meta.label || s.key}</span>
                    <span>↗</span>
                  </a>
                ))}
              </div>
            )}
          </div>
        );
      }

      default:
        return null;
    }
  };

  return (
    <div className={`pf-root ${isDarkPreset ? 'is-dark' : 'is-light'}`} style={cssVars}>
      {/* Input file ẩn dùng chung cho mọi nút + */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={handleFileSelected}
      />

      {/* Thanh công cụ chỉnh sửa trực tiếp cho chủ hồ sơ */}
      {canEdit && (
        <div className="pf-owner-toolbar">
          <div className="pf-tb-left">
            <button
              type="button"
              className={`pf-tb-btn ${editMode ? 'is-active' : ''}`}
              onClick={() => setEditMode((v) => !v)}
            >
              {editMode ? L('✓ Đang chỉnh sửa trực tiếp', '✓ Editing inline') : L('✎ Chỉnh sửa trực tiếp', '✎ Edit inline')}
            </button>

            {editMode && (
              <>
                <div className="pf-tb-presets">
                  {Object.values(PORTFOLIO_PRESETS).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`pf-tb-pill ${data.preset === p.id ? 'active' : ''}`}
                      onClick={() => applyPreset(p.id)}
                    >
                      {L(p.nameVi, p.nameEn)}
                    </button>
                  ))}
                </div>

                <div className="pf-tb-pop-wrap">
                  <button
                    type="button"
                    className="pf-tb-btn"
                    onClick={() => {
                      setShowAddMenu((v) => !v);
                      setShowStylePanel(false);
                    }}
                  >
                    + {L('Thêm khối', 'Add block')}
                  </button>
                  {showAddMenu && (
                    <div className="pf-tb-popover">
                      {BLOCK_CATALOG.map((item) => (
                        <button
                          key={item.type}
                          type="button"
                          className="pf-tb-pop-item"
                          onClick={() => addBlock(item.type)}
                        >
                          + {L(item.labelVi, item.labelEn)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pf-tb-pop-wrap">
                  <button
                    type="button"
                    className="pf-tb-btn"
                    onClick={() => {
                      setShowStylePanel((v) => !v);
                      setShowAddMenu(false);
                    }}
                  >
                    {L('Màu & Font', 'Style')}
                  </button>
                  {showStylePanel && (
                    <div className="pf-tb-popover pf-style-pop">
                      <label>
                        <span>{L('Nền trang', 'Page BG')}</span>
                        <input type="color" value={theme.pageBg} onChange={(e) => updateTheme({ pageBg: e.target.value })} />
                      </label>
                      <label>
                        <span>{L('Nền thẻ', 'Card BG')}</span>
                        <input type="color" value={theme.cardBg} onChange={(e) => updateTheme({ cardBg: e.target.value })} />
                      </label>
                      <label>
                        <span>{L('Màu chữ', 'Text')}</span>
                        <input type="color" value={theme.textColor} onChange={(e) => updateTheme({ textColor: e.target.value })} />
                      </label>
                      <label>
                        <span>{L('Màu nhấn', 'Accent')}</span>
                        <input type="color" value={theme.accentColor} onChange={(e) => updateTheme({ accentColor: e.target.value })} />
                      </label>
                      <label>
                        <span>{L('Bo góc', 'Radius')} ({theme.radius}px)</span>
                        <input
                          type="range"
                          min="8"
                          max="36"
                          value={theme.radius}
                          onChange={(e) => updateTheme({ radius: Number(e.target.value) })}
                        />
                      </label>
                      <label>
                        <span>{L('Phông chữ', 'Font')}</span>
                        <select
                          value={theme.fontFamily}
                          onChange={(e) => updateTheme({ fontFamily: e.target.value })}
                        >
                          {PORTFOLIO_FONTS.map((f) => (
                            <option key={f} value={f}>{f}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {(dirty || editMode) && (
            <button
              type="button"
              className="pf-tb-save"
              disabled={saving || !dirty}
              onClick={handleSave}
            >
              {saving ? L('Đang lưu...', 'Saving...') : dirty ? L('Lưu thay đổi', 'Save changes') : L('Đã lưu', 'Saved')}
            </button>
          )}
        </div>
      )}

      {/* Danh sách các khối Portfolio (kéo thả để sắp xếp khi bật Edit Mode) */}
      <div className="pf-container">
        {(data.blocks || []).map((block, index) => (
          <div
            key={block.id}
            className={`pf-block-wrap ${isEditing ? 'is-editable' : ''} ${dragId === block.id ? 'is-dragging' : ''} ${dragOverId === block.id ? 'is-drag-over' : ''}`}
            draggable={isEditing}
            onDragStart={(e) => {
              if (!isEditing) return;
              setDragId(block.id);
              e.dataTransfer.effectAllowed = 'move';
            }}
            onDragOver={(e) => {
              if (!isEditing) return;
              e.preventDefault();
              if (dragOverId !== block.id) setDragOverId(block.id);
            }}
            onDragLeave={() => {
              if (dragOverId === block.id) setDragOverId(null);
            }}
            onDrop={(e) => {
              if (!isEditing) return;
              e.preventDefault();
              handleDropOn(block.id);
            }}
            onDragEnd={() => {
              setDragId(null);
              setDragOverId(null);
            }}
          >
            {isEditing && (
              <div className="pf-block-controls">
                <span className="pf-drag-handle" title={L('Kéo để đổi vị trí', 'Drag to reorder')}>
                  ⋮⋮ {BLOCK_CATALOG.find((c) => c.type === block.type)?.[L('labelVi', 'labelEn')] || block.type}
                </span>
                <div className="pf-block-ctrl-btns">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => moveBlock(index, index - 1)}
                    title={L('Đưa lên', 'Move up')}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={index === data.blocks.length - 1}
                    onClick={() => moveBlock(index, index + 1)}
                    title={L('Đưa xuống', 'Move down')}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="danger"
                    onClick={() => removeBlock(block.id)}
                    title={L('Xóa khối này', 'Remove block')}
                  >
                    ×
                  </button>
                </div>
              </div>
            )}

            {renderBlockContent(block)}
          </div>
        ))}
      </div>
    </div>
  );
}
