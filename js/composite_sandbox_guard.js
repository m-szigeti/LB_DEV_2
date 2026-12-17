/**
 * Block map interaction only while a sandbox calculation is running.
 * Sandbox view itself does not lock other layers.
 */

import { isSandboxComputing, isSandboxActive } from './composite_sandbox_state.js';

const BODY_COMPUTING = 'composite-weight-computing';
const BODY_SANDBOX = 'composite-weight-sandbox-mode';

export function isCompositeSandboxLocked() {
    return isSandboxComputing();
}

export function syncSandboxBodyClasses() {
    document.body.classList.toggle(BODY_COMPUTING, isSandboxComputing());
    document.body.classList.toggle(BODY_SANDBOX, isSandboxActive());
    const sidebar = document.getElementById('sidebar');
    if (sidebar) {
        sidebar.classList.toggle('composite-sidebar-locked', isSandboxComputing());
    }
    const analysisSidebar = document.getElementById('analysis-sidebar');
    if (analysisSidebar) {
        analysisSidebar.classList.toggle('composite-sidebar-locked', isSandboxComputing());
    }
}

export function installSandboxGuard() {
    if (document.body.dataset.compositeSandboxGuard === 'true') return;
    document.body.dataset.compositeSandboxGuard = 'true';

    const blockWhileComputing = event => {
        if (!isSandboxComputing()) return;
        event.preventDefault();
        event.stopPropagation();
    };

    document.addEventListener('click', blockWhileComputing, true);
    document.addEventListener('change', blockWhileComputing, true);
}

export function blockIfSandboxLocked() {
    return isSandboxComputing();
}
