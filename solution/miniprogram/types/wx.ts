// Ambient WeChat mini-program globals for type checking pages/components.
declare global {
  const wx: {
    getStorageSync(key: string): string;
    setStorageSync(key: string, value: string): void;
  };
  interface PageInstance {
    data: Record<string, unknown>;
    system: any;
    setData(data: Record<string, unknown>): void;
    refresh(): void;
    persist(): void;
  }
  function Page(options: Record<string, unknown> & ThisType<PageInstance>): void;
  interface ComponentInstance {
    data: Record<string, any>;
    triggerEvent(name: string, detail: Record<string, unknown>): void;
  }
  function Component(options: Record<string, unknown> & ThisType<ComponentInstance>): void;
  function App(options: Record<string, unknown>): void;
}
export {};
