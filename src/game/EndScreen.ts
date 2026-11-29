let gameOver = false; // igra se ni koncana

// povezave z index.html
const screen = document.getElementById('end-screen');
const title = document.getElementById('end-title');
const text = document.getElementById('end-text');
const button = document.getElementById('restart-button');

// Pokaži končni zaslon in ustavi igro 
export function showEndScreen(won: boolean, message: string) {
    gameOver = true;
    if (title) title.textContent = won ? "ČESTITKE!" : "KONEC IGRE";
    if (text) text.textContent = message;
    if (screen) {
        screen.classList.toggle('won', won);
        screen.style.display = 'flex';
    }
    document.exitPointerLock();  //uporaba miske 
}

// 
export function setupEndScreen(canvas: HTMLCanvasElement, onRestart: () => void) {
    button?.addEventListener('click', () => {
        if (screen) screen.style.display = 'none';// skrije zaslon
        onRestart(); // ponastavi
        gameOver = false; // igra se zacne od zacetka
        canvas.requestPointerLock();           // uporabi  miško
    });
}

//vrne true false ali je igra koncana
export function isGameOver() {
    return gameOver;
}

