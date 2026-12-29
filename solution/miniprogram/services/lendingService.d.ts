export interface LendingSystem { [key: string]: (...args: any[]) => any }
export declare function createLendingSystem(state?: unknown): LendingSystem;
export declare function migrateLegacyData(v1: unknown): unknown;
export declare function migrateDraft(draft: unknown): unknown;
export declare function serializeState(state: unknown): string;
export declare function deserializeState(text: string): unknown;
export declare const DAY: number;
