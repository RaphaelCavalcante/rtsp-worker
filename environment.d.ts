declare global {
    namespace ProcessEnv {
        interface ProcessEnv {
            PORT?: string;
            NODE_ENV: "development" | "production" | "staging";
            API_KEY: string;
        }
    }
}

export {}