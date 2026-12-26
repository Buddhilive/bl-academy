import React, { useEffect, useMemo, useState } from 'react';
import { COURSE_STYLE_PACKS } from '../../lib/game-protocol';
import {
  listProgress,
  subscribeProgressUpdates,
  type LessonProgress,
} from '../../lib/storage';

export interface HubGameCardItem {
  id: string;
  track: string;
  courseStepCode: string;
  courseShortLabel: string;
  category: string;
  order: number;
  title: string;
  lessonTitle: string;
  pitch: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  xp: number;
  href: string;
  colabUrl: string;
  playable: boolean;
  cover?: string;
  genre?: string;
  estimatedMinutes: number;
}

export interface HubCourseSummary {
  track: string;
  stepCode: string;
  shortLabel: string;
  title: string;
  href: string;
  totalCount: number;
  playableCount: number;
}

export interface GameHubCatalogProps {
  items: HubGameCardItem[];
  courses: HubCourseSummary[];
  initialCourseFilter?: string;
  hideCourseFilter?: boolean;
}

export const GameHubCatalog: React.FC<GameHubCatalogProps> = ({
  items,
  courses,
  initialCourseFilter = 'all',
  hideCourseFilter = false,
}) => {
  const [courseFilter, setCourseFilter] = useState<string>(initialCourseFilter);
  const [difficultyFilter, setDifficultyFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'playable'>('all');
  const [query, setQuery] = useState<string>('');
  const [progressMap, setProgressMap] = useState<Record<string, LessonProgress>>({});

  useEffect(() => {
    const load = async () => {
      const all = await listProgress();
      const map: Record<string, LessonProgress> = {};
      for (const rec of all) {
        map[rec.lesson_slug] = rec;
      }
      setProgressMap(map);
    };
    void load();
    return subscribeProgressUpdates(() => {
      void load();
    });
  }, []);

  const stats = useMemo(() => {
    let totalXp = 0;
    let totalStars = 0;
    let completedCount = 0;
    for (const item of items) {
      const rec = progressMap[item.id];
      if (!rec) continue;
      totalXp += rec.xp_earned || 0;
      totalStars += rec.best_stars || 0;
      if (rec.completed) completedCount += 1;
    }
    return {
      totalXp,
      totalStars,
      completedCount,
      playableCount: items.filter((i) => i.playable).length,
    };
  }, [items, progressMap]);

  const continueItem = useMemo(() => {
    const playable = items.filter((i) => i.playable);
    const unplayed = playable.find((i) => !progressMap[i.id]?.completed);
    return unplayed ?? playable[0] ?? items[0] ?? null;
  }, [items, progressMap]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items
      .filter((item) => {
        if (courseFilter !== 'all' && item.track !== courseFilter) return false;
        if (difficultyFilter !== 'all' && item.difficulty !== difficultyFilter) return false;
        if (statusFilter === 'playable' && !item.playable) return false;
        if (q) {
          const hay = `${item.title} ${item.lessonTitle} ${item.pitch} ${item.genre ?? ''} ${item.category}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // Float playable games first when viewing mixed lists
        if (a.playable !== b.playable) return a.playable ? -1 : 1;
        if (a.courseStepCode !== b.courseStepCode) {
          return a.courseStepCode.localeCompare(b.courseStepCode);
        }
        return a.order - b.order;
      });
  }, [items, courseFilter, difficultyFilter, statusFilter, query]);

  return (
    <div className="space-y-6">
      {/* Live Player Stats + Continue Playing Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-neutral-800 bg-neutral-900/70 p-4">
            <div className="text-[11px] font-mono uppercase text-neutral-400">Total XP</div>
            <div className="mt-1 text-2xl font-bold font-mono text-[#E07A5F]">
              {stats.totalXp}
            </div>
          </div>
          <div className="rounded-xl border border-neutral-800 bg-neutral-900/70 p-4">
            <div className="text-[11px] font-mono uppercase text-neutral-400">Stars</div>
            <div className="mt-1 text-2xl font-bold font-mono text-amber-400">
              ★ {stats.totalStars}
            </div>
          </div>
          <div className="rounded-xl border border-neutral-800 bg-neutral-900/70 p-4">
            <div className="text-[11px] font-mono uppercase text-neutral-400">Mastered</div>
            <div className="mt-1 text-2xl font-bold font-mono text-emerald-400">
              {stats.completedCount}/{items.length}
            </div>
          </div>
        </div>

        {continueItem && (
          <div className="lg:col-span-7 rounded-xl border border-[#A7452A]/50 bg-gradient-to-r from-[#A7452A]/20 via-neutral-900 to-neutral-900 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-mono uppercase text-[#E07A5F]">
                <span>{continueItem.playable ? 'Ready to Play' : 'Next Up'}</span>
                <span>•</span>
                <span>Course {continueItem.courseStepCode}</span>
              </div>
              <h3 className="mt-0.5 text-base sm:text-lg font-bold text-white truncate">
                {continueItem.title}
              </h3>
              <p className="text-xs text-neutral-300 line-clamp-1">{continueItem.pitch}</p>
            </div>
            <a
              href={continueItem.href}
              className="shrink-0 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold bg-[#A7452A] hover:bg-[#93371E] text-white transition-colors"
            >
              {continueItem.playable ? 'Play Now ▶' : 'Open Lesson →'}
            </a>
          </div>
        )}
      </div>

      {/* Filter & Search Bar */}
      <div className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 192 AI games, concepts, or genres..."
            aria-label="Search games"
            className="flex-1 rounded-lg border border-neutral-700 bg-neutral-950 px-3.5 py-2 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#E07A5F]"
          />

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-neutral-800 bg-neutral-950 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                  statusFilter === 'all'
                    ? 'bg-neutral-800 text-white'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                All ({items.length})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('playable')}
                className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                  statusFilter === 'playable'
                    ? 'bg-[#A7452A] text-white'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                Playable Now ({stats.playableCount})
              </button>
            </div>

            <select
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
              aria-label="Filter by difficulty"
              className="rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-1.5 text-xs text-neutral-200 focus:outline-none focus:border-[#E07A5F]"
            >
              <option value="all">All Difficulties</option>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>
        </div>

        {!hideCourseFilter && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => setCourseFilter('all')}
              className={`px-2.5 py-1 rounded-full text-xs font-mono border transition-colors ${
                courseFilter === 'all'
                  ? 'bg-[#A7452A] border-[#E07A5F] text-white'
                  : 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-neutral-600'
              }`}
            >
              All 9 Worlds
            </button>
            {courses.map((c) => (
              <button
                key={c.track}
                type="button"
                onClick={() => setCourseFilter(c.track)}
                className={`px-2.5 py-1 rounded-full text-xs font-mono border transition-colors ${
                  courseFilter === c.track
                    ? 'bg-[#A7452A] border-[#E07A5F] text-white'
                    : 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-neutral-600'
                }`}
              >
                {c.shortLabel}
                {c.playableCount > 0 ? ` (${c.playableCount})` : ''}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Responsive Game Card Grid */}
      {filteredItems.length === 0 ? (
        <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-10 text-center text-sm text-neutral-400">
          No games matched your current filter. Try clearing the search or switching to "All".
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.map((item) => {
            const rec = progressMap[item.id];
            const mastered = Boolean(rec?.completed);
            const stars = rec?.best_stars ?? 0;
            const styleMeta = COURSE_STYLE_PACKS[item.track] ?? COURSE_STYLE_PACKS.python;

            return (
              <article
                key={item.id}
                className={`group rounded-xl border overflow-hidden flex flex-col transition-all ${
                  item.playable
                    ? 'border-neutral-700 bg-neutral-900/80 hover:border-[#E07A5F] hover:-translate-y-0.5'
                    : 'border-neutral-800/80 bg-neutral-900/40 hover:border-neutral-700'
                }`}
              >
                {/* Cover Area (Fixed 16:9 Aspect for Zero CLS) */}
                <a
                  href={item.href}
                  className="relative block aspect-video w-full overflow-hidden bg-neutral-950 border-b border-neutral-800"
                >
                  {item.cover ? (
                    <img
                      src={item.cover}
                      alt={`${item.title} cover`}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    />
                  ) : (
                    <div
                      className="w-full h-full flex flex-col justify-between p-4"
                      style={{
                        background: `radial-gradient(circle at 85% 20%, ${styleMeta.accentHex}28, transparent 60%), linear-gradient(135deg, #171717 0%, #0a0a0a 100%)`,
                      }}
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono text-neutral-400">
                        <span>
                          {item.courseStepCode}.{String(item.order).padStart(2, '0')}
                        </span>
                        <span>{styleMeta.label}</span>
                      </div>
                      <div className="text-sm font-semibold text-neutral-200 line-clamp-2">
                        {item.title}
                      </div>
                    </div>
                  )}

                  {/* Top-left Playable / Coming Soon Badge */}
                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider backdrop-blur ${
                        item.playable
                          ? 'bg-emerald-950/90 text-emerald-300 border border-emerald-500/50'
                          : 'bg-neutral-950/85 text-neutral-400 border border-neutral-700'
                      }`}
                    >
                      {item.playable ? '▶ Playable' : 'In Production'}
                    </span>
                  </div>

                  {/* Top-right Mastery Stars */}
                  {mastered && (
                    <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded bg-neutral-950/90 border border-amber-500/50 text-amber-400 text-xs font-bold">
                      {'★'.repeat(stars || 1)}
                    </div>
                  )}
                </a>

                {/* Card Body */}
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-neutral-400 mb-1.5">
                      <span className={`px-1.5 py-0.5 rounded border ${styleMeta.badgeClass}`}>
                        {item.courseShortLabel}
                      </span>
                      {item.genre && (
                        <span className="px-1.5 py-0.5 rounded bg-neutral-950 border border-neutral-800 text-neutral-300">
                          {item.genre}
                        </span>
                      )}
                      <span className="ml-auto text-[#E07A5F]">+{item.xp} XP</span>
                    </div>

                    <h3 className="text-base font-bold text-white leading-snug mb-1">
                      <a href={item.href} className="hover:text-[#E07A5F] transition-colors">
                        {item.title}
                      </a>
                    </h3>
                    <p className="text-xs text-neutral-400 line-clamp-2 leading-relaxed">
                      {item.pitch}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-neutral-800/80 flex items-center justify-between gap-2">
                    <a
                      href={item.href}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                        item.playable
                          ? 'bg-[#A7452A] hover:bg-[#93371E] text-white'
                          : 'bg-neutral-800 hover:bg-neutral-700 text-neutral-200'
                      }`}
                    >
                      {item.playable ? (mastered ? 'Replay ▶' : 'Play Game ▶') : 'Preview →'}
                    </a>

                    <a
                      href={item.colabUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-mono text-neutral-400 hover:text-[#E07A5F] transition-colors"
                      title="Open Deep-Dive Explainer & Python Lab in Google Colab"
                    >
                      Colab ↗
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default GameHubCatalog;
