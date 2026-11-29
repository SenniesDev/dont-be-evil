let started = false;

// start
export function setupStartScreen(canvas: HTMLCanvasElement) {
    const screen = document.getElementById('start-screen');
    const button = document.getElementById('play-button') as HTMLButtonElement | null;
    if (!screen || !button) {
        started = true;         
        return;
    }

    button.disabled = false;
    button.textContent = 'Igraj';

    button.addEventListener('click', () => {
        screen.style.display = 'none';     // skrije menu
        started = true;
        canvas.requestPointerLock();       // miska
    });

    window.addEventListener('keydown', (e) => {
        if (e.code === 'Enter' && !started) button.click();
    });
}

export function isGameStarted() {
    return started;
}