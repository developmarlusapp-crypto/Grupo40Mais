// PATH: src/lib/userCache.ts
export type CachedUser = {
    id: string;
    name?: string;
    photo?: string;
    age?: number;
    city?: string;
};

const KEY = "g40_user_cache_v1";

function readAll(): Record<string, CachedUser> {
    try {
        return JSON.parse(localStorage.getItem(KEY) || "{}");
    } catch {
        return {};
    }
}

function writeAll(data: Record<string, CachedUser>) {
    localStorage.setItem(KEY, JSON.stringify(data));
}

export function upsertUserCache(u: CachedUser) {
    if (!u?.id) return;
    const all = readAll();
    all[u.id] = { ...(all[u.id] || {}), ...u };
    writeAll(all);
}

export function getUserFromCache(id: string): CachedUser | null {
    const all = readAll();
    return all[id] || null;
}

export function getManyFromCache(ids: string[]): Record<string, CachedUser> {
    const all = readAll();
    const out: Record<string, CachedUser> = {};
    ids.forEach((id) => {
        if (all[id]) out[id] = all[id];
    });
    return out;
}
