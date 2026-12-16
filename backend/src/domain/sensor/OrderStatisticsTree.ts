interface Node {
  value: number;
  count: number;
  size: number;
  height: number;
  left?: Node;
  right?: Node;
}

/** AVL tree for selecting quartiles without sorting the window. */
export class OrderStatisticsTree {
  private root?: Node;
  clear(): void { this.root = undefined; }
  add(value: number): void { this.root = this.insert(this.root, value); }
  remove(value: number): void { this.root = this.delete(this.root, value); }

  select(index: number): number {
    let node = this.root;
    while (node) {
      const left = node.left?.size ?? 0;
      if (index < left) node = node.left;
      else if (index < left + node.count) return node.value;
      else { index -= left + node.count; node = node.right; }
    }
    throw new RangeError('Order statistic index out of bounds');
  }

  private refresh(n: Node): Node {
    n.height = 1 + Math.max(n.left?.height ?? 0, n.right?.height ?? 0);
    n.size = n.count + (n.left?.size ?? 0) + (n.right?.size ?? 0);
    return n;
  }
  private rotateRight(n: Node): Node {
    const root = n.left!;
    n.left = root.right; root.right = this.refresh(n);
    return this.refresh(root);
  }
  private rotateLeft(n: Node): Node {
    const root = n.right!;
    n.right = root.left; root.left = this.refresh(n);
    return this.refresh(root);
  }
  private balance(n: Node): Node {
    this.refresh(n);
    const delta = (n.left?.height ?? 0) - (n.right?.height ?? 0);
    if (delta > 1) {
      if ((n.left!.right?.height ?? 0) > (n.left!.left?.height ?? 0)) n.left = this.rotateLeft(n.left!);
      return this.rotateRight(n);
    }
    if (delta < -1) {
      if ((n.right!.left?.height ?? 0) > (n.right!.right?.height ?? 0)) n.right = this.rotateRight(n.right!);
      return this.rotateLeft(n);
    }
    return n;
  }
  private insert(n: Node | undefined, value: number): Node {
    if (!n) return { value, count: 1, size: 1, height: 1 };
    if (value < n.value) n.left = this.insert(n.left, value);
    else if (value > n.value) n.right = this.insert(n.right, value);
    else n.count++;
    return this.balance(n);
  }
  private delete(n: Node | undefined, value: number, all = false): Node | undefined {
    if (!n) return undefined;
    if (value < n.value) n.left = this.delete(n.left, value, all);
    else if (value > n.value) n.right = this.delete(n.right, value, all);
    else if (n.count > 1 && !all) n.count--;
    else if (!n.left) return n.right;
    else if (!n.right) return n.left;
    else {
      let successor = n.right;
      while (successor.left) successor = successor.left;
      n.value = successor.value; n.count = successor.count;
      n.right = this.delete(n.right, successor.value, true);
    }
    return this.balance(n);
  }
}
