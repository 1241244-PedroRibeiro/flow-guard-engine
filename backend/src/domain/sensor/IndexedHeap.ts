/** Binary heap with O(log n) removal by slot ID. */
export class IndexedHeap {
  private readonly items: { id: number; value: number }[] = [];
  private readonly positions = new Map<number, number>();

  constructor(private readonly max: boolean) {}
  get size(): number { return this.items.length; }
  peek(): { id: number; value: number } | undefined { return this.items[0]; }
  has(id: number): boolean { return this.positions.has(id); }

  insert(item: { id: number; value: number }): void {
    this.positions.set(item.id, this.items.length);
    this.items.push(item);
    this.up(this.items.length - 1);
  }

  remove(id: number): { id: number; value: number } | undefined {
    const index = this.positions.get(id);
    if (index === undefined) return undefined;
    const removed = this.items[index];
    const last = this.items.pop()!;
    this.positions.delete(id);
    if (index < this.items.length) {
      this.items[index] = last;
      this.positions.set(last.id, index);
      this.down(this.up(index));
    }
    return removed;
  }

  clear(): void { this.items.length = 0; this.positions.clear(); }
  private before(a: number, b: number): boolean { return this.max ? a > b : a < b; }
  private swap(a: number, b: number): void {
    [this.items[a], this.items[b]] = [this.items[b], this.items[a]];
    this.positions.set(this.items[a].id, a);
    this.positions.set(this.items[b].id, b);
  }
  private up(index: number): number {
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (!this.before(this.items[index].value, this.items[parent].value)) break;
      this.swap(index, parent);
      index = parent;
    }
    return index;
  }
  private down(index: number): void {
    for (;;) {
      let next = index;
      const left = index * 2 + 1, right = left + 1;
      if (left < this.size && this.before(this.items[left].value, this.items[next].value)) next = left;
      if (right < this.size && this.before(this.items[right].value, this.items[next].value)) next = right;
      if (next === index) return;
      this.swap(index, next);
      index = next;
    }
  }
}
