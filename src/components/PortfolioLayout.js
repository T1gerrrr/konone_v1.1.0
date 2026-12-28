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
  },
  'cobalt-pop': {
    id: 'cobalt-pop',
    nameVi: 'Cobalt Pop (CV Sáng tạo)',
    nameEn: 'Cobalt Pop CV',
    theme: {
      pageBg: '#f3f2ef',
      cardBg: '#f7f6f3',
      textColor: '#1b2030',
      mutedColor: '#4b5563',
      accentColor: '#254ce5',
      accentSecondary: '#ec4899',
      radius: 22,
      fontFamily: 'Be Vietnam Pro'
    },
    defaultBlocks: ['hero', 'cv', 'links']
  },
  'atelier-noir': {
    id: 'atelier-noir',
    nameVi: 'Atelier Noir (Tạp chí K-Pop)',
    nameEn: 'Atelier Noir',
    theme: {
      pageBg: '#121316',
      cardBg: '#1a1b1f',
      textColor: '#f4f4f5',
      mutedColor: '#a1a1aa',
      accentColor: '#e4e4e7',
      accentSecondary: '#71717a',
      radius: 24,
      fontFamily: 'Plus Jakarta Sans'
    },
    defaultBlocks: ['hero', 'atelier-stage', 'atelier-bento']
  }
};

const BLOCK_CATALOG = [
  { type: 'hero', labelVi: 'Banner & Tiêu đề', labelEn: 'Hero Banner' },
  { type: 'atelier-stage', labelVi: 'Ảnh chân dung + Spotify Playlist', labelEn: 'Portrait + Spotify List' },
  { type: 'atelier-bento', labelVi: 'Bento 3 cột (Thông báo · Notes · Tin nhắn)', labelEn: '3-Col Aesthetic Bento' },
  { type: 'cv', labelVi: 'Hồ sơ CV (Kinh nghiệm · Kỹ năng · Sở thích)', labelEn: 'Creative CV Grid' },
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
  'Be Vietnam Pro',
  'Plus Jakarta Sans',
  'Space Grotesk',
  'Satoshi',
  'Great Vibes',
  'JetBrains Mono',
  'Georgia',
  'Arial'
];

