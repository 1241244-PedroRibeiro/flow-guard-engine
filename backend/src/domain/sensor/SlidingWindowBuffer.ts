import { DomainInvariantException } from '../common/exceptions/DomainInvariantException';
import { IndexedHeap } from './IndexedHeap';
import { OrderStatisticsTree } from './OrderStatisticsTree';

/**
 * Bounded Circular Ring Buffer (KB §4.3, ADR-0004).
 * Capacity N ∈ [1, 128]. Indexed heaps support O(log W) updates.
 */
export class SlidingWindowBuffer {
  static readonly MIN_CAPACITY = 1;
  static readonly MAX_CAPACITY = 128;

  private readonly buffer: number[];
  private cursor = 0;
  private count = 0;
  private sum = 0;
  private readonly lower = new IndexedHeap(true);
  private readonly upper = new IndexedHeap(false);
  private readonly order = new OrderStatisticsTree();

  constructor(public readonly capacity: number) {
    if (!Number.isInteger(capacity) || capacity < SlidingWindowBuffer.MIN_CAPACITY || capacity > SlidingWindowBuffer.MAX_CAPACITY) {
      throw new DomainInvariantException(
        `SlidingWindowBuffer capacity must be integer in [${SlidingWindowBuffer.MIN_CAPACITY}, ${SlidingWindowBuffer.MAX_CAPACITY}]; got ${capacity}.`,
      );
    }
    this.buffer = new Array(capacity);
  }

  push(value: number): void {
    if (!Number.isFinite(value)) {
      throw new DomainInvariantException(`SlidingWindowBuffer rejects non-finite value: ${value}.`);
    }
    const slot = this.cursor;
    if (this.isFull) {
      (this.lower.has(slot) ? this.lower : this.upper).remove(slot);
      this.sum -= this.buffer[slot];
      this.order.remove(this.buffer[slot]);
    }
    this.buffer[slot] = value;
    this.sum += value;
    this.order.add(value);
    const boundary = this.lower.peek()?.value ?? this.upper.peek()?.value;
    const heap = boundary === undefined || value <= boundary ? this.lower : this.upper;
    heap.insert({ id: slot, value });
    while (this.lower.size > this.upper.size + 1) this.upper.insert(this.lower.remove(this.lower.peek()!.id)!);
    while (this.upper.size > this.lower.size) this.lower.insert(this.upper.remove(this.upper.peek()!.id)!);
    this.cursor = (this.cursor + 1) % this.capacity;
    if (this.count < this.capacity) this.count++;
  }

  get size(): number { return this.count; }
  get isFull(): boolean { return this.count === this.capacity; }

  snapshot(): number[] {
    if (this.count === 0) return [];
    if (!this.isFull) return this.buffer.slice(0, this.count);
    return [...this.buffer.slice(this.cursor), ...this.buffer.slice(0, this.cursor)];
  }

  movingAverage(): number {
    return this.count ? this.sum / this.count : 0;
  }

  movingMedian(): number {
    if (!this.count) return 0;
    return this.count % 2 ? this.lower.peek()!.value : (this.lower.peek()!.value + this.upper.peek()!.value) / 2;
  }

  quartileBounds(): { lower: number; upper: number } {
    if (!this.count) return { lower: 0, upper: 0 };
    const quantile = (p: number) => {
      const index = (this.count - 1) * p;
      const lo = Math.floor(index);
      const value = this.order.select(lo);
      return value + (this.order.select(Math.ceil(index)) - value) * (index - lo);
    };
    const q1 = quantile(0.25), q3 = quantile(0.75), iqr = q3 - q1;
    return { lower: q1 - 1.5 * iqr, upper: q3 + 1.5 * iqr };
  }

  clear(): void {
    this.cursor = 0;
    this.count = 0;
    this.sum = 0;
    this.lower.clear();
    this.upper.clear();
    this.order.clear();
    this.buffer.length = 0;
    this.buffer.length = this.capacity;
  }
}
