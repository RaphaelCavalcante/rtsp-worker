export const SWAGGER_CONFIG = {
    definition: {
        openapi: "3.0.0",
        info: {
            title: "RTSP Worker API",
            version: "1.0.0",
            description: "API documentation for the RTSP Worker service"
        },
        servers: [
            {
                url: "http://localhost:3000",
                description: "Local development server"
            }
        ]
    },
    // Search the project's source files for JSDoc/OpenAPI annotations.
    // Match all TypeScript source files under `src/` so TSX/ts-node runs resolve correctly.
    apis: ["src/**/*.ts"]
}