function contrastText(hex) {
  if (!hex || typeof hex !== 'string') return '#ffffff';
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return '#ffffff';
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 160 ? '#1b2030' : '#ffffff';
}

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
    linksTitle: 'Links',
    linksStyle: preset.id === 'cobalt-pop' ? 'minimal' : 'soft',
    portfolioLinks: [
      {
        id: 'lnk-1',
        title: 'Behance / Portfolio cá nhân',
        subtitle: 'Bấm để mở liên kết hoặc chỉnh sửa trực tiếp văn bản này',
        url: 'https://konone.online'
      }
    ],
    // Dữ liệu cho bố cục Cobalt Pop (CV Sáng tạo)
    cobaltDate: '21.08.01',
    cobaltRoleTop: 'Graphic',
    cobaltRoleBottom: 'designer',
    cobaltNickname: profile.username || 'konone',
    cobaltHeroBg: '#254ce5',
    cobaltMiniTagColors: ['#ea580c', '#ec4899', '#65a30d'],
    cobaltMiniTags: ['branding', 'drawing', 'posm design'],
    cobaltHashtags: ['#talkative', '#friendly', '#out-going'],
    educationYear: '2021-2025',
    experiences: [
      {
        period: '3/2024 - now',
        role: 'Freelancer',
        bullets: 'Social post & branding\nDesign menu, poster & backdrop\nEvent visual design'
      },
      {
        period: '6/2025 - 9/2025',
        role: 'Creative Studio',
        bullets: 'Illustration & mascot design\nMotion graphic & social layout'
      }
    ],
    hardSkills: [
      'Layout & Grid System: menu, books, infographic',
      'Branding, Packaging, Illustration & Mascot',
      'Color Theory: Printing (CMYK) & Digital (RGB)'
    ],
    softSkills: [
      'Communication & Active Listening',
      'Design Presentation & Rationale',
      'Time Management & Creative Teamwork'
    ],
    techStickers: [
      { label: 'posm design', bg: '#facc15', color: '#1b2030' },
      { label: 'animation', bg: '#ef4444', color: '#ffffff' },
      { label: 'hand-drawing', bg: '#254ce5', color: '#ffffff' },
      { label: 'packaging', bg: '#4ade80', color: '#14532d' },
      { label: 'mascot design', bg: '#f472b6', color: '#ffffff' },
      { label: 'marketing', bg: '#1d4ed8', color: '#ffffff' },
      { label: 'branding', bg: '#fde047', color: '#1b2030' },
      { label: 'illustration', bg: '#f97316', color: '#ffffff' }
    ],
    hobbies: ['piano', 'cooking', 'movie', 'gaming', 'painting', 'traveling'],
    contactPhone: profile.phone || '0982.450.613',
    contactLocation: profile.location || 'Ho Chi Minh City',
    // Dữ liệu cho mẫu 4: Atelier Noir
    atelierQuoteLeft: 'goddess of aesthetic',
    atelierQuoteRight: 'let it happen.',
    atelierCenterMark: '✦ atelier.',
    atelierTags: ['new', 'update', 'pins'],
    atelierPin1: profile.coverImage || '',
    atelierPin2: profile.backgroundImage || '',
    atelierPortrait: profile.webPosterImage || profile.avatar || '',
    atelierTracks: [
      { id: 'tr-1', title: 'timeless', artist: 'the weeknd, playboi carti', url: '' },
      { id: 'tr-2', title: 'pride.', artist: 'kendrick lamar', url: '' },
      { id: 'tr-3', title: 'let it happen', artist: 'tame impala', url: '' },
      { id: 'tr-4', title: 'bound 2', artist: 'kanye west', url: '' },
      { id: 'tr-5', title: 'dancing in the flames', artist: 'the weeknd', url: '' }
    ],
    atelierNotifs: [
      { time: '12:00 AM', title: `Welcome, ${name}!`, sub: 'You have a new message.' },
      { time: '12:01 AM', title: 'Spotify Playlist', sub: 'Timeless out now!' },
      { time: '9:00 AM', title: 'KonOne Pin', sub: 'New post about you!' }
    ],
    atelierMetrics: [
      { value: '6.1K', label: 'PINS' },
      { value: '1.5K', label: 'FOLLOWERS' },
      { value: '6K+', label: 'ABOUT' }
    ],
    atelierBubbleTag: 'i have a message for u!',
    atelierNoteTitle: `Hello, I'm ${name}. Welcome to my page..`,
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
    experiences: Array.isArray(existing.experiences) ? existing.experiences : base.experiences,
    hardSkills: Array.isArray(existing.hardSkills) ? existing.hardSkills : base.hardSkills,
    softSkills: Array.isArray(existing.softSkills) ? existing.softSkills : base.softSkills,
    techStickers: Array.isArray(existing.techStickers) ? existing.techStickers : base.techStickers,
    hobbies: Array.isArray(existing.hobbies) ? existing.hobbies : base.hobbies,
    cobaltMiniTags: Array.isArray(existing.cobaltMiniTags) ? existing.cobaltMiniTags : base.cobaltMiniTags,
    cobaltMiniTagColors: Array.isArray(existing.cobaltMiniTagColors) ? existing.cobaltMiniTagColors : base.cobaltMiniTagColors,
    cobaltHashtags: Array.isArray(existing.cobaltHashtags) ? existing.cobaltHashtags : base.cobaltHashtags,
    atelierTags: Array.isArray(existing.atelierTags) ? existing.atelierTags : base.atelierTags,
    atelierTracks: Array.isArray(existing.atelierTracks) ? existing.atelierTracks : base.atelierTracks,
    atelierNotifs: Array.isArray(existing.atelierNotifs) ? existing.atelierNotifs : base.atelierNotifs,
    atelierMetrics: Array.isArray(existing.atelierMetrics) ? existing.atelierMetrics : base.atelierMetrics,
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
      } else if (target.kind === 'atelier-pin1') {
        updateData({ atelierPin1: url });
      } else if (target.kind === 'atelier-pin2') {
        updateData({ atelierPin2: url });
      } else if (target.kind === 'atelier-portrait') {
        updateData({ atelierPortrait: url });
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
  const isDarkPreset = data.preset === 'editorial-dark' || data.preset === 'atelier-noir';
  const isCobaltPreset = data.preset === 'cobalt-pop';
  const isAtelierPreset = data.preset === 'atelier-noir';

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
        if (isAtelierPreset) {
          return (
            <div className="pf-atelier-hero">
              {/* Thanh header trắng thanh lịch trên cùng */}
              <div className="pf-at-chrome">
                <div className="pf-at-chrome-left">
                  <span className="pf-at-dot-logo">K</span>
                  <div>
                    <small>PRODUCED BY</small>
                    <strong>KONONE ATELIER</strong>
                  </div>
                </div>
                <div className="pf-at-chrome-right">
                  {avatar ? (
                    <img src={avatar} alt="" className="pf-at-mini-av" />
                  ) : (
                    <span className="pf-at-mini-av pf-at-mini-av-fb">{(displayName || 'K').slice(0, 1)}</span>
                  )}
                  <div>
                    <strong>{displayName || profile?.username}</strong>
                    <small>@{profile?.username || 'konone'}</small>
                  </div>
                </div>
              </div>

              {/* Phần nền mờ editorial + nav + pin strip */}
              <div className="pf-at-banner">
                {data.bannerImage && <img src={data.bannerImage} alt="" className="pf-at-banner-bg" />}
                <div className="pf-at-banner-scrim" />

                {canEdit && (
                  <button
                    type="button"
                    className="pf-plus-btn pf-plus-banner"
                    onClick={() => triggerUpload({ kind: 'banner', key: 'banner' })}
                    disabled={uploadingKey === 'banner'}
                  >
                    {uploadingKey === 'banner' ? '…' : '+'}
                    <span>{L('Ảnh nền mờ', 'Backdrop')}</span>
                  </button>
                )}

                <div className="pf-at-nav-row">
                  <span className="pf-at-dots">• • •</span>
                  <div className="pf-at-nav-links">
                    <span>home</span>
                    <span>gallery</span>
                    <span>contact</span>
                    <span>about</span>
                  </div>
                </div>
                <div className="pf-at-hairline" />

                <div className="pf-at-quotes-row">
                  {isEditing ? (
                    <>
                      <input
                        className="pf-inline-input pf-inline-sm pf-at-in"
                        value={data.atelierQuoteLeft || ''}
                        onChange={(e) => updateData({ atelierQuoteLeft: e.target.value })}
                      />
                      <input
                        className="pf-inline-input pf-inline-sm pf-at-in pf-align-right"
                        value={data.atelierQuoteRight || ''}
                        onChange={(e) => updateData({ atelierQuoteRight: e.target.value })}
                      />
                    </>
                  ) : (
                    <>
                      <span>{data.atelierQuoteLeft}</span>
                      <span>{data.atelierQuoteRight}</span>
                    </>
                  )}
                </div>

                <div className="pf-at-mid-row">
                  <div className="pf-at-user-pill">
                    <div className="pf-at-user-av-wrap">
                      {avatar ? (
                        <img src={avatar} alt="" />
                      ) : (
                        <div className="pf-avatar-placeholder">{(displayName || 'K').slice(0, 1).toUpperCase()}</div>
                      )}
                      {canEdit && (
                        <button
                          type="button"
                          className="pf-plus-circle pf-plus-xs"
                          onClick={() => triggerUpload({ kind: 'avatar', key: 'avatar' })}
                          title={L('Đổi avatar', 'Change avatar')}
                        >
                          +
                        </button>
                      )}
                    </div>
                    <div>
                      {isEditing ? (
                        <input
                          className="pf-inline-input pf-inline-sm pf-at-in"
                          value={displayName}
                          onChange={(e) => {
                            setDisplayName(e.target.value);
                            setDirty(true);
                          }}
                        />
                      ) : (
                        <strong>{displayName || profile?.username}</strong>
                      )}
                      <small>@{profile?.username || 'konone'}</small>
                    </div>
                  </div>

                  <div className="pf-at-center-mark">
                    {isEditing ? (
                      <input
                        className="pf-inline-input pf-inline-sm pf-at-in"
                        value={data.atelierCenterMark || ''}
                        onChange={(e) => updateData({ atelierCenterMark: e.target.value })}
                      />
                    ) : (
                      <span>{data.atelierCenterMark}</span>
                    )}
                  </div>

                  <div className="pf-at-tag-pill">
                    {(data.atelierTags || []).map((t, i) => (
                      <span key={i}>{t}</span>
                    ))}
                  </div>
                </div>

                <div className="pf-at-bottom-row">
                  <div className="pf-at-search-col">
                    <div className="pf-at-pin-kicker">KONONE / PINS</div>
                    <div className="pf-at-search-fake">
                      <span>Search Pin..</span>
                      <span>⋮</span>
                    </div>
                  </div>

                  <div className="pf-at-mini-pins">
                    {[
                      { key: 'atelier-pin1', img: data.atelierPin1 || avatar },
                      { key: 'atelier-pin2', img: data.atelierPin2 || avatar }
                    ].map((pin) => (
                      <div key={pin.key} className="pf-at-mini-pin">
                        {pin.img ? <img src={pin.img} alt="" /> : <div className="pf-at-pin-empty">+</div>}
                        <span className="pf-at-pin-arrow" aria-hidden="true">↘</span>
                        {canEdit && (
                          <button
                            type="button"
                            className="pf-plus-circle pf-plus-xs"
                            onClick={() => triggerUpload({ kind: pin.key, key: pin.key })}
                            title={L('Đổi ảnh pin nhỏ', 'Change mini pin')}
                          >
                            +
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          );
        }

        if (isCobaltPreset) {
          const heroBg = data.cobaltHeroBg || theme.accentColor || '#254ce5';
          const tagColors = Array.isArray(data.cobaltMiniTagColors) && data.cobaltMiniTagColors.length
            ? data.cobaltMiniTagColors
            : ['#ea580c', '#ec4899', '#65a30d'];
          return (
            <div className="pf-hero is-cobalt" style={{ background: heroBg }}>
              {isEditing && (
                <label className="pf-hero-color-btn" title={L('Đổi màu nền phần đầu', 'Change hero background color')}>
                  <input
                    type="color"
                    value={heroBg}
                    onChange={(e) => updateData({ cobaltHeroBg: e.target.value })}
                  />
                  <span>{L('Màu nền', 'Hero color')}</span>
                </label>
              )}
              <div className="pf-cobalt-grid">
                {/* Cột trái: Khung Polaroid trắng + stickers + tags */}
                <div className="pf-polaroid-wrap">
                  <span className="pf-sticker pf-sticker-star" aria-hidden="true">✳</span>
                  <span className="pf-sticker pf-sticker-pink" aria-hidden="true">✿</span>
                  <span className="pf-sticker pf-sticker-orange" aria-hidden="true">✹</span>

                  <div className="pf-polaroid-card">
                    <div className="pf-polaroid-photo">
                      {avatar ? (
                        <img src={avatar} alt={displayName} />
                      ) : (
                        <div className="pf-avatar-placeholder">{(displayName || 'K').slice(0, 1).toUpperCase()}</div>
                      )}
                      {canEdit && (
                        <button
                          type="button"
                          className="pf-plus-circle pf-plus-top-right"
                          onClick={() => triggerUpload({ kind: 'avatar', key: 'avatar' })}
                          title={L('Đổi ảnh đại diện', 'Change avatar')}
                          disabled={uploadingKey === 'avatar'}
                        >
                          {uploadingKey === 'avatar' ? '…' : '+'}
                        </button>
                      )}
                      {isEditing ? (
                        <input
                          className="pf-cobalt-nick-input"
                          style={{ background: heroBg, color: contrastText(heroBg) }}
                          value={data.cobaltNickname || ''}
                          onChange={(e) => updateData({ cobaltNickname: e.target.value })}
                          placeholder="nickname"
                        />
                      ) : (
                        <span
                          className="pf-cobalt-nick-pill"
                          style={{ background: heroBg, color: contrastText(heroBg) }}
                        >
                          {data.cobaltNickname || profile?.username || 'konone'}
                        </span>
                      )}
                    </div>

                    <div className="pf-polaroid-foot">
                      <div className="pf-polaroid-tags">
                        {(data.cobaltMiniTags || []).map((tg, i) => {
                          const bg = tagColors[i] || ['#ea580c', '#ec4899', '#65a30d'][i % 3];
                          const fg = contrastText(bg);
                          return (
                            <span
                              key={i}
                              className="pf-mini-pill"
                              style={{ background: bg, color: fg }}
                            >
                              {isEditing ? (
                                <>
                                  <input
                                    type="color"
                                    className="pf-color-dot"
                                    value={bg}
                                    title={L('Đổi màu thẻ', 'Change tag color')}
                                    onChange={(e) => {
                                      const nextColor = e.target.value;
                                      updateData((prev) => {
                                        const arr = [...(prev.cobaltMiniTagColors || ['#ea580c', '#ec4899', '#65a30d'])];
                                        arr[i] = nextColor;
                                        return { ...prev, cobaltMiniTagColors: arr };
                                      });
                                    }}
                                  />
                                  <input
                                    className="pf-mini-pill-input"
                                    style={{ color: fg }}
                                    value={tg}
                                    onChange={(e) =>
                                      updateData((prev) => ({
                                        ...prev,
                                        cobaltMiniTags: prev.cobaltMiniTags.map((x, idx) => (idx === i ? e.target.value : x))
                                      }))
                                    }
                                  />
                                </>
                              ) : (
                                tg
                              )}
                            </span>
                          );
                        })}
                      </div>
                      <div className="pf-polaroid-hashes">
                        {(data.cobaltHashtags || []).map((h, i) => (
                          <span key={i}>
                            {isEditing ? (
                              <input
                                className="pf-hash-input"
                                value={h}
                                onChange={(e) =>
                                  updateData((prev) => ({
                                    ...prev,
                                    cobaltHashtags: prev.cobaltHashtags.map((x, idx) => (idx === i ? e.target.value : x))
                                  }))
                                }
                              />
                            ) : (
                              h
                            )}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Cột phải: Tên thư pháp (Great Vibes) + role badges + bio */}
                <div className="pf-cobalt-right">
                  <div className="pf-cobalt-head-row">
                    <div className="pf-cobalt-name-col">
                      {isEditing ? (
                        <input
                          className="pf-inline-input pf-calligraphy-input"
                          value={displayName}
                          onChange={(e) => {
                            setDisplayName(e.target.value);
                            setDirty(true);
                          }}
                          placeholder={L('Tên hiển thị', 'Display Name')}
                        />
                      ) : (
                        <h1 className="pf-calligraphy-name">{displayName || profile?.username || 'KonOne'}</h1>
                      )}
                    </div>

                    <div className="pf-cobalt-role-col">
                      {isEditing ? (
                        <>
                          <input
                            className="pf-inline-input pf-cobalt-date-input"
                            value={data.cobaltDate || ''}
                            onChange={(e) => updateData({ cobaltDate: e.target.value })}
                            placeholder="21.08.01"
                          />
                          <input
                            className="pf-cobalt-role-chip-input"
                            value={data.cobaltRoleTop || ''}
                            onChange={(e) => updateData({ cobaltRoleTop: e.target.value })}
                            placeholder="Graphic"
                          />
                          <input
                            className="pf-cobalt-role-chip-input"
                            value={data.cobaltRoleBottom || ''}
                            onChange={(e) => updateData({ cobaltRoleBottom: e.target.value })}
                            placeholder="designer"
                          />
                        </>
                      ) : (
                        <>
                          {data.cobaltDate && <span className="pf-cobalt-date">{data.cobaltDate}</span>}
                          {data.cobaltRoleTop && <span className="pf-cobalt-role-chip">▶ {data.cobaltRoleTop}</span>}
                          {data.cobaltRoleBottom && (
                            <span className="pf-cobalt-role-chip pf-cobalt-role-chip-2">{data.cobaltRoleBottom}</span>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {isEditing ? (
                    <textarea
                      className="pf-inline-textarea pf-cobalt-bio-input"
                      rows={5}
                      value={bio}
                      onChange={(e) => {
                        setBio(e.target.value);
                        setDirty(true);
                      }}
                      placeholder={L('Giới thiệu kinh nghiệm, phong cách làm việc của bạn...', 'Introduce your experience & style...')}
                    />
                  ) : (
                    <p className="pf-cobalt-bio">
                      {bio ||
                        L(
                          'Với niềm đam mê sáng tạo & thiết kế hình ảnh, mình luôn hướng tới sự chỉn chu trong từng dự án từ nhận diện thương hiệu, minh họa cho tới sản phẩm số.',
                          'Passionate about visual design, branding, illustration, and crafting memorable digital experiences.'
                        )}
                    </p>
                  )}
                </div>
              </div>
            </div>
          );
        }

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

      case 'atelier-stage':
        return (
          <div className="pf-at-stage">
            <div className="pf-at-portrait-frame">
              {data.atelierPortrait || avatar ? (
                <img src={data.atelierPortrait || avatar} alt={displayName} className="pf-at-portrait-img" />
              ) : (
                <div className="pf-at-portrait-empty">{L('Bấm + để tải ảnh chân dung chính', 'Click + to upload main portrait')}</div>
              )}
              {canEdit && (
                <button
                  type="button"
                  className="pf-plus-btn pf-plus-banner"
                  onClick={() => triggerUpload({ kind: 'atelier-portrait', key: 'atelier-portrait' })}
                  disabled={uploadingKey === 'atelier-portrait'}
                >
                  {uploadingKey === 'atelier-portrait' ? '…' : '+'}
                  <span>{L('Ảnh chính', 'Main photo')}</span>
                </button>
              )}
            </div>

            <div className="pf-at-spotify-dock">
              <div className="pf-at-spotify-head">
                <span className="pf-at-sp-ico" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
                    <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4.6 14.4a.75.75 0 0 1-1.03.25c-2.82-1.72-6.37-2.11-10.55-1.15a.75.75 0 1 1-.33-1.46c4.57-1.05 8.5-.6 11.66 1.33a.75.75 0 0 1 .25 1.03zm1.23-2.73a.94.94 0 0 1-1.29.31c-3.23-1.98-8.15-2.56-11.97-1.4a.94.94 0 0 1-.55-1.8c4.36-1.32 9.79-.68 13.5 1.6a.94.94 0 0 1 .31 1.29zm.11-2.84C14.07 8.53 7.7 8.32 4.01 9.44a1.12 1.12 0 1 1-.65-2.15c4.24-1.28 11.29-1.03 15.74 1.61a1.12 1.12 0 1 1-1.16 1.93z" />
                  </svg>
                </span>
                <strong>Spotify</strong>
                {isEditing && (
                  <button
                    type="button"
                    className="pf-mini-add"
                    style={{ marginLeft: 'auto' }}
                    onClick={() =>
                      updateData((prev) => ({
                        ...prev,
                        atelierTracks: [
                          ...(prev.atelierTracks || []),
                          { id: `tr-${Date.now()}`, title: 'new track', artist: 'artist', url: '' }
                        ]
                      }))
                    }
                  >
                    +
                  </button>
                )}
              </div>

              <div className="pf-at-track-list">
                {(data.atelierTracks || []).map((tr, idx) => (
                  <div key={tr.id || idx} className="pf-at-track-row">
                    <div className="pf-at-track-thumb">
                      {avatar ? <img src={avatar} alt="" /> : <span>♪</span>}
                    </div>
                    <div className="pf-at-track-meta">
                      {isEditing ? (
                        <>
                          <input
                            className="pf-inline-input pf-inline-sm pf-at-in"
                            value={tr.title}
                            onChange={(e) =>
                              updateData((prev) => ({
                                ...prev,
                                atelierTracks: prev.atelierTracks.map((x, i) =>
                                  i === idx ? { ...x, title: e.target.value } : x
                                )
                              }))
                            }
                            placeholder="Tên bài hát"
                          />
                          <input
                            className="pf-inline-input pf-inline-sm pf-at-in"
                            value={tr.artist}
                            onChange={(e) =>
                              updateData((prev) => ({
                                ...prev,
                                atelierTracks: prev.atelierTracks.map((x, i) =>
                                  i === idx ? { ...x, artist: e.target.value } : x
                                )
                              }))
                            }
                            placeholder="Nghệ sĩ"
                          />
                        </>
                      ) : (
                        <>
                          <strong>{tr.title}</strong>
                          <small>{tr.artist}</small>
                        </>
                      )}
                    </div>
                    {isEditing ? (
                      <button
                        type="button"
                        className="pf-mini-del"
                        onClick={() =>
                          updateData((prev) => ({
                            ...prev,
                            atelierTracks: prev.atelierTracks.filter((_, i) => i !== idx)
                          }))
                        }
                      >
                        ×
                      </button>
                    ) : (
                      <span className="pf-at-play-dot" aria-hidden="true">▶</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        );

      case 'atelier-bento':
        return (
          <div className="pf-at-bento">
            {/* Cột 1: HOME / NOTIFICATIONS */}
            <div className="pf-at-bento-col">
              <div className="pf-at-bento-label">HOME / <strong>NOTIFICATIONS</strong></div>
              <div className="pf-at-notif-list">
                {(data.atelierNotifs || []).map((nf, idx) => (
                  <div key={idx} className="pf-at-notif-pill">
                    <div className="pf-at-notif-av">
                      {avatar ? <img src={avatar} alt="" /> : <span>✦</span>}
                    </div>
                    <div className="pf-at-notif-body">
                      <div className="pf-at-notif-top">
                        {isEditing ? (
                          <input
                            className="pf-inline-input pf-inline-sm pf-at-in"
                            value={nf.title}
                            onChange={(e) =>
                              updateData((prev) => ({
                                ...prev,
                                atelierNotifs: prev.atelierNotifs.map((x, i) =>
                                  i === idx ? { ...x, title: e.target.value } : x
                                )
                              }))
                            }
                          />
                        ) : (
                          <strong>{nf.title}</strong>
                        )}
                        <span>{nf.time}</span>
                      </div>
                      {isEditing ? (
                        <input
                          className="pf-inline-input pf-inline-sm pf-at-in"
                          value={nf.sub}
                          onChange={(e) =>
                            updateData((prev) => ({
                              ...prev,
                              atelierNotifs: prev.atelierNotifs.map((x, i) =>
                                i === idx ? { ...x, sub: e.target.value } : x
                              )
                            }))
                          }
                        />
                      ) : (
                        <small>{nf.sub}</small>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Cột 2: HOME / NOTES */}
            <div className="pf-at-bento-col">
              <div className="pf-at-bento-label">HOME / <strong>NOTES</strong></div>
              <div className="pf-at-notes-card">
                <div className="pf-at-notes-av">
                  {avatar ? (
                    <img src={avatar} alt={displayName} />
                  ) : (
                    <div className="pf-avatar-placeholder">{(displayName || 'K').slice(0, 1).toUpperCase()}</div>
                  )}
                </div>
                <strong className="pf-at-notes-name">{displayName || profile?.username}</strong>
                <small className="pf-at-notes-handle">@{profile?.username || 'konone'}</small>
                <div className="pf-at-metrics-row">
                  {(data.atelierMetrics || []).map((m, idx) => (
                    <div key={idx} className="pf-at-metric">
                      {isEditing ? (
                        <>
                          <input
                            className="pf-inline-input pf-inline-sm pf-at-in"
                            value={m.value}
                            onChange={(e) =>
                              updateData((prev) => ({
                                ...prev,
                                atelierMetrics: prev.atelierMetrics.map((x, i) =>
                                  i === idx ? { ...x, value: e.target.value } : x
                                )
                              }))
                            }
                          />
                          <input
                            className="pf-inline-input pf-inline-sm pf-at-in"
                            value={m.label}
                            onChange={(e) =>
                              updateData((prev) => ({
                                ...prev,
                                atelierMetrics: prev.atelierMetrics.map((x, i) =>
                                  i === idx ? { ...x, label: e.target.value } : x
                                )
                              }))
                            }
                          />
                        </>
                      ) : (
                        <>
                          <strong>{m.value}</strong>
                          <span>{m.label}</span>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Cột 3: HOME / EXPLANATION */}
            <div className="pf-at-bento-col">
              <div className="pf-at-bento-label">HOME / <strong>EXPLANATION</strong></div>
              <div className="pf-at-exp-head">
                {avatar ? <img src={avatar} alt="" className="pf-at-mini-av" /> : <span className="pf-at-mini-av pf-at-mini-av-fb">K</span>}
                <div className="pf-at-exp-bubble">
                  {isEditing ? (
                    <input
                      className="pf-inline-input pf-inline-sm pf-at-in"
                      value={data.atelierBubbleTag || ''}
                      onChange={(e) => updateData({ atelierBubbleTag: e.target.value })}
                    />
                  ) : (
                    <span>{data.atelierBubbleTag}</span>
                  )}
                </div>
              </div>
              <div className="pf-at-exp-box">
                {isEditing ? (
                  <>
                    <input
                      className="pf-inline-input pf-inline-sm pf-at-in"
                      value={data.atelierNoteTitle || ''}
                      onChange={(e) => updateData({ atelierNoteTitle: e.target.value })}
                    />
                    <textarea
                      className="pf-inline-textarea pf-inline-sm pf-at-in"
                      rows={4}
                      value={bio}
                      onChange={(e) => {
                        setBio(e.target.value);
                        setDirty(true);
                      }}
                    />
                  </>
                ) : (
                  <>
                    <strong>{data.atelierNoteTitle}</strong>
                    <p>
                      {bio ||
                        L(
                          'Chào mừng bạn ghé thăm trang cá nhân của mình! Nơi lưu giữ những tấm ảnh, bài nhạc và dự án yêu thích.',
                          'Welcome to my aesthetic profile! Sharing favorite photos, playlists, and creative projects.'
                        )}
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>
        );

      case 'cv':
        return (
          <div className="pf-card pf-cv-card">
            <div className="pf-cv-grid">
              {/* CỘT TRÁI: Education, Experience, Contact, Softwares */}
              <div className="pf-cv-col">
                <section className="pf-cv-section">
                  <h3 className="pf-cv-heading">Education</h3>
                  <div className="pf-cv-timeline-row">
                    {isEditing ? (
                      <>
                        <input
                          className="pf-inline-input pf-inline-sm pf-cv-year-input"
                          value={data.educationYear || ''}
                          onChange={(e) => updateData({ educationYear: e.target.value })}
                          placeholder="2021-2025"
                        />
                        <textarea
                          className="pf-inline-textarea pf-inline-sm"
                          rows={2}
                          value={data.educationText || ''}
                          onChange={(e) => updateData({ educationText: e.target.value })}
                        />
                      </>
                    ) : (
                      <>
                        <span className="pf-cv-period">{data.educationYear}</span>
                        <div className="pf-cv-detail">
                          <strong>{data.educationText}</strong>
                        </div>
                      </>
                    )}
                  </div>
                </section>

                <section className="pf-cv-section">
                  <div className="pf-row-head">
                    <h3 className="pf-cv-heading">Experience</h3>
                    {isEditing && (
                      <button
                        type="button"
                        className="pf-mini-add"
                        onClick={() =>
                          updateData((prev) => ({
                            ...prev,
                            experiences: [
                              ...(prev.experiences || []),
                              { period: '2025 - now', role: 'New Role', bullets: 'Mô tả công việc chính' }
                            ]
                          }))
                        }
                      >
                        + {L('Thêm', 'Add')}
                      </button>
                    )}
                  </div>
                  <div className="pf-cv-exp-list">
                    {(data.experiences || []).map((exp, idx) => (
                      <div key={idx} className="pf-cv-timeline-row">
                        {isEditing ? (
                          <div className="pf-cv-exp-edit">
                            <div className="pf-edit-row">
                              <input
                                className="pf-inline-input pf-inline-sm"
                                value={exp.period}
                                onChange={(e) =>
                                  updateData((prev) => ({
                                    ...prev,
                                    experiences: prev.experiences.map((x, i) =>
                                      i === idx ? { ...x, period: e.target.value } : x
                                    )
                                  }))
                                }
                                placeholder="3/2024-now"
                              />
                              <input
                                className="pf-inline-input pf-inline-sm"
                                value={exp.role}
                                onChange={(e) =>
                                  updateData((prev) => ({
                                    ...prev,
                                    experiences: prev.experiences.map((x, i) =>
                                      i === idx ? { ...x, role: e.target.value } : x
                                    )
                                  }))
                                }
                                placeholder="Company / Role"
                              />
                              <button
                                type="button"
                                className="pf-mini-del"
                                onClick={() =>
                                  updateData((prev) => ({
                                    ...prev,
                                    experiences: prev.experiences.filter((_, i) => i !== idx)
                                  }))
                                }
                              >
                                ×
                              </button>
                            </div>
                            <textarea
                              className="pf-inline-textarea pf-inline-sm"
                              rows={3}
                              value={exp.bullets}
                              onChange={(e) =>
                                updateData((prev) => ({
                                  ...prev,
                                  experiences: prev.experiences.map((x, i) =>
                                    i === idx ? { ...x, bullets: e.target.value } : x
                                  )
                                }))
                              }
                              placeholder={L('Mỗi dòng là 1 gạch đầu dòng...', 'One bullet per line...')}
                            />
                          </div>
                        ) : (
                          <>
                            <span className="pf-cv-period">{exp.period}</span>
                            <div className="pf-cv-detail">
                              <strong>{exp.role}</strong>
                              <ul className="pf-cv-bullets">
                                {String(exp.bullets || '')
                                  .split('\n')
                                  .filter((line) => line.trim())
                                  .map((line, bi) => (
                                    <li key={bi}>{line}</li>
                                  ))}
                              </ul>
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                </section>

                <section className="pf-cv-section">
                  <h3 className="pf-cv-heading">Contact</h3>
                  <div className="pf-cv-contacts">
                    <div className="pf-cv-contact-item">
                      <span className="pf-cv-ico">☎</span>
                      {isEditing ? (
                        <input
                          className="pf-inline-input pf-inline-sm"
                          value={data.contactPhone || ''}
                          onChange={(e) => updateData({ contactPhone: e.target.value })}
                          placeholder="0982.450.613"
                        />
                      ) : (
                        <span>{data.contactPhone}</span>
                      )}
                    </div>
                    <div className="pf-cv-contact-item">
                      <span className="pf-cv-ico">@</span>
                      {isEditing ? (
                        <input
                          className="pf-inline-input pf-inline-sm"
                          value={data.contactEmail || ''}
                          onChange={(e) => updateData({ contactEmail: e.target.value })}
                          placeholder="email@gmail.com"
                        />
                      ) : (
                        <span>{data.contactEmail || profile?.email || 'contact@konone.online'}</span>
                      )}
                    </div>
                    <div className="pf-cv-contact-item">
                      <span className="pf-cv-ico">⌖</span>
                      {isEditing ? (
                        <input
                          className="pf-inline-input pf-inline-sm"
                          value={data.contactLocation || ''}
                          onChange={(e) => updateData({ contactLocation: e.target.value })}
                          placeholder="Ho Chi Minh City"
                        />
                      ) : (
                        <span>{data.contactLocation}</span>
                      )}
                    </div>
                  </div>
                </section>

                <section className="pf-cv-section">
                  <div className="pf-row-head">
                    <h3 className="pf-cv-heading">Softwares</h3>
                    {isEditing && (
                      <button
                        type="button"
                        className="pf-mini-add"
                        onClick={() =>
                          updateData((prev) => ({
                            ...prev,
                            softwares: [
                              ...(prev.softwares || []),
                              { name: 'Canva', abbr: 'Canva', color: '#254ce5', textColor: '#ffffff', level: 85 }
                            ]
                          }))
                        }
                      >
                        + {L('Thêm', 'Add')}
                      </button>
                    )}
                  </div>
                  <div className="pf-cobalt-sw-pills">
                    {(data.softwares || []).map((sw, idx) => (
                      <span key={idx} className="pf-cobalt-sw-pill">
                        {isEditing ? (
                          <>
                            <input
                              className="pf-sw-pill-input"
                              value={sw.abbr || sw.name}
                              onChange={(e) =>
                                updateData((prev) => ({
                                  ...prev,
                                  softwares: prev.softwares.map((x, i) =>
                                    i === idx ? { ...x, abbr: e.target.value, name: e.target.value } : x
                                  )
                                }))
                              }
                            />
                            <button
                              type="button"
                              className="pf-sw-pill-x"
                              onClick={() =>
                                updateData((prev) => ({
                                  ...prev,
                                  softwares: prev.softwares.filter((_, i) => i !== idx)
                                }))
                              }
                            >
                              ×
                            </button>
                          </>
                        ) : (
                          sw.abbr || sw.name
                        )}
                      </span>
                    ))}
                  </div>
                </section>
              </div>

              {/* CỘT PHẢI: Hard skills, Soft skills, Technical stickers, Hobbies */}
              <div className="pf-cv-col">
                <section className="pf-cv-section">
                  <div className="pf-row-head">
                    <h3 className="pf-cv-heading">Hard skills</h3>
                    {isEditing && (
                      <button
                        type="button"
                        className="pf-mini-add"
                        onClick={() =>
                          updateData((prev) => ({
                            ...prev,
                            hardSkills: [...(prev.hardSkills || []), L('Kỹ năng chuyên môn mới', 'New hard skill')]
                          }))
                        }
                      >
                        +
                      </button>
                    )}
                  </div>
                  <ul className="pf-cv-bullets">
                    {(data.hardSkills || []).map((sk, idx) => (
                      <li key={idx}>
                        {isEditing ? (
                          <div className="pf-edit-row">
                            <input
                              className="pf-inline-input pf-inline-sm"
                              value={sk}
                              onChange={(e) =>
                                updateData((prev) => ({
                                  ...prev,
                                  hardSkills: prev.hardSkills.map((x, i) => (i === idx ? e.target.value : x))
                                }))
                              }
                            />
                            <button
                              type="button"
                              className="pf-mini-del"
                              onClick={() =>
                                updateData((prev) => ({
                                  ...prev,
                                  hardSkills: prev.hardSkills.filter((_, i) => i !== idx)
                                }))
                              }
                            >
                              ×
                            </button>
                          </div>
                        ) : (
                          sk
                        )}
                      </li>
                    ))}
                  </ul>
                </section>

                <section className="pf-cv-section">
                  <div className="pf-row-head">
                    <h3 className="pf-cv-heading">Soft skills</h3>
                    {isEditing && (
                      <button
                        type="button"
                        className="pf-mini-add"
                        onClick={() =>
                          updateData((prev) => ({
                            ...prev,
                            softSkills: [...(prev.softSkills || []), L('Kỹ năng mềm mới', 'New soft skill')]
                          }))
                        }
                      >
                        +
                      </button>
                    )}
                  </div>
                  <ul className="pf-cv-bullets">
                    {(data.softSkills || []).map((sk, idx) => (
                      <li key={idx}>
                        {isEditing ? (
                          <div className="pf-edit-row">
                            <input
                              className="pf-inline-input pf-inline-sm"
                              value={sk}
                              onChange={(e) =>
                                updateData((prev) => ({
                                  ...prev,
                                  softSkills: prev.softSkills.map((x, i) => (i === idx ? e.target.value : x))
                                }))
                              }
                            />
                            <button
                              type="button"
                              className="pf-mini-del"
                              onClick={() =>
                                updateData((prev) => ({
                                  ...prev,
                                  softSkills: prev.softSkills.filter((_, i) => i !== idx)
                                }))
                              }
                            >
                              ×
                            </button>
                          </div>
                        ) : (
                          sk
                        )}
                      </li>
                    ))}
                  </ul>
                </section>

                <section className="pf-cv-section">
                  <div className="pf-row-head">
                    <h3 className="pf-cv-heading">Technical skills</h3>
                    {isEditing && (
                      <button
                        type="button"
                        className="pf-mini-add"
                        onClick={() =>
                          updateData((prev) => ({
                            ...prev,
                            techStickers: [
                              ...(prev.techStickers || []),
                              { label: 'new skill', bg: '#254ce5', color: '#ffffff' }
                            ]
                          }))
                        }
                      >
                        +
                      </button>
                    )}
                  </div>
                  <div className="pf-sticker-cloud">
                    {(data.techStickers || []).map((st, idx) => (
                      <span
                        key={idx}
                        className={`pf-tech-sticker pf-tech-shape-${idx % 4}`}
                        style={{ background: st.bg, color: st.color }}
                      >
                        {isEditing ? (
                          <>
                            <input
                              type="color"
                              className="pf-color-dot"
                              value={st.bg || '#254ce5'}
                              title={L('Đổi màu sticker', 'Change sticker color')}
                              onChange={(e) => {
                                const nextBg = e.target.value;
                                updateData((prev) => ({
                                  ...prev,
                                  techStickers: prev.techStickers.map((x, i) =>
                                    i === idx ? { ...x, bg: nextBg, color: contrastText(nextBg) } : x
                                  )
                                }));
                              }}
                            />
                            <input
                              className="pf-sw-pill-input"
                              style={{ color: st.color }}
                              value={st.label}
                              onChange={(e) =>
                                updateData((prev) => ({
                                  ...prev,
                                  techStickers: prev.techStickers.map((x, i) =>
                                    i === idx ? { ...x, label: e.target.value } : x
                                  )
                                }))
                              }
                            />
                            <button
                              type="button"
                              className="pf-sw-pill-x"
                              onClick={() =>
                                updateData((prev) => ({
                                  ...prev,
                                  techStickers: prev.techStickers.filter((_, i) => i !== idx)
                                }))
                              }
                            >
                              ×
                            </button>
                          </>
                        ) : (
                          st.label
                        )}
                      </span>
                    ))}
                  </div>
                </section>

                <section className="pf-cv-section">
                  <div className="pf-row-head">
                    <h3 className="pf-cv-heading">Hobbies</h3>
                    {isEditing && (
                      <button
                        type="button"
                        className="pf-mini-add"
                        onClick={() =>
                          updateData((prev) => ({
                            ...prev,
                            hobbies: [...(prev.hobbies || []), 'hobby']
                          }))
                        }
                      >
                        +
                      </button>
                    )}
                  </div>
                  <div className="pf-hobbies-grid">
                    {(data.hobbies || []).map((hb, idx) => (
                      <span key={idx} className="pf-hobby-pill">
                        {isEditing ? (
                          <>
                            <input
                              className="pf-sw-pill-input"
                              value={hb}
                              onChange={(e) =>
                                updateData((prev) => ({
                                  ...prev,
                                  hobbies: prev.hobbies.map((x, i) => (i === idx ? e.target.value : x))
                                }))
                              }
                            />
                            <button
                              type="button"
                              className="pf-sw-pill-x"
                              onClick={() =>
                                updateData((prev) => ({
                                  ...prev,
                                  hobbies: prev.hobbies.filter((_, i) => i !== idx)
                                }))
                              }
                            >
                              ×
                            </button>
                          </>
                        ) : (
                          hb
                        )}
                      </span>
                    ))}
                  </div>
                </section>
              </div>
            </div>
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
