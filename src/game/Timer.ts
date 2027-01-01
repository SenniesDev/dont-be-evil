
const TIME_LIMIT = 120;

const timerElement = document.getElementById('timer');
const fpsElement = document.getElementById('fps');
const fpsLowElement = document.getElementById('lowfps');
const fpsHighElement = document.getElementById('highfps');

let remaining = TIME_LIMIT;
let timeUp = false;
let running = true;
let maxFPS = 0;
let minFPS = Infinity;
let lastTimeText = "";
let fpsUpdateIn = 0;

export function updateTimer(dt: number) {
    
    if(!running) return;

    remaining -= dt;

    // FPS counters (max, min, current)
    let fps = 1 / dt
    if(maxFPS < fps) {
        maxFPS = fps;
        if (fpsHighElement) fpsHighElement.textContent = `High: ${Math.round(maxFPS)}`;
    }
    if(minFPS > fps) {
        minFPS = fps;
        if (fpsLowElement) fpsLowElement.textContent = `Low: ${Math.round(minFPS)}`
    }
    fpsUpdateIn -= dt;
    if (fpsUpdateIn <= 0) {
        if (fpsElement) fpsElement.textContent = `FPS: ${Math.round(fps)}`;
        fpsUpdateIn = 0.25;
    }

    if(remaining <= 0){
        remaining = 0;
        running = false;
        timeUp = true;
        console.log("ČAS JE POTEKEL!");
    }

    const text = `Čas: ${formatTime(remaining)}`;
    if(timerElement && text !== lastTimeText){
        timerElement.textContent = text;
        lastTimeText = text;
    }
}



export function isTimeUp() {
    return timeUp;
}


function formatTime(seconds: number): string {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    const mm = m < 10 ? "0" + m : "" + m;
    const ss = s < 10 ? "0" + s : "" + s;
    return `${mm}:${ss}`;
}

// Za novo igro: poln čas
export function resetTimer() {
    remaining = TIME_LIMIT;
    running = true;
    timeUp = false;
    if (timerElement) {
        timerElement.textContent = `Čas: ${formatTime(remaining)}`;
    }
}