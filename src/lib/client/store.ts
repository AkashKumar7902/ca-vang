// A very small observable value, shaped for React's useSyncExternalStore.
// The logic classes in this folder extend it so they can run without React.
export class Store<T> {
  private listeners = new Set<() => void>();
  constructor(private value: T) {}

  getSnapshot = (): T => this.value;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  protected set(value: T): void {
    this.value = value;
    for (const listener of [...this.listeners]) listener();
  }
}
