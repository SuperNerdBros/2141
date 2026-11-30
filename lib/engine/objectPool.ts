export class ObjectPool<T> {
  private readonly inactive: T[] = [];
  private readonly activeList: T[] = [];
  private readonly factory: () => T;
  private readonly resetter: (item: T) => void;
  private readonly maxCapacity: number;

  constructor(
    initialSize: number,
    maxCapacity: number,
    factory: () => T,
    resetter: (item: T) => void
  ) {
    this.factory = factory;
    this.resetter = resetter;
    this.maxCapacity = maxCapacity;

    for (let index = 0; index < initialSize; index++) {
      this.inactive.push(factory());
    }
  }

  get active(): T[] {
    return this.activeList;
  }

  acquire(): T {
    let instance: T;

    if (this.inactive.length > 0) {
      instance = this.inactive.pop() as T;
    } else if (this.activeList.length >= this.maxCapacity) {
      instance = this.activeList[0];
      const lastIndex = this.activeList.length - 1;
      this.activeList[0] = this.activeList[lastIndex];
      this.activeList.pop();
    } else {
      instance = this.factory();
    }

    this.resetter(instance);
    this.activeList.push(instance);
    return instance;
  }

  releaseAt(index: number): void {
    const isOutOfRange = index < 0 || index >= this.activeList.length;
    if (isOutOfRange) {
      return;
    }

    const lastIndex = this.activeList.length - 1;
    const removed = this.activeList[index];
    if (index !== lastIndex) {
      this.activeList[index] = this.activeList[lastIndex];
    }
    this.activeList.pop();
    this.inactive.push(removed);
  }

  releaseAll(): void {
    while (this.activeList.length > 0) {
      const item = this.activeList.pop() as T;
      this.inactive.push(item);
    }
  }
}
