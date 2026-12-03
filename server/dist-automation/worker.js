import 'dotenv/config';
import { bootstrapAutomationEngine } from './routes.js';
import { runQueueCycle } from './queue.js';
async function main() {
    console.log('Starting standalone Antigravity Automation Background Worker...');
    await bootstrapAutomationEngine(true);
    await runQueueCycle(10);
}
main().catch((err) => {
    console.error('Standalone worker crashed:', err);
    process.exit(1);
});
//# sourceMappingURL=worker.js.map