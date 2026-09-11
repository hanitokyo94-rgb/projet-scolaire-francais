import { getLogger } from "../log/index.js";
import { getEnv } from "../config/env.js";
let tracingInitialized = false;
/**
 * Bootstrap OpenTelemetry SDK.
 * Requires: @opentelemetry/sdk-node, @opentelemetry/auto-instrumentations-node,
 *           @opentelemetry/exporter-trace-otlp-http, @opentelemetry/resources,
 *           @opentelemetry/semantic-conventions
 * Gracefully no-ops if packages are not installed.
 */
export async function initTracing() {
    if (tracingInitialized)
        return;
    const log = getLogger();
    try {
        const { NodeSDK } = await import("@opentelemetry/sdk-node");
        const { getNodeAutoInstrumentations } = await import("@opentelemetry/auto-instrumentations-node");
        const { OTLPTraceExporter } = await import("@opentelemetry/exporter-trace-otlp-http");
        const { resourceFromAttributes } = await import("@opentelemetry/resources");
        const semConv = await import("@opentelemetry/semantic-conventions");
        const env = getEnv();
        const otlpEndpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT;
        const exporter = otlpEndpoint
            ? new OTLPTraceExporter({ url: `${otlpEndpoint}/v1/traces` })
            : undefined;
        const resourceAttrs = {
            "service.name": env.SERVICE_NAME,
            "service.version": process.env.GIT_SHA ?? "dev",
            "instance.id": env.INSTANCE_ID,
        };
        // Use semantic convention constants when available
        if (semConv.SEMRESATTRS_SERVICE_NAME) {
            resourceAttrs[semConv.SEMRESATTRS_SERVICE_NAME] = env.SERVICE_NAME;
        }
        const sdk = new NodeSDK({
            resource: resourceFromAttributes(resourceAttrs),
            traceExporter: exporter,
            instrumentations: [
                getNodeAutoInstrumentations({
                    "@opentelemetry/instrumentation-fs": { enabled: false },
                }),
            ],
        });
        sdk.start();
        tracingInitialized = true;
        log.info({ otlpEndpoint: otlpEndpoint ?? "console" }, "otel_tracing_started");
        process.on("SIGTERM", () => {
            sdk.shutdown().catch((err) => log.error({ err }, "otel_shutdown_error"));
        });
    }
    catch (err) {
        log.warn({ err: String(err) }, "otel_tracing_disabled");
    }
}
