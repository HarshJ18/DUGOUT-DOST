export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, number[]>();
  private readonly maxRequests: number;
  private readonly windowMs: number;

  constructor(maxRequests: number, windowMs: number) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  check(key: string, nowMs = Date.now()): RateLimitDecision {
    const cutoff = nowMs - this.windowMs;
    const prev = this.buckets.get(key) ?? [];
    const active = prev.filter((ts) => ts > cutoff);

    if (active.length >= this.maxRequests) {
      const oldest = active[0];
      const retryAfterSec = Math.max(1, Math.ceil((oldest + this.windowMs - nowMs) / 1000));
      this.buckets.set(key, active);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSec
      };
    }

    active.push(nowMs);
    this.buckets.set(key, active);

    // Opportunistic cleanup when map grows large
    if (this.buckets.size > 500) {
      for (const [k, timestamps] of Array.from(this.buckets.entries())) {
        const valid = timestamps.filter((ts) => ts > cutoff);
        if (valid.length === 0) this.buckets.delete(k);
        else this.buckets.set(k, valid);
      }
    }

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - active.length),
      retryAfterSec: 0
    };
  }

  reset(): void {
    this.buckets.clear();
  }
}

// 20 requests/min overall per IP; TTS max 30 calls/hour/IP
export const overallRateLimiter = new SlidingWindowRateLimiter(20, 60 * 1000);
export const ttsRateLimiter = new SlidingWindowRateLimiter(30, 60 * 60 * 1000);

export function getClientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "local-ip";
}
