import { Building2, ExternalLink, FolderGit2, Star, User, Users } from "lucide-react";
import { formatCompactCount } from "@/src/domain/format";
import type { AccountType, Profile } from "@/src/domain/types";
import { isSafeHttpUrl } from "@/src/lib/seo";

interface ProfileCardProps {
  profile: Profile;
  rank?: number;
}

interface ProfileAvatarProps {
  avatarUrl: string | null;
  displayName: string;
  size: 48 | 80;
}

function getProfileInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
  }
  return name.trim().slice(0, 2).toUpperCase() || "GH";
}

export function AccountTypeBadge({ accountType }: { accountType: AccountType }) {
  const isOrg = accountType === "Organization";
  return (
    <span
      className={
        isOrg
          ? "inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-800"
          : "inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800"
      }
    >
      {isOrg ? (
        <Building2 className="h-3 w-3" aria-hidden="true" />
      ) : (
        <User className="h-3 w-3" aria-hidden="true" />
      )}
      {accountType}
    </span>
  );
}

export function ProfileAvatar({ avatarUrl, displayName, size }: ProfileAvatarProps) {
  const sizeClass = size === 80 ? "h-20 w-20 text-xl font-bold" : "h-12 w-12 text-sm font-semibold";
  if (isSafeHttpUrl(avatarUrl)) {
    return (
      <img
        src={avatarUrl}
        alt={`${displayName} avatar`}
        width={size}
        height={size}
        loading="lazy"
        className={`${sizeClass} shrink-0 rounded-full border border-slate-200 bg-slate-100 object-cover`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${sizeClass} inline-flex shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-900 text-emerald-400`}
    >
      {getProfileInitials(displayName)}
    </span>
  );
}

export function ProfileCard({ profile, rank }: ProfileCardProps) {
  const detailHref = `/profile/${encodeURIComponent(profile.handle)}`;
  const displayName = profile.displayName ?? `@${profile.handle}`;

  return (
    <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-colors hover:border-slate-300">
      <div>
        <header className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3.5">
            <ProfileAvatar avatarUrl={profile.avatarUrl} displayName={displayName} size={48} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                {rank !== undefined && (
                  <span className="inline-flex items-center rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                    #{rank}
                  </span>
                )}
                <AccountTypeBadge accountType={profile.accountType} />
              </div>
              <h2 className="mt-1 truncate text-lg font-semibold tracking-tight text-slate-950">
                <a href={detailHref} className="hover:text-emerald-700 hover:underline">
                  {displayName}
                </a>
              </h2>
              <p className="truncate text-xs font-medium text-slate-500">@{profile.handle}</p>
            </div>
          </div>
        </header>

        <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-slate-600">
          {profile.bio ?? "Public GitHub profile indexed in GitPulse."}
        </p>
      </div>

      <footer className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-2.5 font-semibold tabular-nums">
          <span
            className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-1 text-amber-900"
            title={`${profile.trackedStarsSum.toLocaleString("en-US")} tracked stars`}
          >
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
            <span>{formatCompactCount(profile.trackedStarsSum)} stars</span>
          </span>
          <span
            className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-slate-700"
            title={`${profile.followers.toLocaleString("en-US")} followers`}
          >
            <Users className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span>{formatCompactCount(profile.followers)} followers</span>
          </span>
          <span className="inline-flex items-center gap-1 text-slate-600">
            <FolderGit2 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>{profile.trackedReposCount} tracked</span>
          </span>
        </div>

        {isSafeHttpUrl(profile.htmlUrl) && (
          <a
            href={profile.htmlUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-950"
          >
            <span>GitHub</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        )}
      </footer>
    </article>
  );
}
