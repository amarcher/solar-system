// A transcript may arrive after the visitor lowers their hand. Only
// remember a deliberate, unambiguous point, never a passing intersection.
export class OrbitPointers {
  private readonly rays = new Map<number, { id: string; since: number; until: number }>();
  private released?: { id: string; until: number };

  aim(pointer: number, id: string, lifetime = 600) {
    this.released = undefined;
    const current = this.rays.get(pointer);
    const now = performance.now();
    if (current?.id === id && now < current.until) {
      current.until = now + lifetime;
      return;
    }
    this.rays.set(pointer, { id, since: now, until: now + lifetime });
  }
  leave(pointer: number, id: string) {
    const ray = this.rays.get(pointer);
    if (ray?.id !== id) return;
    const now = performance.now();
    this.rays.delete(pointer);
    for (const other of this.rays.values()) {
      if (other.id !== id && now < other.until) {
        // If both hands drop together, event order cannot choose a winner.
        other.since = now;
        return;
      }
    }
    if (now < ray.until && now - ray.since >= 300)
      this.released = { id, until: now + 1500 };
  }
  read() {
    const now = performance.now();
    const hits = new Set<string>();
    for (const [pointer, ray] of this.rays) {
      if (now >= ray.until) this.rays.delete(pointer);
      else hits.add(ray.id);
    }
    if (hits.size > 1) return [...hits];
    if (hits.size) return hits.values().next().value;
    if (this.released && now < this.released.until) return this.released.id;
  }
}
