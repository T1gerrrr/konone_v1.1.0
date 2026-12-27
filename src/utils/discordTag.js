import React, { useEffect, useState } from 'react';

// Chọn object clan / primary_guild thật sự có dữ liệu (tránh object rỗng { tag: null, badge: null } che mất primary_guild)
export function resolveDiscordClan(discord) {
  if (!discord || typeof discord !== 'object') return null;
  const candidates = [
    discord.primaryGuild,
    discord.clan,
    discord.raw?.primary_guild,
    discord.raw?.clan
  ].filter((c) => c && typeof c === 'object');

  const withBadge = candidates.find((c) => c.identity_guild_id && c.badge);
  if (withBadge) return withBadge;
  const withTag = candidates.find((c) => c.tag && String(c.tag).trim());
  return withTag || candidates[0] || null;
}

export function getDiscordTagBadgeUrls(discord, customIconUrl = '') {
  const custom = typeof customIconUrl === 'string' ? customIconUrl.trim() : '';
  if (custom) {
    return { primary: custom, fallback: '' };
  }
  const clan = resolveDiscordClan(discord);
  const guildId = clan?.identity_guild_id ? String(clan.identity_guild_id).trim() : '';
  const badge = clan?.badge ? String(clan.badge).trim() : '';
  if (guildId && badge) {
    return {
      primary: `https://cdn.discordapp.com/guild-tag-badges/${guildId}/${badge}.png?size=64`,
      fallback: `https://cdn.discordapp.com/clan-badges/${guildId}/${badge}.png?size=64`
    };
  }
  if (discord?.clanBadgeUrl) {
    return { primary: String(discord.clanBadgeUrl), fallback: '' };
  }
  return { primary: '', fallback: '' };
}

export function DiscordTagBadgeIcon({ discord, customIcon = '', size = 14 }) {
  const { primary, fallback } = getDiscordTagBadgeUrls(discord, customIcon);
  const [src, setSrc] = useState(primary);
  const [stage, setStage] = useState(0); // 0: primary, 1: fallback, 2: svg

  useEffect(() => {
    setSrc(primary);
    setStage(primary ? 0 : 2);
  }, [primary, fallback]);

  if (src && stage < 2) {
    return (
      <img
        src={src}
        alt=""
        className="discord-name-tag-ico"
        style={{ width: size, height: size }}
        onError={() => {
          if (stage === 0 && fallback) {
            setSrc(fallback);
            setStage(1);
          } else {
            setSrc('');
            setStage(2);
          }
        }}
      />
    );
  }

  return (
    <svg
      className="discord-name-tag-svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M20.32 4.37A19.8 19.8 0 0 0 15.43 2.9a.07.07 0 0 0-.08.04c-.21.38-.45.87-.61 1.26a18.3 18.3 0 0 0-5.49 0 12.6 12.6 0 0 0-.62-1.26.08.08 0 0 0-.08-.04A19.74 19.74 0 0 0 3.68 4.37a.07.07 0 0 0-.03.03C.53 9.05-.32 13.58.1 18.06a.08.08 0 0 0 .03.06 19.9 19.9 0 0 0 5.99 3.03.08.08 0 0 0 .08-.03c.46-.63.87-1.3 1.22-2a.08.08 0 0 0-.04-.1 13.1 13.1 0 0 1-1.87-.9.08.08 0 0 1 0-.13l.37-.29a.07.07 0 0 1 .08-.01c3.93 1.8 8.18 1.8 12.07 0a.07.07 0 0 1 .08.01l.37.29a.08.08 0 0 1 0 .13c-.6.35-1.22.65-1.87.9a.08.08 0 0 0-.04.1c.36.7.77 1.37 1.22 2a.08.08 0 0 0 .08.03 19.84 19.84 0 0 0 6-3.03.08.08 0 0 0 .03-.06c.5-5.18-.84-9.67-3.55-13.66a.06.06 0 0 0-.03-.03zM8.02 15.33c-1.18 0-2.16-1.09-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.33-.96 2.42-2.16 2.42zm7.97 0c-1.18 0-2.16-1.09-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.33-.95 2.42-2.16 2.42z" />
    </svg>
  );
}
