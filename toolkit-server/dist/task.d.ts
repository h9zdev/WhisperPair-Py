import { Socket } from "socket.io";
export declare class Task<Result> {
    name: string;
    description: string;
    promise: Promise<Result>;
    settled: boolean;
    abortController?: AbortController;
    timeout?: NodeJS.Timeout;
    constructor(name: string, description: string, promise: Promise<Result>, abortController?: AbortController);
    setTimeout(duration: number): void;
    cancel(): void;
    get cancellable(): boolean;
    static fromPromise<T>(name: string, description: string, promise: Promise<T> | [Promise<T>, AbortController], timeout?: number): Task<T>;
    toJSON(): {
        name: string;
        description: string;
        cancellable: boolean;
    };
}
type TaskOptions = {
    name: string;
    description: string;
    timeout?: number;
    cancellable?: boolean;
};
export declare class TaskManager {
    currentTask: Task<any> | undefined;
    sockets: Set<Socket>;
    constructor(sockets: Set<Socket>);
    private updateCurrentTask;
    run<T>(start: (abortController?: AbortController) => Promise<T>, options: TaskOptions): Promise<T>;
    cancelCurrentTask(timeout?: number): Promise<any>;
}
export type AbortablePromise<T> = [Promise<T>, AbortController];
export {};
//# sourceMappingURL=task.d.ts.map